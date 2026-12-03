import '@fontsource/pixelify-sans/700.css';
import '@fontsource/silkscreen/400.css';
import './app/app.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app/App';
import { connectPersistence } from './app/persist';
import { browserStorage } from './persistence/save';

connectPersistence(browserStorage());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
