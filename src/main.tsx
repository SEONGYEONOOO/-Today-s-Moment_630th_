import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { BoothProvider } from './lib/booth';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <BoothProvider>
        <App />
      </BoothProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
