/**
 * @file services/indexer/fystackEventConsumer.js
 * @description NATS JetStream event consumer for Fystack Multi-Chain Indexer events.
 * COFFER Part 3 / Institutional Custody Architecture.
 */

import { connect, JSONCodec, AckPolicy, DeliverPolicy } from 'nats';
import { config } from '../../config/index.js';
import { prisma as cofferDb } from '../../db.js';
import { outboxDispatcher } from '../../worker/outboxDispatcher.js';
import { networkRegistry } from '../network/networkRegistry.js';

const jc = JSONCodec();

export class FystackEventConsumer {
  constructor(options = {}) {
    this.natsUrl = options.natsUrl || config.indexer?.natsUrl || 'nats://127.0.0.1:4222';
    this.streamName = options.streamName || 'transfer';
    this.subject = options.subject || 'transfer.event.dispatch';
    this.consumerName = options.consumerName || 'coffer-deposit-processor';
    this.nc = null;
    this.js = null;
    this.consumeContext = null;
    this.isRunning = false;
    this.metrics = {
      processedEvents: 0,
      matchedDeposits: 0,
      rejectedUnmonitored: 0,
      errors: 0,
      lastEventTimestamp: null,
    };
  }

  /**
   * Initializes connection and starts JetStream event listener
   */
  async start() {
    if (this.isRunning) return;

    try {
      this.nc = await connect({
        servers: [this.natsUrl],
        reconnect: true,
        maxReconnectAttempts: 10,
        reconnectTimeWait: 2000,
      });

      this.js = this.nc.jetstream();
      const jsm = await this.nc.jetstreamManager();

      // Ensure stream exists with wildcard subjects matching transfer events
      try {
        await jsm.streams.info(this.streamName);
      } catch {
        await jsm.streams.add({
          name: this.streamName,
          subjects: ['transfer.event.*', 'transfer.event.dispatch', 'transfer.>'],
        });
      }

      // Add or update durable consumer
      try {
        await jsm.consumers.add(this.streamName, {
          durable_name: this.consumerName,
          deliver_policy: DeliverPolicy.All,
          ack_policy: AckPolicy.Explicit,
          filter_subject: this.subject,
        });
      } catch (err) {
        // Consumer may already exist
      }

      const consumer = await this.js.consumers.get(this.streamName, this.consumerName);
      this.consumeContext = await consumer.consume();
      this.isRunning = true;

      // Start asynchronous consumer loop
      (async () => {
        for await (const msg of this.consumeContext) {
          try {
            await this.processMessage(msg);
            msg.ack();
          } catch (err) {
            this.metrics.errors++;
            console.error(`[FystackEventConsumer] Message processing error: ${err.message}`);
            // Retry later
            msg.nak();
          }
        }
      })().catch((err) => {
        if (this.isRunning) {
          console.error(`[FystackEventConsumer] Consumer stream terminated: ${err.message}`);
        }
      });

      console.info(`[FystackEventConsumer] Subscribed to NATS JetStream '${this.streamName}' -> '${this.subject}'`);
    } catch (err) {
      console.warn(`[FystackEventConsumer] NATS JetStream connection warning: ${err.message}`);
    }
  }

  /**
   * Processes a single transaction event from Fystack Indexer
   * @param {object} msg NATS JetStream message
   */
  async processMessage(msg) {
    let event;
    try {
      event = jc.decode(msg.data);
    } catch {
      event = JSON.parse(new TextDecoder().decode(msg.data));
    }

    return await this.handleTransactionEvent(event);
  }

  /**
   * Core Transaction Event Handler with COFFER Authoritative Verification
   * @param {object} txEvent Fystack Transaction Event
   */
  async handleTransactionEvent(txEvent) {
    this.metrics.processedEvents++;
    this.metrics.lastEventTimestamp = new Date().toISOString();

    const {
      txHash,
      networkId: rawNetworkId,
      blockNumber,
      blockHash,
      transferIndex,
      fromAddress,
      toAddress,
      assetAddress,
      amount,
      confirmations = 1,
      status: txStatus,
      direction = 'in',
    } = txEvent;

    if (!toAddress || !txHash) {
      return { status: 'skipped', reason: 'invalid_event_payload' };
    }

    // 1. Authoritative verification: Confirm toAddress belongs to an active COFFER wallet
    // This strictly mitigates any Bloom filter false positives from the indexer
    const monitored = await cofferDb.walletAddress.findFirst({
      where: { address: toAddress },
      include: {
        wallet: {
          include: {
            vaultAccount: true,
          },
        },
        network: true,
      },
    });

    if (!monitored) {
      this.metrics.rejectedUnmonitored++;
      return { status: 'rejected', reason: 'unmonitored_address_false_positive', address: toAddress };
    }

    this.metrics.matchedDeposits++;

    // 2. Resolve target network
    const networkId = monitored.networkId || monitored.network?.id || this.normalizeNetworkId(rawNetworkId);

    // 3. Resolve asset identifier
    let assetId = 'ETH';
    if (assetAddress && assetAddress !== '0x0000000000000000000000000000000000000000') {
      const assetRecord = await cofferDb.asset.findFirst({
        where: { contractAddress: assetAddress },
      });
      assetId = assetRecord ? assetRecord.symbol : assetAddress;
    } else {
      const net = await networkRegistry.getNetwork(networkId).catch(() => null);
      assetId = net?.nativeCurrency?.symbol || 'ETH';
    }

    // 4. Derive Deposit Status based on confirmation count
    const confCount = Number(confirmations) || 1;
    let depositStatus = 'DETECTED';
    if (confCount >= 12) {
      depositStatus = 'FINALIZED';
    } else if (confCount >= 3) {
      depositStatus = 'CONFIRMED';
    } else if (confCount >= 1) {
      depositStatus = 'CONFIRMING';
    }

    const txIdx = Number(transferIndex) || 0;

    // 5. Idempotent Upsert in coffer_db.Deposit
    const tenantId = monitored.wallet.vaultAccount.tenantId;
    const workspaceId = monitored.wallet.vaultAccount.workspaceId;

    const deposit = await cofferDb.deposit.upsert({
      where: {
        networkId_txHash_txIndex: {
          networkId,
          txHash,
          txIndex: txIdx,
        },
      },
      create: {
        tenantId,
        workspaceId,
        vaultAccountId: monitored.wallet.vaultAccountId,
        walletId: monitored.walletId,
        networkId,
        address: toAddress,
        assetId,
        txHash,
        txIndex: txIdx,
        blockNumber: BigInt(blockNumber || 0),
        blockHash: blockHash || '0x0',
        fromAddress: fromAddress || '0x0',
        amount: String(amount || '0'),
        confirmations: confCount,
        status: depositStatus,
        observedAt: new Date(),
        confirmedAt: depositStatus === 'CONFIRMED' || depositStatus === 'FINALIZED' ? new Date() : null,
      },
      update: {
        confirmations: confCount,
        status: depositStatus,
        confirmedAt: (depositStatus === 'CONFIRMED' || depositStatus === 'FINALIZED') ? new Date() : undefined,
      },
    });

    // 6. Update Balance Snapshot for the wallet address
    try {
      const existingSnapshot = await cofferDb.balanceSnapshot.findFirst({
        where: {
          networkId,
          address: toAddress,
          assetId,
        },
      });

      const currentTotal = existingSnapshot ? BigInt(existingSnapshot.totalBalance) : 0n;
      const depositAmt = BigInt(amount || '0');
      const newTotal = (currentTotal + depositAmt).toString();

      if (existingSnapshot) {
        await cofferDb.balanceSnapshot.update({
          where: { id: existingSnapshot.id },
          data: {
            totalBalance: newTotal,
            spendableBalance: newTotal,
            blockNumber: BigInt(blockNumber || 0),
            lastCheckedAt: new Date(),
          },
        });
      } else {
        await cofferDb.balanceSnapshot.create({
          data: {
            networkId,
            walletId: monitored.walletId,
            address: toAddress,
            assetId,
            totalBalance: newTotal,
            spendableBalance: newTotal,
            blockNumber: BigInt(blockNumber || 0),
            freshness: 'FRESH',
          },
        });
      }
    } catch (err) {
      console.warn(`[FystackEventConsumer] Balance snapshot update non-fatal error: ${err.message}`);
    }

    // 7. Dispatch Webhook Event into Outbox
    try {
      const eventType = depositStatus === 'CONFIRMED' || depositStatus === 'FINALIZED' ? 'DEPOSIT_CONFIRMED' : 'DEPOSIT_DETECTED';
      await cofferDb.outboxEvent.create({
        data: {
          tenantId,
          eventType,
          payload: {
            depositId: deposit.id,
            vaultAccountId: monitored.wallet.vaultAccountId,
            walletId: monitored.walletId,
            networkId,
            address: toAddress,
            assetId,
            amount: deposit.amount,
            txHash: deposit.txHash,
            confirmations: deposit.confirmations,
            status: deposit.status,
          },
        },
      });
    } catch (err) {
      console.warn(`[FystackEventConsumer] Webhook enqueue non-fatal error: ${err.message}`);
    }

    return {
      status: 'processed',
      depositId: deposit.id,
      depositStatus: deposit.status,
      confirmations: deposit.confirmations,
    };
  }

  /**
   * Normalizes Fystack network identifier to COFFER network ID
   * @param {string} rawId
   * @returns {string}
   */
  normalizeNetworkId(rawId = '') {
    const id = rawId.toLowerCase().replace(/_/g, '-');
    if (id === 'ethereum-mainnet') return 'ethereum-mainnet';
    if (id === 'ethereum-sepolia') return 'ethereum-sepolia';
    if (id === 'bitcoin-mainnet') return 'bitcoin-mainnet';
    if (id === 'bitcoin-testnet') return 'bitcoin-testnet';
    if (id === 'solana') return 'solana-mainnet';
    if (id === 'solana-devnet') return 'solana-devnet';
    if (id === 'tron-mainnet') return 'tron-mainnet';
    if (id === 'tron-testnet') return 'tron-nile';
    return id || 'ethereum-sepolia';
  }

  /**
   * Retrieves consumer status & metrics
   */
  getStatus() {
    return {
      running: this.isRunning,
      natsUrl: this.natsUrl,
      stream: this.streamName,
      subject: this.subject,
      consumer: this.consumerName,
      metrics: { ...this.metrics },
    };
  }

  /**
   * Stops the consumer and disconnects NATS
   */
  async stop() {
    if (!this.isRunning) return;
    this.isRunning = false;
    if (this.consumeContext) {
      try {
        await this.consumeContext.stop();
      } catch {}
      this.consumeContext = null;
    }
    if (this.nc) {
      try {
        await this.nc.drain();
      } catch {}
      this.nc = null;
    }
  }
}

export const fystackEventConsumer = new FystackEventConsumer();
