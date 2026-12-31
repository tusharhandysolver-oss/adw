import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {FestiveProvider} from '@handysolver/festive';
import App from './App.tsx';
import './index.css';
import {NewYearContext, useNewYearLookup} from './components/NewYearNavbar';

function Root() {
  const newYear = useNewYearLookup();
  return (
    <NewYearContext.Provider value={newYear}>
      {/* Off while asking and during New Year, so the package's New Year look never shows with ours */}
      <FestiveProvider app="adw" apiUrl="https://festival-api-coral.vercel.app" disabled={newYear !== null}>
        <App />
      </FestiveProvider>
    </NewYearContext.Provider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
