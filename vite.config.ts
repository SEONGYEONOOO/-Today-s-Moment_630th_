import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// `npm run dev:https` 로 실행하면 자체 서명 HTTPS 인증서가 적용됩니다.
// (같은 와이파이의 스마트폰에서 카메라를 테스트할 때 필요)
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'https' ? [basicSsl()] : [])],
  server: { port: 5173 },
}));
