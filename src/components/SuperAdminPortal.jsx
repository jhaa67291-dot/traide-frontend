import React, { useEffect, useState } from 'react';
import {
  Server,
  Cpu,
  Plus,
  ShieldCheck,
  Activity,
  Building2,
  Users,
  Layers,
  History,
  Zap,
  CheckCircle2,
  Power,
} from 'lucide-react';
import { apiFetch } from '../api/client';

export default function SuperAdminPortal({ token }) {
  const [tenants, setTenants] = useState([]);
  const [platformStats, setPlatformStats] = useState(null);
  const [globalAudits, setGlobalAudits] = useState([]);
  const [connectors, setConnectors] = useState([]);
  const [subTab, setSubTab] = useState('TENANTS'); // TENANTS | CONNECTORS | AUDITS

  // New tenant form
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newPlan, setNewPlan] = useState('PRO');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminPassword, setAdminPassword] = useState('Demo@1234');
  const [msg, setMsg] = useState(null);

  async function load() {
    const [tRes, cRes] = await Promise.all([
      apiFetch('/admin/tenants', { token }),
      apiFetch('/connectors', { token }),
    ]);
    setTenants(tRes.tenants || []);
    setPlatformStats(tRes.platformStats || null);
    setGlobalAudits(tRes.globalAudits || []);
    setConnectors(cRes.connectors || []);
  }

  useEffect(() => {
    load();
  }, [token]);

  async function handleProvisionTenant(e) {
    e.preventDefault();
    setMsg(null);
    try {
      const payload = { name: newName.trim(), slug: newSlug.trim(), plan: newPlan };
      if (adminEmail.trim()) {
        payload.adminEmail = adminEmail.trim();
        payload.adminName = adminName.trim() || `${newName.trim()} Admin`;
        payload.adminPassword = adminPassword || 'Demo@1234';
      }
      const res = await apiFetch('/admin/tenants', {
        method: 'POST',
        token,
        body: payload,
      });
      setNewName('');
      setNewSlug('');
      setAdminEmail('');
      setAdminName('');
      setMsg({
        ok: true,
        text: res.brokerAdmin
          ? `Provisioned ${res.tenant.name} + Broker Admin (${res.brokerAdmin.email}).`
          : `Provisioned ${res.tenant.name} with canonical instruments.`,
      });
      await load();
    } catch (err) {
      setMsg({ ok: false, text: `${err.code}: ${err.message}` });
    }
  }

  async function handleUpdateTenant(tenantId, updates, reason) {
    try {
      await apiFetch(`/admin/tenants/${tenantId}`, {
        method: 'PATCH',
        token,
        body: { ...updates, reason },
      });
      setMsg({ ok: true, text: `Updated tenant ${tenantId}: ${reason}` });
      await load();
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    }
  }

  async function handleTestConnector(connector) {
    try {
      const res = await apiFetch(`/connectors/${connector.connectorId}/test`, {
        method: 'POST',
        token,
        body: {},
      });
      setMsg({
        ok: true,
        text: `Health Check OK: ${connector.name} (${res.health?.status}, latency ${res.health?.latencyMs}ms)`,
      });
      await load();
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    }
  }

  async function toggleFault(connector, field) {
    const current = Boolean(connector.faultInjection?.[field]);
    await apiFetch(`/connectors/${connector.connectorId}/fault-injection`, {
      method: 'PATCH',
      token,
      body: {
        faultInjection: { [field]: !current },
        reason: `SuperAdmin toggled ${field}=${!current}`,
      },
    });
    setMsg({ ok: true, text: `Updated ${connector.name}: ${field} = ${!current}` });
    await load();
  }

  async function toggleCircuitBreaker(connector) {
    await apiFetch(`/connectors/${connector.connectorId}/fault-injection`, {
      method: 'PATCH',
      token,
      body: {
        circuitBreakerOpen: !connector.circuitBreakerOpen,
        reason: 'Circuit breaker toggled by Super Admin',
      },
    });
    await load();
  }

  return (
    <div className="p-4 lg:p-6 max-w-[1600px] mx-auto space-y-5">
      {/* Header Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-obsidian-900 via-obsidian-900 to-obsidian-850 border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
            <Server className="w-5 h-5 text-rose-400" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight">TrAIde Super Admin Console</h2>
            <p className="text-xs text-slate-400 font-mono">
              Multi-Tenant Provisioning • Sandbox Connector Control Plane • Platform Governance
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            ['TENANTS', 'Tenants & Plans', Building2],
            ['CONNECTORS', 'Connector Control Plane', Cpu],
            ['AUDITS', 'Global Audit Logs', History],
          ].map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setSubTab(id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                subTab === id
                  ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300'
                  : 'bg-obsidian-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Platform KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          ['Total Tenants', platformStats?.totalTenants ?? tenants.length, Building2, 'text-white'],
          ['Active Tenants', platformStats?.activeTenants ?? '-', CheckCircle2, 'text-emerald-400'],
          ['Platform Users', platformStats?.totalUsers ?? '-', Users, 'text-cyan-300'],
          ['Demo Accounts', platformStats?.totalAccounts ?? '-', Layers, 'text-blue-300'],
          ['Total Orders', platformStats?.totalOrders ?? '-', Activity, 'text-amber-300'],
          [
            'Healthy Connectors',
            `${platformStats?.connectedConnectors ?? 0} / ${platformStats?.totalConnectors ?? connectors.length}`,
            Cpu,
            'text-emerald-300',
          ],
        ].map(([label, val, Icon, cls]) => (
          <div key={label} className="bg-obsidian-900 border border-slate-800/90 rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
              <span>{label}</span>
              <Icon className="w-4 h-4 text-slate-500" />
            </div>
            <div className={`text-xl font-mono font-bold tabular-nums ${cls}`}>{val}</div>
          </div>
        ))}
      </div>

      {msg && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-mono ${
            msg.ok
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* TAB 1: TENANTS & PROVISIONING */}
      {subTab === 'TENANTS' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleProvisionTenant}
            className="lg:col-span-4 bg-obsidian-900 border border-slate-800 rounded-2xl p-5 space-y-3.5 h-fit"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Plus className="w-4 h-4 text-cyan-400" />
              <span>Provision New Broker Tenant</span>
            </div>
            <p className="text-xs text-slate-400">
              Automatically seeds canonical instruments &amp; optional initial Broker Admin account.
            </p>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Broker Company Name</label>
              <input
                required
                placeholder="e.g. Zenith Prime FX"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Tenant Slug</label>
                <input
                  required
                  placeholder="zenithfx"
                  value={newSlug}
                  onChange={(e) => setNewSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                  className="w-full px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs font-mono text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Platform Plan</label>
                <select
                  value={newPlan}
                  onChange={(e) => setNewPlan(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs font-mono text-white"
                >
                  <option value="STARTER">STARTER</option>
                  <option value="PRO">PRO</option>
                  <option value="ENTERPRISE">ENTERPRISE</option>
                </select>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800/80 space-y-2.5">
              <div className="text-[11px] font-mono text-cyan-300">Initial Broker Admin (Optional)</div>
              <input
                type="text"
                placeholder="Admin Full Name"
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs text-white"
              />
              <input
                type="email"
                placeholder="admin@zenithfx.demo"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs text-white"
              />
              <input
                type="text"
                placeholder="Initial Password (min 6 chars)"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs font-mono text-white"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 hover:from-cyan-300 hover:to-blue-500 text-obsidian-950 font-bold text-xs transition"
            >
              Provision Broker Tenant
            </button>
          </form>

          <div className="lg:col-span-8 bg-obsidian-900 border border-slate-800 rounded-2xl p-5 overflow-x-auto">
            <div className="text-sm font-bold text-white mb-4">Registered Broker Tenants ({tenants.length})</div>
            <table className="w-full text-xs text-left">
              <thead className="text-slate-400 font-mono border-b border-slate-800">
                <tr>
                  <th className="py-2.5 pr-3">Tenant</th>
                  <th className="py-2.5 pr-3">Plan</th>
                  <th className="py-2.5 pr-3">Usage</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 pr-3">Kill Switch</th>
                  <th className="py-2.5 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                {tenants.map((t) => {
                  const kill = Boolean(t.riskSettings?.killSwitchActive);
                  return (
                    <tr key={t.tenantId} className="hover:bg-obsidian-850/50">
                      <td className="py-3 pr-3">
                        <div className="font-sans font-semibold text-white">{t.name}</div>
                        <div className="text-[11px] text-cyan-300">{t.tenantId}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <select
                          value={t.plan}
                          onChange={(e) =>
                            handleUpdateTenant(t.tenantId, { plan: e.target.value }, `Plan changed to ${e.target.value}`)
                          }
                          className="bg-obsidian-950 border border-slate-800 rounded-lg px-2 py-1 text-[11px] text-slate-200"
                        >
                          <option value="STARTER">STARTER</option>
                          <option value="PRO">PRO</option>
                          <option value="ENTERPRISE">ENTERPRISE</option>
                        </select>
                      </td>
                      <td className="py-3 pr-3 text-[11px] text-slate-300">
                        {t.stats?.usersCount ?? 0} usr • {t.stats?.accountsCount ?? 0} acct • {t.stats?.ordersCount ?? 0} ord
                      </td>
                      <td className="py-3 pr-3">
                        <select
                          value={t.status}
                          onChange={(e) =>
                            handleUpdateTenant(t.tenantId, { status: e.target.value }, `Status set to ${e.target.value}`)
                          }
                          className={`rounded-lg px-2 py-1 text-[11px] border ${
                            t.status === 'ACTIVE'
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                          }`}
                        >
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="READ_ONLY">READ_ONLY</option>
                          <option value="SUSPENDED">SUSPENDED</option>
                        </select>
                      </td>
                      <td className="py-3 pr-3">
                        <span className={kill ? 'text-rose-400 font-bold' : 'text-slate-500'}>
                          {kill ? 'HALTED' : 'NORMAL'}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          onClick={() =>
                            handleUpdateTenant(
                              t.tenantId,
                              { killSwitchActive: !kill },
                              !kill ? 'Super Admin global kill switch' : 'Super Admin resumed trading'
                            )
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] border ${
                            kill
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                              : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                          }`}
                        >
                          <Power className="w-3 h-3" />
                          <span>{kill ? 'Resume' : 'Halt'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: CONNECTOR CONTROL PLANE */}
      {subTab === 'CONNECTORS' && (
        <div className="bg-obsidian-900 border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-white">Normalized Connector Control Plane</h3>
              <p className="text-xs text-slate-400">
                Test live adapter health, toggle circuit breakers, and simulate market/LP faults in Sandbox.
              </p>
            </div>
            <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300">
              SANDBOX ENVIRONMENT ONLY
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {connectors.map((c) => (
              <div key={c.connectorId} className="p-4 rounded-2xl bg-obsidian-950 border border-slate-800 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-white">{c.name}</div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {c.category} • {c.adapterType} • {c.latencyMs}ms
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                      c.circuitBreakerOpen
                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    }`}
                  >
                    {c.circuitBreakerOpen ? 'CIRCUIT OPEN' : c.status}
                  </span>
                </div>

                <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="truncate">{c.secretRef}</span>
                </div>

                <div className="flex flex-wrap gap-1">
                  {(c.capabilities || []).map((cap) => (
                    <span
                      key={cap}
                      className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-obsidian-900 border border-slate-800 text-slate-300"
                    >
                      {cap}
                    </span>
                  ))}
                </div>

                <div className="pt-3 border-t border-slate-800 flex flex-wrap gap-1.5">
                  <button
                    onClick={() => handleTestConnector(c)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[11px] font-mono hover:bg-cyan-500/25"
                  >
                    <Zap className="w-3 h-3" />
                    <span>Ping Health</span>
                  </button>

                  <button
                    onClick={() => toggleCircuitBreaker(c)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border ${
                      c.circuitBreakerOpen
                        ? 'bg-rose-500/20 border-rose-500 text-rose-200'
                        : 'bg-obsidian-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    Breaker: {c.circuitBreakerOpen ? 'OPEN' : 'CLOSED'}
                  </button>

                  {c.category === 'MARKET_DATA' ? (
                    <button
                      onClick={() => toggleFault(c, 'forceStaleQuotes')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border ${
                        c.faultInjection?.forceStaleQuotes
                          ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                          : 'bg-obsidian-900 border-slate-700 text-slate-300'
                      }`}
                    >
                      Stale Feed: {c.faultInjection?.forceStaleQuotes ? 'ON' : 'OFF'}
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={() => toggleFault(c, 'forcePartialFill')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border ${
                          c.faultInjection?.forcePartialFill
                            ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                            : 'bg-obsidian-900 border-slate-700 text-slate-300'
                        }`}
                      >
                        Partial Fill: {c.faultInjection?.forcePartialFill ? 'ON' : 'OFF'}
                      </button>
                      <button
                        onClick={() => toggleFault(c, 'forceReject')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border ${
                          c.faultInjection?.forceReject
                            ? 'bg-rose-500/20 border-rose-500 text-rose-200'
                            : 'bg-obsidian-900 border-slate-700 text-slate-300'
                        }`}
                      >
                        Force Reject: {c.faultInjection?.forceReject ? 'ON' : 'OFF'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: GLOBAL AUDIT LOGS */}
      {subTab === 'AUDITS' && (
        <div className="bg-obsidian-900 border border-slate-800 rounded-2xl p-5 overflow-x-auto">
          <div className="text-sm font-bold text-white mb-4">Platform-Wide Append-Only Audit Trail</div>
          <table className="w-full text-xs text-left font-mono">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 pr-3">Timestamp</th>
                <th className="py-2 pr-3">Tenant</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Action</th>
                <th className="py-2 pr-3">Resource</th>
                <th className="py-2">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {globalAudits.map((a) => (
                <tr key={a.auditId} className="hover:bg-obsidian-850/40">
                  <td className="py-2 pr-3 text-slate-400">{new Date(a.occurredAt).toLocaleString()}</td>
                  <td className="py-2 pr-3 text-cyan-300">{a.tenantId}</td>
                  <td className="py-2 pr-3 text-amber-300">{a.actorRole}</td>
                  <td className="py-2 pr-3 text-white">{a.action}</td>
                  <td className="py-2 pr-3 text-slate-300">{a.resourceType}:{a.resourceId.slice(0, 14)}</td>
                  <td className="py-2 text-slate-400">{a.reason || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
