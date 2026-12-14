import React, { useEffect, useState, useCallback } from 'react';
import {
  Terminal,
  LogOut,
  TrendingUp,
  Building2,
  ShieldAlert,
  Users,
  Server,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { apiFetch, setUnauthorizedHandler } from './api/client';
import LandingPage from './components/LandingPage';
import LoginView from './components/LoginView';
import TraderTerminal from './components/TraderTerminal';
import BrokerAdminPortal from './components/BrokerAdminPortal';
import DealerRiskPortal from './components/DealerRiskPortal';
import PartnerPortal from './components/PartnerPortal';
import SuperAdminPortal from './components/SuperAdminPortal';

const SESSION_KEY = 'traide_demo_session';
const TOKEN_KEY = 'traide_access_token';

function parseJwtExpMs(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    return payload.exp ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

function loadValidSessionFromStorage() {
  try {
    // Ensure old localStorage sessions are cleaned up
    localStorage.removeItem(SESSION_KEY);
    const raw = sessionStorage.getItem(SESSION_KEY);
    const token = sessionStorage.getItem(TOKEN_KEY);
    if (!raw || !token) return null;

    const expMs = parseJwtExpMs(token);
    if (!expMs || Date.now() >= expMs) {
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
      return null;
    }
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function getAllowedTabs(role) {
  switch (role) {
    case 'SUPER_ADMIN':
      return ['SUPER_ADMIN'];
    case 'BROKER_ADMIN':
      return ['BROKER'];
    case 'DEALER':
    case 'RISK_MANAGER':
    case 'AUDITOR':
      return ['RISK'];
    case 'IB_PARTNER':
      return ['PARTNER'];
    default:
      return ['TRADER'];
  }
}

const TAB_META = {
  TRADER: { label: 'Trader Terminal', icon: TrendingUp },
  BROKER: { label: 'Broker Admin', icon: Building2 },
  RISK: { label: 'Dealer & Risk', icon: ShieldAlert },
  PARTNER: { label: 'Partner / IB', icon: Users },
  SUPER_ADMIN: { label: 'Super Admin & Connectors', icon: Server },
};

export default function App() {
  const [session, setSession] = useState(() => loadValidSessionFromStorage());
  const [publicView, setPublicView] = useState('HOME'); // HOME (landing) | LOGIN
  const [selectedPortal, setSelectedPortal] = useState(null);
  const [sessionNotice, setSessionNotice] = useState('');
  const [activeTab, setActiveTab] = useState('TRADER');
  const [wsConnected, setWsConnected] = useState(false);
  const [quotesMap, setQuotesMap] = useState({});
  const [lastDomainEvent, setLastDomainEvent] = useState(null);

  const expireToLanding = useCallback((noticeMessage = 'Your session has expired. Please sign in again.') => {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    setSession(null);
    setQuotesMap({});
    setWsConnected(false);
    setSelectedPortal(null);
    setPublicView('HOME');
    setSessionNotice(noticeMessage);
  }, []);

  // Register global 401 handler so any expired token API response redirects to Home / Landing page
  useEffect(() => {
    setUnauthorizedHandler((msg) => expireToLanding(msg));
    return () => setUnauthorizedHandler(null);
  }, [expireToLanding]);

  // Automatic JWT expiration timer + initial /auth/me verification
  useEffect(() => {
    if (!session?.accessToken) return;

    const expMs = parseJwtExpMs(session.accessToken);
    if (!expMs || Date.now() >= expMs) {
      expireToLanding('Session token expired. Redirected to landing page.');
      return;
    }

    // Verify token against backend immediately on mount/refresh
    apiFetch('/auth/me', { token: session.accessToken }).catch(() => {});

    const msUntilExpiry = expMs - Date.now();
    const timer = setTimeout(() => {
      expireToLanding('Session token expired. Redirected to landing page.');
    }, msUntilExpiry);

    return () => clearTimeout(timer);
  }, [session?.accessToken, expireToLanding]);

  useEffect(() => {
    if (!session?.user?.role) return;
    const allowed = getAllowedTabs(session.user.role);
    if (!allowed.includes(activeTab)) {
      setActiveTab(allowed[0]);
    }
  }, [session, activeTab]);

  // WebSocket real-time streaming connection
  useEffect(() => {
    if (!session?.accessToken) return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsBase = import.meta.env.VITE_WS_URL
      ? import.meta.env.VITE_WS_URL.replace(/\/$/, '')
      : `${protocol}//${window.location.host}`;
    const wsUrl = `${wsBase}/ws?token=${encodeURIComponent(session.accessToken)}`;
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => setWsConnected(true);
    ws.onclose = (evt) => {
      setWsConnected(false);
      // 4001/4002 from WebSocketGateway means missing or expired/invalid JWT
      if (evt.code === 4001 || evt.code === 4002) {
        expireToLanding('Streaming session expired. Redirected to landing page.');
      }
    };
    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.type === 'QUOTE_TICK' && msg.quote) {
          setQuotesMap((prev) => ({
            ...prev,
            [msg.quote.instrumentId]: msg.quote,
          }));
        } else if (msg.type === 'DOMAIN_EVENT') {
          setLastDomainEvent(msg);
        }
      } catch {
        // ignore malformed frames
      }
    };

    return () => ws.close();
  }, [session?.accessToken, expireToLanding]);

  function handleLoginSuccess(data) {
    sessionStorage.setItem(TOKEN_KEY, data.accessToken);
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(data));
    setSessionNotice('');
    setSession(data);
    const allowed = getAllowedTabs(data.user.role);
    setActiveTab(allowed[0]);
  }

  function handleLogout() {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    setSession(null);
    setQuotesMap({});
    setSelectedPortal(null);
    setPublicView('HOME');
    setSessionNotice('');
  }

  if (!session) {
    if (publicView === 'LOGIN') {
      return (
        <LoginView
          selectedPortal={selectedPortal}
          onBackToHome={() => {
            setPublicView('HOME');
            setSelectedPortal(null);
          }}
          onLoginSuccess={handleLoginSuccess}
        />
      );
    }
    return (
      <LandingPage
        sessionNotice={sessionNotice}
        onNavigateToLogin={(portal) => {
          setSelectedPortal(portal);
          setSessionNotice('');
          setPublicView('LOGIN');
        }}
      />
    );
  }

  const allowedTabs = getAllowedTabs(session.user.role);

  return (
    <div className="min-h-screen bg-obsidian-950 text-slate-100 flex flex-col">
      {/* Top Global Navigation Bar */}
      <header className="sticky top-0 z-30 bg-obsidian-900/95 backdrop-blur border-b border-slate-800/80 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center">
              <Terminal className="w-4 h-4 text-obsidian-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-white tracking-tight">TrAIde.Online</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  DEMO / SIMULATED
                </span>
              </div>
              <div className="text-[10px] font-mono text-slate-400">
                {session.tenant?.branding?.brandName || session.tenant?.name} ({session.user.tenantId})
              </div>
            </div>
          </div>

          {/* Role-Based Surface Tabs */}
          <nav className="flex flex-wrap items-center gap-1 ml-2">
            {allowedTabs.map((tabId) => {
              const meta = TAB_META[tabId];
              const Icon = meta.icon;
              return (
                <button
                  key={tabId}
                  onClick={() => setActiveTab(tabId)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                    activeTab === tabId
                      ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-obsidian-850'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right User Status & Stream Health */}
        <div className="flex items-center gap-3">
          <div
            className={`flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded-lg border ${
              wsConnected
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}
          >
            {wsConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            <span>{wsConnected ? 'STREAM LIVE' : 'RECONNECTING'}</span>
          </div>

          <div className="text-right hidden sm:block">
            <div className="text-xs font-medium text-white">{session.user.fullName}</div>
            <div className="text-[10px] font-mono text-cyan-400">{session.user.role}</div>
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-obsidian-950 hover:bg-rose-500/15 border border-slate-800 hover:border-rose-500/40 text-xs text-slate-300 hover:text-rose-300 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      {/* Active Portal Surface */}
      <main className="flex-1">
        {activeTab === 'TRADER' && (
          <TraderTerminal
            token={session.accessToken}
            user={session.user}
            tenant={session.tenant}
            quotesMap={quotesMap}
            lastDomainEvent={lastDomainEvent}
            wsConnected={wsConnected}
          />
        )}
        {activeTab === 'BROKER' && <BrokerAdminPortal token={session.accessToken} />}
        {activeTab === 'RISK' && (
          <DealerRiskPortal token={session.accessToken} userRole={session.user.role} />
        )}
        {activeTab === 'PARTNER' && <PartnerPortal token={session.accessToken} />}
        {activeTab === 'SUPER_ADMIN' && <SuperAdminPortal token={session.accessToken} />}
      </main>
    </div>
  );
}
