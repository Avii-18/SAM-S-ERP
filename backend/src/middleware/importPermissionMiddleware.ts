import express from 'express';
import { authenticateRequest } from '../middleware/authMiddleware.ts';
import { getUserEffectivePermissions, normalizeModuleKey } from '../permissions/rbacService.ts';
import { recordAuditLog } from '../utils/activityLogger.ts';
import { getClientIp } from '../utils/crypto.ts';
import { getImportEntityConfig } from '../services/importConfigRegistry.ts';

export const requireImportPermission = (mode: 'preview' | 'execute' | 'history'): express.RequestHandler => {
  return async (req, res, next) => {
    try {
      const ctx = await authenticateRequest(req);
      if (!ctx) {
        return res.status(401).json({ error: 'Authentication required to access bulk import features.' });
      }
      req.auth = ctx;

      if (ctx.isSuperAdmin) {
        return next();
      }

      if (mode === 'history') {
        return next();
      }

      const entityKey = String(req.body?.entityKey || req.params?.entityKey || req.query?.entityKey || '').trim();
      const config = getImportEntityConfig(entityKey);
      if (!config) {
        return res.status(400).json({ error: `Unknown import module entity "${entityKey}".` });
      }

      const effective = await getUserEffectivePermissions(ctx.user.id);
      const modKey = normalizeModuleKey(config.rbacModuleKey);
      const modPerms = effective.permissions[modKey] || effective.permissions[config.rbacModuleKey];
      const strategy = String(req.body?.duplicateStrategy || 'INSERT_ONLY');

      const hasView = Boolean(modPerms?.view);
      const hasCreate = Boolean(modPerms?.create);
      const hasEdit = Boolean(modPerms?.edit);

      const allowed =
        mode === 'preview'
          ? hasView && (hasCreate || hasEdit)
          : strategy === 'UPDATE_EXISTING'
          ? hasEdit
          : strategy === 'UPSERT'
          ? hasCreate || hasEdit
          : hasCreate;

      if (!allowed) {
        await recordAuditLog({
          actorUserId: ctx.user.id,
          actorUsername: ctx.user.username,
          action: `IMPORT_${mode.toUpperCase()}_DENIED`,
          module: config.label,
          recordId: entityKey,
          updatedValue: { strategy, requiredModule: modKey },
          result: 'Denied',
          ipAddress: getClientIp(req),
        });
        return res.status(403).json({
          error: `Access denied: Your role lacks ${strategy === 'UPDATE_EXISTING' ? 'edit' : 'create'} permission in "${modKey}" to import ${config.label}.`,
        });
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
};
