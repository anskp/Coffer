/**
 * @file pages/Docs.jsx
 * @description Pixel-perfect Fireblocks-grade Developer Documentation Portal for COFFER.
 * Implements 4 primary views: Guides, API Reference (3-column layout), SDKs & Tools, and Changelog.
 * Features full interactive architectural diagrams, MPCIUM 3-node specs, and Fystack indexer flows.
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  BookOpen,
  Code2,
  Terminal,
  ExternalLink,
  ChevronRight,
  ChevronDown,
  Copy,
  Check,
  Send,
  Sparkles,
  Layers,
  ArrowRight,
  ShieldCheck,
  Server,
  Zap,
  Play,
  RotateCcw,
  CheckCircle2,
  FileCode2,
  Globe,
  Sliders,
  HelpCircle,
  Cpu,
  Database,
  Lock,
  GitBranch,
  Network,
  Radio,
  Boxes,
  Workflow,
  KeyRound,
  FileText,
  Activity,
  ArrowLeftRight,
  ShieldAlert,
  Building2,
  Wallet,
} from 'lucide-react';
import { API_DOCS_DATA, GUIDES_DATA, SDKS_DATA, CHANGELOG_DATA } from '../data/apiDocsData';

export function Docs({ onNavigateToConsole }) {
  // Navigation State: 'guides' | 'api' | 'sdks' | 'changelog'
  const [activeTab, setActiveTab] = useState('guides');
  const [selectedApiId, setSelectedApiId] = useState('get-vault-account-by-id');
  const [selectedGuideId, setSelectedGuideId] = useState('guides-overview');

  const [expandedCategories, setExpandedCategories] = useState({
    vaults: true,
    'vault-accounts': true,
    transactions: true,
    'transactions-core': true,
    trlink: false,
    webhooks: false,
    'get-started': true,
    'mpc-custody': true,
    'indexer-pipeline': true,
    'policy-governance': true,
  });

  // UI States
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [codeLang, setCodeLang] = useState('ts'); // 'ts' | 'py' | 'curl'
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedResponse, setCopiedResponse] = useState(false);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState(null);

  // Interactive Live Try-It State
  const [tryItParams, setTryItParams] = useState({ vaultAccountId: '1', assetId: 'ETH' });
  const [tryItLoading, setTryItLoading] = useState(false);
  const [tryItResponse, setTryItResponse] = useState(null);

  const toggleCategory = (catId) => {
    setExpandedCategories((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  // Keyboard shortcut listener for Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setShowSearchModal((prev) => !prev);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'i') {
        e.preventDefault();
        const aiInput = document.getElementById('ai-question-input');
        if (aiInput) aiInput.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Find currently selected API endpoint or intro guide
  const currentApiItem = useMemo(() => {
    if (selectedApiId === 'api-overview') {
      return { ...API_DOCS_DATA.overview, type: 'overview' };
    }
    for (const sec of API_DOCS_DATA.sections) {
      if (sec.items) {
        const item = sec.items.find((i) => i.id === selectedApiId);
        if (item) return item;
      }
      if (sec.categories) {
        for (const cat of sec.categories) {
          const endpoint = cat.endpoints.find((e) => e.id === selectedApiId);
          if (endpoint) return { ...endpoint, categoryTitle: cat.title, sectionTitle: sec.title };
        }
      }
    }
    return API_DOCS_DATA.sections[2].categories[0].endpoints[2];
  }, [selectedApiId]);

  // Find currently selected Guide
  const currentGuideItem = useMemo(() => {
    for (const sec of GUIDES_DATA.sections) {
      const item = sec.items.find((i) => i.id === selectedGuideId);
      if (item) return { ...item, sectionTitle: sec.title };
    }
    return GUIDES_DATA.sections[0].items[0];
  }, [selectedGuideId]);

  const handleCopyCode = (text) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyResponse = (jsonObj) => {
    navigator.clipboard.writeText(JSON.stringify(jsonObj, null, 2));
    setCopiedResponse(true);
    setTimeout(() => setCopiedResponse(false), 2000);
  };

  // Execute Live API Call in Try-It Console
  const handleExecuteTryIt = async (endpoint) => {
    try {
      setTryItLoading(true);
      let url = endpoint.path;
      if (endpoint.pathParams) {
        for (const p of endpoint.pathParams) {
          const val = tryItParams[p.name] || '1';
          url = url.replace(`{${p.name}}`, val);
        }
      }

      const token = localStorage.getItem('coffer_session_token') || '';
      const headers = {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
      };

      const res = await fetch(url, {
        method: endpoint.method === 'DEL' ? 'DELETE' : endpoint.method,
        headers,
      });

      const data = await res.json().catch(() => ({ status: res.statusText }));
      setTryItResponse({ status: res.status, ok: res.ok, data });
    } catch (err) {
      setTryItResponse({ status: 500, ok: false, data: { error: err.message, tip: 'Ensure backend server is running on port 3000' } });
    } finally {
      setTryItLoading(false);
    }
  };

  // AI Question Handler
  const handleAskAi = (e) => {
    e.preventDefault();
    if (!aiQuestion.trim()) return;
    const q = aiQuestion.toLowerCase();

    let answer = 'COFFER is a self-hosted sovereign digital asset custody platform implementing the Fireblocks API v2 specification, secured by an independent 2-of-3 MPC threshold key management cluster.';

    if (q.includes('auth') || q.includes('token') || q.includes('jwt') || q.includes('key')) {
      answer = 'To authenticate, send requests with X-API-Key and an Authorization: Bearer <JWT> signed using your private RSA/Ed25519 key. The JWT must contain the SHA-256 bodyHash, nonce, iat, and uri claims.';
    } else if (q.includes('node') || q.includes('mpc') || q.includes('mpcium') || q.includes('3 node') || q.includes('hsm')) {
      answer = 'MPCIUM operates as a distributed 3-node cluster: Node 1 in AWS us-east-1, Node 2 in GCP europe-west3, and Node 3 in an on-premise Tier-4 HSM. Key shares are derived via Distributed Key Generation (DKG) so no single node ever holds or knows the full private key.';
    } else if (q.includes('indexer') || q.includes('fystack') || q.includes('nats')) {
      answer = 'The Fystack Multi-Chain Indexer ingests blocks across Sepolia, Bitcoin, Solana, and TRON. Monitored addresses are synced to PostgreSQL (5432) and deposit events are emitted over NATS JetStream (4222) stream "transfer" -> subject "transfer.event.dispatch".';
    } else if (q.includes('vault') || q.includes('internal') || q.includes('transfer')) {
      answer = 'COFFER supports sending via Internal Vault Name or Wallet Address. Transfers can be created via POST /v1/transactions with source vault ID and target vault ID. The system evaluates TAP dual-control policy before MPC threshold signing.';
    } else if (q.includes('tap') || q.includes('policy') || q.includes('quorum')) {
      answer = 'The TAP Policy Engine evaluates every transaction intent against compliance rules. Transfers exceeding thresholds enter PENDING_APPROVAL and require a 2-of-2 dual-control approval vote before an Ed25519 Authorization Grant is issued for MPC signing.';
    }

    setAiAnswer({ question: aiQuestion, answer });
    setAiQuestion('');
  };

  const renderMethodBadge = (method) => {
    switch (method) {
      case 'GET':
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]">GET</span>;
      case 'POST':
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]">POST</span>;
      case 'PUT':
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-[#FFFBEB] text-[#D97706] border border-[#FDE68A]">PUT</span>;
      case 'PATCH':
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-[#FFF7ED] text-[#EA580C] border border-[#FFEDD5]">PATCH</span>;
      case 'DEL':
      case 'DELETE':
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]">DEL</span>;
      default:
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-100 text-slate-700">{method}</span>;
    }
  };

  return (
    <div className="min-h-screen bg-[#FDFDFD] flex flex-col text-slate-900 font-sans antialiased select-none">
      {/* =========================================================================
          TOP NAV HEADER (Matching Fireblocks Developer Reference Portal)
          ========================================================================= */}
      <header className="h-14 border-b border-[#E5E7EB] bg-white sticky top-0 z-40 px-4 sm:px-6 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-6">
          {/* Logo & Brand */}
          <div
            onClick={() => {
              setActiveTab('guides');
              setSelectedGuideId('guides-overview');
            }}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-lg bg-white border border-[#E5E7EB] p-1 flex items-center justify-center shadow-xs group-hover:border-blue-400 transition-colors">
              <img src="/logo.png" alt="COFFER" className="w-full h-full object-contain" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-base font-extrabold tracking-tight text-[#0F1E36]">COFFER</span>
              <span className="text-xs font-semibold text-slate-500">Developers</span>
            </div>
          </div>

          {/* Top Category Tabs matching Fireblocks Reference Portal */}
          <nav className="hidden md:flex items-center gap-1 border-l border-[#E5E7EB] pl-6 h-8">
            <button
              onClick={() => setActiveTab('guides')}
              className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                activeTab === 'guides' ? 'text-blue-600 font-bold border-b-2 border-blue-600 pb-0.5' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Guides
            </button>
            <button
              onClick={() => setActiveTab('api')}
              className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                activeTab === 'api' ? 'text-blue-600 font-bold border-b-2 border-blue-600 pb-0.5' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              API Reference
            </button>
            <button
              onClick={() => setActiveTab('sdks')}
              className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                activeTab === 'sdks' ? 'text-blue-600 font-bold border-b-2 border-blue-600 pb-0.5' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              SDKs & Tools
            </button>
            <button
              onClick={() => setActiveTab('changelog')}
              className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                activeTab === 'changelog' ? 'text-blue-600 font-bold border-b-2 border-blue-600 pb-0.5' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Changelog
            </button>
          </nav>
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowSearchModal(true)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-slate-50 hover:bg-slate-100 text-slate-500 text-xs transition-colors cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-slate-400" />
            <span>Search docs...</span>
            <kbd className="px-1.5 py-0.5 text-[10px] font-mono font-medium text-slate-400 bg-white border border-slate-200 rounded">
              Ctrl K
            </kbd>
          </button>

          <a
            href="/openapi.json"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:flex items-center gap-1.5 text-xs text-slate-600 hover:text-blue-600 transition-colors font-medium"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>OpenAPI 3.0</span>
          </a>

          <button
            onClick={() => {
              if (onNavigateToConsole) {
                onNavigateToConsole();
              } else {
                window.location.href = '/';
              }
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs shadow-blue-600/20 transition-all cursor-pointer"
          >
            <span>Go to Console</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* =========================================================================
          BODY SECTION BASED ON ACTIVE TAB
          ========================================================================= */}
      {activeTab === 'guides' && (
        <div className="flex-1 flex overflow-hidden">
          {/* Guides Left Sidebar */}
          <aside className="w-72 shrink-0 border-r border-[#E5E7EB] bg-white overflow-y-auto flex flex-col justify-between select-none">
            <div className="p-4 space-y-6">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Filter guides..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-1 focus:ring-blue-500 focus:bg-white"
                />
              </div>

              <div className="space-y-6">
                {GUIDES_DATA.sections.map((section) => (
                  <div key={section.id} className="space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-2 flex items-center justify-between">
                      <span>{section.title}</span>
                    </div>

                    <div className="space-y-0.5">
                      {section.items.map((item) => {
                        const isSelected = selectedGuideId === item.id;
                        return (
                          <button
                            key={item.id}
                            onClick={() => setSelectedGuideId(item.id)}
                            className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs transition-colors flex items-center justify-between cursor-pointer ${
                              isSelected
                                ? 'bg-blue-50 text-blue-700 font-bold border-l-2 border-blue-600 rounded-l-none'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                            }`}
                          >
                            <span className="truncate">{item.title}</span>
                            {item.badge && (
                              <span className="text-[9px] px-1 py-0.2 bg-slate-100 text-slate-500 rounded font-mono font-medium">
                                {item.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom AI Assistant Link */}
            <div className="p-4 border-t border-[#E5E7EB] bg-[#FAFAFA] text-[11px] text-slate-500 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-slate-700">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                <span>AI Custody Agent Ready</span>
              </div>
              <p className="text-[10px] text-slate-400">Ask any question below or hit Ctrl+I</p>
            </div>
          </aside>

          {/* Guides Main Center Content */}
          <main className="flex-1 overflow-y-auto px-6 lg:px-12 py-8 bg-white">
            <div className="max-w-4xl mx-auto space-y-8">
              {/* Connect AI Agent Banner (matching Image 4) */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-blue-50 via-indigo-50 to-blue-50 border border-blue-200/80 flex items-center justify-between shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold shadow-xs">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#0F1E36]">Connect your AI Agent to COFFER & Fireblocks</h4>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Integrate Claude Code, Cursor, or autonomous agents using TAP policy-governed API keys.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedGuideId('building-with-ai')}
                  className="px-3 py-1.5 bg-white border border-blue-300 hover:bg-blue-600 hover:text-white text-blue-600 text-xs font-semibold rounded-lg transition-all shadow-2xs shrink-0 cursor-pointer"
                >
                  Agent Guide
                </button>
              </div>

              {/* Guide Content Renderers */}
              {selectedGuideId === 'guides-overview' && (
                <div className="space-y-8">
                  <div>
                    <div className="text-xs font-semibold text-blue-600 tracking-wide uppercase mb-1">Get Started</div>
                    <h1 className="text-3xl font-extrabold tracking-tight text-[#0F1E36]">COFFER Developer Docs</h1>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                      Welcome to the COFFER Developer Portal. Whether you are building an institutional crypto exchange, an algorithmic treasury management platform, or a self-custody embedded wallet, you will find everything you need to integrate sovereign MPC custody into your product.
                    </p>
                  </div>

                  {/* 4 Feature Cards (Matching Image 3 & 4) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div
                      onClick={() => setSelectedGuideId('getting-started-quickstart')}
                      className="p-5 border border-[#E5E7EB] rounded-xl hover:border-blue-400 hover:shadow-md transition-all bg-white cursor-pointer group"
                    >
                      <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold mb-3 group-hover:scale-105 transition-transform">
                        <Zap className="w-4 h-4" />
                      </div>
                      <h3 className="text-sm font-bold text-[#0F1E36] group-hover:text-blue-600 transition-colors">
                        Getting Started
                      </h3>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        Connect your AI agent, set up your API key, and make your first sovereign MPC transfer with the SDK or CLI.
                      </p>
                    </div>

                    <div
                      onClick={() => setActiveTab('api')}
                      className="p-5 border border-[#E5E7EB] rounded-xl hover:border-blue-400 hover:shadow-md transition-all bg-white cursor-pointer group"
                    >
                      <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold mb-3 group-hover:scale-105 transition-transform">
                        <Code2 className="w-4 h-4" />
                      </div>
                      <h3 className="text-sm font-bold text-[#0F1E36] group-hover:text-blue-600 transition-colors">
                        API Reference
                      </h3>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        Explore all 25+ Fireblocks v2 REST API endpoints with interactive parameter tables and live cURL/SDK runners.
                      </p>
                    </div>

                    <div
                      onClick={() => setSelectedGuideId('architecture-connectivity')}
                      className="p-5 border border-[#E5E7EB] rounded-xl hover:border-blue-400 hover:shadow-md transition-all bg-white cursor-pointer group"
                    >
                      <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold mb-3 group-hover:scale-105 transition-transform">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <h3 className="text-sm font-bold text-[#0F1E36] group-hover:text-blue-600 transition-colors">
                        What is COFFER & MPCIUM?
                      </h3>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        Understand the 3-node MPC architecture, 2-of-3 threshold quorum security, and Fystack indexing engine.
                      </p>
                    </div>

                    <div
                      onClick={() => setActiveTab('sdks')}
                      className="p-5 border border-[#E5E7EB] rounded-xl hover:border-blue-400 hover:shadow-md transition-all bg-white cursor-pointer group"
                    >
                      <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-bold mb-3 group-hover:scale-105 transition-transform">
                        <Sliders className="w-4 h-4" />
                      </div>
                      <h3 className="text-sm font-bold text-[#0F1E36] group-hover:text-blue-600 transition-colors">
                        SDKs & Dev Tools
                      </h3>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        Official SDKs for TypeScript, Python, and Go, plus the COFFER CLI and ready-to-import Postman collections.
                      </p>
                    </div>
                  </div>

                  {/* Explore by Use Case (Matching Image 3 & 4) */}
                  <div className="space-y-4 pt-2">
                    <h2 className="text-lg font-bold text-[#0F1E36]">Explore by Use Case</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="p-4 border border-[#E5E7EB] rounded-xl bg-[#F8FAFC] space-y-1.5">
                        <div className="flex items-center gap-2 font-bold text-xs text-[#0F1E36]">
                          <Wallet className="w-4 h-4 text-blue-600" />
                          <span>Wallets-as-a-Service</span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          Provision millions of segregated non-custodial or custodial deposit addresses with instant programmatic DKG derivation.
                        </p>
                      </div>

                      <div className="p-4 border border-[#E5E7EB] rounded-xl bg-[#F8FAFC] space-y-1.5">
                        <div className="flex items-center gap-2 font-bold text-xs text-[#0F1E36]">
                          <Building2 className="w-4 h-4 text-indigo-600" />
                          <span>Treasury Management</span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          Rebalance corporate capital across internal vault accounts by vault name with zero gas friction and automated quorum rules.
                        </p>
                      </div>

                      <div className="p-4 border border-[#E5E7EB] rounded-xl bg-[#F8FAFC] space-y-1.5">
                        <div className="flex items-center gap-2 font-bold text-xs text-[#0F1E36]">
                          <Boxes className="w-4 h-4 text-emerald-600" />
                          <span>Tokenization & Assets</span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          Mint, issue, and settle real-world assets (RWAs), stablecoins (USDC/USDT), and institutional shares on Sepolia and Mainnet.
                        </p>
                      </div>

                      <div className="p-4 border border-[#E5E7EB] rounded-xl bg-[#F8FAFC] space-y-1.5">
                        <div className="flex items-center gap-2 font-bold text-xs text-[#0F1E36]">
                          <Workflow className="w-4 h-4 text-amber-600" />
                          <span>DeFi & Staking Access</span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          Safely interact with smart contracts and liquid staking protocols with TAP policy calldata inspection and simulation.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Key Capabilities */}
                  <div className="space-y-4 pt-2">
                    <h2 className="text-lg font-bold text-[#0F1E36]">Key Capabilities</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="p-3.5 border border-[#E5E7EB] rounded-lg bg-white space-y-1">
                        <div className="font-bold text-xs text-[#0F1E36]">Vault Accounts</div>
                        <p className="text-[11px] text-slate-500">Segregated Cold, Warm, and Hot treasury vaults governed by 2-of-3 MPC.</p>
                      </div>
                      <div className="p-3.5 border border-[#E5E7EB] rounded-lg bg-white space-y-1">
                        <div className="font-bold text-xs text-[#0F1E36]">Inter-Vault Routing</div>
                        <p className="text-[11px] text-slate-500">Send directly via destination Vault Name with auto-resolved addresses.</p>
                      </div>
                      <div className="p-3.5 border border-[#E5E7EB] rounded-lg bg-white space-y-1">
                        <div className="font-bold text-xs text-[#0F1E36]">Real-Time Indexer</div>
                        <p className="text-[11px] text-slate-500">PostgreSQL monitored tables and NATS JetStream deposit stream.</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ARCHITECTURE & CONNECTIVITY DIAGRAM VIEW */}
              {selectedGuideId === 'architecture-connectivity' && (
                <div className="space-y-8">
                  <div>
                    <div className="text-xs font-semibold text-blue-600 tracking-wide uppercase mb-1">System Architecture</div>
                    <h1 className="text-3xl font-extrabold tracking-tight text-[#0F1E36]">
                      Architecture & Connectivity
                    </h1>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                      End-to-end institutional connectivity topology: COFFER Core Custody, MPCIUM 3-Node Sovereign Network (2-of-3 threshold quorum), TAP Policy Engine, and Fystack Multi-Chain Indexer.
                    </p>
                  </div>

                  {/* VISUAL ARCHITECTURAL DIAGRAM */}
                  <div className="p-6 bg-[#0B1528] rounded-2xl border border-slate-800 text-white space-y-6 shadow-xl">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                        <span className="text-xs font-mono font-bold tracking-wider uppercase text-slate-300">
                          COFFER Sovereign Custody • End-to-End Topology
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                        2-of-3 Quorum Threshold
                      </span>
                    </div>

                    {/* 1. Client & API Tier */}
                    <div className="space-y-2">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-blue-400 font-bold">
                        1. Client Ingress & API Tier
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="p-3 bg-slate-900/90 border border-slate-700/80 rounded-xl space-y-1">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                            <Globe className="w-3.5 h-3.5 text-blue-400" />
                            <span>Web Console UI</span>
                          </div>
                          <p className="text-[10px] text-slate-400 font-mono">http://localhost:5173</p>
                          <p className="text-[10px] text-slate-400">Institutional React/Vite dashboard</p>
                        </div>
                        <div className="p-3 bg-slate-900/90 border border-slate-700/80 rounded-xl space-y-1">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                            <Terminal className="w-3.5 h-3.5 text-indigo-400" />
                            <span>Fireblocks v2 Facade</span>
                          </div>
                          <p className="text-[10px] text-slate-400 font-mono">http://localhost:3000/v1</p>
                          <p className="text-[10px] text-slate-400">100% Drop-in REST compatibility</p>
                        </div>
                        <div className="p-3 bg-slate-900/90 border border-slate-700/80 rounded-xl space-y-1">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                            <span>AI Agents & SDKs</span>
                          </div>
                          <p className="text-[10px] text-slate-400 font-mono">@fireblocks/ts-sdk / py</p>
                          <p className="text-[10px] text-slate-400">Algorithmic execution clients</p>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-center">
                      <div className="w-0.5 h-6 bg-gradient-to-b from-blue-500 to-indigo-500" />
                    </div>

                    {/* 2. Core Platform & Policy Tier */}
                    <div className="space-y-2">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-indigo-400 font-bold">
                        2. COFFER Core Platform & TAP Policy Engine
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="p-3.5 bg-slate-900/90 border border-indigo-900/80 rounded-xl space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-white flex items-center gap-1.5">
                              <ShieldCheck className="w-4 h-4 text-emerald-400" />
                              <span>TAP Policy Engine</span>
                            </span>
                            <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/80 px-1.5 py-0.5 rounded">
                              Dual-Control
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-300">
                            Evaluates velocity limits, allowlists, and enforces 2-of-2 dual-control quorum approvals before issuing cryptographic Ed25519 Authorization Grants.
                          </p>
                        </div>

                        <div className="p-3.5 bg-slate-900/90 border border-slate-700/80 rounded-xl space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-white flex items-center gap-1.5">
                              <Database className="w-4 h-4 text-blue-400" />
                              <span>Core Ledger (MySQL 3308)</span>
                            </span>
                            <span className="text-[10px] font-mono text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded">
                              coffer_db
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-300">
                            State machine, outbox worker, vault account definitions, and immutable SHA-256 audit trails with atomic replay nonce tracking.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-center">
                      <div className="w-0.5 h-6 bg-gradient-to-b from-indigo-500 to-purple-500" />
                    </div>

                    {/* 3. MPCIUM 3-Node Sovereign Network */}
                    <div className="space-y-2 p-4 bg-slate-950/80 rounded-xl border border-purple-900/50">
                      <div className="flex items-center justify-between">
                        <div className="text-[10px] font-mono uppercase tracking-wider text-purple-400 font-bold flex items-center gap-1.5">
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>3. MPCIUM 3-Node Sovereign MPC Network (2-of-3 Quorum Threshold)</span>
                        </div>
                        <span className="text-[10px] font-mono text-purple-300 bg-purple-950 px-2 py-0.5 rounded border border-purple-800">
                          Signer Gateway: Port 50051 (Mutual TLS)
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                        <div className="p-3 bg-purple-950/40 border border-purple-800/60 rounded-lg space-y-1 text-center">
                          <div className="text-xs font-bold text-purple-200">MPC Node 1</div>
                          <div className="text-[10px] text-purple-400 font-mono">AWS us-east-1</div>
                          <div className="text-[10px] text-slate-400">Cloud Key Share 1</div>
                        </div>

                        <div className="p-3 bg-purple-950/40 border border-purple-800/60 rounded-lg space-y-1 text-center">
                          <div className="text-xs font-bold text-purple-200">MPC Node 2</div>
                          <div className="text-[10px] text-purple-400 font-mono">GCP europe-west3</div>
                          <div className="text-[10px] text-slate-400">Cloud Key Share 2</div>
                        </div>

                        <div className="p-3 bg-purple-950/40 border border-purple-800/60 rounded-lg space-y-1 text-center">
                          <div className="text-xs font-bold text-purple-200">MPC Node 3</div>
                          <div className="text-[10px] text-purple-400 font-mono">Tier-4 HSM (On-Prem)</div>
                          <div className="text-[10px] text-slate-400">Air-Gapped Key Share 3</div>
                        </div>
                      </div>

                      <p className="text-[11px] text-purple-200/80 pt-1 text-center">
                        Zero single point of failure: Any 2 nodes compute threshold ECDSA (secp256k1) or EdDSA (ed25519) signatures without ever assembling the full private key.
                      </p>
                    </div>

                    <div className="flex justify-center">
                      <div className="w-0.5 h-6 bg-gradient-to-b from-purple-500 to-cyan-500" />
                    </div>

                    {/* 4. Fystack Indexer & Multi-Chain Ingestion */}
                    <div className="space-y-2 p-4 bg-slate-950/80 rounded-xl border border-cyan-900/50">
                      <div className="flex items-center justify-between">
                        <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-400 font-bold flex items-center gap-1.5">
                          <Activity className="w-3.5 h-3.5" />
                          <span>4. Fystack Multi-Chain Indexer Pipeline</span>
                        </div>
                        <span className="text-[10px] font-mono text-cyan-300 bg-cyan-950 px-2 py-0.5 rounded border border-cyan-800">
                          Postgres 5432 • NATS 4222
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                        <div className="p-3 bg-cyan-950/30 border border-cyan-800/60 rounded-lg space-y-1">
                          <div className="text-xs font-bold text-cyan-200">PostgreSQL Monitored Addresses</div>
                          <p className="text-[10px] text-slate-400">
                            Table <code className="text-cyan-300">wallet_addresses</code> receives auto-synced addresses from newly created vaults and wallets.
                          </p>
                        </div>
                        <div className="p-3 bg-cyan-950/30 border border-cyan-800/60 rounded-lg space-y-1">
                          <div className="text-xs font-bold text-cyan-200">NATS JetStream Event Stream</div>
                          <p className="text-[10px] text-slate-400">
                            Stream <code className="text-cyan-300">transfer</code> dispatches live deposit events to consumer <code className="text-cyan-300">coffer-deposit-processor</code>.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-center">
                      <div className="w-0.5 h-6 bg-gradient-to-b from-cyan-500 to-emerald-500" />
                    </div>

                    {/* 5. Live Blockchain Networks */}
                    <div className="space-y-2">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-bold">
                        5. Multi-Chain RPC Broadcast Tier
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                        <div className="p-2.5 bg-slate-900/90 border border-slate-700 rounded-lg">
                          <div className="font-bold text-white">Ethereum Sepolia</div>
                          <div className="text-[10px] text-emerald-400 font-mono">Live On-Chain Broadcast</div>
                        </div>
                        <div className="p-2.5 bg-slate-900/90 border border-slate-700 rounded-lg">
                          <div className="font-bold text-white">Bitcoin Testnet</div>
                          <div className="text-[10px] text-amber-400 font-mono">Native SegWit UTXO</div>
                        </div>
                        <div className="p-2.5 bg-slate-900/90 border border-slate-700 rounded-lg">
                          <div className="font-bold text-white">Solana Devnet</div>
                          <div className="text-[10px] text-purple-400 font-mono">Ed25519 Micro-lamports</div>
                        </div>
                        <div className="p-2.5 bg-slate-900/90 border border-slate-700 rounded-lg">
                          <div className="font-bold text-white">TRON Nile</div>
                          <div className="text-[10px] text-rose-400 font-mono">TRC-20 Sun Energy</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Component Breakdown Table */}
                  <div className="space-y-3">
                    <h3 className="text-base font-bold text-[#0F1E36]">Infrastructure Connection Matrix</h3>
                    <div className="border border-[#E5E7EB] rounded-xl overflow-hidden bg-white shadow-xs">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-[#E5E7EB] text-[10px] uppercase font-bold text-slate-500">
                          <tr>
                            <th className="px-4 py-3">Component</th>
                            <th className="px-4 py-3">Host / Port</th>
                            <th className="px-4 py-3">Protocol</th>
                            <th className="px-4 py-3">Security & Role</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                          <tr>
                            <td className="px-4 py-3 font-bold text-blue-600">COFFER API Gateway</td>
                            <td className="px-4 py-3">localhost:3000</td>
                            <td className="px-4 py-3">HTTP/REST</td>
                            <td className="px-4 py-3 font-sans text-slate-600">Fireblocks v2 compatibility facade with JWT & API key verification</td>
                          </tr>
                          <tr>
                            <td className="px-4 py-3 font-bold text-purple-600">MPCIUM Signer Gateway</td>
                            <td className="px-4 py-3">localhost:50051</td>
                            <td className="px-4 py-3">gRPC / TLS</td>
                            <td className="px-4 py-3 font-sans text-slate-600">Dispatches signing digests to 3 MPC nodes with Ed25519 grant checks</td>
                          </tr>
                          <tr>
                            <td className="px-4 py-3 font-bold text-cyan-600">Fystack Indexer Postgres</td>
                            <td className="px-4 py-3">127.0.0.1:5432</td>
                            <td className="px-4 py-3">TCP / SQL</td>
                            <td className="px-4 py-3 font-sans text-slate-600">Maintains wallet_addresses monitored registry for block matching</td>
                          </tr>
                          <tr>
                            <td className="px-4 py-3 font-bold text-cyan-600">Fystack NATS JetStream</td>
                            <td className="px-4 py-3">127.0.0.1:4222</td>
                            <td className="px-4 py-3">TCP / NATS</td>
                            <td className="px-4 py-3 font-sans text-slate-600">High-throughput event bus emitting transfer.event.dispatch messages</td>
                          </tr>
                          <tr>
                            <td className="px-4 py-3 font-bold text-slate-800">Core MySQL Database</td>
                            <td className="px-4 py-3">127.0.0.1:3308</td>
                            <td className="px-4 py-3">TCP / MySQL</td>
                            <td className="px-4 py-3 font-sans text-slate-600">Authoritative balance ledger, tenant isolation, and audit hash-chains</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* SELF-CUSTODY INFRASTRUCTURE VIEW (matching user link) */}
              {selectedGuideId === 'self-custody-infrastructure' && (
                <div className="space-y-6">
                  <div>
                    <div className="text-xs font-semibold text-blue-600 tracking-wide uppercase mb-1">Security Architecture</div>
                    <h1 className="text-3xl font-extrabold tracking-tight text-[#0F1E36]">Self-Custody Infrastructure</h1>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                      COFFER’s self-custody model provides complete asset sovereignty without single points of failure, combining MPC threshold cryptography with physical and cloud segregation.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <h2 className="text-lg font-bold text-[#0F1E36]">Vault Tiering Strategy</h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="p-4 border border-blue-200 bg-blue-50/40 rounded-xl space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-blue-900">Cold Custody Vault</span>
                          <span className="text-[10px] bg-blue-200/80 text-blue-800 px-1.5 py-0.5 rounded font-mono font-bold">AIR-GAPPED</span>
                        </div>
                        <p className="text-xs text-slate-600">
                          Primary treasury reserves. Key shares reside on dedicated Tier-4 On-Premise HSMs. Requires multi-party physical presence and dual-control quorum approvals.
                        </p>
                      </div>

                      <div className="p-4 border border-indigo-200 bg-indigo-50/40 rounded-xl space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-indigo-900">Warm Settlement Vault</span>
                          <span className="text-[10px] bg-indigo-200/80 text-indigo-800 px-1.5 py-0.5 rounded font-mono font-bold">DUAL-CONTROL</span>
                        </div>
                        <p className="text-xs text-slate-600">
                          Inter-exchange and counterparty settlements. High availability with programmatic velocity limits and automated time-locked policy evaluation.
                        </p>
                      </div>

                      <div className="p-4 border border-emerald-200 bg-emerald-50/40 rounded-xl space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-emerald-900">Hot Operational Vault</span>
                          <span className="text-[10px] bg-emerald-200/80 text-emerald-800 px-1.5 py-0.5 rounded font-mono font-bold">ALGORITHMIC</span>
                        </div>
                        <p className="text-xs text-slate-600">
                          Automated liquidity pools, customer deposit sweeping, and automated fee replenishment via the Gas Station with strict hourly spending caps.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h2 className="text-lg font-bold text-[#0F1E36]">EOA MPC Custody vs Smart Contract Multi-Sig</h2>
                    <div className="border border-[#E5E7EB] rounded-xl overflow-hidden bg-white shadow-xs">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-[#E5E7EB] text-[10px] uppercase font-bold text-slate-500">
                          <tr>
                            <th className="px-4 py-3">Feature</th>
                            <th className="px-4 py-3 text-blue-600 font-bold">COFFER MPCIUM (EOA MPC)</th>
                            <th className="px-4 py-3 text-slate-500">Smart Contract Multi-Sig</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          <tr>
                            <td className="px-4 py-3 font-semibold text-slate-800">Multi-Chain Compatibility</td>
                            <td className="px-4 py-3 text-emerald-600 font-semibold">Native on all chains (EVM, Bitcoin, Solana, TRON)</td>
                            <td className="px-4 py-3 text-slate-500">Only supported on smart-contract enabled chains (EVM)</td>
                          </tr>
                          <tr>
                            <td className="px-4 py-3 font-semibold text-slate-800">Gas Overhead</td>
                            <td className="px-4 py-3 text-emerald-600 font-semibold">Standard 21,000 gas (zero smart contract overhead)</td>
                            <td className="px-4 py-3 text-slate-500">Expensive internal contract calls and loop execution</td>
                          </tr>
                          <tr>
                            <td className="px-4 py-3 font-semibold text-slate-800">Privacy & Stealth</td>
                            <td className="px-4 py-3 text-emerald-600 font-semibold">Indistinguishable from normal EOA transfers on-chain</td>
                            <td className="px-4 py-3 text-slate-500">Governance rules and signer addresses exposed publicly</td>
                          </tr>
                          <tr>
                            <td className="px-4 py-3 font-semibold text-slate-800">Key Recovery</td>
                            <td className="px-4 py-3 text-emerald-600 font-semibold">Quorum share regeneration without changing public address</td>
                            <td className="px-4 py-3 text-slate-500">Requires on-chain contract state migration and fees</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* 5-STEP QUICKSTART */}
              {selectedGuideId === 'getting-started-quickstart' && (
                <div className="space-y-6">
                  <div>
                    <div className="text-xs font-semibold text-blue-600 tracking-wide uppercase mb-1">Tutorial</div>
                    <h1 className="text-3xl font-extrabold tracking-tight text-[#0F1E36]">5-Step Developer Quickstart</h1>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                      Deploy a fully isolated institutional custody workflow in 5 straightforward steps.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="p-4 border border-[#E5E7EB] rounded-xl bg-white space-y-2">
                      <div className="flex items-center gap-2 font-bold text-sm text-[#0F1E36]">
                        <span className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs">1</span>
                        <span>Generate API Principal & Keypair</span>
                      </div>
                      <p className="text-xs text-slate-600 pl-8">
                        Navigate to <strong>Developer Center</strong> in the Web Console. Create an API Key and download the private RSA/Ed25519 signing key.
                      </p>
                    </div>

                    <div className="p-4 border border-[#E5E7EB] rounded-xl bg-white space-y-2">
                      <div className="flex items-center gap-2 font-bold text-sm text-[#0F1E36]">
                        <span className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs">2</span>
                        <span>Provision Your Primary Treasury Vault</span>
                      </div>
                      <p className="text-xs text-slate-600 pl-8">
                        Call <code className="text-blue-600 font-mono">POST /v1/vault/accounts</code> with <code className="font-mono">&#123; "name": "Primary Treasury" &#125;</code> to initialize the isolated container.
                      </p>
                    </div>

                    <div className="p-4 border border-[#E5E7EB] rounded-xl bg-white space-y-2">
                      <div className="flex items-center gap-2 font-bold text-sm text-[#0F1E36]">
                        <span className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs">3</span>
                        <span>Derive Multi-Chain Deposit Addresses</span>
                      </div>
                      <p className="text-xs text-slate-600 pl-8">
                        Call <code className="text-blue-600 font-mono">POST /v1/vault/accounts/&#123;id&#125;/ETH</code> or <code className="font-mono">BTC</code>. The MPCIUM cluster performs Distributed Key Generation and derives your deposit address.
                      </p>
                    </div>

                    <div className="p-4 border border-[#E5E7EB] rounded-xl bg-white space-y-2">
                      <div className="flex items-center gap-2 font-bold text-sm text-[#0F1E36]">
                        <span className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs">4</span>
                        <span>Configure TAP Dual-Control Approval Quorum</span>
                      </div>
                      <p className="text-xs text-slate-600 pl-8">
                        Set policy rules requiring dual compliance sign-offs for transactions exceeding thresholds (e.g., 0.01 ETH).
                      </p>
                    </div>

                    <div className="p-4 border border-[#E5E7EB] rounded-xl bg-white space-y-2">
                      <div className="flex items-center gap-2 font-bold text-sm text-[#0F1E36]">
                        <span className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs">5</span>
                        <span>Execute Inter-Vault Transfer by Vault Name</span>
                      </div>
                      <p className="text-xs text-slate-600 pl-8">
                        Initiate a transfer using the destination Vault Name (e.g. <code className="text-blue-600 font-mono">"Apex Settlement Vault"</code>). The platform auto-resolves addresses, verifies quorum, and broadcasts live to Sepolia.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* OTHER GUIDE CHAPTERS */}
              {selectedGuideId !== 'guides-overview' &&
                selectedGuideId !== 'architecture-connectivity' &&
                selectedGuideId !== 'self-custody-infrastructure' &&
                selectedGuideId !== 'getting-started-quickstart' && (
                  <div className="space-y-6">
                    <div>
                      <div className="text-xs font-semibold text-blue-600 tracking-wide uppercase mb-1">
                        {currentGuideItem.sectionTitle || 'Guide'}
                      </div>
                      <h1 className="text-3xl font-extrabold tracking-tight text-[#0F1E36]">
                        {currentGuideItem.title}
                      </h1>
                      <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                        {currentGuideItem.description}
                      </p>
                    </div>

                    <div className="p-6 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Operational Reference</h3>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        This component is actively managed by COFFER’s distributed system daemons. For direct code execution, verify that background tasks on ports 3000 (API), 50051 (Signer Gateway), 5432 (Postgres Indexer), and 4222 (NATS) are running.
                      </p>
                    </div>
                  </div>
                )}
            </div>
          </main>
        </div>
      )}

      {/* =========================================================================
          API REFERENCE VIEW (3-COLUMN LAYOUT)
          ========================================================================= */}
      {activeTab === 'api' && (
        <div className="flex-1 flex overflow-hidden">
          {/* Left API Navigation (w-72) */}
          <aside className="w-72 shrink-0 border-r border-[#E5E7EB] bg-white overflow-y-auto flex flex-col justify-between select-none">
            <div className="p-4 space-y-6">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Filter endpoints..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-1 focus:ring-blue-500 focus:bg-white"
                />
              </div>

              <div className="space-y-6">
                {API_DOCS_DATA.sections.map((section) => (
                  <div key={section.id} className="space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-2">
                      {section.title}
                    </div>

                    {section.items && (
                      <div className="space-y-0.5">
                        {section.items.map((item) => {
                          const isSelected = selectedApiId === item.id;
                          return (
                            <button
                              key={item.id}
                              onClick={() => setSelectedApiId(item.id)}
                              className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs transition-colors flex items-center justify-between cursor-pointer ${
                                isSelected
                                  ? 'bg-blue-50 text-blue-700 font-bold border-l-2 border-blue-600 rounded-l-none'
                                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                              }`}
                            >
                              <span>{item.title}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {section.categories && (
                      <div className="space-y-1">
                        {section.categories.map((cat) => {
                          const isExpanded = expandedCategories[cat.id] ?? true;
                          return (
                            <div key={cat.id} className="space-y-0.5">
                              <button
                                onClick={() => toggleCategory(cat.id)}
                                className="w-full text-left px-2 py-1 rounded text-xs font-semibold text-slate-700 hover:text-slate-900 flex items-center justify-between cursor-pointer"
                              >
                                <div className="flex items-center gap-1.5">
                                  {isExpanded ? <ChevronDown className="w-3 h-3 text-slate-400" /> : <ChevronRight className="w-3 h-3 text-slate-400" />}
                                  <span>{cat.title}</span>
                                </div>
                              </button>

                              {isExpanded && (
                                <div className="space-y-0.5 pl-3 border-l border-slate-100 ml-3">
                                  {cat.endpoints.map((ep) => {
                                    const isSelected = selectedApiId === ep.id;
                                    return (
                                      <button
                                        key={ep.id}
                                        onClick={() => setSelectedApiId(ep.id)}
                                        className={`w-full text-left px-2 py-1.5 rounded text-[11px] transition-colors flex items-center gap-2 cursor-pointer ${
                                          isSelected ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                        }`}
                                      >
                                        {renderMethodBadge(ep.method)}
                                        <span className="truncate">{ep.title}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </aside>

          {/* Center Pane (API or Rich Intro Guide) */}
          <main className="flex-1 overflow-y-auto px-6 lg:px-10 py-8 bg-white border-r border-[#E5E7EB]">
            {currentApiItem.type === 'guide' || currentApiItem.type === 'overview' ? (
              /* RICH INTRODUCTION & ERROR GUIDES (Fixing empty docs matching Image 1 & 2) */
              <div className="space-y-8 max-w-3xl">
                <div>
                  <div className="text-xs font-semibold text-blue-600 tracking-wide uppercase mb-1">
                    Introduction
                  </div>
                  <h1 className="text-3xl font-extrabold tracking-tight text-[#0F1E36]">
                    {currentApiItem.title}
                  </h1>
                  {currentApiItem.subtitle && (
                    <p className="text-xs font-semibold text-slate-500 mt-1">{currentApiItem.subtitle}</p>
                  )}
                  <p className="text-sm text-slate-600 mt-3 leading-relaxed">
                    {currentApiItem.description}
                  </p>
                </div>

                {/* Headers Table */}
                {currentApiItem.headers && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Header Parameters</h3>
                    <div className="border border-[#E5E7EB] rounded-xl overflow-hidden bg-white shadow-2xs divide-y divide-slate-100">
                      {currentApiItem.headers.map((h) => (
                        <div key={h.name} className="p-3.5 flex items-start justify-between gap-3">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-blue-600">{h.name}</span>
                              <span className="font-mono text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">{h.type}</span>
                              {h.required && <span className="text-[10px] text-red-600 font-semibold bg-red-50 px-1 rounded">required</span>}
                            </div>
                            <p className="text-xs text-slate-600">{h.description}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Structured Sections */}
                {currentApiItem.sections &&
                  currentApiItem.sections.map((sec, idx) => (
                    <div key={idx} className="space-y-3 pt-2">
                      <h2 className="text-base font-bold text-[#0F1E36]">{sec.heading}</h2>
                      {sec.content && (
                        <div className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                          {sec.content}
                        </div>
                      )}
                      {sec.table && (
                        <div className="border border-[#E5E7EB] rounded-xl overflow-hidden shadow-2xs">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 border-b border-[#E5E7EB] text-[10px] uppercase font-bold text-slate-500">
                              <tr>
                                {sec.table.headers.map((th, i) => (
                                  <th key={i} className="px-4 py-2.5">{th}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-[11px]">
                              {sec.table.rows.map((row, rIdx) => (
                                <tr key={rIdx} className="hover:bg-slate-50/50">
                                  {row.map((cell, cIdx) => (
                                    <td key={cIdx} className="px-4 py-2.5 font-medium text-slate-700">
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      {sec.headersList && (
                        <div className="border border-[#E5E7EB] rounded-xl overflow-hidden shadow-2xs divide-y divide-slate-100">
                          {sec.headersList.map((hl) => (
                            <div key={hl.name} className="p-3.5 space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-bold text-blue-600">{hl.name}</span>
                                <span className="font-mono text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">{hl.type}</span>
                                {hl.required && <span className="text-[10px] text-red-600 font-semibold bg-red-50 px-1 rounded">required</span>}
                              </div>
                              <p className="text-xs text-slate-600">{hl.desc}</p>
                            </div>
                          ))}
                        </div>
                      )}
                      {sec.codeBlock && (
                        <div className="rounded-xl overflow-hidden border border-slate-800 bg-[#0F172A] text-slate-100">
                          <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400 font-mono">
                            <span>{sec.codeBlock.lang}</span>
                            <button
                              onClick={() => handleCopyCode(sec.codeBlock.code)}
                              className="hover:text-white transition-colors cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <pre className="p-4 text-[11px] font-mono overflow-x-auto leading-relaxed">
                            <code>{sec.codeBlock.code}</code>
                          </pre>
                        </div>
                      )}
                    </div>
                  ))}

                {/* Error Codes Table */}
                {currentApiItem.codes && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Status Code Matrix</h3>
                    <div className="border border-[#E5E7EB] rounded-xl overflow-hidden bg-white shadow-2xs">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-[#E5E7EB] text-[10px] uppercase font-bold text-slate-500">
                          <tr>
                            <th className="px-4 py-3">Code</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3">Description</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {currentApiItem.codes.map((c) => (
                            <tr key={c.code} className="hover:bg-slate-50/50">
                              <td className="px-4 py-3 font-mono font-bold text-blue-600">{c.code}</td>
                              <td className="px-4 py-3 font-semibold text-slate-900">{c.status}</td>
                              <td className="px-4 py-3 text-slate-600">{c.desc}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Status Badges */}
                {currentApiItem.statuses && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Lifecycle Status Definitions</h3>
                    <div className="border border-[#E5E7EB] rounded-xl overflow-hidden bg-white shadow-2xs">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-[#E5E7EB] text-[10px] uppercase font-bold text-slate-500">
                          <tr>
                            <th className="px-4 py-3">Lifecycle Sub-Status</th>
                            <th className="px-4 py-3">State Definition</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {currentApiItem.statuses.map((s) => (
                            <tr key={s.name} className="hover:bg-slate-50/50">
                              <td className="px-4 py-3 font-mono font-bold text-slate-900">{s.name}</td>
                              <td className="px-4 py-3 text-slate-600">{s.desc}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* ENDPOINT VIEW (3-Column layout matching Image 4) */
              <div className="space-y-8 max-w-3xl">
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-2">
                    <span>API Endpoints</span>
                    <ChevronRight className="w-3 h-3" />
                    <span>{currentApiItem.sectionTitle || 'Vaults'}</span>
                    <ChevronRight className="w-3 h-3" />
                    <span className="text-slate-700 font-medium">{currentApiItem.categoryTitle || 'Vault accounts'}</span>
                  </div>

                  <div className="flex items-center gap-3">
                    {renderMethodBadge(currentApiItem.method)}
                    <code className="text-sm font-mono font-bold text-[#0F1E36]">{currentApiItem.path}</code>
                  </div>

                  <h1 className="text-2xl font-bold tracking-tight text-[#0F1E36] mt-2">
                    {currentApiItem.title}
                  </h1>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    {currentApiItem.description}
                  </p>
                </div>

                {/* Path Parameters Section */}
                {currentApiItem.pathParams && currentApiItem.pathParams.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Path Parameters</h3>
                    <div className="border border-[#E5E7EB] rounded-xl overflow-hidden bg-white shadow-2xs divide-y divide-slate-100">
                      {currentApiItem.pathParams.map((p) => (
                        <div key={p.name} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-blue-600">{p.name}</span>
                              <span className="font-mono text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">{p.type}</span>
                              {p.required && <span className="text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.2 rounded">required</span>}
                            </div>
                            <div className="text-xs text-slate-600">{p.description}</div>
                          </div>
                          <div className="w-48 shrink-0">
                            <input
                              type="text"
                              value={tryItParams[p.name] || ''}
                              onChange={(e) => setTryItParams({ ...tryItParams, [p.name]: e.target.value })}
                              placeholder={`e.g. ${p.name === 'vaultAccountId' ? '1' : 'ETH'}`}
                              className="w-full px-2.5 py-1 text-xs border border-slate-300 rounded-md font-mono focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Live Try-It Execution Runner */}
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Play className="w-3.5 h-3.5 text-blue-600" />
                      <span>Interactive API Console (Live Backend)</span>
                    </span>
                    <button
                      onClick={() => handleExecuteTryIt(currentApiItem)}
                      disabled={tryItLoading}
                      className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-md shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {tryItLoading ? <RotateCcw className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
                      <span>{tryItLoading ? 'Executing...' : 'Run Request'}</span>
                    </button>
                  </div>

                  {tryItResponse && (
                    <div className="p-3 bg-white border border-slate-200 rounded-lg text-xs space-y-1 font-mono">
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="text-slate-500">HTTP Status:</span>
                        <span className={`font-bold ${tryItResponse.ok ? 'text-emerald-600' : 'text-red-600'}`}>
                          {tryItResponse.status} {tryItResponse.ok ? 'OK' : 'ERROR'}
                        </span>
                      </div>
                      <pre className="text-[10px] text-slate-800 bg-slate-50 p-2 rounded overflow-x-auto max-h-48">
                        {JSON.stringify(tryItResponse.data, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            )}
          </main>

          {/* Right Code Column (Matching Image 4) */}
          <aside className="w-96 shrink-0 bg-[#0F172A] border-l border-slate-800 text-slate-200 overflow-y-auto hidden xl:flex flex-col justify-between">
            <div className="p-4 space-y-6">
              {/* SDK Code Snippets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-1 text-xs">
                    {['ts', 'py', 'curl'].map((lang) => (
                      <button
                        key={lang}
                        onClick={() => setCodeLang(lang)}
                        className={`px-2.5 py-1 rounded text-xs font-mono font-medium transition-colors cursor-pointer ${
                          codeLang === lang ? 'bg-slate-800 text-white font-bold' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {lang.toUpperCase()}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => handleCopyCode(currentApiItem.sdkSnippets?.[codeLang] || '')}
                    className="text-slate-400 hover:text-white transition-colors cursor-pointer"
                    title="Copy Code"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="rounded-lg bg-[#080D1A] border border-slate-800/80 p-3 overflow-x-auto">
                  <pre className="text-[11px] font-mono text-emerald-400 leading-relaxed">
                    <code>
                      {currentApiItem.sdkSnippets?.[codeLang] ||
                        `// Fireblocks v2 ${codeLang.toUpperCase()} SDK\nimport { FireblocksSDK } from '@fireblocks/ts-sdk';\n\nconst fb = new FireblocksSDK({\n  apiKey: process.env.FIREBLOCKS_API_KEY!,\n  baseUrl: 'http://localhost:3000/v1'\n});`}
                    </code>
                  </pre>
                </div>
              </div>

              {/* 200 Response Preview */}
              <div className="space-y-2">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono font-bold bg-emerald-950 text-emerald-400 border border-emerald-800 px-1.5 py-0.5 rounded">
                      200
                    </span>
                    <span className="text-xs text-slate-400 font-mono">application/json</span>
                  </div>
                  <button
                    onClick={() => handleCopyResponse(currentApiItem.response200 || {})}
                    className="text-slate-400 hover:text-white transition-colors cursor-pointer"
                    title="Copy Response"
                  >
                    {copiedResponse ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="rounded-lg bg-[#080D1A] border border-slate-800/80 p-3 overflow-x-auto">
                  <pre className="text-[11px] font-mono text-blue-300 leading-relaxed">
                    <code>{JSON.stringify(currentApiItem.response200 || { success: true }, null, 2)}</code>
                  </pre>
                </div>
              </div>
            </div>

            {/* Bottom "Ask a question..." AI Bar (Matching Image 1 & 4) */}
            <div className="p-4 border-t border-slate-800 bg-slate-900/60">
              {aiAnswer && (
                <div className="mb-2 p-2 bg-slate-800/90 rounded border border-slate-700 text-[11px] text-slate-200 space-y-1">
                  <div className="font-bold text-blue-400 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    <span>AI Assistant:</span>
                  </div>
                  <p>{aiAnswer.answer}</p>
                </div>
              )}
              <form onSubmit={handleAskAi} className="relative">
                <input
                  id="ai-question-input"
                  type="text"
                  placeholder="Ask a question... (Ctrl+I)"
                  value={aiQuestion}
                  onChange={(e) => setAiQuestion(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-3 pr-8 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-blue-500"
                />
                <button
                  type="submit"
                  className="absolute right-2 top-2 text-slate-400 hover:text-blue-400 transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </aside>
        </div>
      )}

      {/* =========================================================================
          SDKS & TOOLS VIEW
          ========================================================================= */}
      {activeTab === 'sdks' && (
        <main className="flex-1 overflow-y-auto px-6 lg:px-12 py-8 bg-white">
          <div className="max-w-4xl mx-auto space-y-8">
            <div>
              <div className="text-xs font-semibold text-blue-600 tracking-wide uppercase mb-1">Developer Tooling</div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[#0F1E36]">SDKs & Developer Tools</h1>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Connect your systems to COFFER using the official Fireblocks SDKs for TypeScript, Python, and Go, or use the native COFFER CLI.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {SDKS_DATA.sdks.map((sdk) => (
                <div key={sdk.id} className="p-5 border border-[#E5E7EB] rounded-xl bg-white space-y-3 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-[#0F1E36]">{sdk.name}</h3>
                      <span className="text-[10px] text-slate-400 font-mono">{sdk.version} • {sdk.language}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                      {sdk.package}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">{sdk.description}</p>

                  <div className="p-2.5 bg-slate-900 rounded-lg font-mono text-[11px] text-slate-200 flex items-center justify-between">
                    <code>{sdk.install}</code>
                    <button
                      onClick={() => handleCopyCode(sdk.install)}
                      className="text-slate-400 hover:text-white transition-colors cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg font-mono text-[10px] text-slate-800 overflow-x-auto">
                    <pre><code>{sdk.snippet}</code></pre>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </main>
      )}

      {/* =========================================================================
          CHANGELOG VIEW
          ========================================================================= */}
      {activeTab === 'changelog' && (
        <main className="flex-1 overflow-y-auto px-6 lg:px-12 py-8 bg-white">
          <div className="max-w-3xl mx-auto space-y-8">
            <div>
              <div className="text-xs font-semibold text-blue-600 tracking-wide uppercase mb-1">Release History</div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[#0F1E36]">Platform Changelog</h1>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Track releases, security patches, MPCIUM protocol upgrades, and Fireblocks API additions.
              </p>
            </div>

            <div className="space-y-6">
              {CHANGELOG_DATA.map((rel) => (
                <div key={rel.version} className="p-5 border border-[#E5E7EB] rounded-xl bg-white space-y-3 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                        {rel.version}
                      </span>
                      <h3 className="text-sm font-bold text-[#0F1E36]">{rel.title}</h3>
                    </div>
                    <span className="text-xs text-slate-400 font-medium">{rel.date}</span>
                  </div>

                  <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-5">
                    {rel.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </main>
      )}

      {/* =========================================================================
          SEARCH MODAL (Ctrl + K)
          ========================================================================= */}
      {showSearchModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-100">
            <div className="p-3 border-b border-slate-200 flex items-center gap-2">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                autoFocus
                type="text"
                placeholder="Search endpoints, architecture guides, MPCIUM, indexer..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden"
              />
              <button
                onClick={() => setShowSearchModal(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-700 text-xs font-mono"
              >
                ESC
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2 divide-y divide-slate-100">
              {searchQuery.trim() && (
                <>
                  <div className="p-2 text-[10px] uppercase font-bold text-slate-400">Guides</div>
                  {GUIDES_DATA.sections.flatMap((s) => s.items).filter((g) => g.title.toLowerCase().includes(searchQuery.toLowerCase()) || g.description.toLowerCase().includes(searchQuery.toLowerCase())).map((g) => (
                    <button
                      key={g.id}
                      onClick={() => {
                        setActiveTab('guides');
                        setSelectedGuideId(g.id);
                        setShowSearchModal(false);
                      }}
                      className="w-full text-left p-2.5 rounded-lg hover:bg-slate-50 transition-colors flex items-center justify-between cursor-pointer"
                    >
                      <div>
                        <div className="font-bold text-xs text-[#0F1E36]">{g.title}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-sm">{g.description}</div>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                  ))}

                  <div className="p-2 text-[10px] uppercase font-bold text-slate-400 mt-2">API Endpoints</div>
                  {API_DOCS_DATA.sections.flatMap((s) => s.categories?.flatMap((c) => c.endpoints) || []).filter((ep) => ep.title.toLowerCase().includes(searchQuery.toLowerCase()) || ep.path.toLowerCase().includes(searchQuery.toLowerCase())).map((ep) => (
                    <button
                      key={ep.id}
                      onClick={() => {
                        setActiveTab('api');
                        setSelectedApiId(ep.id);
                        setShowSearchModal(false);
                      }}
                      className="w-full text-left p-2.5 rounded-lg hover:bg-slate-50 transition-colors flex items-center justify-between cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        {renderMethodBadge(ep.method)}
                        <div>
                          <div className="font-bold text-xs text-[#0F1E36]">{ep.title}</div>
                          <div className="font-mono text-[10px] text-slate-500">{ep.path}</div>
                        </div>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
