import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Arcade } from './Arcade';
import { ProgressProvider } from './progress/ProgressProvider';
import './styles.css';

createRoot(document.getElementById('root')!).render(<StrictMode><ProgressProvider><Arcade /></ProgressProvider></StrictMode>);
