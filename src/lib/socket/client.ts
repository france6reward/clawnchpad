import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    const url = process.env.NEXT_PUBLIC_SOCKET_URL || '';
    socket = io(url, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
    });
  }
  return socket;
}
