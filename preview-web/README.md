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
- Survival: alternate turns with the bot, no timer, three hearts, two starting tokens and a three-letter opening floor. The floor rises every ten combined exchanges; a corrupted letter appears every fifteen exchanges for five turns. Rare words earn tokens, and fifteen consecutive valid player words restore a heart. The deepest completed run is stored on this browser only.
- Multiplayer: 2–6 guests and a shared word chain. The host picks highest score after three rounds or last player standing. Turns last 20 seconds. A timed-out score-match player loses the turn; a timed-out elimination player is out. If a player leaves mid-match, the match ends without a winner.

The bot follows the last-letter chain and shares the no-repeats rule. In Survival it favours safe, longer words but can fall back to any valid reply of the required length. A solo run ends in a win when the bot runs out of words.

Survival and Multiplayer values are playtest defaults, not a final balance decision. Guest bests have no connection to ranked play or the original game's browser storage.

## Preview and hosted setup

Locally the room server listens on `127.0.0.1:3001`, proxied by Vite in both dev and preview. The original Render game uses its existing service and should not be changed.

### Separate hosted room server

Create a **new**, separate [Render Node web service](https://render.com/docs/websocket) for the preview, using this Git repository. Keep the root directory at the repository root so that the backend can read the existing dictionary. Use these settings:

| Setting | Value |
|---|---|
| Service name | `letter-leap-preview-rooms` (or another unused name) |
| Build command | `npm --prefix preview-web ci` |
| Start command | `npm --prefix preview-web run rooms` |
| Health check path | `/healthz` |
| `NODE_VERSION` | `24.14.0` |
| `ROOMS_HOST` | `0.0.0.0` |
| `ROOMS_ALLOWED_ORIGINS` | `https://letter-leap-preview.vercel.app` |

Render supplies `PORT`. To test on another deployment URL, add that exact origin, comma-separated with no trailing slash. Do not use wildcards. Both the HTTP polling handshake and the WebSocket handshake check the origin. This is a browser-origin safeguard, not an authentication system; treat room codes as shareable invites.

After Render reports ready, verify that the service's `/healthz` returns `{"ok":true}`. In the **Letter-Leap preview** Vercel project, set `VITE_ROOMS_ORIGIN` to the new Render HTTPS base URL (no path), then redeploy. This is a public frontend setting, not a secret. In two independent browser sessions, connect, create a room, join by code, and alternate `apple` → `earth`. Verify a disconnect clears or ends the match. Leave the old app and its settings untouched.

Free instances can take about a minute to wake and share the workspace's free allowance. Rooms are held in memory and do not survive a restart. No accounts or persistent rankings are part of this stage.

See [legacy gameplay and storage](../docs/phase-1-baseline.md) for the behavior of the original app.
