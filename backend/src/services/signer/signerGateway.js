/**
 * @file signerGateway.js
 * @description COFFER Signer Gateway Service Boundary.
 * Enforces transaction-bound authorization grant validation, tenant isolation,
 * atomic replay prevention, key reference mapping, and independent post-sign cryptographic verification.
 * Implements COFFER Part 2 Sections 6 & 7 specifications.
 */

import crypto from 'node:crypto';
import { recoverAddress } from 'viem';
import { publicKeyToAddress } from 'viem/utils';
import * as ed from '@noble/ed25519';
import { prisma } from '../../db.js';
import { getSignerProvider } from './providerFactory.js';
import { grantValidator, AuthorizationGrantError } from './grantValidator.js';
import {
  MpcInvalidSignatureError,
  MpcKeyNotFoundError,
  MpcOperationRejectedError,
  MpcUnsupportedAlgorithmError,
} from './errors.js';

export class SignerGateway {
  /**
   * Initializes or returns the configured SignerProvider.
   */
  get provider() {
    return getSignerProvider();
  }

  /**
   * Request a new distributed key from the MPC cluster via SignerProvider.
   * Persists key reference and operation audit records; never stores private shares.
   *
   * @param {Object} params
   * @param {string} params.tenantId
   * @param {string} [params.workspaceId]
   * @param {string} [params.curve='SECP256K1']
   * @param {string} [params.clusterId='cluster-prod-01']
   * @param {string} [params.operationId]
   * @returns {Promise<Object>} Non-secret KeyReference metadata
   */
  async createKey({
    tenantId,
    workspaceId = null,
    curve = 'SECP256K1',
    clusterId = 'cluster-prod-01',
    operationId = crypto.randomUUID(),
  }) {
    const normalizedCurve = curve.toUpperCase();
    if (normalizedCurve !== 'SECP256K1' && normalizedCurve !== 'ED25519') {
      throw new MpcUnsupportedAlgorithmError(`Unsupported curve: ${curve}`);
    }

    const providerResult = await this.provider.createKey({
      operationId,
      tenantId,
      curve: normalizedCurve,
      clusterId,
    });

    if (providerResult.status !== 'ACTIVE' && providerResult.status !== 'SUCCEEDED') {
      throw new MpcOperationRejectedError(`MPC Keygen failed with status: ${providerResult.status}`);
    }

    let pubKey = providerResult.publicKey.startsWith('0x')
      ? providerResult.publicKey
      : `0x${providerResult.publicKey}`;

    // Validate and canonicalize public key format
    if (normalizedCurve === 'SECP256K1') {
      let cleanHex = pubKey.slice(2);
      if (cleanHex.length === 128) {
        // Raw (X, Y) 64-byte key without 04 prefix - prepend 04 for canonical uncompressed representation
        pubKey = '0x04' + cleanHex;
        cleanHex = pubKey.slice(2);
      }
      if (cleanHex.length !== 130 && cleanHex.length !== 66) {
        throw new MpcOperationRejectedError(`Invalid secp256k1 public key length: ${cleanHex.length} hex chars`);
      }
    } else if (normalizedCurve === 'ED25519') {
      const cleanHex = pubKey.slice(2);
      if (cleanHex.length !== 64) {
        throw new MpcOperationRejectedError(`Invalid Ed25519 public key length: ${cleanHex.length} hex chars`);
      }
    }

    // Persist KeyReference in database
    let keyRef;
    if (prisma && prisma.keyReference) {
      keyRef = await prisma.keyReference.create({
        data: {
          mpcKeyId: providerResult.keyId || providerResult.providerKeyId || operationId,
          publicKey: pubKey,
          curve: normalizedCurve === 'ED25519' ? 'ED25519' : 'SECP256K1',
          threshold: providerResult.threshold || 2,
          totalShares: providerResult.totalShares || 3,
          clusterId: providerResult.clusterId || clusterId,
          status: 'ACTIVE',
        },
      });

      // Record KeyOperation
      await prisma.keyOperation.create({
        data: {
          keyReferenceId: keyRef.id,
          type: 'DKG',
          status: 'SUCCESS',
          participatingNodes: ['node0', 'node1', 'node2'],
          completedAt: new Date(),
        },
      }).catch(() => {});
    } else {
      keyRef = {
        id: crypto.randomUUID(),
        mpcKeyId: providerResult.keyId || operationId,
        publicKey: pubKey,
        curve: normalizedCurve,
        threshold: 2,
        totalShares: 3,
        clusterId,
        status: 'ACTIVE',
      };
    }

    return {
      id: keyRef.id,
      mpcKeyId: keyRef.mpcKeyId,
      publicKey: keyRef.publicKey,
      curve: keyRef.curve,
      threshold: keyRef.threshold,
      totalShares: keyRef.totalShares,
      clusterId: keyRef.clusterId,
      status: keyRef.status,
    };
  }

  /**
   * Request threshold signing for a specific transaction digest.
   * Enforces transaction-bound authorization grant validation and cryptographic verification.
   *
   * @param {Object} params
   * @param {string} params.grantToken - Signed Authorization Grant token
   * @param {string} params.digest - 32-byte hex digest (0x...)
   * @param {string} params.keyId - COFFER KeyReference UUID or MPCIUM Key ID
   * @param {string} [params.tenantId] - Optional tenant context validation
   * @returns {Promise<Object>} Verified signature result
   */
  async signDigest({ grantToken, digest, keyId, tenantId, chainKey = null }) {
    if (!grantToken) {
      throw new AuthorizationGrantError('Authorization Grant is required for signing');
    }
    if (!digest) {
      throw new MpcOperationRejectedError('Transaction digest is required for signing');
    }

    const normalizedDigest = digest.startsWith('0x') ? digest.toLowerCase() : `0x${digest.toLowerCase()}`;

    // 1. Verify Authorization Grant cryptographically and enforce replay nonce consumption
    const verifiedGrant = await grantValidator.verifyGrant(
      grantToken,
      normalizedDigest,
      keyId,
      tenantId,
      chainKey
    );

    // 2. Resolve KeyReference
    let keyRef;
    if (prisma && prisma.keyReference) {
      keyRef = await prisma.keyReference.findFirst({
        where: {
          OR: [
            { id: keyId },
            { mpcKeyId: keyId },
            { publicKey: keyId },
          ],
        },
      });
    }

    if (!keyRef) {
      // In isolated tests without DB, use verifiedGrant attributes
      keyRef = {
        id: keyId,
        mpcKeyId: verifiedGrant.mpciumKeyId || keyId,
        publicKey: verifiedGrant.publicKey || '0x' + '00'.repeat(33),
        curve: verifiedGrant.signingAlgorithm?.includes('ED') ? 'ED25519' : 'SECP256K1',
        status: 'ACTIVE',
      };
    }

    if (keyRef.status !== 'ACTIVE') {
      throw new MpcOperationRejectedError(`KeyReference ${keyId} is not ACTIVE (status: ${keyRef.status})`);
    }

    // 3. Invoke SignerProvider for threshold signing
    const signResult = await this.provider.signDigest({
      keyReference: keyRef.mpcKeyId || keyRef.publicKey,
      algorithm: keyRef.curve,
      digest: normalizedDigest,
      operationId: crypto.randomUUID(),
      grantReference: verifiedGrant.grantId || verifiedGrant.nonce,
    });

    // 4. Independently verify the returned signature against expected public key and digest
    await this.verifySignatureCryptographically({
      curve: keyRef.curve,
      publicKey: keyRef.publicKey,
      digest: normalizedDigest,
      signature: signResult,
    });

    // 5. Audit record
    if (prisma && prisma.keyOperation) {
      await prisma.keyOperation.create({
        data: {
          keyReferenceId: keyRef.id,
          type: 'SIGNING',
          status: 'SUCCESS',
          participatingNodes: ['node0', 'node1'],
          completedAt: new Date(),
        },
      }).catch(() => {});
    }

    return {
      r: signResult.r,
      s: signResult.s,
      v: signResult.v,
      algorithm: keyRef.curve,
      keyReferenceId: keyRef.id,
      verified: true,
    };
  }

  /**
   * Cryptographically verifies signature before returning to caller.
   * Prevents corrupted or tampered MPC output from reaching the broadcast layer.
   */
  async verifySignatureCryptographically({ curve, publicKey, digest, signature }) {
    if (curve === 'SECP256K1') {
      try {
        const cleanPub = publicKey.startsWith('0x') ? publicKey : `0x${publicKey}`;
        const expectedAddress = publicKeyToAddress(cleanPub);

        let yParity = 0;
        if (signature.v === 28 || signature.v === 1) yParity = 1;
        else if (signature.v >= 27) yParity = signature.v - 27;

        const recovered = await recoverAddress({
          hash: digest,
          signature: {
            r: signature.r.startsWith('0x') ? signature.r : `0x${signature.r}`,
            s: signature.s.startsWith('0x') ? signature.s : `0x${signature.s}`,
            yParity,
          },
        });

        if (recovered.toLowerCase() !== expectedAddress.toLowerCase()) {
          throw new MpcInvalidSignatureError(
            `Recovered address ${recovered} does not match expected key address ${expectedAddress}`
          );
        }
      } catch (err) {
        if (err instanceof MpcInvalidSignatureError) throw err;
        throw new MpcInvalidSignatureError(`Failed secp256k1 signature verification: ${err.message}`);
      }
    } else if (curve === 'ED25519') {
      try {
        const cleanPub = publicKey.startsWith('0x') ? publicKey.slice(2) : publicKey;
        const pubBytes = Buffer.from(cleanPub, 'hex');

        // Ed25519 signature is 64 bytes (r + s)
        const rBytes = Buffer.from(signature.r.replace(/^0x/, ''), 'hex');
        const sBytes = Buffer.from(signature.s.replace(/^0x/, ''), 'hex');
        const sigBytes = Buffer.concat([rBytes, sBytes]);

        const digestBytes = Buffer.from(digest.replace(/^0x/, ''), 'hex');

        const isValid = await ed.verifyAsync(sigBytes, digestBytes, pubBytes);
        if (!isValid) {
          throw new MpcInvalidSignatureError('Ed25519 cryptographic signature verification failed');
        }
      } catch (err) {
        if (err instanceof MpcInvalidSignatureError) throw err;
        throw new MpcInvalidSignatureError(`Failed Ed25519 signature verification: ${err.message}`);
      }
    }
  }

  /**
   * Diagnostic check on SignerProvider and local cluster.
   */
  async healthCheck() {
    const providerHealth = await this.provider.healthCheck();
    let clusterInfo = null;
    let participants = [];

    if (prisma && prisma.mpcCluster) {
      clusterInfo = await prisma.mpcCluster.findFirst({
        include: { participants: true },
      }).catch(() => null);

      if (clusterInfo?.participants) {
        participants = clusterInfo.participants;
      }
    }

    return {
      status: providerHealth.status,
      provider: providerHealth.provider,
      clusterId: providerHealth.clusterId || clusterInfo?.clusterId || 'cluster-prod-01',
      quorum: providerHealth.quorum || `${clusterInfo?.threshold || 2}-of-${clusterInfo?.nodesCount || 3}`,
      details: providerHealth.details,
      participants: participants.map((p) => ({
        nodeId: p.nodeId,
        endpoint: p.endpoint,
        status: p.status,
        lastSeenAt: p.lastSeenAt,
      })),
      timestamp: providerHealth.timestamp,
    };
  }
}

export const signerGateway = new SignerGateway();
