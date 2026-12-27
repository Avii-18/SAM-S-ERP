import { apiFetch } from './api';
import type { CrmLiveWorkspaceData, CrmStatutoryConfig } from '../types/erp';

export interface CrmMutationResponse {
  ok: boolean;
  data?: CrmLiveWorkspaceData;
  error?: string;
  id?: string;
  bookingId?: string;
  demandId?: string;
  taskId?: string;
  milestoneName?: string;
  pct?: number;
  lockWarning?: boolean;
}

async function requestCrm(path: string, method = 'GET', body?: unknown): Promise<CrmMutationResponse> {
  try {
    const res = await apiFetch(`/api/crm${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        error: json?.error || `Request failed (${res.status})`,
      };
    }
    return {
      ok: true,
      ...json,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error connecting to CRM service',
    };
  }
}

export const crmApi = {
  fetchWorkspace: () => requestCrm('/workspace', 'GET'),
  updateConfig: (cfg: CrmStatutoryConfig) => requestCrm('/config', 'PUT', cfg),

  saveProject: (payload: Record<string, unknown>, id?: string) =>
    requestCrm(id ? `/projects/${encodeURIComponent(id)}` : '/projects', id ? 'PUT' : 'POST', payload),
  deleteProject: (id: string) => requestCrm(`/projects/${encodeURIComponent(id)}`, 'DELETE'),

  saveUnit: (payload: Record<string, unknown>, id?: string) =>
    requestCrm(id ? `/units/${encodeURIComponent(id)}` : '/units', id ? 'PUT' : 'POST', payload),
  patchUnitStatus: (id: string, status: string, buyerName?: string) =>
    requestCrm(`/units/${encodeURIComponent(id)}/status`, 'PATCH', { status, buyerName }),
  deleteUnit: (id: string) => requestCrm(`/units/${encodeURIComponent(id)}`, 'DELETE'),

  saveLead: (payload: Record<string, unknown>, id?: string) =>
    requestCrm(id ? `/leads/${encodeURIComponent(id)}` : '/leads', id ? 'PUT' : 'POST', payload),
  deleteLead: (id: string) => requestCrm(`/leads/${encodeURIComponent(id)}`, 'DELETE'),
  aiQualifyLead: (id: string, timeline?: string, notes?: string) =>
    requestCrm(`/leads/${encodeURIComponent(id)}/ai-qualify`, 'POST', { timeline, notes }),

  saveTask: (payload: Record<string, unknown>, id?: string) =>
    requestCrm(id ? `/tasks/${encodeURIComponent(id)}` : '/tasks', id ? 'PUT' : 'POST', payload),
  deleteTask: (id: string) => requestCrm(`/tasks/${encodeURIComponent(id)}`, 'DELETE'),
  logInteraction: (payload: { leadName: string; channel: string; remarks: string; nextDate: string }) =>
    requestCrm('/tasks/log-interaction', 'POST', payload),

  saveQuote: (payload: Record<string, unknown>, id?: string) =>
    requestCrm(id ? `/quotes/${encodeURIComponent(id)}` : '/quotes', id ? 'PUT' : 'POST', payload),
  deleteQuote: (id: string) => requestCrm(`/quotes/${encodeURIComponent(id)}`, 'DELETE'),
  convertQuote: (id: string) => requestCrm(`/quotes/${encodeURIComponent(id)}/convert`, 'POST'),

  saveBooking: (payload: Record<string, unknown>, id?: string) =>
    requestCrm(id ? `/bookings/${encodeURIComponent(id)}` : '/bookings', id ? 'PUT' : 'POST', payload),
  deleteBooking: (id: string) => requestCrm(`/bookings/${encodeURIComponent(id)}`, 'DELETE'),
  raiseNextDemand: (bookingId: string) =>
    requestCrm(`/bookings/${encodeURIComponent(bookingId)}/next-demand`, 'POST'),

  saveLoan: (payload: Record<string, unknown>, id?: string) =>
    requestCrm(id ? `/loans/${encodeURIComponent(id)}` : '/loans', id ? 'PUT' : 'POST', payload),
  deleteLoan: (id: string) => requestCrm(`/loans/${encodeURIComponent(id)}`, 'DELETE'),

  saveCustomer: (payload: Record<string, unknown>, id?: string) =>
    requestCrm(id ? `/customers/${encodeURIComponent(id)}` : '/customers', id ? 'PUT' : 'POST', payload),
  deleteCustomer: (id: string) => requestCrm(`/customers/${encodeURIComponent(id)}`, 'DELETE'),

  saveCollection: (payload: Record<string, unknown>, id?: string) =>
    requestCrm(id ? `/collections/${encodeURIComponent(id)}` : '/collections', id ? 'PUT' : 'POST', payload),
  verifyCollection: (id: string) => requestCrm(`/collections/${encodeURIComponent(id)}/verify`, 'POST'),
  deleteCollection: (id: string) => requestCrm(`/collections/${encodeURIComponent(id)}`, 'DELETE'),

  saveHandover: (payload: Record<string, unknown>, id?: string) =>
    requestCrm(id ? `/handover/${encodeURIComponent(id)}` : '/handover', id ? 'PUT' : 'POST', payload),
  deleteHandover: (id: string) => requestCrm(`/handover/${encodeURIComponent(id)}`, 'DELETE'),

  saveTicket: (payload: Record<string, unknown>, id?: string) =>
    requestCrm(id ? `/service/${encodeURIComponent(id)}` : '/service', id ? 'PUT' : 'POST', payload),
  deleteTicket: (id: string) => requestCrm(`/service/${encodeURIComponent(id)}`, 'DELETE'),

  telecallerRespond: async (payload: {
    leadId?: string;
    prospectName?: string;
    language: 'HI' | 'MR' | 'EN';
    objective: string;
    buyerMessage?: string;
    history?: Array<{ speaker: 'agent' | 'buyer'; text: string }>;
  }): Promise<{
    ok: boolean;
    error?: string;
    language?: 'HI' | 'MR' | 'EN';
    replyText?: string;
    englishTranslation?: string;
    detectedIntent?: string;
    suggestedStage?: string;
    qualificationScore?: number;
    recommendedUnit?: string;
    suggestedChannel?: string;
    suggestedNextAction?: string;
    suggestedFollowupNotes?: string;
    quickBuyerReplies?: string[];
  }> => {
    try {
      const res = await apiFetch('/api/crm/telecaller/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: json?.error || `Request failed (${res.status})` };
      }
      return { ok: true, ...json };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Network error calling AI Telecaller',
      };
    }
  },

  telecallerTts: async (
    text: string,
    language: 'HI' | 'MR' | 'EN'
  ): Promise<{ ok: boolean; mimeType?: string; audioBase64?: string; error?: string }> => {
    try {
      const res = await apiFetch('/api/crm/telecaller/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, language }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: json?.error || `TTS request failed (${res.status})` };
      }
      return { ok: true, ...json };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Network error generating TTS audio',
      };
    }
  },
};
