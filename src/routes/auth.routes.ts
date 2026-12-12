import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import {
  createUser,
  findUserByEmail,
  findUserByIdentifier,
  findUserByNeonAuthId,
  findUserByUsername,
  linkNeonAuthUserId,
  type UserRecord,
} from '../db/repositories/userRepo.js';
import {
  isNeonAuthConfigured,
  neonAuthSignIn,
  neonAuthSignOut,
  neonAuthSignUp,
  resolveAuthOrigin,
} from '../services/neonAuth.js';

const RegisterSchema = z.object({
  user: z.string().trim().min(3).max(64),
  password: z.string().min(8).max(128),
  name: z.string().trim().min(2).max(255),
  email: z.string().trim().email().max(255),
  uni: z.string().trim().max(32).optional(),
});

const LoginSchema = z.object({
  user: z.string().trim().min(1).max(255),
  password: z.string().min(1).max(128),
});

async function deriveUniqueUsername(email: string): Promise<string> {
  const local = email.split('@')[0] ?? 'cadet';
  const base = local.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'cadet';
  const existing = await findUserByUsername(base);
  if (!existing) return base;
  return `${base.slice(0, 40)}-${crypto.randomUUID().slice(0, 6)}`;
}

function establishAppSession(
  req: Request,
  res: Response,
  next: NextFunction,
  account: UserRecord,
  neonAuth: { userId: string | null; cookies: string | null },
): void {
  req.session.regenerate((regenErr) => {
    if (regenErr) {
      next(regenErr);
      return;
    }
    req.session.userId = account.id;
    req.session.username = account.username;
    req.session.fullName = account.full_name;
    req.session.neonAuthUserId = neonAuth.userId;
    req.session.neonAuthCookies = neonAuth.cookies;
    req.session.save((saveErr) => {
      if (saveErr) {
        next(saveErr);
        return;
      }
      res.redirect('/dashboard');
    });
  });
}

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

  router.get('/logout', async (req, res, next) => {
    const cookieHeader = req.session.neonAuthCookies;
    if (cookieHeader && isNeonAuthConfigured()) {
      await neonAuthSignOut(cookieHeader, resolveAuthOrigin(req)).catch((err) => {
        console.warn('Neon Auth sign-out warning:', err);
      });
    }
    req.session.destroy((err) => {
      if (err) {
        next(err);
        return;
      }
      res.clearCookie('tron.sid');
      res.redirect('/login');
    });
  });

  router.post('/createUser', async (req, res) => {
    const parsed = RegisterSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).render('register', {
        error: 'Please fill all required fields with a valid email and a password of at least 8 characters.',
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

    let neonAuthUserId: string | null = null;
    if (isNeonAuthConfigured()) {
      const signUp = await neonAuthSignUp(
        { email: normalizedEmail, password, name },
        resolveAuthOrigin(req),
      );
      if (!signUp.ok) {
        const isConflict =
          signUp.status === 409 ||
          signUp.status === 422 ||
          signUp.code?.includes('ALREADY_EXISTS') === true;
        res.status(isConflict ? 409 : 400).render('register', {
          error: isConflict
            ? `Email "${normalizedEmail}" is already registered in Neon Auth. Try signing in instead.`
            : signUp.message,
        });
        return;
      }
      neonAuthUserId = signUp.user.id;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await createUser({
      neonAuthUserId,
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
        error: 'Enter both your username or email and password.',
        username: '',
      });
      return;
    }

    const { user, password } = parsed.data;
    const origin = resolveAuthOrigin(req);
    const account = await findUserByIdentifier(user);

    if (!account) {
      if (user.includes('@') && isNeonAuthConfigured()) {
        const signIn = await neonAuthSignIn({ email: user.toLowerCase(), password }, origin);
        if (signIn.ok) {
          let synced =
            (await findUserByNeonAuthId(signIn.user.id)) ??
            (await findUserByEmail(signIn.user.email));
          if (!synced) {
            const passwordHash = await bcrypt.hash(password, 10);
            const generatedUsername = await deriveUniqueUsername(signIn.user.email);
            synced = await createUser({
              neonAuthUserId: signIn.user.id,
              username: generatedUsername,
              passwordHash,
              fullName: signIn.user.name,
              email: signIn.user.email.toLowerCase(),
            });
          } else if (!synced.neon_auth_user_id) {
            await linkNeonAuthUserId(synced.id, signIn.user.id);
          }
          establishAppSession(req, res, next, synced, {
            userId: signIn.user.id,
            cookies: signIn.cookieHeader,
          });
          return;
        }
      }

      res.status(401).render('login', {
        error: 'Invalid username/email or password.',
        username: user,
      });
      return;
    }

    if (isNeonAuthConfigured()) {
      const signIn = await neonAuthSignIn({ email: account.email, password }, origin);
      if (signIn.ok) {
        if (account.neon_auth_user_id !== signIn.user.id) {
          await linkNeonAuthUserId(account.id, signIn.user.id);
        }
        establishAppSession(req, res, next, account, {
          userId: signIn.user.id,
          cookies: signIn.cookieHeader,
        });
        return;
      }

      if (!account.neon_auth_user_id) {
        const validLegacy = await bcrypt.compare(password, account.password_hash);
        if (!validLegacy) {
          res.status(401).render('login', {
            error: 'Invalid username/email or password.',
            username: user,
          });
          return;
        }

        const signUp = await neonAuthSignUp(
          { email: account.email, password, name: account.full_name },
          origin,
        );
        if (signUp.ok) {
          await linkNeonAuthUserId(account.id, signUp.user.id);
          let cookieHeader = signUp.cookieHeader;
          if (!cookieHeader) {
            const followUp = await neonAuthSignIn({ email: account.email, password }, origin);
            if (followUp.ok) {
              cookieHeader = followUp.cookieHeader;
            }
          }
          establishAppSession(req, res, next, account, {
            userId: signUp.user.id,
            cookies: cookieHeader,
          });
          return;
        }

        if (signUp.code === 'PASSWORD_TOO_SHORT') {
          console.warn(
            `Legacy user ${account.username} authenticated locally; password < 8 chars blocked Neon Auth sync.`,
          );
          establishAppSession(req, res, next, account, {
            userId: null,
            cookies: null,
          });
          return;
        }
      }

      res.status(401).render('login', {
        error:
          signIn.code === 'EMAIL_NOT_VERIFIED'
            ? signIn.message
            : 'Invalid username/email or password.',
        username: user,
      });
      return;
    }

    const valid = await bcrypt.compare(password, account.password_hash);
    if (!valid) {
      res.status(401).render('login', {
        error: 'Invalid username/email or password.',
        username: user,
      });
      return;
    }

    establishAppSession(req, res, next, account, {
      userId: account.neon_auth_user_id,
      cookies: null,
    });
  });

  return router;
}
