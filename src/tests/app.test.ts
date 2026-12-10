import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../app.js';
import { closePool } from '../db/pool.js';
import { evaluateQuestSubmission, getQuestByNumber, QUESTS } from '../data/quests.js';

test('quests catalog defines 8 sequential quests', () => {
  assert.equal(QUESTS.length, 8);
  assert.equal(getQuestByNumber(1)?.expectedAnswer, '#2AW87676CV7348127');
  assert.equal(getQuestByNumber(2)?.hasTerminal, true);
  assert.equal(getQuestByNumber(9), undefined);
});

test('evaluateQuestSubmission validates Quest 1 flag and timing window', () => {
  const q1 = getQuestByNumber(1)!;
  const wrong = evaluateQuestSubmission(q1, 'wrong-flag', true);
  assert.equal(wrong.accepted, false);
  assert.equal(wrong.scoreDelta, 0);

  const onTime = evaluateQuestSubmission(q1, '#2AW87676CV7348127', true);
  assert.equal(onTime.accepted, true);
  assert.equal(onTime.scoreDelta, 10);

  const late = evaluateQuestSubmission(q1, '#2AW87676CV7348127', false);
  assert.equal(late.accepted, true);
  assert.equal(late.scoreDelta, 5);
});

test('Express 5 app protects dashboard, quests, and API routes', async () => {
  const { app } = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    const base = `http://127.0.0.1:${addr.port}`;

    const home = await fetch(`${base}/`);
    assert.equal(home.status, 200);
    const homeHtml = await home.text();
    assert.match(homeHtml, /Tron Virtual Learning Environment/);

    const dash = await fetch(`${base}/dashboard`, { redirect: 'manual' });
    assert.equal(dash.status, 302);
    assert.equal(dash.headers.get('location'), '/login');

    const quest = await fetch(`${base}/quest/1`, { redirect: 'manual' });
    assert.equal(quest.status, 302);
    assert.equal(quest.headers.get('location'), '/login');

    const api = await fetch(`${base}/api/quests/1/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer: '#2AW87676CV7348127', withinWindow: true }),
    });
    assert.equal(api.status, 401);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closePool();
  }
});
