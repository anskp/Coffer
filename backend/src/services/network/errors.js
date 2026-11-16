/**
 * @file services/network/errors.js
 * @description Normalized Error Classes for Blockchain Network & RPC Provider Operations.
 */

export class NetworkError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'NetworkError';
    this.code = code;
    this.details = details;
    this.timestamp = new Date();
  }
}

export class NetworkNotFoundError extends NetworkError {
  constructor(networkId) {
    super('NETWORK_NOT_FOUND', `Network '${networkId}' was not found in registry`, { networkId });
  }
}

export class NetworkDisabledError extends NetworkError {
  constructor(networkId) {
    super('NETWORK_DISABLED', `Network '${networkId}' is disabled or in read-only maintenance mode`, { networkId });
  }
}

export class RpcChainIdMismatchError extends NetworkError {
  constructor(expectedChainId, receivedChainId, rpcUrl) {
    super(
      'RPC_CHAIN_ID_MISMATCH',
      `RPC endpoint reported chain ID ${receivedChainId}, but network configuration requires ${expectedChainId}`,
      { expectedChainId: String(expectedChainId), receivedChainId: String(receivedChainId), rpcUrl }
    );
  }
}

export class RpcUnavailableError extends NetworkError {
  constructor(networkId, message = 'All configured RPC providers are unreachable') {
    super('RPC_UNAVAILABLE', message, { networkId });
  }
}

export class InvalidAddressError extends NetworkError {
  constructor(address, reason = 'Address is not a valid 20-byte EVM address') {
    super('INVALID_ADDRESS', reason, { address });
  }
}

export class CalldataNotAllowedError extends NetworkError {
  constructor() {
    super('CALLDATA_NOT_ALLOWED', 'Contract interaction and non-empty calldata are strictly forbidden in EOA custody');
  }
}

export class ContractCreationNotAllowedError extends NetworkError {
  constructor() {
    super('CONTRACT_CREATION_NOT_ALLOWED', 'Contract deployment is strictly forbidden in EOA custody');
  }
}

export class InsufficientFundsError extends NetworkError {
  constructor(required, available) {
    super(
      'INSUFFICIENT_FUNDS',
      `Insufficient spendable funds: required ${required} wei, available ${available} wei`,
      { required: String(required), available: String(available) }
    );
  }
}

export class FeeCeilingExceededError extends NetworkError {
  constructor(estimatedFee, maxCeiling) {
    super(
      'FEE_CEILING_EXCEEDED',
      `Estimated fee ${estimatedFee} wei exceeds authorized ceiling of ${maxCeiling} wei`,
      { estimatedFee: String(estimatedFee), maxCeiling: String(maxCeiling) }
    );
  }
}

