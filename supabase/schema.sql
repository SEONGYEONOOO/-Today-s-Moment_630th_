-- ============================================================
-- 오늘의 기록 · Today's Moment — Supabase 스키마
-- Supabase 대시보드 → SQL Editor 에 전체를 붙여넣고 Run 하세요.
-- (여러 번 실행해도 안전하도록 작성되어 있어요)
-- ============================================================

-- 1) 세션 테이블 ------------------------------------------------
create table if not exists public.sessions (
  id            uuid primary key,
  mode          text not null check (mode in ('solo', 'duo')),
  status        text not null check (status in ('waiting', 'complete')),
  host_token    uuid not null default gen_random_uuid(),  -- 만든 사람만 아는 비밀 값 (절대 외부로 반환하지 않음)
  host_date     date not null,
  guest_date    date,
  host_photos   text[] not null default '{}',             -- Storage 경로
  guest_photos  text[] not null default '{}',
  final_path    text,                                      -- 혼자 촬영 공유본 경로
  caption       text not null default '' check (char_length(caption) <= 24),
  filter        text not null default 'color' check (filter in ('color', 'bw')),
  layout        text not null default 'strip' check (layout in ('strip', 'grid')),
  frame         text not null default 'wood' check (frame in ('wood', 'white', 'black', 'christmas-red', 'christmas-green')),
  adjust        jsonb not null default '{}'::jsonb check (jsonb_typeof(adjust) = 'object' and length(adjust::text) <= 300),
  gap           int  not null default 30 check (gap between 0 and 80),
  margin        int  not null default 60 check (margin between 20 and 120),
  created_at    timestamptz not null default now(),
  expires_at    timestamptz not null
);

-- 이미 예전 스키마로 만든 프로젝트를 위한 보강 (새 프로젝트에서는 아무 일도 하지 않아요)
alter table public.sessions
  add column if not exists frame text not null default 'wood',
  add column if not exists adjust jsonb not null default '{}'::jsonb;

-- 프레임 종류가 늘어났으니(크리스마스) 제약을 다시 만들어요
alter table public.sessions drop constraint if exists sessions_frame_check;
update public.sessions set frame = 'christmas-red' where frame = 'christmas';
alter table public.sessions
  add constraint sessions_frame_check check (frame in ('wood', 'white', 'black', 'christmas-red', 'christmas-green'));

alter table public.sessions drop constraint if exists sessions_adjust_check;
alter table public.sessions
  add constraint sessions_adjust_check check (jsonb_typeof(adjust) = 'object' and length(adjust::text) <= 300);

create index if not exists sessions_expires_at_idx on public.sessions (expires_at);

-- 2) RLS: 테이블은 브라우저(anon)에서 직접 읽고 쓸 수 없게 완전히 잠급니다.
--    모든 접근은 아래의 보안 함수(RPC)를 통해서만 이루어져요.
alter table public.sessions enable row level security;
revoke all on public.sessions from anon, authenticated;

-- 3) RPC 함수들 -------------------------------------------------

-- 세션 조회: 만료되지 않은 세션만, host_token 은 제외하고 반환
create or replace function public.get_session(p_id uuid)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select to_jsonb(s) - 'host_token'
  from public.sessions s
  where s.id = p_id and s.expires_at > now();
$$;

-- A: 친구 초대 세션 생성 (24시간 안에 친구가 참여해야 해요)
create or replace function public.create_duo_session(
  p_id uuid,
  p_host_photos text[],
  p_host_date date
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token uuid;
  v_path text;
begin
  if coalesce(array_length(p_host_photos, 1), 0) <> 4 then
    raise exception 'exactly 4 photos required';
  end if;
  foreach v_path in array p_host_photos loop
    if v_path not like (p_id::text || '/host-%') then
      raise exception 'invalid photo path';
    end if;
  end loop;

  insert into public.sessions (id, mode, status, host_date, host_photos, expires_at)
  values (p_id, 'duo', 'waiting', p_host_date, p_host_photos, now() + interval '24 hours')
  returning host_token into v_token;

  return v_token;
end;
$$;

-- B: 친구 사진 제출 → 세션 완료 (완성 후 7일 보관)
create or replace function public.submit_guest_photos(
  p_id uuid,
  p_guest_photos text[],
  p_guest_date date
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_path text;
  v_count int;
begin
  if coalesce(array_length(p_guest_photos, 1), 0) <> 4 then
    raise exception 'exactly 4 photos required';
  end if;
  foreach v_path in array p_guest_photos loop
    if v_path not like (p_id::text || '/guest-%') then
      raise exception 'invalid photo path';
    end if;
  end loop;

  -- status = 'waiting' 조건 덕분에 한 번만 성공해요 (동시에 두 명이 제출해도 먼저 온 쪽만 반영)
  update public.sessions
     set guest_photos = p_guest_photos,
         guest_date   = p_guest_date,
         status       = 'complete',
         expires_at   = now() + interval '7 days'
   where id = p_id
     and mode = 'duo'
     and status = 'waiting'
     and expires_at > now();
  get diagnostics v_count = row_count;
  return v_count = 1;
end;
$$;

-- 혼자 촬영한 완성본 공유 링크 (7일 보관)
create or replace function public.create_solo_share(
  p_id uuid,
  p_final_path text,
  p_date date,
  p_caption text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token uuid;
begin
  if p_final_path not like (p_id::text || '/final-%') then
    raise exception 'invalid path';
  end if;

  insert into public.sessions (id, mode, status, host_date, final_path, caption, expires_at)
  values (p_id, 'solo', 'complete', p_date, p_final_path, left(coalesce(p_caption, ''), 24), now() + interval '7 days')
  returning host_token into v_token;

  return v_token;
end;
$$;

-- 호스트만 공유 기본 설정을 바꿀 수 있어요 (host_token 일치 필요)
-- (프레임 색 추가로 인자가 늘었으므로 예전 버전 함수는 먼저 지웁니다)
drop function if exists public.update_session_settings(uuid, uuid, text, text, text, int, int);
drop function if exists public.update_session_settings(uuid, uuid, text, text, text, text, int, int);

create or replace function public.update_session_settings(
  p_id uuid,
  p_token uuid,
  p_caption text,
  p_filter text,
  p_layout text,
  p_frame text,
  p_adjust jsonb,
  p_gap int,
  p_margin int
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  update public.sessions
     set caption = left(coalesce(p_caption, ''), 24),
         filter  = p_filter,
         layout  = p_layout,
         frame   = p_frame,
         adjust  = coalesce(p_adjust, '{}'::jsonb),
         gap     = least(greatest(p_gap, 0), 80),
         margin  = least(greatest(p_margin, 20), 120)
   where id = p_id
     and host_token = p_token
     and expires_at > now();
  get diagnostics v_count = row_count;
  return v_count = 1;
end;
$$;

-- 함수 실행 권한: anon 에게 필요한 것만 열어줍니다.
revoke all on function public.get_session(uuid) from public;
revoke all on function public.create_duo_session(uuid, text[], date) from public;
revoke all on function public.submit_guest_photos(uuid, text[], date) from public;
revoke all on function public.create_solo_share(uuid, text, date, text) from public;
revoke all on function public.update_session_settings(uuid, uuid, text, text, text, text, jsonb, int, int) from public;

grant execute on function public.get_session(uuid) to anon, authenticated;
grant execute on function public.create_duo_session(uuid, text[], date) to anon, authenticated;
grant execute on function public.submit_guest_photos(uuid, text[], date) to anon, authenticated;
grant execute on function public.create_solo_share(uuid, text, date, text) to anon, authenticated;
grant execute on function public.update_session_settings(uuid, uuid, text, text, text, text, jsonb, int, int) to anon, authenticated;

-- 4) Storage 버킷 ------------------------------------------------
-- 공개 버킷이지만 파일 경로에 추측 불가능한 UUID + 랜덤 문자열이 들어가고,
-- 목록 조회(SELECT) 정책은 만들지 않으므로 링크(경로)를 모르면 접근할 수 없어요.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg'])
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg'];

-- 업로드(INSERT)만 허용. 읽기 목록/수정/삭제는 불가 (삭제는 서버의 service role 만 가능)
drop policy if exists "photos_anon_insert" on storage.objects;
create policy "photos_anon_insert"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'photos');
