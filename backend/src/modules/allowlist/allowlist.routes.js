/**
 * @file modules/allowlist/allowlist.routes.js
 * @description Fireblocks v2 Compatible Whitelist Addresses API Router.
 * Implements COFFER Part 4 Section 7 specifications.
 */

import express from 'express';
import { allowlistService } from '../../services/policy/allowlistService.js';

export const allowlistRouter = express.Router();

/**
 * GET /v1/whitelist_addresses
 */
allowlistRouter.get(['/whitelist_addresses', '/v1/whitelist_addresses'], async (req, res, next) => {
  try {
    const tenantId = req.tenantId;
    const { networkId, status = 'ACTIVE' } = req.query;

    const entries = await allowlistService.listEntries({
      tenantId,
      networkId: networkId ? String(networkId) : null,
      status: status ? String(status) : null,
    });

    res.json(entries.map((e) => ({
      id: e.id,
      address: e.address,
      label: e.label,
      networkId: e.networkId,
      status: e.status,
      addedBy: e.addedBy,
      approvedBy: e.approvedBy,
      createdAt: e.createdAt,
    })));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/whitelist_addresses
 */
allowlistRouter.post(['/whitelist_addresses', '/v1/whitelist_addresses'], async (req, res, next) => {
  try {
    const tenantId = req.tenantId;
    const { address, label, networkId, status = 'PENDING' } = req.body;
    const addedBy = req.userId || req.user?.id || req.principal?.id || 'admin-operator';

    if (!address || !label) {
      return res.status(400).json({ error: 'address and label are required' });
    }

    const entry = await allowlistService.addEntry({
      tenantId,
      networkId: networkId || null,
      address,
      label,
      addedBy,
      status,
    });

    res.status(201).json({
      id: entry.id,
      address: entry.address,
      label: entry.label,
      networkId: entry.networkId,
      status: entry.status,
      createdAt: entry.createdAt,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/whitelist_addresses/:id/approve
 */
allowlistRouter.post(['/whitelist_addresses/:id/approve', '/v1/whitelist_addresses/:id/approve'], async (req, res, next) => {
  try {
    const approvedBy = req.userId || req.user?.id || req.principal?.id || 'supervisor-admin';
    const updated = await allowlistService.approveEntry({
      entryId: req.params.id,
      approvedBy,
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /v1/whitelist_addresses/:id
 */
allowlistRouter.delete(['/whitelist_addresses/:id', '/v1/whitelist_addresses/:id'], async (req, res, next) => {
  try {
    const revokedBy = req.userId || req.user?.id || req.principal?.id || 'admin-operator';
    const updated = await allowlistService.revokeEntry({
      entryId: req.params.id,
      revokedBy,
    });
    res.json({ success: true, entry: updated });
  } catch (err) {
    next(err);
  }
});
