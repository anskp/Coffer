/**
 * @file pages/Login.jsx
 * @description Exact Fireblocks-style institutional split-screen authentication & onboarding for COFFER.
 * Matches institutional visual design with left-panel blue hero and right-panel clean white authentication.
 */

import React, { useState } from 'react';
import {
  HelpCircle,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ExternalLink,
  Sparkles,
  ArrowRight,
  TrendingUp,
  PieChart,
  ShieldCheck,
  Vault,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Login() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Password visibility toggles
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Sign In Form State
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register Form State
  const [regOrgName, setRegOrgName] = useState('');
  const [regWorkspaceName, setRegWorkspaceName] = useState('Main Treasury');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  const handleFillDemo = () => {
    setLoginEmail('admin@coffer.local');
    setLoginPassword('Admin123!');
    setError('');
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!loginEmail || !loginPassword) {
      setError('Please enter both operator email and password.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      await login(loginEmail, loginPassword);
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!regOrgName.trim()) {
      setError('Please provide your Organization / Institution Name.');
      return;
    }
    if (!regEmail.trim() || !regEmail.includes('@')) {
      setError('Please provide a valid institutional email address.');
      return;
    }
    if (!regPassword || regPassword.length < 8) {
      setError('Master password must be at least 8 characters long.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError('Master passwords do not match.');
      return;
    }

    try {
      setLoading(true);
      await register({
        organizationName: regOrgName.trim(),
        workspaceName: regWorkspaceName.trim() || 'Main Treasury',
        name: regName.trim() || regEmail.split('@')[0],
        email: regEmail.trim().toLowerCase(),
        password: regPassword,
      });
      setSuccessMsg('Organization initialized! Logging in...');
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-screen flex flex-col md:flex-row bg-white overflow-hidden select-none font-sans">
      {/* =========================================================================
          LEFT HERO PANEL: FIREBLOCKS INSTITUTIONAL BLUE
          ========================================================================= */}
      <div className="w-full md:w-[48%] lg:w-[46%] bg-[#0052FF] text-white flex flex-col justify-between p-8 md:p-14 relative overflow-hidden shrink-0">
        {/* Subtle Background Lighting / Glow */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-blue-900/40 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20" />

        {/* Brand Header */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-white flex items-center justify-center p-1 shadow-md shadow-blue-900/20">
            <img src="/logo.png" alt="COFFER" className="w-full h-full object-contain" />
          </div>
          <span className="font-bold text-2xl tracking-tight text-white">COFFER</span>
        </div>

        {/* Hero Headline & Subtext */}
        <div className="relative z-10 my-10 md:my-auto max-w-lg space-y-4">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.15] text-white">
            Powering the digital asset economy
          </h1>
          <p className="text-blue-100/90 text-sm md:text-base leading-relaxed font-normal max-w-md">
            Sovereign multi-party computation (MPC) custody, multi-asset segregated vaults, and real-time Fireblocks API facade.
          </p>
        </div>

        {/* Isometric Institutional Custody Cards Graphic */}
        <div className="relative z-10 pt-4 hidden sm:block">
          <div className="w-full max-w-md bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-5 shadow-2xl space-y-3.5 transform -rotate-1 hover:rotate-0 transition-transform duration-300">
            <div className="flex items-center justify-between pb-3 border-b border-white/15">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center text-white">
                  <Vault className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white tracking-wide">Primary Treasury Vault</div>
                  <div className="text-[10px] text-blue-200 font-mono">2-of-3 Threshold MPC</div>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 border border-emerald-400/30">
                ACTIVE
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="bg-white/10 rounded-xl p-3 border border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-blue-200 font-semibold">USD Coin Balance</div>
                <div className="text-lg font-bold text-white font-mono mt-0.5">100.00 USDC</div>
                <div className="text-[10px] text-emerald-300 flex items-center gap-1 mt-1 font-semibold">
                  <TrendingUp className="w-3 h-3" />
                  <span>On-Chain Verified</span>
                </div>
              </div>
              <div className="bg-white/10 rounded-xl p-3 border border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-blue-200 font-semibold">Native Ethereum</div>
                <div className="text-lg font-bold text-white font-mono mt-0.5">Sepolia EVM</div>
                <div className="text-[10px] text-blue-200 mt-1 font-mono">0x5cfb...15A7</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          RIGHT AUTHENTICATION PANEL: PURE WHITE FIREBLOCKS FORM
          ========================================================================= */}
      <div className="flex-1 bg-white flex flex-col justify-between p-6 sm:p-10 md:p-14 overflow-y-auto relative">
        {/* Top Right Help Action */}
        <div className="flex justify-end items-center">
          <button
            type="button"
            title="Institutional Support"
            onClick={() => alert('COFFER Custody Platform Documentation & API Reference available at /docs')}
            className="text-slate-400 hover:text-slate-600 transition-colors p-1"
          >
            <HelpCircle className="w-5 h-5" />
          </button>
        </div>

        {/* Center Form Container */}
        <div className="w-full max-w-sm sm:max-w-md mx-auto my-auto py-8">
          {/* Alerts */}
          {error && (
            <div className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-xl text-red-600 text-xs flex items-center gap-2.5 shadow-xs">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-5 p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-xs flex items-center gap-2.5 shadow-xs">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* ===================================================================
              MODE: SIGN IN
              =================================================================== */}
          {mode === 'login' ? (
            <div className="space-y-6">
              {/* Google SSO Button (Fireblocks Pattern) */}
              <button
                type="button"
                onClick={() => handleFillDemo()}
                className="w-full flex items-center justify-center gap-3 py-2.5 px-4 border border-[#CBD5E1] hover:border-[#94A3B8] hover:bg-[#F8FAFC] rounded-lg text-xs font-semibold text-[#334155] transition-all shadow-2xs cursor-pointer"
              >
                {/* Google Multi-Color SVG Icon */}
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Sign in with Google</span>
              </button>

              {/* Centered 'or' Divider */}
              <div className="relative flex items-center justify-center">
                <div className="w-full border-t border-[#E2E8F0]" />
                <span className="absolute bg-white px-3 text-xs text-[#94A3B8] font-normal">or</span>
              </div>

              {/* Login Form */}
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="Email address"
                    className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-lg text-xs font-normal text-[#0F1E36] placeholder-[#94A3B8] focus:outline-hidden focus:border-[#0052FF] focus:ring-1 focus:ring-[#0052FF] transition-all bg-white"
                  />
                </div>

                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full px-3.5 py-2.5 border border-[#CBD5E1] rounded-lg text-xs font-normal text-[#0F1E36] placeholder-[#94A3B8] focus:outline-hidden focus:border-[#0052FF] focus:ring-1 focus:ring-[#0052FF] transition-all bg-white pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 bg-[#0052FF] hover:bg-[#0047E0] text-white rounded-lg text-xs font-semibold shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <span>Sign in</span>
                  )}
                </button>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => handleFillDemo()}
                    className="text-xs text-[#0052FF] hover:underline font-medium"
                  >
                    Forgot your password? (or quick-fill demo admin)
                  </button>
                </div>
              </form>
            </div>
          ) : (
            /* ===================================================================
                MODE: REGISTER INSTITUTIONAL ACCOUNT
                =================================================================== */
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-[#0F1E36]">Create Institutional Account</h2>
                <p className="text-xs text-[#64748B] mt-1">
                  Initialize a sovereign organization, isolated MPC key cluster, and treasury workspace.
                </p>
              </div>

              <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                    Organization / Institution Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={regOrgName}
                    onChange={(e) => setRegOrgName(e.target.value)}
                    placeholder="e.g. Apex Digital Custody LLC"
                    className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-xs text-[#0F1E36] placeholder-[#94A3B8] focus:outline-hidden focus:border-[#0052FF] focus:ring-1 focus:ring-[#0052FF] bg-white transition-all"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                      Primary Workspace Name
                    </label>
                    <input
                      type="text"
                      value={regWorkspaceName}
                      onChange={(e) => setRegWorkspaceName(e.target.value)}
                      placeholder="Main Treasury"
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-xs text-[#0F1E36] placeholder-[#94A3B8] focus:outline-hidden focus:border-[#0052FF] bg-white transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                      Operator Full Name
                    </label>
                    <input
                      type="text"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Alex Vance"
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-xs text-[#0F1E36] placeholder-[#94A3B8] focus:outline-hidden focus:border-[#0052FF] bg-white transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                    Corporate Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="operator@institution.com"
                    className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-xs text-[#0F1E36] placeholder-[#94A3B8] focus:outline-hidden focus:border-[#0052FF] bg-white transition-all font-mono"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="relative">
                    <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                      Master Password <span className="text-red-500">*</span>
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Min 8 characters"
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-xs text-[#0F1E36] placeholder-[#94A3B8] focus:outline-hidden focus:border-[#0052FF] bg-white transition-all pr-8"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-7 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  <div className="relative">
                    <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                      Confirm Password <span className="text-red-500">*</span>
                    </label>
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-xs text-[#0F1E36] placeholder-[#94A3B8] focus:outline-hidden focus:border-[#0052FF] bg-white transition-all pr-8"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-2.5 top-7 text-slate-400 hover:text-slate-600"
                    >
                      {showConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 py-2.5 bg-[#0052FF] hover:bg-[#0047E0] text-white rounded-lg text-xs font-semibold shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Provisioning Organization & Keys...</span>
                    </>
                  ) : (
                    <span>Create Institutional Account</span>
                  )}
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Bottom Footer: Toggle mode and Version info (Fireblocks Reference) */}
        <div className="flex flex-col sm:flex-row items-center justify-between text-xs text-[#64748B] pt-6 border-t border-[#F1F5F9] gap-3">
          <div>
            {mode === 'login' ? (
              <span>
                No account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                    setSuccessMsg('');
                  }}
                  className="text-[#0052FF] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Request access</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </span>
            ) : (
              <span>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setSuccessMsg('');
                  }}
                  className="text-[#0052FF] font-semibold hover:underline cursor-pointer"
                >
                  Sign in
                </button>
              </span>
            )}
          </div>

          <div className="font-mono text-[10px] text-[#94A3B8]">
            v2.0.2821 - bd604d31
          </div>
        </div>
      </div>
    </div>
  );
}
