import type { IncomingMessage, Server as HttpServer, ServerResponse } from 'node:http';
import os from 'node:os';
import type { Request, RequestHandler } from 'express';
import pty from 'node-pty';
import { Server as SocketIOServer } from 'socket.io';

export function attachPtyBridge(httpServer: HttpServer, sessionMiddleware: RequestHandler): SocketIOServer {
  const io = new SocketIOServer(httpServer);
  const shell = os.platform() === 'win32' ? 'pwsh.exe' : 'bash';

  io.engine.use(sessionMiddleware);
  io.engine.use((req: IncomingMessage, res: ServerResponse, next: (err?: Error) => void) => {
    const expressReq = req as Request;
    if (!expressReq.session?.userId || !expressReq.session?.username) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unauthorized terminal session' }));
      return;
    }
    next();
  });

  io.use((socket, next) => {
    const req = socket.request as Request;
    if (!req.session?.userId || !req.session?.username) {
      next(new Error('Unauthorized terminal session'));
      return;
    }
    next();
  });

  io.on('connection', (socket) => {
    const req = socket.request as Request;
    console.log(`Terminal connected for ${req.session.username} (${socket.id})`);

    const ptyProcess = pty.spawn(shell, [], {
      name: 'xterm-256color',
      cols: 80,
      rows: 18,
      cwd: process.env.HOME || process.env.USERPROFILE || process.cwd(),
      env: process.env as Record<string, string>,
    });

    ptyProcess.onData((data) => {
      socket.emit('terminal.incomingData', data);
    });

    socket.on('terminal.keystroke', (data: unknown) => {
      if (typeof data === 'string') {
        ptyProcess.write(data);
      }
    });

    socket.on('terminal.resize', (dims: unknown) => {
      if (
        typeof dims === 'object' &&
        dims !== null &&
        'cols' in dims &&
        'rows' in dims &&
        typeof dims.cols === 'number' &&
        typeof dims.rows === 'number'
      ) {
        const cols = Math.max(20, Math.min(240, Math.floor(dims.cols)));
        const rows = Math.max(8, Math.min(80, Math.floor(dims.rows)));
        ptyProcess.resize(cols, rows);
      }
    });

    socket.on('disconnect', () => {
      try {
        ptyProcess.kill();
      } catch {
        // PTY already exited
      }
    });
  });

  return io;
}
