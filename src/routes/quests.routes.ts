import { Router } from 'express';
import { z } from 'zod';
import { getManualSection, MANUAL_SECTIONS } from '../data/manual.js';
import { evaluateQuestSubmission, getQuestByNumber, QUESTS } from '../data/quests.js';
import { getUserProgress, upsertQuestCompletion } from '../db/repositories/progressRepo.js';
import { requireAuth } from '../middleware/auth.js';

const SubmitQuestSchema = z.object({
  answer: z.string().max(255),
  withinWindow: z.boolean().default(true),
});

export function createQuestsRouter(): Router {
  const router = Router();

  router.get('/manual', requireAuth, async (req, res) => {
    const progress = await getUserProgress(req.session.userId!);
    res.render('manual', { sections: MANUAL_SECTIONS, progress });
  });

  router.get('/book.html', requireAuth, (_req, res) => {
    res.redirect('/manual');
  });

  router.get(['/hints', '/Hints', '/Hints/index.html'], requireAuth, async (req, res) => {
    const rawTask = Number(req.query.task);
    const requestedTask = Number.isInteger(rawTask) && rawTask >= 1 && rawTask <= 8 ? rawTask : null;
    const progress = await getUserProgress(req.session.userId!);
    const maxUnlocked = Math.min(Math.max(progress.currentQuest, 1), QUESTS.length);
    const lockedTask = requestedTask && requestedTask > maxUnlocked ? requestedTask : null;
    const selectedTask = requestedTask ? Math.min(requestedTask, maxUnlocked) : null;
    res.render('hints', { quests: QUESTS, selectedTask, lockedTask, progress });
  });

  router.get('/Hints/assets/T:id.html', requireAuth, async (req, res) => {
    const taskNum = Number(req.params.id);
    const requestedTask = Number.isInteger(taskNum) && taskNum >= 1 && taskNum <= 8 ? taskNum : null;
    const progress = await getUserProgress(req.session.userId!);
    const maxUnlocked = Math.min(Math.max(progress.currentQuest, 1), QUESTS.length);
    const lockedTask = requestedTask && requestedTask > maxUnlocked ? requestedTask : null;
    const selectedTask = requestedTask ? Math.min(requestedTask, maxUnlocked) : null;
    res.render('hints', { quests: QUESTS, selectedTask, lockedTask, progress });
  });

  // Legacy route aliases so Godot Chapter exports (/quest, /quest4, /quest6, etc.) keep working seamlessly
  router.get('/quest', requireAuth, (_req, res) => res.redirect('/quest/1'));
  for (let i = 2; i <= 8; i += 1) {
    router.get(`/quest${i}`, requireAuth, (_req, res) => res.redirect(`/quest/${i}`));
  }

  router.get('/quest/:id', requireAuth, async (req, res) => {
    const questNum = Number(req.params.id);
    const quest = Number.isInteger(questNum) ? getQuestByNumber(questNum) : undefined;
    if (!quest) {
      res.status(404).redirect('/dashboard');
      return;
    }

    const progress = await getUserProgress(req.session.userId!);
    if (quest.num > progress.currentQuest) {
      res.redirect(`/dashboard?locked=${quest.num}`);
      return;
    }

    const manualSection = getManualSection(quest.manualSectionId) ?? null;
    res.render('quest-view', {
      quest,
      progress,
      manualSection,
      user: req.session.username ?? 'Cadet',
    });
  });

  router.post('/api/quests/:id/submit', requireAuth, async (req, res) => {
    const questNum = Number(req.params.id);
    const quest = Number.isInteger(questNum) ? getQuestByNumber(questNum) : undefined;
    if (!quest) {
      res.status(404).json({ accepted: false, message: 'Quest not found.' });
      return;
    }

    const parsed = SubmitQuestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ accepted: false, message: 'Invalid submission payload.' });
      return;
    }

    const currentProgress = await getUserProgress(req.session.userId!);
    if (quest.num > currentProgress.currentQuest) {
      res.status(403).json({
        accepted: false,
        message: `Locked: complete Quest ${currentProgress.currentQuest} first to unlock Quest ${quest.num}.`,
      });
      return;
    }

    const evaluation = evaluateQuestSubmission(quest, parsed.data.answer, parsed.data.withinWindow);
    if (!evaluation.accepted) {
      res.status(400).json({
        accepted: false,
        scoreDelta: 0,
        message: evaluation.message,
      });
      return;
    }

    const summary = await upsertQuestCompletion({
      userId: req.session.userId!,
      questNum: quest.num,
      score: evaluation.scoreDelta,
      withinWindow: parsed.data.withinWindow,
      submittedAnswer: parsed.data.answer.trim(),
    });

    res.json({
      accepted: true,
      scoreDelta: evaluation.scoreDelta,
      totalScore: summary.totalScore,
      currentQuest: summary.currentQuest,
      nextUrl: quest.nextUrl,
      message: evaluation.message,
    });
  });

  return router;
}
