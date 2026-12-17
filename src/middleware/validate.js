import { AppError } from '../utils/appError.js';

/**
 * Validates req.body, req.query, and/or req.params against Zod schemas.
 * Stores validated results in req.validated to remain compatible with Express 5 read-only req.query.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    req.validated = req.validated || {};

    for (const source of ['params', 'query', 'body']) {
      const schema = schemas[source];
      if (!schema) continue;

      const parsed = schema.safeParse(req[source]);
      if (!parsed.success) {
        const issues = parsed.error.issues.map((issue) => ({
          path: issue.path.join('.') || source,
          message: issue.message,
        }));
        throw new AppError('Request validation failed', 400, 'VALIDATION_ERROR', issues);
      }

      req.validated[source] = parsed.data;
      if (source === 'body') {
        req.body = parsed.data;
      }
    }

    next();
  };
}
