import type { NextFunction, Request, Response } from 'express';

/** Express query values can be arrays or parsed objects; routes only want strings. */
export function q(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

export function fail(res: Response, status: number, message: string) {
  res.status(status).json({ error: message });
}

/** Express 4 does not forward rejected promises, so wrap every async handler. */
export function asyncRoute(
  handler: (req: Request, res: Response) => Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };
}
