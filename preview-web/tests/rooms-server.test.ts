import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import test from 'node:test';
import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';

const webOrigin = 'https://letter-leap-preview.vercel.app';
const otherOrigin = 'https://unrelated.example';

test('hosted health check and two-player match work on the allowed origin', { timeout: 12_000 }, async () => {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const address = probe.address();
  assert.ok(address && typeof address !== 'string');
  const { port } = address;
  await new Promise<void>((resolve, reject) => probe.close(error => error ? reject(error) : resolve()));
  const endpoint = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [new URL('../server/rooms.ts', import.meta.url).pathname], {
    env: { ...process.env, PORT: String(port), ROOMS_HOST: '0.0.0.0', ROOMS_ALLOWED_ORIGINS: webOrigin },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const sockets: Socket[] = [];
  function connect(origin: string, transport: 'websocket' | 'polling') {
    const socket = io(endpoint, {
      path: '/preview-socket.io', transports: [transport], extraHeaders: { Origin: origin },
      autoConnect: false, reconnection: false, forceNew: true, timeout: 2_000,
    });
    sockets.push(socket);
    return socket;
  }
  const ack = (socket: Socket, event: string, value: unknown) => socket.timeout(2_000).emitWithAck(event, value);

  try {
    const listening = once(child.stdout, 'data', { signal: AbortSignal.timeout(5_000) });
    assert.match(String((await listening)[0]), /preview rooms listening/);
    const health = await fetch(endpoint + '/healthz', { headers: { Origin: webOrigin } });
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { ok: true });
    assert.equal(health.headers.get('access-control-allow-origin'), webOrigin);
    const blocked = connect(otherOrigin, 'websocket');
    const blockedResult = once(blocked, 'connect_error', { signal: AbortSignal.timeout(3_000) });
    blocked.connect();
    await blockedResult;
    const rejectedPoll = await fetch(endpoint + '/preview-socket.io/?EIO=4&transport=polling', { headers: { Origin: otherOrigin } });
    assert.equal(rejectedPoll.status, 403);

    const host = connect(webOrigin, 'websocket');
    const guest = connect(webOrigin, 'polling');
    await Promise.all([host, guest].map(socket => {
      const ready = once(socket, 'connect', { signal: AbortSignal.timeout(3_000) });
      socket.connect();
      return ready;
    }));
    const created = once(host, 'room:update', { signal: AbortSignal.timeout(3_000) });
    assert.deepEqual(await ack(host, 'room:create', 'Host'), { ok: true });
    const [{ code }] = await created;
    const joined = once(guest, 'room:update', { signal: AbortSignal.timeout(3_000) });
    assert.deepEqual(await ack(guest, 'room:join', { name: 'Guest', code }), { ok: true });
    await joined;
    const started = once(guest, 'room:update', { signal: AbortSignal.timeout(3_000) });
    assert.deepEqual(await ack(host, 'match:start', 'score'), { ok: true });
    await started;
    const passed = once(guest, 'room:update', { signal: AbortSignal.timeout(3_000) });
    assert.deepEqual(await ack(host, 'match:word', 'apple'), { ok: true });
    const [{ match }] = await passed;
    assert.equal(match.nextLetter, 'e');
    assert.equal(match.players[match.turn].name, 'Guest');
    assert.deepEqual(await ack(guest, 'match:word', 'earth'), { ok: true });
  } finally {
    sockets.forEach(socket => socket.disconnect());
    child.kill();
  }
});
