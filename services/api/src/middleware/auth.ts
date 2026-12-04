import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthedUser { id: string; role: string; }
declare global {
  namespace Express {
    interface Request { user?: AuthedUser; requestId?: string; }
  }
}

const SECRET = process.env.JWT_SECRET || 'dev-secret-not-for-production';

export function signToken(user: AuthedUser) {
  return jwt.sign(user, SECRET, { expiresIn: '8h' });
}

// Server-side authentication/authorization is mandatory: every protected route
// runs this before touching data, so a learner can never bypass checks by
// editing frontend state or calling the API directly (the domain-specific
// challenge this project must defend against).
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Missing bearer token' }, requestId: req.requestId });
  }
  try {
    const decoded = jwt.verify(header.slice(7), SECRET) as AuthedUser;
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ error: { code: 'INVALID_TOKEN', message: 'Token invalid or expired' }, requestId: req.requestId });
  }
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient role' }, requestId: req.requestId });
    }
    next();
  };
}
