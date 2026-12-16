import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';

type State = { status: 'checking' | 'offline' } | { status: 'ready'; roomCount: number };

export function RoomConnection() {
  const [state, setState] = useState<State>({ status: 'checking' });

  useEffect(() => {
    const socket = io({ autoConnect: false, timeout: 4000 });
    let replyDeadline: ReturnType<typeof setTimeout> | undefined;

    const clearDeadline = () => clearTimeout(replyDeadline);
    const offline = () => {
      clearDeadline();
      setState({ status: 'offline' });
    };

    function receiveRooms(rooms: unknown) {
      if (!Array.isArray(rooms)) {
        offline();
        return;
      }
      clearDeadline();
      setState({ status: 'ready', roomCount: rooms.length });
    }

    socket.on('publicRooms', receiveRooms);
    socket.on('publicRoomsUpdated', receiveRooms);
    socket.on('connect_error', offline);
    socket.on('disconnect', offline);
    socket.on('connect', () => {
      clearDeadline();
      setState({ status: 'checking' });
      replyDeadline = setTimeout(offline, 4000);
      socket.emit('getPublicRooms');
    });
    socket.connect();

    return () => {
      clearDeadline();
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, []);

  return (
    <section aria-labelledby="room-connection">
      <h2 id="room-connection">Multiplayer server</h2>
      <p role="status">
        {state.status === 'ready'
          ? `Connected. Public rooms available: ${state.roomCount}.`
          : state.status === 'checking'
            ? 'Checking the local room server…'
            : 'Room list unavailable. Make sure the original server is running on port 3000.'}
      </p>
    </section>
  );
}
