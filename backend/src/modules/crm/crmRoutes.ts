import express from 'express';
import { requireAuth, requireModulePermission } from '../../middleware/authMiddleware.ts';
import {
  aiQualifyLead,
  convertQuoteToBooking,
  deleteBooking,
  deleteCollection,
  deleteCustomer,
  deleteHandover,
  deleteLead,
  deleteLoan,
  deleteProjectRate,
  deleteQuote,
  deleteTask,
  deleteTicket,
  deleteUnit,
  getCrmWorkspace,
  logFollowupInteraction,
  patchUnitStatus,
  raiseNextMilestoneDemand,
  updateStatutoryConfig,
  upsertBooking,
  upsertCollection,
  upsertCustomer,
  upsertHandover,
  upsertLead,
  upsertLoan,
  upsertProjectRate,
  upsertQuote,
  upsertTask,
  upsertTicket,
  upsertUnit,
  verifyCollection,
} from './crmController.ts';
import { telecallerRespond, telecallerTts } from './crmTelecallerController.ts';

export const crmRouter = express.Router();

crmRouter.use(requireAuth);

crmRouter.post('/telecaller/respond', requireModulePermission('crm_clients', 'view'), telecallerRespond);
crmRouter.post('/telecaller/tts', requireModulePermission('crm_clients', 'view'), telecallerTts);

crmRouter.get('/workspace', getCrmWorkspace);
crmRouter.put('/config', updateStatutoryConfig);

crmRouter.post('/projects', upsertProjectRate);
crmRouter.put('/projects/:id', upsertProjectRate);
crmRouter.delete('/projects/:id', deleteProjectRate);

crmRouter.post('/units', upsertUnit);
crmRouter.put('/units/:id', upsertUnit);
crmRouter.patch('/units/:id/status', patchUnitStatus);
crmRouter.delete('/units/:id', deleteUnit);

crmRouter.post('/leads', upsertLead);
crmRouter.put('/leads/:id', upsertLead);
crmRouter.delete('/leads/:id', deleteLead);
crmRouter.post('/leads/:id/ai-qualify', aiQualifyLead);

crmRouter.post('/tasks', upsertTask);
crmRouter.put('/tasks/:id', upsertTask);
crmRouter.delete('/tasks/:id', deleteTask);
crmRouter.post('/tasks/log-interaction', logFollowupInteraction);

crmRouter.post('/quotes', upsertQuote);
crmRouter.put('/quotes/:id', upsertQuote);
crmRouter.delete('/quotes/:id', deleteQuote);
crmRouter.post('/quotes/:id/convert', convertQuoteToBooking);

crmRouter.post('/bookings', upsertBooking);
crmRouter.put('/bookings/:id', upsertBooking);
crmRouter.delete('/bookings/:id', deleteBooking);
crmRouter.post('/bookings/:id/next-demand', raiseNextMilestoneDemand);

crmRouter.post('/loans', upsertLoan);
crmRouter.put('/loans/:id', upsertLoan);
crmRouter.delete('/loans/:id', deleteLoan);

crmRouter.post('/customers', upsertCustomer);
crmRouter.put('/customers/:id', upsertCustomer);
crmRouter.delete('/customers/:id', deleteCustomer);

crmRouter.post('/collections', upsertCollection);
crmRouter.put('/collections/:id', upsertCollection);
crmRouter.post('/collections/:id/verify', verifyCollection);
crmRouter.delete('/collections/:id', deleteCollection);

crmRouter.post('/handover', upsertHandover);
crmRouter.put('/handover/:id', upsertHandover);
crmRouter.delete('/handover/:id', deleteHandover);

crmRouter.post('/service', upsertTicket);
crmRouter.put('/service/:id', upsertTicket);
crmRouter.delete('/service/:id', deleteTicket);
