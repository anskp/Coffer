/**
 * @file routes/fireblocks/fees.js
 * @description Fireblocks v2 compatible Fee Estimation endpoints.
 */

import express from 'express';
import { transformFeeEstimate } from '../../dtos/fireblocksTransformers.js';

export const feesRouter = express.Router();

/**
 * GET /v1/estimate_network_fee
 */
feesRouter.get(['/estimate_network_fee', '/v1/estimate_network_fee'], (req, res) => {
  const { assetId = 'ETH' } = req.query;
  const isBtc = assetId === 'BTC';
  const isSol = assetId === 'SOL';

  let chainKey = 'ETH_SEPOLIA';
  if (isBtc) chainKey = 'BTC_TESTNET';
  else if (isSol) chainKey = 'SOL_DEVNET';

  res.json(transformFeeEstimate(chainKey));
});

/**
 * POST /v1/transactions/estimate_fee
 */
feesRouter.post(['/transactions/estimate_fee', '/v1/transactions/estimate_fee'], (req, res) => {
  const { assetId = 'ETH' } = req.body;
  const isBtc = assetId === 'BTC';
  const isSol = assetId === 'SOL';

  let chainKey = 'ETH_SEPOLIA';
  if (isBtc) chainKey = 'BTC_TESTNET';
  else if (isSol) chainKey = 'SOL_DEVNET';

  res.json(transformFeeEstimate(chainKey));
});

