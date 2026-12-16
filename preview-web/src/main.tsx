import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RoomConnection } from './RoomConnection';
import { ClassicGame } from './ClassicGame';
import './styles.css';

function App() {
  return (
    <main>
      <p className="eyebrow">Phase 2 / Local preview</p>
      <h1>Letter-Leap</h1>
      <p>Play an early Classic prototype. Survival and Multiplayer gameplay are still to come.</p>
      <ClassicGame />
      <RoomConnection />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
