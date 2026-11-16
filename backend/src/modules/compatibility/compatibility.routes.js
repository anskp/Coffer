/**
 * @file modules/compatibility/compatibility.routes.js
 * @description Fireblocks 205-Route Compatibility Register & Traceability Matrix API.
 * Implements COFFER Part 4 Section 9 & 16.3 specifications.
 */

import express from 'express';
import { prisma } from '../../db.js';
import routes205 from './routes205.json' with { type: 'json' };

export const compatibilityRouter = express.Router();

/**
 * Compute summary statistics dynamically from the canonical 205-route registry.
 */
function computeSummary(routesList) {
  const total = routesList.length;
  let p0Count = 0;
  let p1Count = 0;
  let p2Count = 0;
  let conformanceTested = 0;
  let implemented = 0;
  let excluded = 0;
  let deferred = 0;

  for (const r of routesList) {
    if (r.sourcePriority === 'P0') p0Count++;
    else if (r.sourcePriority === 'P1') p1Count++;
    else if (r.sourcePriority === 'P2') p2Count++;

    if (r.status === 'CONFORMANCE_TESTED') {
      conformanceTested++;
      implemented++;
    } else if (r.status === 'IMPLEMENTED') {
      implemented++;
    } else if (r.status === 'EXCLUDED') {
      excluded++;
    } else {
      deferred++;
    }
  }

  return {
    total,
    totalCataloguedRoutes: total,
    p0Count,
    p1Count,
    p2Count,
    conformanceTested,
    implemented,
    implementedAndTested: conformanceTested,
    excluded,
    excludedByArchitecture: excluded,
    deferred,
    deferredExtension: deferred,
  };
}

/**
 * GET /v1/compatibility/matrix
 */
compatibilityRouter.get(['/compatibility/matrix', '/v1/compatibility/matrix'], async (req, res, next) => {
  try {
    let routes = [...routes205];

    if (prisma && prisma.fireblocksCompatibilityRoute) {
      const dbRoutes = await prisma.fireblocksCompatibilityRoute.findMany();
      if (dbRoutes.length > 0) {
        const dbMap = new Map();
        for (const dr of dbRoutes) {
          dbMap.set(`${dr.method}:${dr.path}`, dr);
        }

        routes = routes.map((r) => {
          const match = dbMap.get(`${r.method}:${r.path}`);
          if (match) {
            return {
              ...r,
              status: match.status,
              contractTestStatus: match.contractTestStatus,
              notes: match.notes || r.notes,
            };
          }
          return r;
        });
      }
    }

    const summary = computeSummary(routes);

    res.json({
      summary,
      routesCount: routes.length,
      routes,
      scopeExclusions: [
        'Smart-contract wallets and contract deployment',
        'Arbitrary calldata and contract calls',
        'ERC-20, BEP-20 and other token transfers',
        'NFT minting and contract ownership transfers',
        'DeFi, Staking contracts and WalletConnect dApps',
      ],
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/compatibility/seed
 */
compatibilityRouter.post(['/compatibility/seed', '/v1/compatibility/seed'], async (req, res, next) => {
  try {
    if (!prisma || !prisma.fireblocksCompatibilityRoute) {
      return res.json({ success: true, seededCount: 0 });
    }

    let count = 0;
    for (const r of routes205) {
      await prisma.fireblocksCompatibilityRoute.upsert({
        where: {
          method_path: {
            method: r.method,
            path: r.path,
          },
        },
        update: {
          category: r.category,
          sourcePriority: r.sourcePriority,
          cofferRoute: r.cofferRoute,
          status: r.status,
          contractTestStatus: r.contractTestStatus,
        },
        create: {
          method: r.method,
          path: r.path,
          category: r.category,
          sourcePriority: r.sourcePriority,
          cofferRoute: r.cofferRoute,
          status: r.status,
          contractTestStatus: r.contractTestStatus,
        },
      });
      count++;
    }

    res.json({ success: true, seededCount: count });
  } catch (err) {
    next(err);
  }
});
