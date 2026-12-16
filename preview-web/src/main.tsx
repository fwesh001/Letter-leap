import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RoomConnection } from './RoomConnection';
import { ClassicGame } from './ClassicGame';
import { SurvivalGame } from './SurvivalGame';
import './styles.css';

function App() {
  return (
    <main>
      <p className="eyebrow">Phase 2 / Local preview</p>
      <h1>Letter-Leap</h1>
      <p>Play the early Classic and Survival prototypes. Multiplayer gameplay is still to come.</p>
      <ClassicGame />
      <SurvivalGame />
      <RoomConnection />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
