/**
 * @file context/AuthContext.jsx
 * @description Institutional Auth Context providing session management, token persistence, and RBAC helpers.
 */

import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

export const SUPPORTED_NETWORKS = [
  { code: 'ethereum-sepolia', name: 'Ethereum Sepolia', env: 'TESTNET', chainId: 11155111, symbol: 'ETH' },
  { code: 'ethereum-mainnet', name: 'Ethereum Mainnet', env: 'MAINNET', chainId: 1, symbol: 'ETH' },
  { code: 'bnb-testnet', name: 'BNB Smart Chain Testnet', env: 'TESTNET', chainId: 97, symbol: 'BNB' },
  { code: 'bnb-mainnet', name: 'BNB Smart Chain Mainnet', env: 'MAINNET', chainId: 56, symbol: 'BNB' },
];

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('coffer_access_token'));
  const [refreshToken, setRefreshToken] = useState(() => localStorage.getItem('coffer_refresh_token'));
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('coffer_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [activeWorkspace, setActiveWorkspace] = useState(() => {
    const saved = localStorage.getItem('coffer_workspace');
    return saved ? JSON.parse(saved) : null;
  });
  const [selectedNetwork, setSelectedNetwork] = useState(() => {
    return localStorage.getItem('coffer_selected_network') || 'ethereum-sepolia';
  });
  const [loading, setLoading] = useState(true);

  const handleSelectNetwork = (netCode) => {
    setSelectedNetwork(netCode);
    localStorage.setItem('coffer_selected_network', netCode);
  };

  useEffect(() => {
    if (token) {
      // Validate token via /v1/auth/me
      fetch('/v1/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => {
          if (!res.ok) throw new Error('Session invalid');
          return res.json();
        })
        .then((data) => {
          setUser(data.user);
          localStorage.setItem('coffer_user', JSON.stringify(data.user));
          if (!activeWorkspace && data.workspaces?.[0]) {
            setActiveWorkspace(data.workspaces[0]);
            localStorage.setItem('coffer_workspace', JSON.stringify(data.workspaces[0]));
          }
        })
        .catch(() => {
          logout();
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [token]);

  const login = async (email, password) => {
    const res = await fetch('/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Login failed');
    }

    const data = await res.json();
    setToken(data.accessToken);
    setRefreshToken(data.refreshToken);
    setUser(data.user);
    localStorage.setItem('coffer_access_token', data.accessToken);
    localStorage.setItem('coffer_refresh_token', data.refreshToken);
    localStorage.setItem('coffer_user', JSON.stringify(data.user));

    if (data.workspaces?.[0]) {
      setActiveWorkspace(data.workspaces[0]);
      localStorage.setItem('coffer_workspace', JSON.stringify(data.workspaces[0]));
    }

    return data;
  };

  const register = async ({ organizationName, workspaceName, name, email, password }) => {
    const res = await fetch('/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ organizationName, workspaceName, name, email, password }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Registration failed');
    }

    const data = await res.json();
    setToken(data.accessToken);
    setRefreshToken(data.refreshToken);
    setUser(data.user);
    localStorage.setItem('coffer_access_token', data.accessToken);
    localStorage.setItem('coffer_refresh_token', data.refreshToken);
    localStorage.setItem('coffer_user', JSON.stringify(data.user));

    if (data.workspaces?.[0]) {
      setActiveWorkspace(data.workspaces[0]);
      localStorage.setItem('coffer_workspace', JSON.stringify(data.workspaces[0]));
    }

    return data;
  };

  const logout = () => {
    if (refreshToken) {
      fetch('/v1/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      }).catch(() => {});
    }

    setToken(null);
    setRefreshToken(null);
    setUser(null);
    setActiveWorkspace(null);
    localStorage.removeItem('coffer_access_token');
    localStorage.removeItem('coffer_refresh_token');
    localStorage.removeItem('coffer_user');
    localStorage.removeItem('coffer_workspace');
  };

  const hasPermission = (permissionCode) => {
    if (!user) return false;
    if (user.role === 'OWNER' || user.role === 'ADMIN') return true;
    return user.permissions?.includes('*') || user.permissions?.includes(permissionCode);
  };

  const hasRole = (allowedRoles = []) => {
    if (!user) return false;
    return allowedRoles.includes(user.role);
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        activeWorkspace,
        setActiveWorkspace,
        selectedNetwork,
        setSelectedNetwork: handleSelectNetwork,
        supportedNetworks: SUPPORTED_NETWORKS,
        isAuthenticated: !!token && !!user,
        loading,
        login,
        register,
        logout,
        hasPermission,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}

