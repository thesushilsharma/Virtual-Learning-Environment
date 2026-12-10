const express = require('express');
const http = require('http');
const pty = require('node-pty');
const os = require('os');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const shell = os.platform() === 'win32' ? 'pwsh.exe' : 'bash';

const io = require('socket.io')(server, {
  cors: { origin: '*' },
});

io.on('connection', (socket) => {
  console.log('Client connected to terminal socket:', socket.id);

  const ptyProcess = pty.spawn(shell, [], {
    name: 'xterm-256color',
    cols: 80,
    rows: 24,
    cwd: process.env.HOME || process.env.USERPROFILE || process.cwd(),
    env: process.env,
  });

  ptyProcess.on('data', (data) => {
    socket.emit('terminal.incomingData', data);
  });

  socket.on('terminal.keystroke', (data) => {
    ptyProcess.write(data);
  });

  socket.on('disconnect', () => {
    console.log('Disconnected terminal socket:', socket.id);
    try {
      ptyProcess.kill();
    } catch (_) {
      // Process already exited
    }
  });
});

const port = process.env.PORT_TERMINAL || process.env.Port || 4024;
server.listen(port, () => {
  console.log(`Terminal server listening on : ${port}`);
});
