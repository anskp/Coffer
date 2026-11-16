/**
 * @file modules/emergency/emergency.routes.js
 * @description Emergency Pause & Recovery Control API Router.
 * Implements COFFER Part 4 Section 8 specifications.
 */

import express from 'express';
import { emergencyControlService } from '../../services/policy/emergencyControlService.js';

export const emergencyRouter = express.Router();

/**
 * GET /v1/emergency/status
 */
emergencyRouter.get(['/emergency/status', '/v1/emergency/status'], async (req, res, next) => {
  try {
    const tenantId = req.tenantId;
    const activePauses = await emergencyControlService.listActivePauses(tenantId);
    res.json({
      activePauses,
      isPlatformPaused: activePauses.some((p) => p.scope === 'PLATFORM'),
      isTenantPaused: activePauses.some((p) => p.scope === 'TENANT' && p.scopeId === tenantId),
      pausedNetworks: activePauses.filter((p) => p.scope === 'NETWORK').map((p) => p.scopeId),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/emergency/pause
 */
emergencyRouter.post(['/emergency/pause', '/v1/emergency/pause'], async (req, res, next) => {
  try {
    const { scope = 'TENANT', scopeId, reason } = req.body;
    const actorId = req.userId || req.user?.id || req.principal?.id || 'operator-admin';

    if (!reason) {
      return res.status(400).json({ error: 'Reason is required for emergency pause' });
    }

    const resolvedScopeId = scope === 'TENANT' && !scopeId ? req.tenantId : scopeId;
    const pause = await emergencyControlService.pause({
      scope,
      scopeId: resolvedScopeId,
      reason,
      actorId,
    });

    res.status(201).json({
      success: true,
      pause,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/emergency/unpause
 */
emergencyRouter.post(['/emergency/unpause', '/v1/emergency/unpause'], async (req, res, next) => {
  try {
    const { scope = 'TENANT', scopeId, reason = 'Operator resume' } = req.body;
    const actorId = req.userId || req.user?.id || req.principal?.id || 'operator-admin';

    const resolvedScopeId = scope === 'TENANT' && !scopeId ? req.tenantId : scopeId;
    const unpause = await emergencyControlService.unpause({
      scope,
      scopeId: resolvedScopeId,
      actorId,
      reason,
    });

    res.json({
      success: true,
      unpause,
    });
  } catch (err) {
    next(err);
  }
});

