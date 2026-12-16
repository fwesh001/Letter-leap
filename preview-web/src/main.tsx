import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MultiplayerGame } from './MultiplayerGame';
import { ClassicGame } from './ClassicGame';
import { SurvivalGame } from './SurvivalGame';
import './styles.css';

function App() {
  return (
    <main>
      <p className="eyebrow">Phase 2 / Local preview</p>
      <h1>Letter-Leap</h1>
      <p>Play Classic, climb Survival floors, or challenge friends in a Multiplayer room.</p>
      <ClassicGame />
      <SurvivalGame />
      <MultiplayerGame />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
