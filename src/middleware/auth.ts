import type { NextFunction, Request, Response } from 'express';
import { verifyNeonJwt } from '../services/neonAuth.js';
import { findUserByEmail } from '../db/repositories/userRepo.js';

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (req.session.userId && req.session.username) {
    next();
    return;
  }

  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    try {
      const token = authHeader.slice('Bearer '.length).trim();
      const payload = await verifyNeonJwt(token);
      const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : null;
      if (email) {
        const user = await findUserByEmail(email);
        if (user) {
          req.session.userId = user.id;
          req.session.username = user.username;
          req.session.fullName = user.full_name;
          next();
          return;
        }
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
