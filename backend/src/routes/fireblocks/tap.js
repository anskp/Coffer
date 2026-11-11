/**
 * @file routes/fireblocks/tap.js
 * @description Fireblocks v2 compatible Transaction Authorization Policy (TAP) endpoints.
 */

import express from 'express';
import { prisma } from '../../db.js';

export const tapRouter = express.Router();

/**
 * GET /v1/tap/active
 */
tapRouter.get(['/tap/active', '/v1/tap/active'], async (req, res, next) => {
  try {
    const policy = await prisma.policy.findFirst({
      where: { tenantId: req.tenantId, status: 'ACTIVE' },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
        },
      },
    });

    const activeVersion = policy?.versions[0];
    res.json({
      policyId: policy?.id || 'pol_default',
      version: activeVersion?.versionNumber || 1,
      status: policy?.status || 'ACTIVE',
      rules: activeVersion?.rulesJson || [],
      updatedAt: activeVersion?.createdAt || new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/tap/rules
 */
tapRouter.get(['/tap/rules', '/v1/tap/rules'], async (req, res, next) => {
  try {
    const policy = await prisma.policy.findFirst({
      where: { tenantId: req.tenantId, status: 'ACTIVE' },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
        },
      },
    });

    const activeVersion = policy?.versions[0];
    res.json(activeVersion?.rulesJson || []);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/tap/rules
 */
tapRouter.post(['/tap/rules', '/v1/tap/rules'], async (req, res, next) => {
  try {
    const newRules = req.body.rules || [];
    const policy = await prisma.policy.findFirst({
      where: { tenantId: req.tenantId, status: 'ACTIVE' },
      include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
    });

    const nextVer = (policy?.versions[0]?.versionNumber || 0) + 1;
    const version = await prisma.policyVersion.create({
      data: {
        policyId: policy.id,
        versionNumber: nextVer,
        rulesJson: newRules,
      },
    });

    res.status(201).json({
      policyId: policy.id,
      version: version.versionNumber,
      rules: version.rulesJson,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /v1/tap/draft
 */
tapRouter.get(['/tap/draft', '/v1/tap/draft'], (req, res) => {
  res.json({ status: 'NO_ACTIVE_DRAFT', rules: [] });
});

