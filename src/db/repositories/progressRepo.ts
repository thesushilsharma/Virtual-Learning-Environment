import { getPool } from '../pool.js';

export interface QuestProgressRow {
  quest_num: number;
  status: string;
  best_score: number;
  completed_in_window: boolean;
  submitted_answer: string | null;
  completed_at: Date | null;
}

export interface UserProgressSummary {
  totalScore: number;
  currentQuest: number;
  completedQuests: number[];
  byQuest: Record<number, QuestProgressRow>;
}

export async function getUserProgress(userId: number): Promise<UserProgressSummary> {
  const { rows } = await getPool().query<QuestProgressRow>(
    `SELECT quest_num, status, best_score, completed_in_window, submitted_answer, completed_at
     FROM quest_progress
     WHERE user_id = $1
     ORDER BY quest_num ASC`,
    [userId],
  );

  let totalScore = 0;
  let maxCompleted = 0;
  const completedQuests: number[] = [];
  const byQuest: Record<number, QuestProgressRow> = {};

  for (const row of rows) {
    byQuest[row.quest_num] = row;
    totalScore += row.best_score;
    if (row.status === 'completed') {
      completedQuests.push(row.quest_num);
      if (row.quest_num > maxCompleted) maxCompleted = row.quest_num;
    }
  }

  return {
    totalScore,
    currentQuest: Math.min(9, maxCompleted + 1),
    completedQuests,
    byQuest,
  };
}

export async function upsertQuestCompletion(params: {
  userId: number;
  questNum: number;
  score: number;
  withinWindow: boolean;
  submittedAnswer: string;
}): Promise<UserProgressSummary> {
  await getPool().query(
    `INSERT INTO quest_progress (user_id, quest_num, status, best_score, completed_in_window, submitted_answer, completed_at, updated_at)
     VALUES ($1, $2, 'completed', $3, $4, $5, NOW(), NOW())
     ON CONFLICT (user_id, quest_num)
     DO UPDATE SET
       status = 'completed',
       best_score = GREATEST(quest_progress.best_score, EXCLUDED.best_score),
       completed_in_window = quest_progress.completed_in_window OR EXCLUDED.completed_in_window,
       submitted_answer = EXCLUDED.submitted_answer,
       completed_at = COALESCE(quest_progress.completed_at, NOW()),
       updated_at = NOW()`,
    [params.userId, params.questNum, params.score, params.withinWindow, params.submittedAnswer],
  );

  return getUserProgress(params.userId);
}

export async function resetUserProgress(userId: number): Promise<void> {
  await getPool().query('DELETE FROM quest_progress WHERE user_id = $1', [userId]);
}
