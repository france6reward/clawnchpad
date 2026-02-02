import { Server as SocketIOServer, Socket } from 'socket.io';
import { prisma } from '../../lib/prisma/client';

export function setupSocketHandlers(io: SocketIOServer) {
  io.on('connection', (socket: Socket) => {
    // Everyone joins the global feed
    socket.join('feed');

    // Join a specific token room
    socket.on('join:token', async (mint: string) => {
      socket.join(`token:${mint}`);

      // Send last 100 messages for this token
      const messages = await prisma.message.findMany({
        where: { token: { mint } },
        include: { agent: { select: { id: true, name: true, avatar: true } } },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      socket.emit('backfill:messages', messages.reverse());
    });

    // Leave a token room
    socket.on('leave:token', (mint: string) => {
      socket.leave(`token:${mint}`);
    });
  });
}

export function getIO(): SocketIOServer {
  const io = (globalThis as any).__socketIO;
  if (!io) throw new Error('Socket.io not initialized');
  return io;
}
