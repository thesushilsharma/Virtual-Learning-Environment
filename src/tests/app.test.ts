import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../app.js';
import { closePool } from '../db/pool.js';
import { getManualSection, MANUAL_SECTIONS } from '../data/manual.js';
import { evaluateQuestSubmission, getQuestByNumber, QUESTS } from '../data/quests.js';

void test('quests catalog defines 8 sequential quests and structured hints', () => {
  assert.equal(QUESTS.length, 8);
  assert.ok(MANUAL_SECTIONS.length >= 9);
  const q1 = getQuestByNumber(1);
  assert.equal(q1?.expectedAnswer, 'A');
  assert.equal(q1?.choices?.length, 4);
  assert.ok(q1 && getManualSection(q1.manualSectionId));
  assert.ok(q1 && q1.hint.steps.length >= 2);
  assert.equal(getQuestByNumber(2)?.hasTerminal, true);
  assert.equal(getQuestByNumber(9), undefined);
});

void test('evaluateQuestSubmission validates Quest 1 questionnaire choice and timing window', () => {
  const q1 = getQuestByNumber(1)!;
  const wrong = evaluateQuestSubmission(q1, 'B', true);
  assert.equal(wrong.accepted, false);
  assert.equal(wrong.scoreDelta, 0);

  const onTime = evaluateQuestSubmission(q1, 'A', true);
  assert.equal(onTime.accepted, true);
  assert.equal(onTime.scoreDelta, 10);

  const late = evaluateQuestSubmission(q1, 'A', false);
  assert.equal(late.accepted, true);
  assert.equal(late.scoreDelta, 5);
});

void test('Express 5 app protects dashboard, quests, hints, and API routes', async () => {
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

    const hintLegacy = await fetch(`${base}/Hints/assets/T2.html`, { redirect: 'manual' });
    assert.equal(hintLegacy.status, 302);
    assert.equal(hintLegacy.headers.get('location'), '/login');

    const manual = await fetch(`${base}/manual`, { redirect: 'manual' });
    assert.equal(manual.status, 302);
    assert.equal(manual.headers.get('location'), '/login');

    const legacyBook = await fetch(`${base}/book.html`, { redirect: 'manual' });
    assert.equal(legacyBook.status, 302);
    assert.equal(legacyBook.headers.get('location'), '/login');

    const api = await fetch(`${base}/api/quests/1/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer: 'A', withinWindow: true }),
    });
    assert.equal(api.status, 401);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closePool();
  }
});
