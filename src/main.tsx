import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// DS Mtravel 2.0 first: the screen's own tokens.css comes after it and keeps its local values.
import '@mtravel/ui/tokens.css';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
