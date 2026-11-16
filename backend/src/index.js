/**
 * @file index.js
 * @description Main server entrypoint for COFFER Custody Infrastructure.
 */

import { app } from './app.js';
import { config } from './config/index.js';
import { prisma } from './db.js';
import { txStateMachine } from './worker/txStateMachine.js';
import { outboxDispatcher } from './worker/outboxDispatcher.js';
import { indexerAddressSync } from './services/indexer/indexerAddressSync.js';
import { fystackEventConsumer } from './services/indexer/fystackEventConsumer.js';

async function startServer() {
  try {
    // 1. Verify Database Connection
    await prisma.$connect();
    console.log('[COFFER] Core database connected successfully');

    // 2. Start Background Workers & Indexer JetStream
    txStateMachine.start(2500);
    outboxDispatcher.start(3500);
    await indexerAddressSync.syncAllCofferAddresses().catch(err => console.warn('[COFFER] Initial indexer address sync warning:', err.message));
    await fystackEventConsumer.start().catch(err => console.warn('[COFFER] Fystack event consumer start warning:', err.message));
    console.log('[COFFER] State machine, Outbox & Indexer JetStream consumers active');

    // 3. Listen on HTTP Port
    const server = app.listen(config.port, () => {
      console.log(`[COFFER] Institutional Custody Server running on port ${config.port}`);
      console.log(`[COFFER] Fireblocks Facade mounted at http://localhost:${config.port}/v1`);
      console.log(`[COFFER] Console API mounted at http://localhost:${config.port}/api/console`);
    });

    // Graceful Shutdown
    const shutdown = async (signal) => {
      console.log(`\n[COFFER] Received ${signal}. Shutting down gracefully...`);
      txStateMachine.stop();
      outboxDispatcher.stop();
      await fystackEventConsumer.stop().catch(() => {});
      await indexerAddressSync.close().catch(() => {});
      server.close(() => {
        console.log('[COFFER] HTTP server closed');
      });
      await prisma.$disconnect();
      console.log('[COFFER] Database connections terminated');
      process.exit(0);
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('[COFFER] Fatal startup error:', err);
    process.exit(1);
  }
}

// Only start when invoked directly
if (process.argv[1]?.endsWith('index.js')) {
  startServer();
}

