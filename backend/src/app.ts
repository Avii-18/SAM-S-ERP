import express from 'express';
import { corsMiddleware } from './middleware/cors.ts';
import { apiRouter, oauthCallbackRouter } from './routes/index.ts';

export function createBackendApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);

  app.use(corsMiddleware);
  app.use(express.json({ limit: '25mb' }));

  app.use('/api', apiRouter);
  app.use(oauthCallbackRouter);

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = (err as { status?: number })?.status || 500;
    const message = err instanceof Error ? err.message : 'Internal server error';
    res.status(status).json({ error: message });
  });

  return app;
}
