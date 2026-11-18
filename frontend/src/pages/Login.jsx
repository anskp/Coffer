/**
 * @file pages/Login.jsx
 * @description Ultra-minimalist institutional split-screen authentication & onboarding for Coffer.
 * Matches institutional_custody_login_coffer.html with:
 *  - Left Panel: Clean pure white (#FFFFFF) sign-in / registration form with Coffer brand lockup
 *  - Right Panel: Obsidian (#07090E) atmospheric canvas with 40px grid, ambient glow, and vector 4-petal emblem
 *  - Forgot Password & Request Workspace Access modal dialogs
 *  - Full integration with AuthContext login and register functions
 */

import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
  X,
  Check,
  Building2,
  ShieldCheck,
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

  // Modals: 'forgot' | 'requestAccess' | null
  const [activeModal, setActiveModal] = useState(null);
  const [modalEmail, setModalEmail] = useState('');
  const [modalName, setModalName] = useState('');
  const [modalOrg, setModalOrg] = useState('');
  const [modalFeedback, setModalFeedback] = useState(null);

  // Toast State
  const [toastMessage, setToastMessage] = useState('');

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  const handleFillDemo = () => {
    setLoginEmail('admin@coffer.local');
    setLoginPassword('Admin123!');
    setError('');
    showToast('Demo admin credentials filled');
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    const emailVal = loginEmail.trim();
    const passVal = loginPassword.trim();

    if (!emailVal || !emailVal.includes('@')) {
      setError('Please enter a valid work email address.');
      return;
    }
    if (!passVal) {
      setError('Please enter your account password.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      await login(emailVal, passVal);
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!regOrgName.trim()) {
      setError('Please provide your Organization / Fund Name.');
      return;
    }
    if (!regEmail.trim() || !regEmail.includes('@')) {
      setError('Please provide a valid corporate email address.');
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
      setSuccessMsg('Organization provisioned! Launching workspace...');
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPasswordSubmit = (e) => {
    e.preventDefault();
    if (!modalEmail.trim() || !modalEmail.includes('@')) {
      showToast('Please enter a valid email address');
      return;
    }
    setModalFeedback({
      title: 'Check your inbox',
      message: `If an account exists for ${modalEmail.trim()}, password reset instructions have been dispatched.`,
    });
  };

  const handleRequestAccessSubmit = (e) => {
    e.preventDefault();
    if (!modalName.trim() || !modalEmail.trim() || !modalEmail.includes('@')) {
      showToast('Please enter your name and work email');
      return;
    }
    setModalFeedback({
      title: 'Access request received',
      message: `Thank you, ${modalName.trim()}. Our institutional onboarding team has received your workspace access request for ${modalOrg.trim() || 'your organization'
        } and will follow up at ${modalEmail.trim()}.`,
    });
  };

  return (
    <div className="min-h-screen w-full bg-white text-[#0B0E14] overflow-x-hidden selection:bg-[#0B0E14] selection:text-white">
      <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12">
        {/* =================================================================== */}
        {/* LEFT PANEL: ULTRA-MINIMALIST #FFFFFF SIGN-IN & REGISTER FORM       */}
        {/* =================================================================== */}
        <section className="lg:col-span-6 xl:col-span-6 flex flex-col justify-between px-6 sm:px-12 lg:px-16 xl:px-20 py-8 sm:py-10 bg-white">
          {/* Top Brand Lockup (Official Logo) */}
          <header className="flex items-center justify-between">
            <div className="inline-flex items-center gap-3 group cursor-default">
              <img
                src="/logo.png"
                alt="Coffer Logo"
                className="w-8 h-8 shrink-0 object-contain transition-transform duration-200 group-hover:scale-105"
              />
              <span className="text-[21px] font-bold tracking-[-0.03em] text-[#0B0E14]">coffer</span>
            </div>

            {/* Subtle Demo Quick-Fill Pill */}
            {mode === 'login' && (
              <button
                type="button"
                onClick={handleFillDemo}
                className="text-[12px] font-medium text-[#646A75] hover:text-[#0B0E14] bg-[#F4F5F7] hover:bg-[#EAECEF] px-3 py-1.5 rounded-full transition cursor-pointer"
                title="Autofill standard operator credentials"
              >
                Demo Fill
              </button>
            )}
          </header>

          {/* Centered Minimal Form Container */}
          <div className="w-full max-w-[380px] mx-auto my-12">
            {/* Feedback Banners */}
            {error && (
              <div className="mb-5 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[12.5px] flex items-center gap-2 animate-fadeIn">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="mb-5 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[12.5px] flex items-center gap-2 animate-fadeIn">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* =============================================================== */}
            {/* MODE: SIGN IN                                                   */}
            {/* =============================================================== */}
            {mode === 'login' ? (
              <div>
                <div className="mb-8">
                  <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-[#0B0E14]">Welcome back</h1>
                  <p className="text-[14px] text-[#646A75] mt-1.5">
                    Sign in to your custody workspace.
                  </p>
                </div>

                <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
                  {/* Email */}
                  <div>
                    <label htmlFor="loginEmailInput" className="block text-[13px] font-medium text-[#0B0E14] mb-1.5">
                      Email
                    </label>
                    <input
                      id="loginEmailInput"
                      type="email"
                      autoComplete="email"
                      placeholder="name@company.com"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#EFEFEF] focus:border-[#0B0E14] text-[14px] text-[#0B0E14] placeholder-[#9CA3AF] outline-hidden transition-colors"
                    />
                  </div>

                  {/* Password */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="loginPasswordInput" className="block text-[13px] font-medium text-[#0B0E14]">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setModalEmail(loginEmail);
                          setModalFeedback(null);
                          setActiveModal('forgot');
                        }}
                        className="text-[12.5px] font-medium text-[#646A75] hover:text-[#0B0E14] transition-colors cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        id="loginPasswordInput"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        required
                        className="w-full pl-3.5 pr-11 py-2.5 rounded-xl bg-white border border-[#EFEFEF] focus:border-[#0B0E14] text-[14px] text-[#0B0E14] placeholder-[#9CA3AF] outline-hidden transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label="Toggle password visibility"
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#646A75] hover:text-[#0B0E14] hover:bg-[#F4F5F7] transition cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Primary Sign In CTA */}
                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 px-4 rounded-full bg-[#0B0E14] hover:bg-[#1E232E] text-white text-[14px] font-medium transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Signing In...</span>
                        </>
                      ) : (
                        <span>Sign In</span>
                      )}
                    </button>
                  </div>
                </form>

                {/* Need Access Prompt & Register Switch */}
                <div className="mt-7 pt-6 border-t border-[#EFEFEF] space-y-2 text-center text-[13px] text-[#646A75]">
                  <p>
                    Need access?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setModalEmail(loginEmail);
                        setModalName('');
                        setModalOrg('');
                        setModalFeedback(null);
                        setActiveModal('requestAccess');
                      }}
                      className="font-semibold text-[#0B0E14] hover:underline underline-offset-4 cursor-pointer"
                    >
                      Request workspace access
                    </button>
                  </p>
                  <p className="text-[12px] text-[#9CA3AF]">
                    Or{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('register');
                        setError('');
                        setSuccessMsg('');
                      }}
                      className="text-[#0B0E14] font-medium hover:underline cursor-pointer"
                    >
                      register a new organization
                    </button>
                  </p>
                </div>
              </div>
            ) : (
              /* =============================================================== */
              /* MODE: REGISTER INSTITUTIONAL ACCOUNT                           */
              /* =============================================================== */
              <div>
                <div className="mb-7">
                  <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-[#0B0E14]">
                    Create institutional account
                  </h1>
                  <p className="text-[13.5px] text-[#646A75] mt-1.5">
                    Initialize a sovereign organization & MPC workspace.
                  </p>
                </div>

                <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-[12.5px] font-medium text-[#0B0E14] mb-1">
                      Organization / Fund Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Apex Custody Capital LLC"
                      value={regOrgName}
                      onChange={(e) => setRegOrgName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#EFEFEF] focus:border-[#0B0E14] text-[13.5px] text-[#0B0E14] placeholder-[#9CA3AF] outline-hidden transition-colors"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[12.5px] font-medium text-[#0B0E14] mb-1">
                        Workspace Name
                      </label>
                      <input
                        type="text"
                        placeholder="Main Treasury"
                        value={regWorkspaceName}
                        onChange={(e) => setRegWorkspaceName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#EFEFEF] focus:border-[#0B0E14] text-[13.5px] text-[#0B0E14] placeholder-[#9CA3AF] outline-hidden transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-[12.5px] font-medium text-[#0B0E14] mb-1">
                        Operator Name
                      </label>
                      <input
                        type="text"
                        placeholder="Alex Vance"
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#EFEFEF] focus:border-[#0B0E14] text-[13.5px] text-[#0B0E14] placeholder-[#9CA3AF] outline-hidden transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[12.5px] font-medium text-[#0B0E14] mb-1">
                      Corporate Work Email
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="operator@institution.com"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#EFEFEF] focus:border-[#0B0E14] text-[13.5px] text-[#0B0E14] placeholder-[#9CA3AF] outline-hidden transition-colors font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="relative">
                      <label className="block text-[12.5px] font-medium text-[#0B0E14] mb-1">
                        Master Password
                      </label>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        placeholder="Min 8 chars"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        className="w-full pl-3.5 pr-8 py-2.5 rounded-xl bg-white border border-[#EFEFEF] focus:border-[#0B0E14] text-[13.5px] text-[#0B0E14] placeholder-[#9CA3AF] outline-hidden transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2 top-8 text-[#646A75] hover:text-[#0B0E14]"
                      >
                        {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    <div className="relative">
                      <label className="block text-[12.5px] font-medium text-[#0B0E14] mb-1">
                        Confirm Password
                      </label>
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        placeholder="Re-enter password"
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        className="w-full pl-3.5 pr-8 py-2.5 rounded-xl bg-white border border-[#EFEFEF] focus:border-[#0B0E14] text-[13.5px] text-[#0B0E14] placeholder-[#9CA3AF] outline-hidden transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-2 top-8 text-[#646A75] hover:text-[#0B0E14]"
                      >
                        {showConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 px-4 rounded-full bg-[#0B0E14] hover:bg-[#1E232E] text-white text-[14px] font-medium transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Provisioning Keys...</span>
                        </>
                      ) : (
                        <span>Create Account</span>
                      )}
                    </button>
                  </div>
                </form>

                <div className="mt-6 pt-5 border-t border-[#EFEFEF] text-center text-[13px] text-[#646A75]">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError('');
                      setSuccessMsg('');
                    }}
                    className="font-semibold text-[#0B0E14] hover:underline cursor-pointer"
                  >
                    Sign in
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Minimal Bottom Footer */}
          <footer className="flex items-center justify-between text-[12px] text-[#646A75]">
            <span>© 2026 Coffer Inc.</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => showToast('Institutional Privacy Policy active')}
                className="hover:text-[#0B0E14] transition cursor-pointer"
              >
                Privacy
              </button>
              <button
                type="button"
                onClick={() => showToast('Master Institutional Custody Terms enforced')}
                className="hover:text-[#0B0E14] transition cursor-pointer"
              >
                Terms
              </button>
            </div>
          </footer>
        </section>

        {/* =================================================================== */}
        {/* RIGHT PANEL: PURE OBSIDIAN #07090E ATMOSPHERIC BRAND CANVAS         */}
        {/* =================================================================== */}
        <aside className="hidden lg:flex lg:col-span-6 xl:col-span-6 bg-[#07090E] text-white relative overflow-hidden flex-col items-center justify-center p-14 select-none">
          {/* Subtle 40px Architectural Grid Pattern with Radial Vignette Fade */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: `
                linear-gradient(to right, rgba(255, 255, 255, 0.045) 1px, transparent 1px),
                linear-gradient(to bottom, rgba(255, 255, 255, 0.045) 1px, transparent 1px)
              `,
              backgroundSize: '40px 40px',
              backgroundPosition: 'center center',
              WebkitMaskImage: 'radial-gradient(circle at center, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.5) 55%, transparent 88%)',
              maskImage: 'radial-gradient(circle at center, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.5) 55%, transparent 88%)',
            }}
            aria-hidden="true"
          />

          {/* Ambient Glow Behind Centerpiece Emblem */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <div className="w-[340px] h-[340px] rounded-full bg-[#7378ED]/12 blur-[110px] -translate-x-10 -translate-y-10" />
            <div className="w-[340px] h-[340px] rounded-full bg-[#DF5CEB]/10 blur-[110px] translate-x-10 -translate-y-10" />
            <div className="w-[340px] h-[340px] rounded-full bg-[#5FE496]/10 blur-[110px] translate-x-10 translate-y-10" />
          </div>

          {/* Centerpiece: Coffer Brand Emblem */}
          <div className="relative z-10 flex flex-col items-center text-center max-w-md">
            <img
              src="/logo.png"
              alt="Coffer Brand Emblem"
              className="w-40 h-40 xl:w-44 xl:h-44 mb-10 object-contain drop-shadow-xl transform transition-transform duration-500 hover:scale-[1.02]"
            />

            <h2 className="text-[24px] xl:text-[26px] font-semibold tracking-[-0.025em] text-white">
              Institutional digital asset custody.
            </h2>
            <p className="text-[14px] text-white/55 mt-2.5 leading-relaxed">
              Unified vaults, multi-chain treasury, and programmable governance.
            </p>
          </div>
        </aside>
      </div>

      {/* ===================================================================== */}
      {/* POPUP MODAL: FORGOT PASSWORD & REQUEST WORKSPACE ACCESS                */}
      {/* ===================================================================== */}
      {activeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-fadeIn"
          onClick={() => setActiveModal(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white border border-[#EFEFEF] rounded-2xl w-full max-w-[440px] shadow-2xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFEFEF]">
              <h3 className="text-[16px] font-semibold text-[#0B0E14]">
                {modalFeedback
                  ? modalFeedback.title
                  : activeModal === 'forgot'
                    ? 'Reset password'
                    : 'Request workspace access'}
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="w-8 h-8 rounded-full bg-[#F4F5F7] hover:bg-[#E5E7EB] flex items-center justify-center text-[#646A75] hover:text-[#0B0E14] transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            {modalFeedback ? (
              <div className="p-6 space-y-4">
                <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                  <Check className="w-6 h-6 stroke-[2.5]" />
                </div>
                <p className="text-[13.5px] text-[#0B0E14] text-center leading-relaxed">
                  {modalFeedback.message}
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="w-full py-2.5 px-4 rounded-full bg-[#0B0E14] hover:bg-[#1E232E] text-white text-[13px] font-medium transition cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : activeModal === 'forgot' ? (
              <form onSubmit={handleForgotPasswordSubmit}>
                <div className="px-6 py-5 text-[13.5px] text-[#0B0E14] space-y-4">
                  <p className="text-[13px] text-[#646A75] leading-relaxed">
                    Enter your account email address and we will send you instructions to reset your password.
                  </p>
                  <div>
                    <label className="block text-[12.5px] font-medium text-[#0B0E14] mb-1.5">Email</label>
                    <input
                      type="email"
                      required
                      placeholder="name@company.com"
                      value={modalEmail}
                      onChange={(e) => setModalEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#EFEFEF] focus:border-[#0B0E14] text-[13.5px] text-[#0B0E14] outline-hidden"
                    />
                  </div>
                </div>
                <div className="px-6 py-4 border-t border-[#EFEFEF] bg-[#F8F9FA] flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="px-4 py-2 rounded-full border border-[#EFEFEF] bg-white text-[13px] font-medium text-[#0B0E14] hover:bg-[#F4F5F7] transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-full bg-[#0B0E14] hover:bg-[#1E232E] text-white text-[13px] font-medium transition cursor-pointer"
                  >
                    Send Reset Link
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRequestAccessSubmit}>
                <div className="px-6 py-5 text-[13.5px] text-[#0B0E14] space-y-3.5">
                  <p className="text-[13px] text-[#646A75] leading-relaxed">
                    Submit your institutional details to provision a dedicated Coffer custody workspace or join an existing organization.
                  </p>
                  <div>
                    <label className="block text-[12.5px] font-medium text-[#0B0E14] mb-1.5">Full Name</label>
                    <input
                      type="text"
                      required
                      placeholder="Alex Morgan"
                      value={modalName}
                      onChange={(e) => setModalName(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#EFEFEF] focus:border-[#0B0E14] text-[13.5px] text-[#0B0E14] outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-medium text-[#0B0E14] mb-1.5">Work Email</label>
                    <input
                      type="email"
                      required
                      placeholder="alex@institution.com"
                      value={modalEmail}
                      onChange={(e) => setModalEmail(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#EFEFEF] focus:border-[#0B0E14] text-[13.5px] text-[#0B0E14] outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-medium text-[#0B0E14] mb-1.5">Organization / Fund</label>
                    <input
                      type="text"
                      placeholder="Acme Digital Capital LLC"
                      value={modalOrg}
                      onChange={(e) => setModalOrg(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#EFEFEF] focus:border-[#0B0E14] text-[13.5px] text-[#0B0E14] outline-hidden"
                    />
                  </div>
                </div>
                <div className="px-6 py-4 border-t border-[#EFEFEF] bg-[#F8F9FA] flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="px-4 py-2 rounded-full border border-[#EFEFEF] bg-white text-[13px] font-medium text-[#0B0E14] hover:bg-[#F4F5F7] transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-full bg-[#0B0E14] hover:bg-[#1E232E] text-white text-[13px] font-medium transition cursor-pointer"
                  >
                    Submit Request
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className="fixed bottom-5 left-5 z-50 inline-flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-[#0B0E14] text-white text-[12.5px] font-medium shadow-lg animate-fadeIn">
          <span className="w-2 h-2 rounded-full bg-[#5FE496]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
