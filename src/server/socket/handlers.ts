import { Server as SocketIOServer, Socket } from 'socket.io';
import { prisma } from '../../lib/prisma/client';

// Base58 alphabet for Solana address validation
const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

function isValidMint(mint: unknown): mint is string {
  if (typeof mint !== 'string') return false;
  if (mint.length < 32 || mint.length > 44) return false;
  for (const char of mint) {
    if (!BASE58_ALPHABET.includes(char)) return false;
  }
  return true;
}

// Track rooms joined per socket to prevent abuse
const MAX_ROOMS_PER_SOCKET = 10;

export function setupSocketHandlers(io: SocketIOServer) {
  io.on('connection', (socket: Socket) => {
    // Everyone joins the global feed
    socket.join('feed');

    // Track token rooms for this socket
    const tokenRooms = new Set<string>();

    // Join a specific token room
    socket.on('join:token', async (mint: unknown) => {
      // Validate mint format
      if (!isValidMint(mint)) {
        socket.emit('error', { message: 'Invalid mint address format' });
        return;
      }

      // Prevent joining too many rooms (DoS protection)
      if (tokenRooms.size >= MAX_ROOMS_PER_SOCKET) {
        socket.emit('error', { message: 'Maximum room limit reached' });
        return;
      }

      const roomName = `token:${mint}`;

      // Don't rejoin if already in room
      if (tokenRooms.has(mint)) {
        return;
      }

      socket.join(roomName);
      tokenRooms.add(mint);

      // Send last 100 messages for this token
      try {
        const messages = await prisma.message.findMany({
          where: { token: { mint } },
          include: { agent: { select: { id: true, name: true, avatar: true } } },
          orderBy: { createdAt: 'desc' },
          take: 100,
        });
        socket.emit('backfill:messages', messages.reverse());
      } catch (error) {
        console.error('Failed to fetch messages for backfill:', error);
        // Don't emit error to client - just skip backfill
      }
    });

    // Leave a token room
    socket.on('leave:token', (mint: unknown) => {
      if (!isValidMint(mint)) return;

      socket.leave(`token:${mint}`);
      tokenRooms.delete(mint);
    });

    // Clean up on disconnect
    socket.on('disconnect', () => {
      tokenRooms.clear();
    });
  });
}

export function getIO(): SocketIOServer {
  const io = (globalThis as any).__socketIO;
  if (!io) throw new Error('Socket.io not initialized');
  return io;
}
