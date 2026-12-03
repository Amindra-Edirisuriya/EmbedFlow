import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';

/** Validates and replaces req.body with the parsed value. */
export const validateBody =
  <T>(schema: ZodType<T>) =>
  (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) return next(result.error);
    req.body = result.data;
    next();
  };
