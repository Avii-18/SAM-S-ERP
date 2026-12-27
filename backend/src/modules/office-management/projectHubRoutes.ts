import path from 'path';
import express from 'express';
import multer from 'multer';
import { requireAuth, requireModulePermission } from '../../middleware/authMiddleware.ts';
import {
  ALLOWED_PROJECT_DOC_EXTS,
  createProjectTask,
  createSiteDprWithBimSync,
  createSiteMaterialRequest,
  deleteProject,
  deleteProjectDocument,
  deleteProjectTask,
  downloadProjectDocument,
  ensureProjectUploadsDir,
  listProjectDocuments,
  listProjects,
  listProjectTasks,
  updateProjectTask,
  uploadProjectDocuments,
  upsertProject,
} from './projectHubController.ts';

const projectFileStorage = multer.diskStorage({
  destination: (req, _file, cb) => {
    try {
      const dir = ensureProjectUploadsDir(String(req.params.id || 'GENERAL'));
      cb(null, dir);
    } catch (err) {
      cb(err as Error, '');
    }
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeBase = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 60);
    cb(null, `${Date.now()}_${safeBase}${ext}`);
  },
});

const upload = multer({
  storage: projectFileStorage,
  limits: {
    fileSize: 25 * 1024 * 1024,
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_PROJECT_DOC_EXTS.has(ext)) {
      cb(new Error(`Unsupported file extension: ${ext}`));
      return;
    }
    cb(null, true);
  },
});

export const projectHubRouter = express.Router();

projectHubRouter.get('/', requireAuth, listProjects);
projectHubRouter.post('/', requireAuth, requireModulePermission('engineering', 'create'), upsertProject);
projectHubRouter.put('/:id', requireAuth, requireModulePermission('engineering', 'edit'), upsertProject);
projectHubRouter.delete('/:id', requireAuth, requireModulePermission('engineering', 'delete'), deleteProject);

projectHubRouter.get('/:id/documents', requireAuth, listProjectDocuments);
projectHubRouter.post(
  '/:id/documents',
  requireAuth,
  requireModulePermission('engineering', 'create'),
  upload.array('files', 10),
  uploadProjectDocuments
);
projectHubRouter.get('/:id/documents/:docId/download', requireAuth, downloadProjectDocument);
projectHubRouter.delete(
  '/:id/documents/:docId',
  requireAuth,
  requireModulePermission('engineering', 'delete'),
  deleteProjectDocument
);

projectHubRouter.get('/:id/tasks', requireAuth, listProjectTasks);
projectHubRouter.post('/:id/tasks', requireAuth, requireModulePermission('pmo', 'create'), createProjectTask);
projectHubRouter.patch('/:id/tasks/:taskId', requireAuth, requireModulePermission('pmo', 'edit'), updateProjectTask);
projectHubRouter.delete('/:id/tasks/:taskId', requireAuth, requireModulePermission('pmo', 'delete'), deleteProjectTask);

projectHubRouter.post(
  '/:id/site-dpr',
  requireAuth,
  requireModulePermission('site_operations', 'create'),
  createSiteDprWithBimSync
);
projectHubRouter.post(
  '/:id/material-request',
  requireAuth,
  requireModulePermission('site_operations', 'create'),
  createSiteMaterialRequest
);
