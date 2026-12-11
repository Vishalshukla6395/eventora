import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { pinoHttp } from 'pino-http';
import mongoose from 'mongoose';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { getAllowedWebOrigins } from './config/origins.js';
import { logger } from './utils/logger.js';
import { correlation, csrf, errorHandler } from './middleware/http.js';
import { authenticate } from './middleware/auth.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { eventRoutes } from './modules/events/event.routes.js';
import { ticketRoutes } from './modules/tickets/ticket.routes.js';
import { participantRoutes } from './modules/participants/participant.routes.js';
import { analyticsRoutes } from './modules/analytics/analytics.routes.js';
import { publicRoutes } from './modules/public-events/public.routes.js';
import { mediaRoutes, publicMediaRoutes } from './modules/media/media.routes.js';
import { organizationRoutes } from './modules/organizations/organization.routes.js';
import { openapi } from './openapi.js';
import { adminRoutes } from './modules/admin/admin.routes.js';
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);
  app.use(helmet(), cors({ origin: getAllowedWebOrigins(), credentials: true }), correlation);
  app.use(
    pinoHttp({
      logger,
      autoLogging: env.NODE_ENV !== 'test',
      serializers: {
        req: (req) => ({
          id: req.id,
          method: req.method,
          url: String(req.url)
            .replace(/\/tickets\/[a-f0-9]+/g, '/tickets/[redacted]')
            .split('?')[0],
        }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
    }),
  );
  app.use(express.json({ limit: '256kb' }), cookieParser());
  app.use(
    '/api',
    rateLimit({
      windowMs: 60000,
      limit: env.NODE_ENV === 'test' ? 10000 : 300,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: {
        error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again shortly.' },
      },
    }),
  );
  app.get('/api/v1/health', (_req, res) =>
    res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({
      data: { status: mongoose.connection.readyState === 1 ? 'ok' : 'database-unavailable' },
    }),
  );
  app.get('/api/v1/openapi.json', (_req, res) => res.json(openapi));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi));
  app.use('/api/v1', csrf);
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/public', publicRoutes);
  app.use('/api/v1/media/assets', publicMediaRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1', authenticate);
  app.use('/api/v1/organizations', organizationRoutes);
  app.use('/api/v1/events/:eventId/tickets', ticketRoutes);
  app.use('/api/v1/events/:eventId/participants', participantRoutes);
  app.use('/api/v1/events', eventRoutes);
  app.use('/api/v1', analyticsRoutes);
  app.use('/api/v1/media', mediaRoutes);
  app.use((_req, res) =>
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } }),
  );
  app.use(errorHandler);
  return app;
}
