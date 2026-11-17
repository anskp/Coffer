/**
 * @file App.jsx
 * @description Main application shell for COFFER Institutional Console.
 */

import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { TransferModal } from './components/TransferModal';
import { ActivityDrawer } from './components/ActivityDrawer';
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
  const [currentTab, setCurrentTab] = useState('accounts'); // Default to Accounts
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showActivityDrawer, setShowActivityDrawer] = useState(false);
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
      <div className="h-screen w-screen flex items-center justify-center bg-white text-[#6B7280] font-mono text-xs">
        Initializing Sovereign Custody Session...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Login />;
  }

  const getPageTitle = (tab) => {
    switch (tab) {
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
      case 'settings':
      case 'users':
        return 'Settings';
      default:
        return 'Accounts';
    }
  };

  const renderContent = () => {
    switch (currentTab) {
      case 'accounts':
      case 'vaults':
        return <Vaults onTransferClick={() => setShowTransferModal(true)} />;
      case 'assets':
        return (
          <AssetsView
            onTransferClick={() => setShowTransferModal(true)}
            onNavigateToVaults={() => setCurrentTab('accounts')}
          />
        );
      case 'settings':
        return <Settings />;
      case 'nfts':
        return (
          <div className="p-8 max-w-7xl mx-auto space-y-4">
            <h2 className="text-base font-bold text-[#111827]">NFT Collections</h2>
            <div className="border border-[#E5E7EB] rounded-2xl p-12 text-center bg-white">
              <p className="text-xs text-[#6B7280]">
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
            <h2 className="text-base font-bold text-[#111827]">Financial Applications</h2>
            <div className="border border-[#E5E7EB] rounded-2xl p-12 text-center bg-white">
              <p className="text-xs text-[#6B7280]">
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
        return <Vaults onTransferClick={() => setShowTransferModal(true)} />;
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-white">
      <Sidebar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        isCollapsed={isSidebarCollapsed}
        setIsCollapsed={setIsSidebarCollapsed}
        mobileOpen={mobileSidebarOpen}
        setMobileOpen={setMobileSidebarOpen}
        pendingApprovalsCount={pendingApprovalsCount}
      />
      <div className="flex-1 flex flex-col h-screen overflow-hidden min-w-0">
        <Header
          currentTitle={getPageTitle(currentTab)}
          currentTab={currentTab}
          onTransferClick={() => setShowTransferModal(true)}
          onToggleActivity={() => setShowActivityDrawer(!showActivityDrawer)}
          onToggleMobileMenu={() => setMobileSidebarOpen(!mobileSidebarOpen)}
          pendingApprovalsCount={pendingApprovalsCount}
        />
        <main className="flex-1 overflow-y-auto bg-white">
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

      <ActivityDrawer
        isOpen={showActivityDrawer}
        onClose={() => setShowActivityDrawer(false)}
        onTransferClick={() => {
          setShowActivityDrawer(false);
          setShowTransferModal(true);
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
