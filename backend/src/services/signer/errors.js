/**
 * @file services/signer/errors.js
 * @description Normalized, provider-neutral error classes for COFFER Signer and MPC operations.
 */

export class SignerError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'SignerError';
    this.code = code;
    this.details = details;
    this.timestamp = new Date();
  }
}

export class SignerUnavailableError extends SignerError {
  constructor(message = 'MPC Signer Gateway is unreachable', details = {}) {
    super('SIGNER_UNAVAILABLE', message, details);
  }
}

export class MpcQuorumUnavailableError extends SignerError {
  constructor(message = 'Threshold quorum unavailable (insufficient healthy nodes)', details = {}) {
    super('MPC_QUORUM_UNAVAILABLE', message, details);
  }
}

export class MpcOperationRejectedError extends SignerError {
  constructor(message = 'MPC operation rejected by participant cluster', details = {}) {
    super('MPC_OPERATION_REJECTED', message, details);
  }
}

export class MpcOperationTimeoutError extends SignerError {
  constructor(message = 'MPC operation timed out waiting for threshold consensus', details = {}) {
    super('MPC_OPERATION_TIMEOUT', message, details);
  }
}

export class MpcKeyNotFoundError extends SignerError {
  constructor(keyId, message = `MPC key reference '${keyId}' not found in cluster`, details = {}) {
    super('MPC_KEY_NOT_FOUND', message, { keyId, ...details });
  }
}

export class MpcUnsupportedAlgorithmError extends SignerError {
  constructor(algorithm, message = `Algorithm / curve '${algorithm}' is not supported by cluster`, details = {}) {
    super('MPC_UNSUPPORTED_ALGORITHM', message, { algorithm, ...details });
  }
}

export class MpcUnsupportedDerivationError extends SignerError {
  constructor(path, message = `HD derivation path '${path}' is unverified or unsupported`, details = {}) {
    super('MPC_UNSUPPORTED_DERIVATION', message, { path, ...details });
  }
}

export class MpcInvalidSignatureResultError extends SignerError {
  constructor(message = 'Signature returned by MPC cluster failed cryptographic verification', details = {}) {
    super('MPC_INVALID_SIGNATURE_RESULT', message, details);
  }
}
export { MpcInvalidSignatureResultError as MpcInvalidSignatureError };

export class OperationNotSupportedError extends SignerError {
  constructor(operation, message = `Operation '${operation}' is disabled or unsupported in this version`, details = {}) {
    super('OPERATION_NOT_SUPPORTED', message, { operation, ...details });
  }
}
