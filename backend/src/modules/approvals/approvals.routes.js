/**
 * @file modules/approvals/approvals.routes.js
 * @description Approvals Inbox & Separation of Duties API Router.
 * Implements COFFER Part 4 Section 5 specifications.
 */

import express from 'express';
import { approvalService } from '../../services/policy/approvalService.js';
import { transactionService } from '../../services/transactions/transactionService.js';

export const approvalsRouter = express.Router();

/**
 * GET /v1/approvals/pending
 */
approvalsRouter.get(['/approvals/pending', '/v1/approvals/pending'], async (req, res, next) => {
  try {
    const tenantId = req.tenantId;
    const pending = await approvalService.getPendingRequests(tenantId);
    res.json(pending);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/approvals/:id/decision
 */
approvalsRouter.post(['/approvals/:id/decision', '/v1/approvals/:id/decision'], async (req, res, next) => {
  try {
    const { id } = req.params;
    const { decision, comment = '' } = req.body;
    const userId = req.userId || req.user?.id || req.principal?.id || 'admin-approver';
    const approverRole = req.role || req.user?.role || 'ADMIN';

    if (!decision) {
      return res.status(400).json({ error: 'decision (APPROVED or REJECTED) is required' });
    }

    const result = await approvalService.recordDecision({
      requestId: id,
      userId,
      decision,
      approverRole,
      comment,
    });

    if (result.quorumMet && result.approved) {
      // Find request to resolve intentId
      const reqRecord = await approvalService.getRequest?.(id) || null;
      if (reqRecord?.intentId) {
        await transactionService.submitTransaction(reqRecord.intentId).catch(() => {});
      }
    }

    res.json(result);
  } catch (err) {
    if (err.name === 'InitiatorSelfApprovalError' || err.name === 'DuplicateVoteError') {
      return res.status(403).json({ error: err.message, code: err.code });
    }
    next(err);
  }
});

/**
 * POST /v1/approvals/:id/cancel
 */
approvalsRouter.post(['/approvals/:id/cancel', '/v1/approvals/:id/cancel'], async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reason = 'Cancelled by operator' } = req.body;
    const actorId = req.userId || req.user?.id || req.principal?.id || 'admin-operator';

    const result = await approvalService.cancelRequest({
      requestId: id,
      actorId,
      reason,
    });

    res.json({ success: true, result });
  } catch (err) {
    next(err);
  }
});

