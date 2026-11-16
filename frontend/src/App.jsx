/**
 * @file App.jsx
 * @description Main application shell for COFFER Institutional Console.
 */

import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { TransferModal } from './components/TransferModal';
import { Login } from './pages/Login';

import { Dashboard } from './pages/Dashboard';
import { Vaults } from './pages/Vaults';
import { Transfers } from './pages/Transfers';
import { Approvals } from './pages/Approvals';
import { MpcCluster } from './pages/MpcCluster';
import { Users } from './pages/Users';
import { Groups } from './pages/Groups';
import { ApiPrincipals } from './pages/ApiPrincipals';
import { Roles } from './pages/Roles';
import { AuditLogs } from './pages/AuditLogs';
import { SystemHealth } from './pages/SystemHealth';
import { Settings } from './pages/Settings';
import { AssetsView } from './pages/AssetsView';
import { WhitelistedAddresses } from './pages/WhitelistedAddresses';
import { DeveloperCenter } from './pages/DeveloperCenter';
import { Docs } from './pages/Docs';
import { fetchDashboard } from './services/api';

function MainConsole() {
  const { isAuthenticated, loading } = useAuth();
  const [currentTab, setCurrentTab] = useState('settings'); // Default to Settings matching user reference screenshot
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);

  const checkBadgeCount = async () => {
    if (!isAuthenticated) return;
    try {
      const res = await fetchDashboard();
      if (res?.metrics?.pendingApprovalsCount !== undefined) {
        setPendingApprovalsCount(res.metrics.pendingApprovalsCount);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      checkBadgeCount();
      const timer = setInterval(checkBadgeCount, 8000);
      return () => clearInterval(timer);
    }
  }, [isAuthenticated]);

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#F8FAFC] text-[#64748B] font-mono text-xs">
        Initializing Sovereign Custody Session...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Login />;
  }

  const getPageTitle = (tab) => {
    switch (tab) {
      case 'settings':
        return 'Settings';
      case 'accounts':
      case 'vaults':
        return 'Accounts';
      case 'assets':
        return 'Assets';
      case 'nfts':
        return 'NFTs';
      case 'whitelisted':
        return 'Whitelisted addresses';
      case 'transactions':
      case 'transfers':
        return 'Transaction history';
      case 'connections':
      case 'mpc':
        return 'Connections';
      case 'apps':
        return 'Financial apps';
      case 'security':
      case 'approvals':
        return 'Security';
      case 'developer':
        return 'Developer center';
      case 'docs':
        return 'API Documentation';
      case 'users':
        return 'Settings';
      default:
        return 'Settings';
    }
  };

  const renderContent = () => {
    switch (currentTab) {
      case 'settings':
        return <Settings />;
      case 'accounts':
      case 'vaults':
        return <Vaults />;
      case 'assets':
        return (
          <AssetsView
            onTransferClick={() => setShowTransferModal(true)}
            onNavigateToVaults={() => setCurrentTab('accounts')}
          />
        );
      case 'nfts':
        return (
          <div className="p-8 max-w-7xl mx-auto space-y-4">
            <h2 className="text-base font-bold text-[#0F1E36]">NFT Collections</h2>
            <div className="border border-[#E5E7EB] rounded-lg p-12 text-center bg-white">
              <p className="text-xs text-[#64748B]">
                Institutional NFT custody vault portfolio. No tokens currently held in cold storage.
              </p>
            </div>
          </div>
        );
      case 'whitelisted':
        return <WhitelistedAddresses />;
      case 'transactions':
      case 'transfers':
        return <Transfers />;
      case 'approvals':
        return <Approvals />;
      case 'connections':
      case 'mpc':
        return <MpcCluster />;
      case 'apps':
        return (
          <div className="p-8 max-w-7xl mx-auto space-y-4">
            <h2 className="text-base font-bold text-[#0F1E36]">Financial Applications</h2>
            <div className="border border-[#E5E7EB] rounded-lg p-12 text-center bg-white">
              <p className="text-xs text-[#64748B]">
                Institutional DeFi integrations, liquidity hubs, and staking connectors.
              </p>
            </div>
          </div>
        );
      case 'security':
        return <Approvals />;
      case 'developer':
        return <DeveloperCenter />;
      case 'docs':
        return <Docs onNavigateToConsole={() => setCurrentTab('accounts')} />;
      case 'users':
        return <Settings />;
      case 'groups':
        return <Groups />;
      case 'api-principals':
        return <ApiPrincipals />;
      case 'roles':
        return <Roles />;
      case 'audits':
        return <AuditLogs />;
      case 'health':
        return <SystemHealth />;
      default:
        return <Settings />;
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F8FAFC]">
      <Sidebar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        isCollapsed={isSidebarCollapsed}
        setIsCollapsed={setIsSidebarCollapsed}
        pendingApprovalsCount={pendingApprovalsCount}
      />
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <Header
          currentTitle={getPageTitle(currentTab)}
          onTransferClick={() => setShowTransferModal(true)}
        />
        <main className="flex-1 overflow-y-auto bg-[#F8FAFC]">
          {renderContent()}
        </main>
      </div>

      <TransferModal
        isOpen={showTransferModal}
        onClose={() => setShowTransferModal(false)}
        onTransferSuccess={() => {
          checkBadgeCount();
        }}
      />
    </div>
  );
}

export function App() {
  const [pathname, setPathname] = useState(window.location.pathname);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = (path) => {
    window.history.pushState({}, '', path);
    setPathname(path);
  };

  // If visiting /docs directly, render the dedicated Fireblocks Documentation portal
  if (pathname === '/docs' || pathname.startsWith('/docs')) {
    return <Docs onNavigateToConsole={() => navigateTo('/')} />;
  }

  return (
    <AuthProvider>
      <MainConsole onNavigateToDocs={() => navigateTo('/docs')} />
    </AuthProvider>
  );
}

export default App;
