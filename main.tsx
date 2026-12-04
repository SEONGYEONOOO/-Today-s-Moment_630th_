import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/react';
import App from './App';
import { BoothProvider } from './lib/booth';
import './index.css';

/** 개인정보 보호: 공유 링크의 세션 ID(UUID)가 통계에 기록되지 않도록 가립니다. */
const maskSessionId = (e: BeforeSendEvent): BeforeSendEvent => ({
  ...e,
  url: e.url.replace(/\/(wait|join|r)\/[0-9a-f-]{36}/i, '/$1/:id'),
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <BoothProvider>
        <App />
      </BoothProvider>
      <Analytics beforeSend={maskSessionId} />
    </BrowserRouter>
  </React.StrictMode>,
);
