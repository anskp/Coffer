/**
 * @file routes/fireblocks/tap.js
 * @description Implements Fireblocks TAP (Transaction Authorization Policy) endpoints (P0 Wave).
 */

import { Router } from 'express';

export function createTapRouter(prismaClient) {
  const router = Router();

  // GET /tap/active_policy - Get active published policy
  router.get('/active_policy', async (req, res, next) => {
    try {
      const tenantId = req.tenantId || 'ten_default';
      let activeVersion = null;

      if (prismaClient) {
        const policy = await prismaClient.policy.findFirst({
          where: { tenantId, status: 'ACTIVE' },
          include: {
            versions: {
              orderBy: { versionNumber: 'desc' },
              take: 1,
            },
          },
        });
        if (policy && policy.versions.length > 0) {
          activeVersion = policy.versions[0];
        }
      }

      res.json({
        policy: {
          rules: activeVersion ? activeVersion.rulesJson : [],
          version: activeVersion ? activeVersion.versionNumber : 1,
          status: 'ACTIVE',
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /tap/draft - Get draft policy
  router.get('/draft', async (req, res, next) => {
    try {
      res.json({
        rules: [],
        status: 'DRAFT',
      });
    } catch (err) {
      next(err);
    }
  });

  // POST /tap/publish - Publish policy draft
  router.post('/publish', async (req, res, next) => {
    try {
      const tenantId = req.tenantId || 'ten_default';
      const { rules = [] } = req.body;

      if (prismaClient) {
        let policy = await prismaClient.policy.findFirst({
          where: { tenantId },
          include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
        });

        if (!policy) {
          policy = await prismaClient.policy.create({
            data: {
              tenantId,
              name: 'Default Institutional Policy',
              status: 'ACTIVE',
            },
            include: { versions: true },
          });
        }

        const nextVersion = (policy.versions?.[0]?.versionNumber || 0) + 1;
        await prismaClient.policyVersion.create({
          data: {
            policyId: policy.id,
            versionNumber: nextVersion,
            rulesJson: rules,
          },
        });
      }

      res.json({
        status: 'SUCCESS',
        message: 'Policy draft published successfully',
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

