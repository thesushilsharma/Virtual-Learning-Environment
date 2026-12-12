import { Router } from 'express';
import { QUESTS } from '../data/quests.js';
import { getUserProgress, resetUserProgress } from '../db/repositories/progressRepo.js';
import { requireAuth } from '../middleware/auth.js';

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

  router.post('/api/progress/reset', requireAuth, async (req, res) => {
    await resetUserProgress(req.session.userId!);
    res.json({ ok: true, currentQuest: 1, totalScore: 0 });
  });

  return router;
}
