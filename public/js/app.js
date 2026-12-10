/* ==========================================================================
   Tron VLE — Embedded Terminal Client (xterm.js + same-origin authenticated socket.io)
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
  term.writeln('Tron Lab Shell — authenticating session...');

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

  const socket = io({
    reconnectionAttempts: 4,
    timeout: 4000,
  });

  const syncTerminalSize = () => {
    const width = host.clientWidth;
    if (!width) return;
    const cols = Math.max(40, Math.min(160, Math.floor((width - 16) / 8.5)));
    const rows = 18;
    if (term.cols !== cols || term.rows !== rows) {
      term.resize(cols, rows);
    }
    if (socket.connected) {
      socket.emit('terminal.resize', { cols, rows });
    }
  };

  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(() => syncTerminalSize());
    observer.observe(host);
  }

  socket.on('connect', () => {
    setStatus('success', 'Authenticated');
    term.writeln('Connected to Tron PTY shell.');
    term.write('\r\n');
    syncTerminalSize();
  });

  socket.on('connect_error', (err) => {
    setStatus('danger', err?.message || 'Auth Required');
    term.writeln(`Connection refused: ${err?.message || 'sign in first'}`);
  });

  socket.on('disconnect', () => {
    setStatus('warning', 'Disconnected');
  });

  socket.on('terminal.incomingData', (data) => {
    term.write(data);
  });

  term.onData((data) => {
    socket.emit('terminal.keystroke', data);
  });
})();
