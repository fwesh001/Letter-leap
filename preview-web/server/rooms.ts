import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Server } from 'socket.io';
import { createDictionary } from '../src/game/word-rules.ts';
import { endOnDisconnect, expireTurn, startMatch, submitMatch } from '../src/game/multiplayer.ts';
import type { Match, MatchFormat } from '../src/game/multiplayer.ts';

const dictionary = createDictionary(readFileSync(new URL('../../frontend/data/words.txt', import.meta.url), 'utf8'));
const host = process.env.ROOMS_HOST || '127.0.0.1';
const port = Number(process.env.PORT ?? 3001);
const origins = (process.env.ROOMS_ALLOWED_ORIGINS ?? '').split(',').map(origin => origin.trim()).filter(Boolean);
if (!Number.isSafeInteger(port) || port < 1 || port > 65_535) throw new Error('PORT must be a valid TCP port.');
if (host !== '127.0.0.1' && !origins.length) throw new Error('Hosted rooms need ROOMS_ALLOWED_ORIGINS.');
for (const origin of origins) {
  const parsed = new URL(origin);
  if (parsed.origin !== origin || !['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('ROOMS_ALLOWED_ORIGINS must contain exact HTTP(S) origins, without paths or trailing slashes.');
  }
}

const originAllowed = (origin: string | undefined) => !!origin && origins.includes(origin);
const server = createServer((request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method === 'GET' && request.url === '/healthz') {
    const origin = request.headers.origin;
    if (originAllowed(origin) && origin) {
      response.setHeader('Access-Control-Allow-Origin', origin);
      response.setHeader('Vary', 'Origin');
    }
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end('{"ok":true}');
    return;
  }
  response.writeHead(404).end();
});
const io = new Server(server, {
  path: '/preview-socket.io',
  maxHttpBufferSize: 4096,
  serveClient: false,
  ...(origins.length ? {
    cors: { origin: origins },
    // CORS handles polling; the handshake check also covers direct WebSockets.
    allowRequest: (request, done) => done(null, originAllowed(request.headers.origin)),
  } : {}),
});
const rooms = new Map<string, Room>();
const membership = new Map<string, string>();

interface Room {
  code: string;
  host: string;
  players: { id: string; name: string }[];
  match?: Match;
  timer?: ReturnType<typeof setTimeout>;
}

function roomPayload(room: Room) {
  const match = room.match;
  return {
    code:room.code, host:room.host, players:room.players,
    match:match && {...match, words:match.words.slice(-20)},
    now:Date.now(),
  };
}
function sendRoom(room: Room) { io.to(room.code).emit('room:update', roomPayload(room)); }
function schedule(room: Room) {
  clearTimeout(room.timer);
  if (room.match?.status !== 'playing') return;
  room.timer = setTimeout(() => {
    if (!room.match) return;
    room.match = expireTurn(room.match,Date.now());
    sendRoom(room);
    schedule(room);
  },Math.max(1,room.match.endsAt-Date.now()));
}
function findRoom(id: string) { return rooms.get(membership.get(id) ?? ''); }
function readName(value: unknown) { return typeof value==='string'?value.trim().slice(0,24):''; }

io.on('connection',socket=>{
  const lastInput = new Map<string, number>();
  const allowed = (action: string) => {
    const now = Date.now();
    if (now - (lastInput.get(action) ?? 0) < 150) return false;
    lastInput.set(action, now);
    return true;
  };
  const respond = (reply:unknown, error?:string) => {
    if (typeof reply==='function') reply(error?{ok:false,error}:{ok:true});
  };
  const attach = (room:Room,name:string) => {
    room.players.push({id:socket.id,name});
    membership.set(socket.id,room.code);
    void socket.join(room.code);
    sendRoom(room);
  };
  socket.on('room:create',(payload:unknown,reply:unknown)=>{
    if (!allowed('room:create')) return respond(reply,'Please wait a moment.');
    if (findRoom(socket.id)) return respond(reply,'Leave your current room first.');
    if (rooms.size>=100) return respond(reply,'The preview is full.');
    const name=readName(payload);
    if(!name) return respond(reply,'Enter a display name.');
    let code:string;
    do {code=randomBytes(4).toString('hex').toUpperCase();} while(rooms.has(code));
    const room:Room={code,host:socket.id,players:[]};
    rooms.set(code,room);
    attach(room,name);
    respond(reply);
  });
  socket.on('room:join',(raw:unknown,reply:unknown)=>{
    if (!allowed('room:join')) return respond(reply,'Please wait a moment.');
    if (findRoom(socket.id)) return respond(reply,'Leave your current room first.');
    if (!raw || typeof raw!=='object' || !('code' in raw) || !('name' in raw) || typeof raw.code!=='string')
      return respond(reply,'Enter a room code and display name.');
    const name=readName(raw.name);
    if(!name) return respond(reply,'Enter a display name.');
    const room=rooms.get(raw.code.trim().toUpperCase());
    if(!room || room.match?.status==='playing') return respond(reply,'That room is unavailable.');
    if(room.players.length>=6) return respond(reply,'That room is full.');
    attach(room,name);
    respond(reply);
  });
  socket.on('match:start',(raw:unknown,reply:unknown)=>{
    if (!allowed('match:start')) return respond(reply,'Please wait a moment.');
    const room=findRoom(socket.id);
    if(!room || room.host!==socket.id) return respond(reply,'Only the host can start.');
    if(room.players.length<2 || room.match?.status==='playing') return respond(reply,'A new match needs at least two players.');
    if(raw!=='score' && raw!=='elimination') return respond(reply,'Pick a match format.');
    room.match=startMatch(room.players,raw satisfies MatchFormat,3,Date.now());
    sendRoom(room);
    schedule(room);
    respond(reply);
  });
  socket.on('match:word',(raw:unknown,reply:unknown)=>{
    if (!allowed('match:word')) return respond(reply,'Please wait a moment.');
    const room=findRoom(socket.id);
    if(!room?.match || typeof raw!=='string' || raw.length>64) return respond(reply,'Enter a valid word in an active room.');
    const step=submitMatch(room.match,socket.id,raw,dictionary,Date.now());
    if (step.match!==room.match) {
      room.match=step.match;
      sendRoom(room);
      schedule(room);
    }
    if(!step.result.accepted) return respond(reply,step.result.reason);
    respond(reply);
  });
  const leave=()=>{
    const room=findRoom(socket.id);
    if(!room) return;
    membership.delete(socket.id);
    void socket.leave(room.code);
    room.players=room.players.filter(p=>p.id!==socket.id);
    if(room.players.length===0) {
      clearTimeout(room.timer);
      rooms.delete(room.code);
      return;
    }
    if(socket.id===room.host) room.host=room.players[0]!.id;
    if(room.match) room.match=endOnDisconnect(room.match);
    sendRoom(room);
    schedule(room);
  };
  socket.on('room:leave',()=>{leave();socket.emit('room:cleared');});
  socket.on('disconnect',leave);
});
server.listen(port, host, () => console.log(`Letter-Leap preview rooms listening on ${host}:${port}`));
