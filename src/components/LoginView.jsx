import React, { useState } from 'react';
import {
  Terminal,
  Lock,
  Mail,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  ShieldCheck,
  Activity,
  Layers,
  Bot,
  Cpu,
  TrendingUp,
  TrendingDown,
} from 'lucide-react';
import { apiFetch } from '../api/client';

const PREVIEW_TICKERS = [
  { symbol: 'EUR/USD', name: 'Euro / US Dollar', price: '1.08452', chg: '+0.18%', up: true, path: 'M0 18 L12 15 L24 16 L36 10 L48 12 L60 5' },
  { symbol: 'XAU/USD', name: 'Gold Spot', price: '2642.50', chg: '+0.64%', up: true, path: 'M0 20 L12 18 L24 12 L36 14 L48 7 L60 4' },
  { symbol: 'BTC/USD', name: 'Bitcoin CFD', price: '96420.00', chg: '-0.42%', up: false, path: 'M0 6 L12 9 L24 8 L36 14 L48 13 L60 19' },
];

export default function LoginView({ selectedPortal, onBackToHome, onLoginSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        skipAuthRedirect: true,
        body: { email: email.trim(), password },
      });
      onLoginSuccess(data);
    } catch (err) {
      setError(`${err.code || 'LOGIN_FAILED'}: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen bg-obsidian-950 bg-fintech-grid text-slate-100 flex flex-col justify-center overflow-hidden">
      {/* Ambient Glowing Background Orbs */}
      <div className="pointer-events-none fixed -top-32 -left-32 w-[480px] h-[480px] rounded-full bg-cyan-500/10 blur-[120px]" />
      <div className="pointer-events-none fixed -bottom-32 -right-32 w-[520px] h-[520px] rounded-full bg-blue-600/15 blur-[130px]" />
      <div className="pointer-events-none fixed top-1/2 left-1/3 w-[320px] h-[320px] rounded-full bg-emerald-500/5 blur-[110px]" />

      <div className="relative z-10 w-full max-w-6xl mx-auto px-6 py-8">
        {/* Top Bar */}
        <div className="flex items-center justify-between mb-8">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-obsidian-900/80 hover:bg-obsidian-800 border border-slate-800 hover:border-cyan-500/40 text-xs font-medium text-slate-300 hover:text-cyan-300 transition backdrop-blur"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home / Landing Page</span>
          </button>

          <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px] font-mono">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>SIMULATED DEMO ENVIRONMENT • NO REAL FUNDS</span>
          </div>
        </div>

        {/* Main Two-Column Glassmorphic Container */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* LEFT PANEL: Institutional Visual Showcase */}
          <div className="lg:col-span-7 rounded-3xl bg-gradient-to-br from-obsidian-900/95 via-obsidian-900/85 to-obsidian-950/95 border border-slate-800/80 p-7 lg:p-9 flex flex-col justify-between backdrop-blur-xl shadow-2xl">
            <div>
              <div className="flex items-center gap-3.5 mb-6">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-400 via-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/25">
                  <Terminal className="w-6 h-6 text-obsidian-950" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-bold tracking-tight text-white">TrAIde.Online</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                      v1.2 MERN
                    </span>
                  </div>
                  <p className="text-xs font-mono text-slate-400 mt-0.5">
                    Multi-Broker Trading Platform • Trade Core • AI Copilot
                  </p>
                </div>
              </div>

              <h2 className="text-2xl lg:text-3xl font-bold text-white leading-snug mb-3">
                Institutional-grade execution workspace with strict tenant &amp; ledger integrity.
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed mb-6 max-w-xl">
                Authenticate to enter your role-scoped workspace—Trader Terminal, Broker Administration, Dealer &amp; Risk Surveillance, Partner Portal, or Connector Control Plane.
              </p>

              {/* Simulated Live Market Strip */}
              <div className="mb-6">
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 uppercase tracking-wider mb-2.5">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    Simulated Market Pulse
                  </span>
                  <span>DEMO FEED</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {PREVIEW_TICKERS.map((t) => (
                    <div
                      key={t.symbol}
                      className="p-3.5 rounded-2xl bg-obsidian-950/90 border border-slate-800/90 hover:border-cyan-500/30 transition"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-bold text-white">{t.symbol}</span>
                        <span
                          className={`inline-flex items-center gap-0.5 text-[10px] font-mono px-1.5 py-0.5 rounded ${
                            t.up ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {t.up ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                          {t.chg}
                        </span>
                      </div>
                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <div className="text-sm font-mono font-semibold tabular-nums text-cyan-300">
                            {t.price}
                          </div>
                          <div className="text-[10px] text-slate-500">{t.name}</div>
                        </div>
                        <svg viewBox="0 0 64 24" className="w-16 h-6 overflow-visible">
                          <path
                            d={t.path}
                            fill="none"
                            stroke={t.up ? '#10b981' : '#f43f5e'}
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom Architecture Guarantees */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-4 border-t border-slate-800/80">
              {[
                [Layers, 'Multi-Tenant', 'Server-side JWT scope'],
                [Activity, 'Decimal Core', 'Double-entry ledger'],
                [Cpu, 'Mock / Sim LP', 'Normalized adapters'],
                [Bot, 'Safe Copilot', 'Read-only guarded AI'],
              ].map(([Icon, title, sub]) => (
                <div key={title} className="p-2.5 rounded-xl bg-obsidian-950/70 border border-slate-800/70">
                  <Icon className="w-3.5 h-3.5 text-cyan-400 mb-1" />
                  <div className="text-[11px] font-semibold text-slate-200">{title}</div>
                  <div className="text-[10px] text-slate-500">{sub}</div>
                </div>
              ))}
            </div>
          </div>

          {/* RIGHT PANEL: Sleek Glassmorphic Login Form */}
          <div className="lg:col-span-5 relative rounded-3xl bg-obsidian-900/90 border border-slate-700/60 p-7 lg:p-9 flex flex-col justify-center backdrop-blur-2xl shadow-2xl shadow-cyan-950/30 overflow-hidden">
            {/* Top gradient accent stripe */}
            <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-cyan-400 via-blue-500 to-emerald-400" />

            <div className="mb-6">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-[10px] font-mono mb-3">
                <Lock className="w-3 h-3" />
                <span>SESSION STORAGE PROTECTED • JWT AUTH</span>
              </div>

              <h1 className="text-2xl font-bold text-white tracking-tight">
                Sign in to your account
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                {selectedPortal
                  ? `Selected Portal: ${selectedPortal.role} (${selectedPortal.tenantName})`
                  : 'Enter your assigned User ID and Password to continue.'}
              </p>
            </div>

            {selectedPortal && (
              <div className="mb-5 p-3 rounded-2xl bg-gradient-to-r from-cyan-500/10 to-blue-600/10 border border-cyan-500/30 flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-mono text-cyan-300 uppercase">Target Role</div>
                  <div className="text-xs font-semibold text-white">{selectedPortal.fullName}</div>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-lg bg-obsidian-950/90 border border-cyan-500/30 text-cyan-300">
                  {selectedPortal.role}
                </span>
              </div>
            )}

            {error && (
              <div className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs font-mono">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  User ID / Email Address
                </label>
                <div className="relative group">
                  <Mail className="w-4 h-4 text-slate-500 group-focus-within:text-cyan-400 absolute left-3.5 top-3 transition" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. trader@alphafx.demo"
                    autoComplete="username"
                    required
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-obsidian-950/90 border border-slate-800 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/20 transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative group">
                  <Lock className="w-4 h-4 text-slate-500 group-focus-within:text-cyan-400 absolute left-3.5 top-3 transition" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    className="w-full pl-10 pr-11 py-2.5 rounded-xl bg-obsidian-950/90 border border-slate-800 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/20 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-3 text-slate-500 hover:text-slate-200 transition"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-400 via-cyan-500 to-blue-600 hover:from-cyan-300 hover:to-blue-500 text-obsidian-950 font-bold text-sm flex items-center justify-center gap-2 transition shadow-lg shadow-cyan-500/25 disabled:opacity-60"
              >
                <span>{loading ? 'Verifying Credentials...' : 'Login to Workspace'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500 font-mono">
              <span>Token stored in sessionStorage</span>
              <span className="text-emerald-400">TLS / JWT Ready</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
