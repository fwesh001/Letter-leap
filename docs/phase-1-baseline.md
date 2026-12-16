# Letter-Leap Phase 1 baseline

The original game is served by `npm start` on port 3000. The lobby routes to Classic or Survival through `frontend/pages/sm.html`, and to Multiplayer through `frontend/pages/mm.html`. Preserve these routes while the replacement is being built.

## Current modes

- **Classic:** The active solo script (`frontend/js/script.js`) alternates player words with an AI reply. Easy/medium/hard start at 60/40/30 seconds, minimum lengths of 2/3/4, and give 10/5/5 seconds back for accepted player words. The displayed scoring combines word length with rare-letter, long-word and streak bonuses. The minimum grows every 10 chain entries. The round ends when time runs out or the AI runs out of words.
- **Survival:** The same solo script disables the round clock and starts with three hearts and two tokens. Invalid submissions can cost a heart. The minimum length rises as the chain grows, and one letter becomes temporarily unusable at intervals. Tokens can reset the next letter or safely skip; maintaining a valid streak can restore a heart. Results track the deepest floor.
- **Multiplayer:** The Express/Socket.IO server owns room state, the word chain, scores and timers. Its default time bank is 60 seconds per player and only the active player's bank counts down. Public/private rooms, public browsing, spectators, an optional AI and room settings already exist. Successful words hand over the turn and can add time and bonus points. Two consecutive rejected words cost a point. The redesigned score-rounds and elimination formats are future work.

`frontend/data/words.txt` supplies vocabulary. In the active solo mode, the player and AI both add words to the same used-word set. The server checks repeats across the multiplayer room. The preview validator captures the shared acceptance rules; it does not change either legacy path or promise identical error ordering.

## Browser data to preserve

- `gameHistory` contains solo results, including scores, words and Survival floor. Bests can be derived from it.
- `gameResults` holds the most recent multiplayer result.
- `gameDifficulty`, `gameMode`, `darkMode`, and `letterLeapMuted` (with legacy `isMuted`) store choices. Achievement badges exist in both game paths; this phase does not add persistence or migration.
- Keep the preview's local storage separate. Before switching origins, plan an explicit carry-over path; browser storage on the original origin will not follow automatically.

## Preview boundary

The first preview is a foundation, not a playable replacement: it introduces isolated rule tests and a read-only room-list connection check. Preserve the original dictionary, gameplay, server code, root dependencies, and deployment settings. Match rules, accounts, leaderboard eligibility and production hosting are outside Phase 1.
