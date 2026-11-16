/**
 * @file services/signer/providerFactory.js
 * @description Factory for resolving the active SignerProvider implementation.
 */

import { MpciumSignerProvider } from './MpciumSignerProvider.js';
import { MockSignerProvider } from './MockSignerProvider.js';

let activeProviderInstance = null;

export function getSignerProvider() {
  if (activeProviderInstance) {
    return activeProviderInstance;
  }

  const providerType = (process.env.SIGNER_PROVIDER || 'mpcium').toLowerCase();

  if (providerType === 'mock') {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('FATAL SECURITY VIOLATION: MockSignerProvider cannot be used in production mode');
    }
    activeProviderInstance = new MockSignerProvider();
  } else {
    activeProviderInstance = new MpciumSignerProvider({
      baseUrl: process.env.MPCIUM_GATEWAY_URL || 'http://localhost:50051',
    });
  }

  return activeProviderInstance;
}

export function setSignerProvider(provider) {
  activeProviderInstance = provider;
}

