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
import { QuickSearchModal } from './components/QuickSearchModal';
import { ActionModals } from './components/ActionModals';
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
import { NftsView } from './pages/NftsView';
import { WhitelistedAddresses } from './pages/WhitelistedAddresses';
import { DeveloperCenter } from './pages/DeveloperCenter';
import { Docs } from './pages/Docs';
import { ProfileView } from './pages/ProfileView';
import { FinancialApps } from './pages/FinancialApps';
import { fetchDashboard } from './services/api';

function MainConsole() {
  const { isAuthenticated, loading } = useAuth();
  const [currentTab, setCurrentTab] = useState('accounts'); // Default to Accounts
  const [settingsInitialTab, setSettingsInitialTab] = useState('users');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showActivityDrawer, setShowActivityDrawer] = useState(false);
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);
  const [activeActionModal, setActiveActionModal] = useState(null); // '2fa' | 'resetPassword' | 'logout' | null
  const [toastText, setToastText] = useState('');
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);

  const showToast = (msg) => {
    setToastText(msg);
    setTimeout(() => setToastText(''), 2500);
  };

  const handleNavigate = (tab, subTab) => {
    if (tab === 'settings' && subTab) {
      setSettingsInitialTab(subTab);
    }
    setCurrentTab(tab);
  };

  // Global ⌘K / Ctrl+K listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsQuickSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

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
        return 'Dev Hub';
      case 'docs':
        return 'API Documentation';
      case 'settings':
      case 'users':
        return 'Settings';
      case 'profile':
        return 'Profile';
      default:
        return 'Accounts';
    }
  };

  const renderContent = () => {
    switch (currentTab) {
      case 'profile':
        return <ProfileView onOpenActionModal={(type) => setActiveActionModal(type)} />;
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
        return <Settings initialTab={settingsInitialTab} />;
      case 'nfts':
        return <NftsView onNavigateToVaults={() => setCurrentTab('accounts')} />;
      case 'whitelisted':
        return <WhitelistedAddresses onTransferClick={() => setShowTransferModal(true)} />;
      case 'transactions':
      case 'transfers':
        return <Transfers onTransferClick={() => setShowTransferModal(true)} />;
      case 'approvals':
        return <Approvals />;
      case 'connections':
      case 'mpc':
        return <MpcCluster />;
      case 'apps':
        return <FinancialApps onTransferClick={() => setShowTransferModal(true)} />;
      case 'security':
        return <Approvals />;
      case 'developer':
        return <DeveloperCenter />;
      case 'docs':
        return <Docs onNavigateToConsole={() => setCurrentTab('accounts')} />;
      case 'users':
        return <Settings initialTab="users" />;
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
        onNavigate={handleNavigate}
        isCollapsed={isSidebarCollapsed}
        setIsCollapsed={setIsSidebarCollapsed}
        mobileOpen={mobileSidebarOpen}
        setMobileOpen={setMobileSidebarOpen}
        pendingApprovalsCount={pendingApprovalsCount}
        onOpenSearch={() => setIsQuickSearchOpen(true)}
        onOpenActionModal={(type) => setActiveActionModal(type)}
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

      <QuickSearchModal
        isOpen={isQuickSearchOpen}
        onClose={() => setIsQuickSearchOpen(false)}
        onNavigate={handleNavigate}
      />

      <ActionModals
        modalType={activeActionModal}
        onClose={() => setActiveActionModal(null)}
        onShowToast={showToast}
      />

      {toastText && (
        <div
          id="toastBanner"
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-[#111827] text-white text-[12.5px] font-medium shadow-lg popover-animate"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span>{toastText}</span>
        </div>
      )}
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
