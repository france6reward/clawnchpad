import { createServer, IncomingMessage, ServerResponse } from 'http';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { Server as SocketIOServer } from 'socket.io';
import { setupSocketHandlers } from './socket/handlers';

const hostname = '0.0.0.0';
const port = parseInt(process.env.PORT || '3000', 10);

let nextReady = false;
let handleRequest: (req: IncomingMessage, res: ServerResponse) => void;

const httpServer = createServer((req, res) => {
  if (req.url === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok');
    return;
  }

  if (nextReady && handleRequest) {
    handleRequest(req, res);
    return;
  }

  res.writeHead(503, { 'Content-Type': 'text/plain' });
  res.end('Service starting...');
});

httpServer.listen(port, hostname, () => {
  console.log(`> HTTP server listening on http://${hostname}:${port} (healthcheck ready)`);
  initialize();
});

async function initialize(): Promise<void> {
  try {
    await runPrismaDbPush();

    console.log('> Preparing Next.js...');

    // Read the pre-baked config from the standalone build output.
    // Must set __NEXT_PRIVATE_STANDALONE_CONFIG before requiring 'next'
    // so Next.js uses it instead of trying to load webpack (not in standalone).
    const serverFilesPath = path.join(process.cwd(), '.next', 'required-server-files.json');
    const { config: nextConfig } = JSON.parse(fs.readFileSync(serverFilesPath, 'utf8'));
    process.env.__NEXT_PRIVATE_STANDALONE_CONFIG = JSON.stringify(nextConfig);

    // Dynamic require — must happen AFTER env var is set
    const next = require('next');
    const app = next({ dev: false, hostname, port });
    const handle = app.getRequestHandler();
    await app.prepare();
    console.log('> Next.js ready');

    // Configure CORS - in production, set ALLOWED_ORIGINS to your domain(s)
    // Example: ALLOWED_ORIGINS=https://clawnchpad.com,https://www.clawnchpad.com
    const allowedOrigins = process.env.ALLOWED_ORIGINS
      ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
      : (process.env.NODE_ENV === 'production' ? [] : ['*']);

    const io = new SocketIOServer(httpServer, {
      cors: {
        origin: allowedOrigins.includes('*') ? '*' : allowedOrigins,
        methods: ['GET', 'POST'],
      },
      path: '/socket.io',
      // Limit connections per IP
      connectionStateRecovery: {
        maxDisconnectionDuration: 2 * 60 * 1000, // 2 minutes
      },
    });

    (globalThis as any).__socketIO = io;
    setupSocketHandlers(io);

    handleRequest = (req, res) => handle(req, res);
    nextReady = true;

    console.log(`> Clawnchpad fully ready on http://${hostname}:${port}`);
  } catch (err) {
    console.error('Fatal initialization error:', err);
    process.exit(1);
  }
}

function runPrismaDbPush(): Promise<void> {
  return new Promise((resolve, reject) => {
    const prismaCli = path.join(
      process.cwd(), 'prisma_cli', 'node_modules', 'prisma', 'build', 'index.js'
    );

    console.log('> Running prisma db push...');

    const child = spawn('node', [prismaCli, 'db', 'push', '--accept-data-loss'], {
      stdio: 'inherit',
      env: { ...process.env },
    });

    child.on('close', (code) => {
      if (code === 0) {
        console.log('> Prisma db push completed successfully');
        resolve();
      } else {
        reject(new Error(`prisma db push exited with code ${code}`));
      }
    });

    child.on('error', (err) => {
      reject(new Error(`Failed to spawn prisma db push: ${err.message}`));
    });
  });
}
