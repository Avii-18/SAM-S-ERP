import express from 'express';
import { requireAuth, requireModulePermission } from '../../middleware/authMiddleware.ts';
import {
  aiAnalyze,
  aiBOQToWBS,
  aiBimIntelligence,
  aiChat,
  aiDrawingToBOQ,
  aiGenerateDrawing,
  aiScanDocument,
} from './aiController.ts';

export const aiRouter = express.Router();

aiRouter.post('/chat', requireAuth, requireModulePermission('ai_tools', 'view'), aiChat);
aiRouter.post('/analyze', requireAuth, requireModulePermission('ai_reports', 'view'), aiAnalyze);
aiRouter.post('/bim-intelligence', requireAuth, requireModulePermission('ai_tools', 'view'), aiBimIntelligence);
aiRouter.post('/generate-drawing', requireAuth, requireModulePermission('ai_tools', 'view'), aiGenerateDrawing);
aiRouter.post('/drawing-to-boq', requireAuth, requireModulePermission('ai_tools', 'view'), aiDrawingToBOQ);
aiRouter.post('/boq-to-wbs', requireAuth, requireModulePermission('ai_tools', 'view'), aiBOQToWBS);
aiRouter.post('/scan-document', requireAuth, requireModulePermission('ai_tools', 'view'), aiScanDocument);
