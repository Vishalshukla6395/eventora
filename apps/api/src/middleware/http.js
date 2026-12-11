import { randomUUID, timingSafeEqual } from 'node:crypto';
import { z, ZodError } from 'zod';
import mongoose from 'mongoose';
import { MulterError } from 'multer';
import { AppError } from '../errors/app-error.js';
import { getAllowedWebOrigins } from '../config/origins.js';
import { logger } from '../utils/logger.js';
export function validate(schema, value) {
  return schema.parse(value);
}
export const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid resource ID');
export function param(req, key) {
  return objectId.parse(req.params[key]);
}
export function correlation(_req, res, next) {
  res.locals.requestId = randomUUID();
  res.setHeader('X-Request-Id', res.locals.requestId);
  next();
}
export function csrf(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (!getAllowedWebOrigins().includes(origin))
    throw new AppError(403, 'ORIGIN_REJECTED', 'Request origin is not allowed');
  const cookie = req.cookies?.eventora_csrf;
  const header = req.get('x-csrf-token');
  if (
    typeof cookie !== 'string' ||
    !header ||
    !/^[a-f0-9]{48}$/.test(cookie) ||
    !/^[a-f0-9]{48}$/.test(header) ||
    !timingSafeEqual(Buffer.from(cookie), Buffer.from(header))
  )
    throw new AppError(403, 'CSRF_REJECTED', 'Refresh the page and try again');
  next();
}
export function errorHandler(error, _req, res, _next) {
  if (res.headersSent) {
    res.end();
    return;
  }
  if (error instanceof MulterError)
    return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 422).json({
      error: {
        code: error.code,
        message:
          error.code === 'LIMIT_FILE_SIZE'
            ? 'Choose a file under 5 MB'
            : 'Choose one supported file',
        requestId: res.locals.requestId,
      },
    });
  if (error?.type === 'entity.too.large')
    return res.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request body is too large',
        requestId: res.locals.requestId,
      },
    });
  if (error instanceof ZodError)
    return res.status(422).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Check the highlighted fields',
        details: error.flatten(),
        issues: error.issues,
        requestId: res.locals.requestId,
      },
    });
  if (error instanceof AppError)
    return res.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
        requestId: res.locals.requestId,
      },
    });
  if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000)
    return res.status(409).json({
      error: {
        code: 'ALREADY_EXISTS',
        message: 'This record already exists',
        requestId: res.locals.requestId,
      },
    });
  if (error instanceof SyntaxError)
    return res
      .status(400)
      .json({ error: { code: 'INVALID_JSON', message: 'Invalid request body' } });
  logger.error({ err: error, requestId: res.locals.requestId }, 'Request failed');
  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong. Please try again.',
      requestId: res.locals.requestId,
    },
  });
}
export const paginationSchema = z
  .object({
    page: z.coerce.number().int().min(1).max(100000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(12),
    search: z.string().max(150).default(''),
  })
  .strict();
export function pageResult(items, total, page, pageSize) {
  return {
    items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
      hasNext: page * pageSize < total,
      hasPrevious: page > 1,
    },
  };
}
export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
