import { Router } from 'express';
import { Avatar, Style } from '@dicebear/core';
import { get as getDiceBearStyle } from '@dicebear/styles';
import { QUESTS } from '../data/quests.js';
import { getUserProgress, resetUserProgress } from '../db/repositories/progressRepo.js';
import { requireAuth } from '../middleware/auth.js';

let botttsStylePromise: Promise<Style> | null = null;

async function getBotttsStyle(): Promise<Style> {
  if (!botttsStylePromise) {
    botttsStylePromise = getDiceBearStyle('bottts-neutral').then((def) => new Style(def));
  }
  return botttsStylePromise;
}

export function createDashboardRouter(): Router {
  const router = Router();

  router.get('/dashboard', requireAuth, async (req, res) => {
    const userId = req.session.userId!;
    const progress = await getUserProgress(userId);
    const rawLocked = Number(req.query.locked);
    const lockedQuest = Number.isInteger(rawLocked) && rawLocked >= 1 && rawLocked <= 8 ? rawLocked : null;
    res.render('dashboard', {
      user: req.session.username ?? 'Cadet',
      fullName: req.session.fullName ?? req.session.username ?? 'Cadet',
      progress,
      quests: QUESTS,
      lockedQuest,
    });
  });

  router.get('/api/avatar/:seed', requireAuth, async (req, res) => {
    const rawSeed = typeof req.params.seed === 'string' ? req.params.seed : 'Cadet';
    const seed = rawSeed.trim().slice(0, 64) || 'Cadet';
    const style = await getBotttsStyle();
    const svg = new Avatar(style, { seed, size: 128 }).toString();
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(svg);
  });

  router.post('/api/progress/reset', requireAuth, async (req, res) => {
    await resetUserProgress(req.session.userId!);
    res.json({ ok: true, currentQuest: 1, totalScore: 0 });
  });

  return router;
}
