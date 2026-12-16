import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RoomConnection } from './RoomConnection';
import './styles.css';

function App() {
  return (
    <main>
      <p className="eyebrow">Phase 1 / Local preview</p>
      <h1>Letter-Leap</h1>
      <p>The new home for the word-chain game. Classic, Survival, and Multiplayer are not playable in this foundation preview yet.</p>
      <RoomConnection />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
