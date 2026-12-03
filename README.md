# 오늘의 기록 · Today's Moment

혼자, 또는 멀리 있는 친구와 함께 네컷 사진을 찍는 온라인 포토부스.
React + TypeScript + Vite + Tailwind CSS + Supabase + Vercel.

## 1. 실행하기

```bash
cd today-moment
npm install
cp .env.example .env      # 값은 아래 2단계에서 채웁니다
npm run dev               # http://localhost:5173
```

- 카메라는 **HTTPS 또는 localhost** 에서만 동작합니다.
- 스마트폰으로 같은 와이파이에서 테스트하려면 `npm run dev:https` 를 실행하고
  표시되는 `https://192.168.x.x:5173` 주소로 접속하세요 (자체 서명 인증서 경고는 "계속"을 누르면 됩니다).
- 타입 검사: `npm run typecheck` (서버 함수는 `npm run typecheck:api`) / 프로덕션 빌드: `npm run build`

## 2. Supabase 설정 (친구와 함께 촬영 기능에 필수)

1. https://supabase.com 에서 새 프로젝트를 만듭니다.
2. 왼쪽 메뉴 **SQL Editor → New query** 에 `supabase/schema.sql` 전체를 붙여넣고 **Run**.
   - `sessions` 테이블, 보안 함수(RPC), `photos` 스토리지 버킷과 업로드 정책이 한 번에 만들어집니다.
   - 여러 번 실행해도 안전합니다. (프레임 색상 기능이 추가되었으니, 예전에 한 번 실행했더라도 **다시 한 번 실행**해 주세요.)
3. **Project Settings → API** 에서 값을 복사해 `.env` 에 넣습니다.

| `.env` 변수 | Supabase 위치 | 비고 |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Project URL | 공개 가능 |
| `VITE_SUPABASE_ANON_KEY` | `anon` `public` key | 공개 가능 |
| `SUPABASE_URL` | Project URL | 서버 전용 |
| `SUPABASE_SERVICE_ROLE_KEY` | `service_role` key | **절대 공개 금지**, `VITE_` 접두사 금지 |
| `CRON_SECRET` | 직접 생성 (`openssl rand -hex 32`) | 만료 정리 크론 보호용 |

> 최근 Supabase는 `anon` 키를 "publishable key"로 표기하기도 합니다. 브라우저용 키라면 그대로 `VITE_SUPABASE_ANON_KEY` 에 넣으세요.

### 데이터 구조 요약

`sessions` 한 테이블에 세션 ID(uuid), 모드(solo/duo), 상태(waiting/complete), 두 사람의 사진 경로·날짜, 문구·필터·레이아웃·간격·여백, 만료 시각(`expires_at`)이 저장됩니다.
사진 파일은 Storage `photos` 버킷에 JPG로 저장됩니다.

### 보안·개인정보 설계

- 테이블은 RLS로 완전히 잠겨 있고 브라우저는 보안 함수(RPC)로만 접근합니다. 목록 조회가 불가능해서 **세션 ID(링크)를 아는 사람만** 볼 수 있습니다.
- `host_token`(만든 사람의 비밀 값)은 그 기기의 localStorage에만 저장되며, 조회 결과에는 절대 포함되지 않습니다. 설정 변경·삭제는 이 토큰이 있어야 합니다.
- 친구 사진 제출은 `waiting` 상태에서 **단 한 번만** 성공합니다.
- 만료: 친구를 기다리는 세션 24시간, 완성 후 7일. 만료된 세션은 조회되지 않고, 매일 크론(`/api/cleanup`)이 DB 행과 사진 파일을 실제로 삭제합니다.
- 호스트는 결과 화면에서 즉시 삭제할 수 있습니다 (`/api/delete-session`).
- 업로드만 되고 세션 생성이 실패해 남은 "주인 없는 사진"도 크론이 24시간 뒤 정리합니다.
- `/r/`, `/join/`, `/wait/` 주소는 `noindex` 헤더와 `no-referrer` 정책이 적용되어 검색 결과에 노출되지 않습니다 (`vercel.json`).

## 3. 기능이 동작하는 방식

| 흐름 | 경로 |
| --- | --- |
| 메인 → 촬영 방식 선택 | `/` → `/mode` |
| 혼자: 촬영 → 필터 → 편집 → 결과 | `/camera/solo` → `/filter` → `/edit` → `/result` |
| 친구와: A 촬영 → 대기 | `/camera/host` → `/wait/:id` (3초마다 확인, 새로고침·다른 기기 OK) |
| 친구와: B 촬영 | `/join/:id` → 완료 시 `/r/:id` |
| 공유된 결과 | `/r/:id` |

- 필터는 원본 사진을 보존하고, 바꿀 때마다 원본에서 다시 계산합니다 (그레인은 시드 기반이라 미리보기와 저장 결과가 동일).
- PNG/JPG 저장은 화면 캡처가 아니라 Canvas에서 원본 픽셀을 직접 합성한 결과입니다. 혼자 세로형은 1200px 폭 기준이며, iOS Safari 캔버스 한계(약 16MP)를 넘으면 자동으로 축소됩니다.
- 업로드는 최대 1440px 폭, JPEG 품질 0.92로 용량을 최적화합니다.
- 카메라 스트림은 페이지 이동·탭 종료·컴포넌트 해제 시 항상 정리됩니다.
- 카카오톡·인스타그램 인앱 브라우저는 카메라가 제한될 수 있어 안내 문구를 표시합니다.

## 4. Vercel 배포

1. 코드를 GitHub 저장소에 올립니다.
   ```bash
   git init && git add . && git commit -m "init" 
   git branch -M main
   git remote add origin https://github.com/<내계정>/today-moment.git
   git push -u origin main
   ```
2. https://vercel.com → **Add New → Project** → 저장소를 Import. Framework Preset은 **Vite** 로 자동 인식됩니다.
3. **Environment Variables** 에 `.env.example` 의 5개 변수를 모두 입력합니다 (Production/Preview/Development 전체 체크).
4. **Deploy** 를 누릅니다. 배포 URL은 HTTPS이므로 카메라가 바로 동작합니다.
5. 배포 후 확인
   - 휴대폰에서 접속 → 혼자 촬영 → 저장
   - "친구와 함께 촬영하기" → 링크를 다른 기기/브라우저에서 열어 B 촬영 → A 화면에 결과 표시
   - Vercel 프로젝트 **Settings → Cron Jobs** 에 `/api/cleanup` (매일 18:00 UTC) 이 등록되었는지 확인
6. (선택) **Settings → Domains** 에서 자신의 도메인을 연결합니다.
7. 카카오톡 등에서 링크 미리보기 이미지가 보이게 하려면 `index.html` 의 `og:image` 값을 `https://내도메인/og.png` 처럼 절대 주소로 바꿔 주세요.

`vercel.json` 이 SPA 라우팅(링크로 직접 접속해도 동작)과 크론을 설정합니다.

## 5. 문제 해결

| 증상 | 해결 |
| --- | --- |
| "서버 설정이 아직 필요해요" 안내가 보임 | `.env` 를 채우고 `npm run dev` 재시작 (Vercel은 변수 추가 후 재배포) |
| 업로드/세션 생성 오류 | `schema.sql` 을 끝까지 실행했는지, `photos` 버킷이 있는지 확인 |
| 카메라가 안 켜짐 | HTTPS/localhost 인지, 브라우저 사이트 권한이 "허용"인지, 인앱 브라우저가 아닌지 확인 |
| 삭제/정리가 안 됨 | Vercel 환경변수 `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET` 확인 (로컬 `vite dev` 에서는 `/api` 가 동작하지 않으며 `vercel dev` 가 필요) |

## 6. 꾸미기

- 저작권자 이름·연도: `src/lib/site.ts` 에서 수정하면 모든 페이지 하단에 반영됩니다.
- 색상 팔레트(우드·황동·양피지): `tailwind.config.js` 의 `colors`
- 프레임(우드 / 화이트 / 블랙 / 크리스마스 레드·그린): `src/lib/compose.ts` 의 `THEMES`, `paintFrame`, `paintChristmas`
- 필터 세부 조절(밝기·대비·채도·색감·선명도·질감): 계산은 `src/lib/filters.ts`, 화면은 `src/components/AdjustPanel.tsx`
- 네컷 하단 문구와 저작권자(`@630th_`): `src/lib/site.ts`
- 홈 화면 샘플 사진: `public/samples/` (크리스마스 샘플 `christmas.jpg` 는 프레임을 바꾸면 다시 만들어야 해요)
