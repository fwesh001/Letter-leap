import { ModeHeading, WordChain, WordEntry, WordPrompt } from './GameUI';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import type { Match, MatchFormat } from './game/multiplayer.ts';

interface Room {
  code: string;
  host: string;
  players: {id:string;name:string}[];
  match?: Match;
  now: number;
}
interface RoomView extends Room { receivedAt: number }
type Acknowledgment = { ok: true } | { ok: false; error: string };
const roomsOrigin = import.meta.env.VITE_ROOMS_ORIGIN?.trim();

const rejection: Record<string,string> = {
  'not-your-turn':'Wait for your turn.',
  'wrong-letter':'Start with the displayed letter.',
  'not-in-dictionary':'That word isn’t in the dictionary.',
  repeated:'That word is already in the chain.',
  'too-short':'Use at least two letters.',
  empty:'Type a word first.',
  expired:'That turn timed out.',
  finished:'This match has ended.',
};

export function MultiplayerGame() {
  const socketRef = useRef<Socket | undefined>(undefined);
  const hostedUnavailable = !roomsOrigin && !import.meta.env.DEV && !['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
  const [status, setStatus] = useState<'idle'|'connecting'|'online'|'offline'>('idle');
  const [room, setRoom] = useState<RoomView>();
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [format, setFormat] = useState<MatchFormat>('score');
  const [word, setWord] = useState('');
  const [clock, setClock] = useState(0);
  const wordRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => {
    socketRef.current?.removeAllListeners();
    socketRef.current?.io.removeAllListeners('reconnect_failed');
    socketRef.current?.disconnect();
  }, []);
  useEffect(()=>{
    if (room?.match?.status!=='playing') return;
    const refresh = () => setClock(Math.max(0,Math.ceil((room.match!.endsAt-room.now-(performance.now()-room.receivedAt))/1000)));
    refresh();
    const timer=window.setInterval(refresh,100);
    return ()=>window.clearInterval(timer);
  },[room]);

  function connect() {
    setStatus('connecting');
    setMessage('');
    if (socketRef.current) { socketRef.current.connect(); return; }
    const socket = io(roomsOrigin || undefined, {
      path: '/preview-socket.io', autoConnect: false, timeout: 8_000,
      reconnectionAttempts: roomsOrigin ? 16 : 0, reconnectionDelay: 1_500, reconnectionDelayMax: 5_000,
      reconnection: Boolean(roomsOrigin),
    });
    const unreachable = () => {
      setStatus('offline');
      setMessage('Couldn’t reach the room server. Try reconnecting.');
    };
    socket.on('connect',()=>{setStatus('online');setMessage('');});
    socket.on('connect_error', () => { if (!socket.active) unreachable(); });
    socket.io.on('reconnect_failed', unreachable);
    socket.on('disconnect',()=>{
      setPending(false);
      setRoom(undefined);
      setStatus(socket.active ? 'connecting' : 'offline');
      setMessage('Disconnected. Join again once connected.');
    });
    socket.on('room:update',(value:Room)=>{
      setRoom({...value,receivedAt:performance.now()});
    });
    socket.on('room:cleared',()=>{setRoom(undefined);setMessage('');setWord('');});
    socketRef.current=socket;
    socket.connect();
  }

  function send(event:string,payload:unknown,onSuccess?:()=>void) {
    const socket=socketRef.current;
    if(!socket?.connected || pending) return;
    setPending(true);
    setMessage('');
    socket.timeout(4000).emit(event,payload,(timeout:Error|null,result?:Acknowledgment)=>{
      setPending(false);
      if(timeout || !result) {setMessage('No answer from the room server. Check the room before retrying.');return;}
      if(!result.ok) {setMessage(rejection[result.error] ?? result.error);return;}
      onSuccess?.();
    });
  }

  function play(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send('match:word',word,()=>setWord(''));
  }

  const match=room?.match;
  const turn=match?.players[match.turn];
  const ownId=socketRef.current?.id;
  const yourTurn=match?.status==='playing' && turn?.id===ownId;
  const canStart=room?.host===ownId && !!room && match?.status!=='playing';
  useEffect(()=>{if(yourTurn) wordRef.current?.focus();},[yourTurn]);

  const playing = match?.status === 'playing';
  return (
    <section className={playing ? 'in-round' : 'game-setup'} aria-labelledby="multiplayer-title">
      <ModeHeading mode="multiplayer" playing={playing}>
        {playing && <strong className={clock <= 5 ? 'clock urgent' : 'clock'} role="timer" aria-label="Turn time left">{clock}s</strong>}
      </ModeHeading>
      {!room && status !== 'online' && (
        <>
          <p>Share a room code with friends. Play for the highest score or be the last player standing.</p>
          <dl className="mode-rules">
            <div><dt>Players</dt><dd>2–6</dd></div>
            <div><dt>Letters</dt><dd>2+</dd></div>
            <div><dt>Per turn</dt><dd>20s</dd></div>
          </dl>
          {hostedUnavailable ? (
            <p className="play-rule">Online rooms aren’t connected to this playtest yet. <a href="https://letter-leap.onrender.com/">Play online in the original game ↗</a></p>
          ) : (
            <button type="button" onClick={connect} disabled={status === 'connecting'}>
              {status === 'connecting' ? 'Connecting…' : status === 'offline' ? 'Reconnect' : 'Connect to Multiplayer'}
            </button>
          )}
          {status === 'connecting' && roomsOrigin && <p role="status">The room server may take about a minute to wake up.</p>}
        </>
      )}
      {!room && status === 'online' && (
        <div className="room-setup">
          <label htmlFor="room-name">Display name</label>
          <input id="room-name" placeholder="Your name" maxLength={24} autoComplete="off" value={name} onChange={e => setName(e.target.value)} />
          <button type="button" disabled={!name.trim() || pending} onClick={() => send('room:create', name)}>Create room</button>
          <div className="divider">or join a room</div>
          <label htmlFor="room-code">Room code</label>
          <input id="room-code" placeholder="8-character code" maxLength={8} autoComplete="off" autoCorrect="off" autoCapitalize="characters"
            spellCheck={false} value={code} onChange={e => setCode(e.target.value.toUpperCase())} />
          <button type="button" disabled={!name.trim() || !code.trim() || pending} onClick={() => send('room:join', {name, code})}>Join room</button>
        </div>
      )}
      {room && (
        <>
          {playing && (
            <>
              <div className="round-summary">
                <span>{match.format === 'score' ? 'Highest score · 3 rounds' : 'Last player standing'}</span>
                <span>{match.players.find(player => player.id === ownId)?.score} pts</span>
              </div>
              <div id="room-rule" role="status">
                <WordPrompt letter={match.nextLetter} minimum={2} turn={yourTurn ? 'Your turn' : (turn?.name ?? 'Other player') + '’s turn'} />
              </div>
              {yourTurn && <WordEntry letter={match.nextLetter} id="room-word" label="Multiplayer word" input={wordRef} value={word} setValue={setWord}
                onSubmit={play} waiting={pending || !word.trim()} describedBy="room-rule" />}
              {message && <p role="alert">{message}</p>}
              <WordChain words={match.words.map(item => item.word)} label="Shared word chain" solo={false} />
            </>
          )}
          {match?.status === 'finished' && <p className="result" role="status">
            {match.outcome === 'disconnect'
              ? 'Match ended because a player left.'
              : `${match.winners.length > 1 ? 'Tied winners' : 'Winner'}: ${match.players.filter(p => match.winners.includes(p.id)).map(p => p.name).join(', ')}.`}
          </p>}
          <p className="room-code">Room code <strong>{room.code}</strong></p>
          <ul className="roster" aria-label="Room players">{(match?.players ?? room.players).map(player =>
            <li key={player.id} aria-current={playing && player.id === turn?.id ? 'true' : undefined}>
              <span>{player.name}{player.id === ownId && ' (you)'}{player.id === room.host && ' · Host'}</span>
              {'active' in player && !player.active ? <strong>Out</strong> : 'score' in player && typeof player.score === 'number' && <strong>{player.score} pts</strong>}
            </li>
          )}</ul>
          {canStart && (
            <div className="room-setup">
              <label htmlFor="match-format">Match format</label>
              <select id="match-format" value={format} onChange={e => setFormat(e.target.value === 'elimination' ? 'elimination' : 'score')}>
                <option value="score">Highest score after 3 rounds</option>
                <option value="elimination">Last player standing</option>
              </select>
              <button type="button" disabled={room.players.length < 2 || pending} onClick={() => send('match:start', format)}>Start match</button>
              {room.players.length < 2 && <span>Waiting for another player.</span>}
            </div>
          )}
          {!canStart && !match && <p>Waiting for the host to start.</p>}
          <button type="button" className="back-button leave" onClick={() => socketRef.current?.emit('room:leave')}>Leave room</button>
        </>
      )}
      {!playing && message && <p role="alert">{message}</p>}
    </section>
  );
}
