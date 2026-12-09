import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './app/App';
import './styles/index.css';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

const preloader = document.getElementById('preloader-splash');
if (preloader) {
  preloader.style.opacity = '0';
  setTimeout(() => preloader.remove(), 200);
}
