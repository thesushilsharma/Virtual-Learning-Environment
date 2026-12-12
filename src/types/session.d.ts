import 'express-session';

declare module 'express-session' {
  interface SessionData {
    userId?: number;
    username?: string;
    fullName?: string;
    neonAuthUserId?: string | null;
    neonAuthCookies?: string | null;
  }
}
