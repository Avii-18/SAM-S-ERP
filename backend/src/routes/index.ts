import express from 'express';
import { ensureDatabaseReady } from '../config/database.ts';
import { authRouter, oauthCallbackRouter } from './authRoutes.ts';
import { erpRbacRouter, superAdminRouter } from './superAdminRoutes.ts';
import { adminRouter } from './adminRoutes.ts';
import { erpRouter } from './erpRoutes.ts';
import { bimRouter } from '../modules/office-management/bimRoutes.ts';
import { projectHubRouter } from '../modules/office-management/projectHubRoutes.ts';
import { mapsRouter } from '../modules/site-management/mapsRoutes.ts';
import { aiRouter } from '../modules/ai-tools/aiRoutes.ts';
import { importRouter } from './importRoutes.ts';
import { crmRouter } from '../modules/crm/crmRoutes.ts';

export const apiRouter = express.Router();

apiRouter.get('/health', async (_req, res) => {
  try {
    await ensureDatabaseReady();
    res.json({
      ok: true,
      service: 'sams-construction-erp-backend',
      timestamp: new Date().toISOString(),
    });
  } catch (err: unknown) {
    res.status(503).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Service initializing',
    });
  }
});

// Ensure Cloud SQL PostgreSQL schema/seed readiness for API requests
apiRouter.use(async (_req, _res, next) => {
  try {
    await ensureDatabaseReady();
    next();
  } catch (err) {
    next(err);
  }
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/admin', adminRouter);
apiRouter.use('/super-admin', superAdminRouter);
apiRouter.use('/erp', erpRbacRouter);
apiRouter.use('/erp', erpRouter);
apiRouter.use('/bim', bimRouter);
apiRouter.use('/projects', projectHubRouter);
apiRouter.use('/maps', mapsRouter);
apiRouter.use('/ai', aiRouter);
apiRouter.use('/imports', importRouter);
apiRouter.use('/crm', crmRouter);

export { oauthCallbackRouter };
