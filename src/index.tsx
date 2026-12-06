import { createRoot } from 'react-dom/client';
import App from './components/app.js';
import './style.css';

createRoot(document.getElementById('app')!).render(<App />);
