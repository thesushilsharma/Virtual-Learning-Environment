/* ==========================================================================
   Tron VLE — Embedded Terminal Client (xterm.js + socket.io on :4024)
   Reads OKLCH design tokens via tronUI.readTokenHex (no hardcoded hex).
   ========================================================================== */

(() => {
  'use strict';

  const host = document.getElementById('terminal');
  const statusEl = document.getElementById('terminal-status');
  if (!host || typeof Terminal === 'undefined') return;

  const readHex = (name, fallback) =>
    window.tronUI ? window.tronUI.readTokenHex(name, fallback) : fallback;

  const term = new Terminal({
    fontFamily: '"Cascadia Code", "Cascadia Mono", Consolas, monospace',
    cursorStyle: 'block',
    cursorBlink: true,
    fontSize: 14,
    rows: 18,
    theme: {
      background: readHex('--terminal-bg'),
      foreground: readHex('--terminal-fg'),
      cursor: readHex('--terminal-cursor'),
      selectionBackground: readHex('--terminal-selection'),
    },
  });

  term.open(host);
  term.writeln('Tron Lab Shell — initializing socket on :4024...');

  const setStatus = (state, label) => {
    if (!statusEl) return;
    statusEl.className = `badge badge--${state}`;
    statusEl.textContent = label;
  };

  if (typeof io === 'undefined') {
    setStatus('danger', 'Socket.IO missing');
    term.writeln('Socket.IO client failed to load.');
    return;
  }

  const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const socketUrl = `${wsProtocol}//${window.location.hostname}:4024`;
  const socket = io(socketUrl, {
    reconnectionAttempts: 4,
    timeout: 4000,
  });

  socket.on('connect', () => {
    setStatus('success', 'Connected (:4024)');
    term.writeln('Connected to Tron PTY shell.');
    term.write('\r\n');
  });

  socket.on('connect_error', () => {
    setStatus('warning', 'PTY Offline (:4024)');
  });

  socket.on('disconnect', () => {
    setStatus('danger', 'Disconnected');
  });

  socket.on('terminal.incomingData', (data) => {
    term.write(data);
  });

  term.onData((data) => {
    socket.emit('terminal.keystroke', data);
  });
})();
