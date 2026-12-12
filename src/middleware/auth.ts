import type { NextFunction, Request, Response } from 'express';
import { QUESTS } from '../data/quests.js';
import { verifyNeonJwt } from '../services/neonAuth.js';
import { findUserByEmail, findUserByNeonAuthId } from '../db/repositories/userRepo.js';

function attachNavLocals(req: Request, res: Response): void {
  res.locals.navUser = req.session.username ?? 'Cadet';
  res.locals.navFullName = req.session.fullName ?? req.session.username ?? 'Cadet';
  res.locals.navQuests = QUESTS;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (req.session.userId && req.session.username) {
    attachNavLocals(req, res);
    next();
    return;
  }

  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    try {
      const token = authHeader.slice('Bearer '.length).trim();
      const payload = await verifyNeonJwt(token);
      const sub = typeof payload.sub === 'string' ? payload.sub : null;
      const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : null;
      const user =
        (sub ? await findUserByNeonAuthId(sub) : null) ??
        (email ? await findUserByEmail(email) : null);
      if (user) {
        req.session.userId = user.id;
        req.session.username = user.username;
        req.session.fullName = user.full_name;
        req.session.neonAuthUserId = user.neon_auth_user_id ?? sub;
        attachNavLocals(req, res);
        next();
        return;
      }
    } catch {
      res.status(401).json({ error: 'Invalid Bearer token' });
      return;
    }
  }

  if (req.path.startsWith('/api/')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  res.redirect('/login');
}
