import React, { useState, useEffect } from 'react';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { Dashboard } from './pages/Dashboard';
import { Vaults } from './pages/Vaults';
import { Transfers } from './pages/Transfers';
import { Approvals } from './pages/Approvals';
import { MpcCluster } from './pages/MpcCluster';
import { AuditLogs } from './pages/AuditLogs';
import { Settings } from './pages/Settings';
import { fetchDashboard } from './services/api';

export function App() {
  const [currentTab, setCurrentTab] = useState('dashboard');
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);

  const checkBadgeCount = async () => {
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
    checkBadgeCount();
    const timer = setInterval(checkBadgeCount, 8000);
    return () => clearInterval(timer);
  }, []);

  const renderContent = () => {
    switch (currentTab) {
      case 'dashboard':
        return <Dashboard onNavigate={(tab) => setCurrentTab(tab)} />;
      case 'vaults':
        return <Vaults />;
      case 'transfers':
        return <Transfers />;
      case 'approvals':
        return <Approvals />;
      case 'mpc':
        return <MpcCluster />;
      case 'audits':
        return <AuditLogs />;
      case 'settings':
        return <Settings />;
      default:
        return <Dashboard onNavigate={(tab) => setCurrentTab(tab)} />;
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#0B0F17]">
      <Sidebar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        pendingApprovalsCount={pendingApprovalsCount}
      />
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto bg-[#0B0F17]">
          {renderContent()}
        </main>
      </div>
    </div>
  );
}

export default App;

