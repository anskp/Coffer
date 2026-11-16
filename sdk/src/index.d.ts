/**
 * @file sdk/src/index.d.ts
 * @description Type definitions for the official COFFER SDK.
 */

export interface CofferClientConfig {
  /**
   * Scoped API key generated from the COFFER Developer Portal (coff_live_... or coff_test_...)
   */
  apiKey: string;
  /**
   * Base URL of the COFFER API gateway. Defaults to http://127.0.0.1:3000 or production host.
   */
  baseUrl?: string;
  /**
   * Target environment. Defaults to 'sandbox' if key prefix is coff_test_, else 'production'.
   */
  environment?: 'sandbox' | 'production';
  /**
   * Request timeout in milliseconds (default: 30000).
   */
  timeoutMs?: number;
}

export interface VaultAccount {
  id: string;
  name: string;
  vaultType?: 'TREASURY' | 'CLIENT' | 'OPERATIONAL' | 'FEE_STATION' | string;
  autoFuel?: boolean;
  hiddenOnUI?: boolean;
  customerRefId?: string;
  createdAt?: string;
  assets?: AssetWallet[];
}

export interface AssetWallet {
  id: string;
  address: string;
  total: string;
  available: string;
  pending: string;
  frozen: string;
  blockHeight?: string;
  status: string;
}

export interface CreateVaultParams {
  name: string;
  vaultType?: 'TREASURY' | 'CLIENT' | 'OPERATIONAL' | 'FEE_STATION';
  customerRefId?: string;
  autoFuel?: boolean;
  hiddenOnUI?: boolean;
}

export interface CreateWalletParams {
  vaultId: string;
  assetId: string;
}

export interface DeriveAddressParams {
  networkCode?: string;
  customerRefId?: string;
}

export interface WalletAddress {
  id: string;
  address: string;
  networkId?: string;
  derivationPath?: string;
  customerRefId?: string;
}

export interface TransferParams {
  /**
   * Unique source vault identifier
   */
  sourceVaultId: string;
  /**
   * Asset symbol or identifier, e.g. 'ETH_SEPOLIA', 'BTC_TEST', 'SOL_DEVNET', 'TRX_NILE'
   */
  assetId: string;
  /**
   * On-chain destination address (EVM hex, Bitcoin Bech32, Solana Base58, TRON Base58)
   */
  destinationAddress: string;
  /**
   * Transfer amount in strict integer base units (wei, satoshis, lamports, SUN)
   */
  amount: string | bigint;
  /**
   * Priority fee tier (LOW, MEDIUM, HIGH). Default: MEDIUM
   */
  feeLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
  /**
   * Optional client idempotency key to prevent duplicate transfers
   */
  idempotencyKey?: string;
  /**
   * Optional human or audit note
   */
  note?: string;
}

export interface TransferResult {
  id: string;
  status: 'SUBMITTED' | 'QUEUED' | 'PENDING_AUTHORIZATION' | 'PENDING_APPROVAL' | 'PENDING_SIGNATURE' | 'BROADCASTING' | 'CONFIRMING' | 'COMPLETED' | 'CANCELLED' | 'FAILED';
  subStatus?: string;
  txHash?: string;
  assetId: string;
  amount: string;
  destinationAddress: string;
  createdAt?: string;
}

export interface DeveloperApplication {
  id: string;
  name: string;
  description?: string;
  environment: 'SANDBOX' | 'PRODUCTION';
  status: string;
  rateLimitRpm: number;
  apiKeys?: DeveloperApiKey[];
}

export interface DeveloperApiKey {
  id: string;
  keyPrefix: string;
  name: string;
  scopes: string[];
  status: string;
  lastUsedAt?: string;
  createdAt: string;
  apiKey?: string;
}

export interface ApplicationMetrics {
  totalRequests: number;
  totalCalls: number;
  avgLatencyMs: number;
  averageDurationMs: number;
  successRate: string;
  recentLogs?: any[];
  recentEvents?: any[];
}

export interface WebhookEvent<T = any> {
  id: string;
  type: string;
  tenantId: string;
  applicationId?: string;
  payload: T;
  timestamp: string;
}

export declare class CofferClient {
  constructor(config: CofferClientConfig);

  readonly vaults: {
    list(params?: { limit?: number; namePrefix?: string }): Promise<VaultAccount[]>;
    get(vaultId: string): Promise<VaultAccount>;
    create(params: CreateVaultParams): Promise<VaultAccount>;
  };

  readonly wallets: {
    create(params: CreateWalletParams): Promise<AssetWallet>;
    get(vaultId: string, assetId: string): Promise<AssetWallet>;
    deriveAddress(walletId: string, params?: DeriveAddressParams): Promise<WalletAddress>;
  };

  readonly transfers: {
    create(params: TransferParams): Promise<TransferResult>;
    get(transferId: string): Promise<TransferResult>;
    list(params?: { status?: string; assetId?: string; limit?: number }): Promise<TransferResult[]>;
    approve(transferId: string, comment?: string): Promise<{ success: boolean; status: string }>;
    reject(transferId: string, reason?: string): Promise<{ success: boolean; status: string }>;
  };

  readonly developer: {
    listApplications(): Promise<DeveloperApplication[]>;
    getApplication(id: string): Promise<DeveloperApplication>;
    createApplication(params: { name: string; description?: string; environment?: 'SANDBOX' | 'PRODUCTION'; rateLimitRpm?: number }): Promise<DeveloperApplication>;
    generateKey(applicationId: string, params: { name: string; scopes: string[]; expiresAt?: string }): Promise<DeveloperApiKey>;
    revokeKey(applicationId: string, keyId: string): Promise<{ success: boolean; status: string }>;
    getMetrics(applicationId: string): Promise<ApplicationMetrics>;
  };

  readonly webhooks: {
    verifySignature(payload: string | object, signature: string, secret: string): boolean;
    simulateTestDispatch(params: { applicationId?: string; eventType?: string; customPayload?: any; secret?: string }): Promise<{ success: boolean; signature: string; simulatedEvent: any }>;
  };
}

