import React from 'react';
import {
  Terminal,
  ShieldCheck,
  ArrowRight,
  LogIn,
  Layers,
  Lock,
  Bot,
  Activity,
  AlertCircle,
  Sparkles,
  TrendingUp,
  Building2,
  Users,
} from 'lucide-react';

const PUBLIC_PORTALS = [
  {
    role: 'TRADER',
    title: 'Trader Terminal',
    subtitle: 'client.traide.online',
    desc: 'Live market watch, interactive charts, order ticket, positions, double-entry ledger & AI Copilot.',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    icon: TrendingUp,
  },
  {
    role: 'BROKER_PORTAL',
    title: 'Broker & Institutional Portal',
    subtitle: 'broker.traide.online',
    desc: 'Tenant configuration, instruments, spreads, dealing desk blotter, risk limits & reconciliation.',
    badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    icon: Building2,
  },
  {
    role: 'IB_PARTNER',
    title: 'Partner / IB Portal',
    subtitle: 'partner.traide.online',
    desc: 'Referral tracking, attributed client accounts & transparent commission statements.',
    badge: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    icon: Users,
  },
];

export default function LandingPage({ onNavigateToLogin, sessionNotice }) {
  return (
    <div className="relative min-h-screen bg-obsidian-950 bg-fintech-grid text-slate-100 flex flex-col overflow-hidden">
      {/* Ambient glows */}
      <div className="pointer-events-none fixed -top-40 right-0 w-[500px] h-[500px] rounded-full bg-cyan-500/10 blur-[130px]" />
      <div className="pointer-events-none fixed bottom-0 -left-32 w-[480px] h-[480px] rounded-full bg-blue-600/12 blur-[130px]" />

      {/* Top Public Navbar */}
      <header className="relative z-10 border-b border-slate-800/80 bg-obsidian-900/75 backdrop-blur-xl px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/25">
            <Terminal className="w-5 h-5 text-obsidian-950" />
          </div>
          <div>
            <div className="font-bold text-lg text-white leading-none tracking-tight">TrAIde.Online</div>
            <div className="text-[10px] font-mono text-cyan-400 mt-1">MULTI-BROKER TRADING PLATFORM</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-mono px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>SIMULATED / DEMO MODE</span>
          </span>
          <button
            onClick={() => onNavigateToLogin(null)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 hover:from-cyan-300 hover:to-blue-500 text-obsidian-950 font-bold text-xs transition shadow-lg shadow-cyan-500/20"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </button>
        </div>
      </header>

      {/* Expired Token / Redirect Banner */}
      {sessionNotice && (
        <div className="relative z-10 mx-auto max-w-6xl w-full px-6 pt-5">
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/40 text-amber-200 text-xs font-mono backdrop-blur">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{sessionNotice}</span>
          </div>
        </div>
      )}

      {/* Main Hero & Generic Portals */}
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-6 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-mono">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Trade Core Engine • Provider-Agnostic • AI Copilot</span>
          </div>

          <h1 className="text-3xl lg:text-5xl font-bold text-white leading-tight tracking-tight">
            Multi-Broker Trading Architecture with{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 to-blue-400">
              Authoritative Risk &amp; Ledger Control.
            </span>
          </h1>

          <p className="text-sm text-slate-400 leading-relaxed">
            TrAIde.Online separates user experience, read-only AI assistance, authoritative trade validation,
            double-entry ledger journals, and provider-agnostic adapters into clean, auditable boundaries.
          </p>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => onNavigateToLogin(null)}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 hover:from-cyan-300 hover:to-blue-500 text-obsidian-950 font-bold text-sm flex items-center gap-2 transition shadow-lg shadow-cyan-500/25"
            >
              <span>Sign In to Platform</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            {[
              [Layers, 'Multi-Tenant RBAC', 'Strict tenant_id isolation via JWT'],
              [Lock, 'Double-Entry Ledger', 'Immutable balanced Decimal.js books'],
              [Activity, 'Order State Machine', '8-step pre-trade risk & stale guard'],
              [Bot, 'Guarded AI Copilot', 'Read-only tools; zero trade authority'],
            ].map(([Icon, title, desc]) => (
              <div key={title} className="p-3.5 rounded-2xl bg-obsidian-900/80 border border-slate-800/80 backdrop-blur">
                <Icon className="w-4 h-4 text-cyan-400 mb-1.5" />
                <div className="text-xs font-semibold text-white">{title}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{desc}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Clean Generic Portal Cards (No internal staff/user names exposed) */}
        <div className="lg:col-span-6 relative bg-obsidian-900/90 border border-slate-700/60 rounded-3xl p-6 backdrop-blur-xl shadow-2xl overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-cyan-400 via-blue-500 to-emerald-400" />
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-bold text-white">Platform Portals</h2>
              <p className="text-xs text-slate-400">
                Select a workspace to sign in with your authorized credentials.
              </p>
            </div>
            <span className="text-[10px] font-mono px-2.5 py-1 rounded-lg bg-obsidian-950 border border-slate-800 text-cyan-300">
              AUTH REQUIRED
            </span>
          </div>

          <div className="space-y-3">
            {PUBLIC_PORTALS.map((p) => {
              const Icon = p.icon;
              return (
                <button
                  key={p.role}
                  type="button"
                  onClick={() => onNavigateToLogin({ role: p.role, fullName: p.title, tenantName: p.subtitle })}
                  className="w-full text-left p-4 rounded-2xl bg-obsidian-950/90 hover:bg-obsidian-850 border border-slate-800 hover:border-cyan-500/50 transition group flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-obsidian-900 border border-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="w-4 h-4 text-cyan-400" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span className="text-sm font-semibold text-white group-hover:text-cyan-300 transition">
                          {p.title}
                        </span>
                        <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${p.badge}`}>
                          {p.subtitle}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">{p.desc}</p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-cyan-400 group-hover:translate-x-0.5 transition shrink-0 mt-1" />
                </button>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
