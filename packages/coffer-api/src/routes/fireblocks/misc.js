/**
 * @file routes/fireblocks/misc.js
 * @description Implements Assets, Audits, Fee Estimation and Webhook resend endpoints.
 */

import { Router } from 'express';

export function createMiscRouter(prismaClient) {
  const router = Router();

  // GET /supported_assets - Get list of supported assets
  router.get('/supported_assets', (req, res) => {
    res.json([
      { id: 'ETH', name: 'Ethereum', type: 'BASE_ASSET', contractAddress: '', decimals: 18 },
      { id: 'ETH_TEST5', name: 'Sepolia Testnet Ether', type: 'BASE_ASSET', contractAddress: '', decimals: 18 },
      { id: 'USDT_POLYGON', name: 'Tether USD (Polygon)', type: 'ERC20', contractAddress: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F', decimals: 6 },
      { id: 'BTC', name: 'Bitcoin', type: 'BASE_ASSET', contractAddress: '', decimals: 8 },
      { id: 'SOL', name: 'Solana', type: 'BASE_ASSET', contractAddress: '', decimals: 9 },
    ]);
  });

  // GET /estimate_network_fee
  router.get('/estimate_network_fee', (req, res) => {
    res.json({
      low: { networkFee: '0.0002', gasPrice: '15' },
      medium: { networkFee: '0.00035', gasPrice: '25' },
      high: { networkFee: '0.0005', gasPrice: '35' },
    });
  });

  // GET /audits - Get audit logs
  router.get('/audits', async (req, res, next) => {
    try {
      const tenantId = req.tenantId || 'ten_default';
      let events = [];
      if (prismaClient) {
        events = await prismaClient.auditEvent.findMany({
          where: { tenantId },
          take: 50,
          orderBy: { createdAt: 'desc' },
        });
      }
      res.json({
        data: events,
        total: events.length,
      });
    } catch (err) {
      next(err);
    }
  });

  // POST /webhooks/resend - Resend webhooks
  router.post('/webhooks/resend', (req, res) => {
    res.json({ success: true, message: 'Webhook notifications queued for resend' });
  });

  // POST /webhooks/resend/:txId
  router.post('/webhooks/resend/:txId', (req, res) => {
    const { txId } = req.params;
    res.json({ success: true, message: `Webhooks for transaction ${txId} queued for resend` });
  });

  return router;
}

