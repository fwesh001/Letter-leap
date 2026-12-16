# Letter-Leap foundation preview

Requires Node 24+ and npm. Start the unchanged game server from the repository root:

```sh
npm ci
npm start
```

From a second terminal, run the isolated React preview:

```sh
cd preview-web
npm ci
npm test
npm run dev
```

Open http://127.0.0.1:5173. To check a production build locally, run `npm run build` and `npm run preview`, then open http://127.0.0.1:4173.

The preview requests the existing public room list and displays only its count. It never creates or joins a room. Vite forwards Socket.IO's local polling and WebSocket traffic to the unchanged server on port 3000; see the [Vite server proxy](https://vite.dev/config/server-options#server-proxy) and [preview proxy](https://vite.dev/config/preview-options#preview-proxy) options. Both Vite entry points bind to loopback. Neither is a hosted deployment config. The original game is still on port 3000.

Phase 1 does not replace any route or write to old browser storage. See the [baseline](../docs/phase-1-baseline.md) for current behavior and data that later phases must account for.
