import { Request, Response, NextFunction } from 'express';

// Consistent error envelope across the whole API. Never leaks stack traces,
// SQL, or credentials to the client — only a safe message and a request id
// an operator can correlate against structured logs.
export function errorHandler(err: any, req: Request, res: Response, _next: NextFunction) {
  req.log?.error({ err, requestId: req.requestId }, 'request failed');
  const status = err.status || 500;
  const code = err.code || 'INTERNAL_ERROR';
  const message = status < 500 ? err.message : 'An unexpected error occurred';
  res.status(status).json({ error: { code, message }, requestId: req.requestId });
}

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
