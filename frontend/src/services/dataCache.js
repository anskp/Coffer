/**
 * @file services/dataCache.js
 * @description Zero-dependency in-memory cache for institutional console state.
 * Preserves previously fetched valid data across client-side page navigation,
 * completely eliminating mock data flashing and preventing redundant skeleton triggers.
 */

const cache = {
  vaults: null,
  assets: null,
  dashboard: null,
  transfers: null,
  nfts: null,
  whitelisted: null,
  timestamp: {},
};

export const dataCache = {
  getVaults() {
    return cache.vaults;
  },
  setVaults(data) {
    if (Array.isArray(data)) {
      cache.vaults = data;
      cache.timestamp.vaults = Date.now();
    }
  },

  getAssets() {
    return cache.assets;
  },
  setAssets(data) {
    if (Array.isArray(data)) {
      cache.assets = data;
      cache.timestamp.assets = Date.now();
    }
  },

  getDashboard() {
    return cache.dashboard;
  },
  setDashboard(data) {
    if (data && typeof data === 'object') {
      cache.dashboard = data;
      cache.timestamp.dashboard = Date.now();
    }
  },

  getTransfers() {
    return cache.transfers;
  },
  setTransfers(data) {
    if (Array.isArray(data)) {
      cache.transfers = data;
      cache.timestamp.transfers = Date.now();
    }
  },

  getNfts() {
    return cache.nfts;
  },
  setNfts(data) {
    if (data && typeof data === 'object') {
      cache.nfts = data;
      cache.timestamp.nfts = Date.now();
    }
  },

  getWhitelisted() {
    return cache.whitelisted;
  },
  setWhitelisted(data) {
    if (Array.isArray(data)) {
      cache.whitelisted = data;
      cache.timestamp.whitelisted = Date.now();
    }
  },

  getDeveloper() {
    return cache.developer;
  },
  setDeveloper(data) {
    if (data && typeof data === 'object') {
      cache.developer = data;
      cache.timestamp.developer = Date.now();
    }
  },

  clear() {
    cache.vaults = null;
    cache.assets = null;
    cache.dashboard = null;
    cache.transfers = null;
    cache.nfts = null;
    cache.whitelisted = null;
    cache.developer = null;
    cache.timestamp = {};
  },
};

