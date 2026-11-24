import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

/* Tipografías locales: el panel funciona sin depender de un CDN externo. */
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';

import './index.css';
import App from './App.jsx';
import ProveedorSesion from './context/SesionProvider.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ProveedorSesion>
      <App />
    </ProveedorSesion>
  </StrictMode>,
);
