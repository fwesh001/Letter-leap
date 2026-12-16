# Letter-Leap gameplay preview

The preview is separate from the original game. It needs Node.js 24+ and npm.

```sh
cd preview-web
npm ci
npm test
npm run dev
```

For Multiplayer, also run `npm run rooms` from `preview-web` in a second terminal. Open http://127.0.0.1:5173. To check the built app, run `npm run build` then `npm run preview` and open http://127.0.0.1:4173. Use two browser tabs or windows to create and join the same room code.

## Playtest defaults

- Classic: alternate with the bot. Easy starts at 60s (2+ letters, +10s per valid word); Medium at 40s (3+ letters, +5s); Hard at 30s (4+ letters, +5s). Every ten words across both players raises the minimum. Player words earn one point per letter plus the original rare-token, long-word and streak bonuses. New personal bests are kept per difficulty in this browser; old preview scores used different rules and aren’t compared.
- Survival: alternate turns with the bot, three hearts, four accepted player words per floor, rising word length and rotating banned letters. Blank input does not cost a heart. The deepest completed run is stored on this browser only.
- Multiplayer: 2–6 guests and a shared word chain. The host picks highest score after three rounds or last player standing. Turns last 20 seconds. A timed-out score-match player loses the turn; a timed-out elimination player is out. If a player leaves mid-match, the match ends without a winner.

The bot follows the last-letter chain, shares the no-repeats rule, and obeys the active floor rules. Only player words earn points. Survival floors still advance on player words only. A run ends in a win when the bot cannot play a legal word.

Survival and Multiplayer values are playtest defaults, not a final balance decision. Guest bests have no connection to ranked play or the original game's browser storage.

## Preview and hosted setup

The preview room service is local-only on port 3001. [Vite's dev proxy](https://vite.dev/config/server-options#server-proxy) and [preview proxy](https://vite.dev/config/preview-options#preview-proxy) forward its Socket.IO traffic. The original site still uses its existing port-3000 server and needs no changes.

The proposed hosted split is a separate [Vercel Vite project](https://vercel.com/docs/frameworks/frontend/vite) for the frontend and a [Render web service](https://render.com/docs/websocket) for the room server. The frontend build needs the full repo checkout because it reads the existing dictionary. Before deploying multiplayer, configure a hosted bind address and port, health check, and explicit allowed frontend origins, then set `VITE_ROOMS_ORIGIN` to the deployed room service URL and test from two browsers. No production configuration, account services, or public rankings are included in this phase.

See [legacy gameplay and storage](../docs/phase-1-baseline.md) for the behavior of the original app.
