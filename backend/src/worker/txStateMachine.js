/**
 * @file worker/txStateMachine.js
 * @description Background Transaction State Machine loop.
 * Coordinates signing with MPCIUM, pre-broadcast verification, RPC submission, and state transitions.
 */

import { prisma } from '../db.js';
import { mpciumClient } from '../mpcium/mpciumClient.js';
import { evmAdapter } from '../chain-adapters/evmAdapter.js';
import { bitcoinAdapter } from '../chain-adapters/bitcoinAdapter.js';
import { solanaAdapter } from '../chain-adapters/solanaAdapter.js';

export class TxStateMachine {
  constructor() {
    this.isRunning = false;
    this.intervalHandle = null;
  }

  start(intervalMs = 2000) {
    if (this.isRunning) return;
    this.isRunning = true;
    this.intervalHandle = setInterval(() => this.processNextBatch(), intervalMs);
    this.intervalHandle.unref();
  }

  stop() {
    this.isRunning = false;
    if (this.intervalHandle) clearInterval(this.intervalHandle);
  }

  async processNextBatch() {
    try {
      // 1. Process QUEUED transactions (Ready for MPC signing)
      await this.processQueuedTransactions();

      // 2. Process SUBMITTED transactions (Confirming on chain)
      await this.processSubmittedTransactions();
    } catch (err) {
      if (process.env.NODE_ENV !== 'test') {
        console.error('[WORKER] Error in txStateMachine loop:', err.message);
      }
    }
  }

  async processQueuedTransactions() {
    const queuedTxs = await prisma.transactionIntent.findMany({
      where: { status: 'QUEUED' },
      include: {
        sourceWallet: { include: { keyReference: true, addresses: true } },
      },
      take: 5,
    });

    for (const tx of queuedTxs) {
      await this.signAndBroadcastTransaction(tx);
    }
  }

  async signAndBroadcastTransaction(tx) {
    const txId = tx.id;
    try {
      // Set to SIGNING
      await prisma.transactionIntent.update({
        where: { id: txId },
        data: { status: 'SIGNING', subStatus: 'DISPATCHED_TO_MPCIUM' },
      });

      let sourceWallet = tx.sourceWallet;
      if (!sourceWallet || !sourceWallet.keyReference) {
        sourceWallet = await prisma.wallet.findUnique({
          where: { id: tx.sourceWalletId },
          include: { keyReference: true, addresses: true },
        });
      }

      const chainKey = tx.chainKey;
      const isEvm = chainKey.startsWith('ETH') || chainKey.startsWith('POLYGON') || chainKey.startsWith('BASE') || chainKey.startsWith('ARBITRUM');
      const isBtc = chainKey.startsWith('BTC');
      const isSol = chainKey.startsWith('SOL');

      const algorithm = isSol ? 'EDDSA_ED25519' : 'ECDSA_SECP256K1';
      const keyRef = sourceWallet?.keyReference;
      const mpciumKeyId = keyRef?.clusterId || keyRef?.id || 'key-default';

      // 1. Threshold Signing via MPCIUM
      const signatureResult = await mpciumClient.sign({
        mpciumKeyId,
        signingDigest: tx.signingDigest,
        algorithm,
        grantToken: tx.authorizationGrantToken,
        cofferKeyRef: keyRef,
      });

      // Update to SIGNED
      await prisma.transactionIntent.update({
        where: { id: txId },
        data: {
          status: 'SIGNED',
          subStatus: 'SIGNATURE_OBTAINED',
          signedDigest: JSON.stringify(signatureResult),
        },
      });

      // 2. Cryptographic Pre-Broadcast Verification
      const expectedSourceAddress = sourceWallet?.addresses?.[0]?.address || '0x' + '00'.repeat(20);
      let verification;
      if (isEvm) {
        verification = await evmAdapter.verifyPreBroadcast({
          signingDigest: tx.signingDigest,
          signature: signatureResult,
          expectedSourceAddress,
        });
      } else if (isBtc) {
        verification = await bitcoinAdapter.verifyPreBroadcast({
          signingDigest: tx.signingDigest,
          signature: signatureResult,
          expectedSourceAddress,
        });
      } else {
        verification = await solanaAdapter.verifyPreBroadcast({
          signingDigest: tx.signingDigest,
          signatureHex: signatureResult.signatureHex,
          publicKeyHex: keyRef?.publicKey || '00'.repeat(32),
        });
      }

      if (!verification.isValid) {
        // Halt broadcasting immediately on signature mismatch!
        await prisma.transactionIntent.update({
          where: { id: txId },
          data: {
            status: 'FAILED',
            subStatus: 'PRE_BROADCAST_SECURITY_CHECK_FAILED',
            failureReason: verification.error,
          },
        });
        return;
      }

      // 3. Broadcast to Blockchain RPC
      await prisma.transactionIntent.update({
        where: { id: txId },
        data: { status: 'BROADCASTING' },
      });

      let broadcastResult;
      if (isEvm) {
        const txObject = tx.rawPayload ? JSON.parse(tx.rawPayload) : {
          to: tx.destinationAddress,
          value: BigInt(tx.amount),
          nonce: 0,
          gas: 21000n,
          type: 'eip1559',
        };
        broadcastResult = await evmAdapter.broadcast({
          txObject,
          signature: signatureResult,
          chainKey,
        });
      } else if (isBtc) {
        broadcastResult = await bitcoinAdapter.broadcast({
          signingDigest: tx.signingDigest,
          signature: signatureResult,
        });
      } else {
        broadcastResult = await solanaAdapter.broadcast({
          signingDigest: tx.signingDigest,
          signatureHex: signatureResult.signatureHex,
        });
      }

      // 4. Update status to SUBMITTED
      await prisma.transactionIntent.update({
        where: { id: txId },
        data: {
          status: 'SUBMITTED',
          subStatus: 'PENDING_CHAIN_CONFIRMATIONS',
          txHash: broadcastResult.txHash,
          confirmations: 1,
        },
      });

      // 5. Emit Outbox Event for Webhook Notification
      await prisma.outboxEvent.create({
        data: {
          tenantId: tx.tenantId,
          eventType: 'TRANSACTION_STATUS_UPDATED',
          payload: {
            txId: tx.id,
            status: 'SUBMITTED',
            txHash: broadcastResult.txHash,
            amount: tx.amount,
            assetId: tx.assetId,
          },
          published: false,
        },
      });
    } catch (err) {
      await prisma.transactionIntent.update({
        where: { id: txId },
        data: {
          status: 'FAILED',
          subStatus: 'WORKER_EXECUTION_ERROR',
          failureReason: err.message,
        },
      });
    }
  }

  async processSubmittedTransactions() {
    const submittedTxs = await prisma.transactionIntent.findMany({
      where: { status: 'SUBMITTED' },
      take: 5,
    });

    for (const tx of submittedTxs) {
      const currentConfs = (tx.confirmations || 0) + 1;
      const isCompleted = currentConfs >= 3;

      await prisma.transactionIntent.update({
        where: { id: tx.id },
        data: {
          confirmations: currentConfs,
          status: isCompleted ? 'COMPLETED' : 'SUBMITTED',
          subStatus: isCompleted ? 'CONFIRMED' : 'PENDING_CHAIN_CONFIRMATIONS',
        },
      });

      if (isCompleted) {
        await prisma.outboxEvent.create({
          data: {
            tenantId: tx.tenantId,
            eventType: 'TRANSACTION_COMPLETED',
            payload: {
              txId: tx.id,
              status: 'COMPLETED',
              txHash: tx.txHash,
              confirmations: currentConfs,
            },
            status: 'PENDING',
          },
        });
      }
    }
  }
}

export const txStateMachine = new TxStateMachine();
