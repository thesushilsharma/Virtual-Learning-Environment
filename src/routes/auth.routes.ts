import { Router } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { createUser, findUserByEmail, findUserByUsername } from '../db/repositories/userRepo.js';

const RegisterSchema = z.object({
  user: z.string().trim().min(3).max(64),
  password: z.string().min(6).max(128),
  name: z.string().trim().min(2).max(255),
  email: z.string().trim().email().max(255),
  uni: z.string().trim().max(32).optional(),
});

const LoginSchema = z.object({
  user: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(128),
});

export function createAuthRouter(): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.render('index');
  });

  router.get('/createUser', (_req, res) => {
    res.render('register', { error: null });
  });

  router.get('/login', (_req, res) => {
    res.render('login', { error: null, username: '' });
  });

  router.get('/thankyou-page', (_req, res) => {
    res.render('thankyou-page');
  });

  router.get('/logout', (req, res, next) => {
    req.session.destroy((err) => {
      if (err) {
        next(err);
        return;
      }
      res.redirect('/login');
    });
  });

  router.post('/createUser', async (req, res) => {
    const parsed = RegisterSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).render('register', {
        error: 'Please fill all required fields with a valid email and a password of at least 6 characters.',
      });
      return;
    }

    const { user, password, name, email, uni } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    const [existingUser, existingEmail] = await Promise.all([
      findUserByUsername(user),
      findUserByEmail(normalizedEmail),
    ]);

    if (existingUser) {
      res.status(409).render('register', {
        error: `Username "${user}" is already registered. Try signing in instead.`,
      });
      return;
    }

    if (existingEmail) {
      res.status(409).render('register', {
        error: `Email "${normalizedEmail}" is already registered.`,
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await createUser({
      username: user,
      passwordHash,
      fullName: name,
      email: normalizedEmail,
      universityCode: uni ?? null,
    });

    res.redirect('/thankyou-page');
  });

  router.post('/login', async (req, res, next) => {
    const parsed = LoginSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).render('login', {
        error: 'Enter both your username and password.',
        username: '',
      });
      return;
    }

    const { user, password } = parsed.data;
    const account = await findUserByUsername(user);
    if (!account) {
      res.status(401).render('login', {
        error: 'Invalid username or password.',
        username: user,
      });
      return;
    }

    const valid = await bcrypt.compare(password, account.password_hash);
    if (!valid) {
      res.status(401).render('login', {
        error: 'Invalid username or password.',
        username: user,
      });
      return;
    }

    req.session.regenerate((regenErr) => {
      if (regenErr) {
        next(regenErr);
        return;
      }
      req.session.userId = account.id;
      req.session.username = account.username;
      req.session.fullName = account.full_name;
      req.session.save((saveErr) => {
        if (saveErr) {
          next(saveErr);
          return;
        }
        res.redirect('/dashboard');
      });
    });
  });

  return router;
}
