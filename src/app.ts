import path from 'node:path';
import { fileURLToPath } from 'node:url';
import connectPgSimple from 'connect-pg-simple';
import express, { type Express, type RequestHandler } from 'express';
import session from 'express-session';
import { env } from './config/env.js';
import { getPool, isDbConfigured } from './db/pool.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createDashboardRouter } from './routes/dashboard.routes.js';
import { createQuestsRouter } from './routes/quests.routes.js';
import { checkNeonAuthJwks } from './services/neonAuth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

export interface CreatedApp {
  app: Express;
  sessionMiddleware: RequestHandler;
}

export function createApp(): CreatedApp {
  const app = express();

  app.set('trust proxy', 1);
  app.set('views', path.join(ROOT_DIR, 'views'));
  app.set('view engine', 'ejs');

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  const PgSession = connectPgSimple(session);
  const store = isDbConfigured()
    ? new PgSession({
        pool: getPool(),
        tableName: 'user_sessions',
        createTableIfMissing: true,
      })
    : undefined;

  const sessionMiddleware = session({
    ...(store ? { store } : {}),
    name: 'tron.sid',
    secret: env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  });

  app.use(sessionMiddleware);

  // Static assets & Godot WASM chapters
  const publicDir = path.join(ROOT_DIR, 'public');
  app.use(express.static(publicDir));

  // Health probe for verifying Neon Postgres + Neon Auth connectivity
  app.get('/health', async (_req, res) => {
    if (!isDbConfigured()) {
      res.status(503).json({ status: 'degraded', db: 'unconfigured' });
      return;
    }
    await getPool().query('SELECT 1');
    const authStatus = await checkNeonAuthJwks();
    res.json({
      status: 'ok',
      db: 'connected',
      branch: env.NEON_BRANCH ?? null,
      neonAuth: authStatus,
    });
  });

  app.use(createAuthRouter());
  app.use(createDashboardRouter());
  app.use(createQuestsRouter());

  app.use(errorHandler);

  return { app, sessionMiddleware };
}
