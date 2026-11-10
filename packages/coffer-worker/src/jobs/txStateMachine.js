/**
 * @file txStateMachine.js
 * @description Background state machine progressing TransactionIntents through lifecycle stages.
 * Incorporates Pre-broadcast verification and strict separation between transaction state and indexer data.
 */

export class TxStateMachineWorker {
  /**
   * @param {object} params
   * @param {object} params.prismaClient
   * @param {object} params.signerProvider
   * @param {object} params.chainAdapters - Map of chainKey -> ChainAdapter instance
   */
  constructor({ prismaClient, signerProvider, chainAdapters }) {
    this.prisma = prismaClient;
    this.signerProvider = signerProvider;
    this.chainAdapters = chainAdapters || new Map();
  }

  /**
   * Runs a single progression sweep across pending transaction intents.
   */
  async progressPendingTransactions() {
    if (!this.prisma) return;

    // 1. Process QUEUED transactions (Ready for signing)
    const queuedTxs = await this.prisma.transactionIntent.findMany({
      where: { status: 'QUEUED' },
      include: { sourceWallet: { include: { addresses: true, keyReference: true } }, vaultAccount: true },
      take: 10,
    });

    for (const tx of queuedTxs) {
      await this._executeSigningCeremony(tx);
    }

    // 2. Process SIGNED transactions (Ready for pre-broadcast verification and broadcast)
    const signedTxs = await this.prisma.transactionIntent.findMany({
      where: { status: 'SIGNED' },
      include: { sourceWallet: { include: { addresses: true } } },
      take: 10,
    });

    for (const tx of signedTxs) {
      await this._verifyAndBroadcastTransaction(tx);
    }
  }

  async _executeSigningCeremony(tx) {
    try {
      await this.prisma.transactionIntent.update({
        where: { id: tx.id },
        data: { status: 'SIGNING' },
      });

      const adapter = this.chainAdapters.get(tx.chainKey);
      if (!adapter) {
        throw new Error(`No chain adapter registered for chain ${tx.chainKey}`);
      }

      const sourceAddress = tx.sourceWallet?.addresses?.[0]?.address || tx.sourceWalletId;

      // 1. Build chain transaction and signing digest
      const { signingDigestHex, serializedUnsignedTx } = await adapter.buildTransactionDigest({
        fromAddress: sourceAddress,
        toAddress: tx.destinationAddress,
        amount: tx.amount,
      });

      // 2. Construct Refined Authorization Grant
      const authGrant = {
        grantId: `grnt_${tx.id}_${Date.now()}`,
        tenantId: tx.tenantId,
        cofferKeyId: tx.sourceWallet.keyReferenceId,
        mpciumKeyId: tx.sourceWallet.keyReference?.mpciumKeyId || null,
        chainKey: tx.chainKey,
        signingAlgorithm: tx.chainKey.includes('SOL') ? 'EDDSA_ED25519' : 'ECDSA_SECP256K1',
        intentId: tx.id,
        policyVersion: 1,
        approvalReference: ['sys_approver_auto'],
        signingDigest: signingDigestHex,
        allowedQuorum: ['node-1', 'node-2', 'node-3'],
        threshold: 2,
        nonce: `nonce_${Date.now()}_${tx.id.slice(0, 8)}`,
        expiresAt: Math.floor(Date.now() / 1000) + 30, // 30s TTL
        policySignature: 'mock_policy_sig_for_testing',
      };

      // 3. Call SignerProvider (MPCIUM)
      const signature = await this.signerProvider.signDigest(
        authGrant,
        tx.sourceWallet.keyReferenceId,
        signingDigestHex
      );

      // 4. Assemble raw signed transaction
      const rawTxSigned = adapter.assembleSignedTransaction(serializedUnsignedTx, signature);

      await this.prisma.transactionIntent.update({
        where: { id: tx.id },
        data: {
          status: 'SIGNED',
          signingDigest: signingDigestHex,
          rawTxSigned,
        },
      });

      // Enqueue Outbox Event
      await this.prisma.outboxEvent.create({
        data: {
          tenantId: tx.tenantId,
          eventType: 'TRANSACTION_STATUS_UPDATED',
          payload: { txId: tx.id, status: 'SIGNED' },
        },
      });
    } catch (err) {
      console.error(`[TX WORKER] Signing failed for tx ${tx.id}:`, err.message);
      await this.prisma.transactionIntent.update({
        where: { id: tx.id },
        data: { status: 'FAILED', failureReason: err.message },
      });
    }
  }

  async _verifyAndBroadcastTransaction(tx) {
    try {
      const adapter = this.chainAdapters.get(tx.chainKey);
      if (!adapter) {
        throw new Error(`No adapter for ${tx.chainKey}`);
      }

      const sourceAddress = tx.sourceWallet?.addresses?.[0]?.address || '';

      // Refinement 4: Pre-Broadcast Signature & Payload Verification
      if (adapter.verifyPreBroadcast && sourceAddress) {
        const verifyResult = await adapter.verifyPreBroadcast(tx.rawTxSigned, {
          expectedFromAddress: sourceAddress,
          expectedDigestHex: tx.signingDigest,
        });

        if (!verifyResult.verified) {
          throw new Error(`PRE_BROADCAST_SECURITY_CHECK_FAILED: ${verifyResult.error}`);
        }
      }

      await this.prisma.transactionIntent.update({
        where: { id: tx.id },
        data: { status: 'BROADCASTING' },
      });

      // Broadcast transaction
      const { txHash } = await adapter.broadcastTransaction(tx.rawTxSigned);

      await this.prisma.transactionIntent.update({
        where: { id: tx.id },
        data: {
          status: 'SUBMITTED',
          txHash,
        },
      });

      // Record transaction attempt
      await this.prisma.transactionAttempt.create({
        data: {
          intentId: tx.id,
          txHash,
          status: 'SUBMITTED',
        },
      });

      // Enqueue Outbox Event
      await this.prisma.outboxEvent.create({
        data: {
          tenantId: tx.tenantId,
          eventType: 'TRANSACTION_STATUS_UPDATED',
          payload: { txId: tx.id, status: 'SUBMITTED', txHash },
        },
      });
    } catch (err) {
      console.error(`[TX WORKER] Broadcast failed for tx ${tx.id}:`, err.message);
      await this.prisma.transactionIntent.update({
        where: { id: tx.id },
        data: { status: 'FAILED', failureReason: err.message },
      });
    }
  }
}
