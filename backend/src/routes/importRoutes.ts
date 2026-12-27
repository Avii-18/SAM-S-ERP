import express from 'express';
import multer from 'multer';
import { requireAuth } from '../middleware/authMiddleware.ts';
import { requireImportPermission } from '../middleware/importPermissionMiddleware.ts';
import { MAX_IMPORT_FILE_SIZE_BYTES } from '../services/fileParserService.ts';
import {
  downloadImportErrorReport,
  downloadImportTemplate,
  downloadOriginalImportFile,
  executeImportFile,
  getDashboardSummaryEndpoint,
  getImportConfigs,
  getImportHistory,
  getImportJobDetails,
  getSynchronizedErpState,
  previewImportFile,
  syncPmoExcelToDb,
} from '../controllers/importController.ts';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMPORT_FILE_SIZE_BYTES,
    files: 1,
  },
});

export const importRouter = express.Router();

importRouter.get('/config', requireAuth, getImportConfigs);
importRouter.get('/template/:entityKey', requireAuth, downloadImportTemplate);
importRouter.post(
  '/preview',
  requireAuth,
  upload.single('file'),
  requireImportPermission('preview'),
  previewImportFile
);
importRouter.post(
  '/execute',
  requireAuth,
  upload.single('file'),
  requireImportPermission('execute'),
  executeImportFile
);
importRouter.post('/pmo-sync', requireAuth, syncPmoExcelToDb);
importRouter.get('/history', requireImportPermission('history'), getImportHistory);
importRouter.get('/history/:jobId', requireImportPermission('history'), getImportJobDetails);
importRouter.get(
  '/history/:jobId/errors',
  requireImportPermission('history'),
  downloadImportErrorReport
);
importRouter.get(
  '/history/:jobId/file',
  requireImportPermission('history'),
  downloadOriginalImportFile
);
importRouter.get('/erp-data', requireAuth, getSynchronizedErpState);
importRouter.get('/dashboard-summary', requireAuth, getDashboardSummaryEndpoint);
