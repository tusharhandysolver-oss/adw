import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {FestiveProvider} from '@handysolver/festive';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FestiveProvider app="adw" apiUrl="https://festival-api-coral.vercel.app">
      <App />
    </FestiveProvider>
  </StrictMode>,
);
