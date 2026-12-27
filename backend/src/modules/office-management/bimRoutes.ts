import express from 'express';
import multer from 'multer';
import { requireAuth, requireModulePermission } from '../../middleware/authMiddleware.ts';
import {
  analyzeDrawingUpload,
  createBimSnapshot,
  getBimStore,
  listBimSnapshots,
  saveBimModels,
  saveBimPhases,
  saveBimProgress,
  saveBimProject,
} from './bimController.ts';
import {
  analyzeFlatDrawingUpload,
  deleteFlatDrawing,
  getFlatDrawingFile,
  listFlatBimData,
  updateFlatComponentStatus,
} from './flatBimController.ts';

const drawingUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024,
    files: 1,
  },
});

export const bimRouter = express.Router();

bimRouter.get('/store', getBimStore);
bimRouter.post('/projects', requireAuth, requireModulePermission('engineering', 'create'), saveBimProject);
bimRouter.post('/progress', requireAuth, requireModulePermission('engineering', 'edit'), saveBimProgress);
bimRouter.post('/phases', requireAuth, requireModulePermission('engineering', 'edit'), saveBimPhases);
bimRouter.post('/models', requireAuth, requireModulePermission('engineering', 'edit'), saveBimModels);
bimRouter.post(
  '/drawings/analyze',
  requireAuth,
  requireModulePermission('engineering', 'create'),
  drawingUpload.single('file'),
  analyzeDrawingUpload
);
bimRouter.get('/snapshots/:projectId', requireAuth, listBimSnapshots);
bimRouter.post(
  '/snapshots/:projectId',
  requireAuth,
  requireModulePermission('engineering', 'edit'),
  createBimSnapshot
);

// Flat-wise Interior BIM Drawings, AI MEPEA Conversion & Component Status
bimRouter.get('/flats/:projectId', requireAuth, listFlatBimData);
bimRouter.get('/flats/:projectId/drawings/:drawingId/file', requireAuth, getFlatDrawingFile);
bimRouter.post(
  '/flats/:projectId/drawings/analyze',
  requireAuth,
  requireModulePermission('engineering', 'create'),
  drawingUpload.single('file'),
  analyzeFlatDrawingUpload
);
bimRouter.delete(
  '/flats/:projectId/drawings/:drawingId',
  requireAuth,
  requireModulePermission('engineering', 'edit'),
  deleteFlatDrawing
);
bimRouter.patch(
  '/flats/:projectId/component-status',
  requireAuth,
  requireModulePermission('engineering', 'edit'),
  updateFlatComponentStatus
);


