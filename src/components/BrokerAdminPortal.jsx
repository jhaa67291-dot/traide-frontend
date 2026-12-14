import React, { useEffect, useState } from 'react';
import {
  Building2,
  UserPlus,
  Sliders,
  History,
  Users,
  ShieldAlert,
  Save,
  PlusCircle,
  Power,
  CheckCircle2,
} from 'lucide-react';
import { apiFetch } from '../api/client';

export default function BrokerAdminPortal({ token }) {
  const [data, setData] = useState(null);
  const [instruments, setInstruments] = useState([]);
  const [subTab, setSubTab] = useState('USERS'); // USERS | INSTRUMENTS | SETTINGS | REPORTS
  const [statusMsg, setStatusMsg] = useState(null);

  // Create User Form
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('TRADER');
  const [newBalance, setNewBalance] = useState('25000.00');
  const [newLeverage, setNewLeverage] = useState(100);

  // Tenant Settings Form
  const [brandName, setBrandName] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [maxOrderNotional, setMaxOrderNotional] = useState('');
  const [maxExposure, setMaxExposure] = useState('');
  const [marginCallPct, setMarginCallPct] = useState('');
  const [stopOutPct, setStopOutPct] = useState('');

  // Inline Instrument Editor
  const [editingInst, setEditingInst] = useState(null);

  async function load() {
    const [cfg, inst] = await Promise.all([
      apiFetch('/broker/config', { token }),
      apiFetch('/instruments', { token }),
    ]);
    setData(cfg);
    setInstruments(inst.instruments || []);

    if (cfg.tenant) {
      setBrandName(cfg.tenant.branding?.brandName || cfg.tenant.name);
      setSupportEmail(cfg.tenant.branding?.supportEmail || '');
      setMaxOrderNotional(cfg.tenant.riskSettings?.maxOrderNotionalUsd || '2500000.00');
      setMaxExposure(cfg.tenant.riskSettings?.maxAccountExposureUsd || '5000000.00');
      setMarginCallPct(cfg.tenant.riskSettings?.marginCallLevelPct || '100.00');
      setStopOutPct(cfg.tenant.riskSettings?.stopOutLevelPct || '50.00');
    }
  }

  useEffect(() => {
    load();
  }, [token]);

  async function handleCreateUser(e) {
    e.preventDefault();
    setStatusMsg(null);
    try {
      await apiFetch('/broker/users', {
        method: 'POST',
        token,
        body: {
          email: newEmail.trim(),
          fullName: newName.trim(),
          role: newRole,
          initialDemoBalance: newBalance,
          leverage: Number(newLeverage),
        },
      });
      setNewEmail('');
      setNewName('');
      setStatusMsg({ ok: true, text: `Provisioned ${newRole} user (${newEmail}) successfully.` });
      await load();
    } catch (err) {
      setStatusMsg({ ok: false, text: `${err.code}: ${err.message}` });
    }
  }

  async function handleToggleUserStatus(user) {
    const nextStatus = user.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    try {
      await apiFetch(`/broker/users/${user.userId}`, {
        method: 'PATCH',
        token,
        body: { status: nextStatus, reason: `Broker Admin set user ${nextStatus}` },
      });
      setStatusMsg({ ok: true, text: `User ${user.email} is now ${nextStatus}.` });
      await load();
    } catch (err) {
      setStatusMsg({ ok: false, text: err.message });
    }
  }

  async function handleUpdateAccount(accountId, updates) {
    try {
      await apiFetch(`/broker/accounts/${accountId}`, {
        method: 'PATCH',
        token,
        body: { ...updates, reason: 'Updated from Broker Admin Portal' },
      });
      setStatusMsg({ ok: true, text: `Updated account ${accountId}.` });
      await load();
    } catch (err) {
      setStatusMsg({ ok: false, text: err.message });
    }
  }

  async function handleTopupAccount(accountId) {
    await apiFetch(`/accounts/${accountId}/demo-topup`, {
      method: 'POST',
      token,
      body: { amount: '10000.00' },
    });
    setStatusMsg({ ok: true, text: `Added +$10,000.00 demo funds to ${accountId}.` });
    await load();
  }

  async function handleSaveInstrument(e) {
    e.preventDefault();
    if (!editingInst) return;
    await apiFetch(`/broker/instruments/${editingInst.instrumentId}`, {
      method: 'PUT',
      token,
      body: {
        brokerAlias: editingInst.brokerAlias,
        spreadMarkupBps: editingInst.spreadMarkupBps,
        commissionPerLot: editingInst.commissionPerLot,
        maxLeverage: Number(editingInst.maxLeverage),
        maxOrderVolume: editingInst.maxOrderVolume,
        enabled: editingInst.enabled,
        reason: 'Updated via Broker Admin instrument editor',
      },
    });
    setStatusMsg({ ok: true, text: `Saved instrument config for ${editingInst.canonicalSymbol}.` });
    setEditingInst(null);
    await load();
  }

  async function handleToggleInstrument(instId, currentEnabled) {
    await apiFetch(`/broker/instruments/${instId}`, {
      method: 'PUT',
      token,
      body: { enabled: !currentEnabled, reason: 'Broker Admin instrument toggle' },
    });
    await load();
  }

  async function handleSaveTenantSettings(e) {
    e.preventDefault();
    await apiFetch('/broker/config', {
      method: 'PUT',
      token,
      body: {
        brandName,
        supportEmail,
        maxOrderNotionalUsd: maxOrderNotional,
        maxAccountExposureUsd: maxExposure,
        marginCallLevelPct: marginCallPct,
        stopOutLevelPct: stopOutPct,
        reason: 'Broker Admin updated tenant profile & risk thresholds',
      },
    });
    setStatusMsg({ ok: true, text: 'Tenant profile and risk limits saved.' });
    await load();
  }

  async function handleUpdateAdapter(defaultAdapter) {
    await apiFetch('/broker/config', {
      method: 'PUT',
      token,
      body: { defaultAdapter, reason: `Switched execution adapter to ${defaultAdapter}` },
    });
    setStatusMsg({ ok: true, text: `Execution adapter switched to ${defaultAdapter}.` });
    await load();
  }

  async function handleToggleKillSwitch() {
    const active = !data?.tenant?.riskSettings?.killSwitchActive;
    await apiFetch('/broker/config', {
      method: 'PUT',
      token,
      body: {
        killSwitchActive: active,
        killSwitchReason: active ? 'Halted by Broker Admin' : 'Resumed by Broker Admin',
      },
    });
    setStatusMsg({ ok: true, text: active ? 'Broker Kill Switch ACTIVATED.' : 'Broker Kill Switch deactivated.' });
    await load();
  }

  if (!data) {
    return <div className="p-6 text-sm text-slate-400 font-mono">Loading Broker Administration...</div>;
  }

  const { tenant, users, accounts, auditEvents, recentOrders, openPositions } = data;
  const totalDemoCash = accounts.reduce((sum, a) => sum + Number(a.balance || 0), 0).toFixed(2);
  const enabledCount = instruments.filter((i) => i.brokerConfig?.enabled !== false).length;

  return (
    <div className="p-4 lg:p-6 max-w-[1600px] mx-auto space-y-5">
      {/* Header */}
      <div className="bg-gradient-to-r from-obsidian-900 via-obsidian-900 to-obsidian-850 border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center">
            <Building2 className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight">
              {tenant?.branding?.brandName || tenant?.name} — Broker Admin
            </h2>
            <p className="text-xs text-slate-400 font-mono">
              Tenant: {tenant?.tenantId} • Plan: {tenant?.plan} • Config v{tenant?.configVersion}
            </p>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            ['USERS', 'Users & Accounts', Users],
            ['INSTRUMENTS', 'Instruments & Pricing', Sliders],
            ['SETTINGS', 'Tenant & Risk Settings', ShieldAlert],
            ['REPORTS', 'Orders & Audit Trail', History],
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

      {/* KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          ['Tenant Users', users.length, 'text-white'],
          ['Demo Accounts', accounts.length, 'text-cyan-300'],
          ['Total Available Demo Cash', `$${totalDemoCash}`, 'text-emerald-400'],
          ['Active Instruments', `${enabledCount} / ${instruments.length}`, 'text-slate-200'],
          ['Execution Profile', tenant?.executionProfile?.defaultAdapter || 'SIMULATOR', 'text-amber-300'],
        ].map(([label, val, cls]) => (
          <div key={label} className="bg-obsidian-900 border border-slate-800/90 rounded-2xl p-4">
            <div className="text-xs text-slate-400 mb-1">{label}</div>
            <div className={`text-lg font-mono font-bold tabular-nums ${cls}`}>{val}</div>
          </div>
        ))}
      </div>

      {statusMsg && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-mono ${
            statusMsg.ok
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* TAB 1: USERS & ACCOUNTS */}
      {subTab === 'USERS' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleCreateUser}
            className="lg:col-span-4 bg-obsidian-900 border border-slate-800 rounded-2xl p-5 space-y-3.5 h-fit"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <UserPlus className="w-4 h-4 text-cyan-400" />
              <span>Onboard Tenant User</span>
            </div>
            <input
              type="text"
              required
              placeholder="Full Name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs text-white"
            />
            <input
              type="email"
              required
              placeholder="user@alphafx.demo"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs text-white"
            />
            <div>
              <label className="text-[11px] text-slate-400">Role</label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs font-mono text-white"
              >
                <option value="TRADER">TRADER (Creates Demo Account)</option>
                <option value="DEALER">DEALER</option>
                <option value="RISK_MANAGER">RISK_MANAGER</option>
                <option value="IB_PARTNER">IB_PARTNER</option>
                <option value="AUDITOR">AUDITOR (Read-Only)</option>
              </select>
            </div>
            {newRole === 'TRADER' && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] text-slate-400">Initial Demo ($)</label>
                  <input
                    type="text"
                    value={newBalance}
                    onChange={(e) => setNewBalance(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400">Leverage</label>
                  <input
                    type="number"
                    min="1"
                    max="500"
                    value={newLeverage}
                    onChange={(e) => setNewLeverage(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs font-mono text-white"
                  />
                </div>
              </div>
            )}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 hover:from-cyan-300 hover:to-blue-500 text-obsidian-950 font-bold text-xs"
            >
              Create User (Default Pass: Demo@1234)
            </button>
          </form>

          <div className="lg:col-span-8 bg-obsidian-900 border border-slate-800 rounded-2xl p-5 overflow-x-auto">
            <div className="text-sm font-bold text-white mb-4">
              Tenant Users ({users.length}) &amp; Demo Accounts ({accounts.length})
            </div>
            <table className="w-full text-xs text-left">
              <thead className="text-slate-400 font-mono border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-3">User</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 pr-3">Account #</th>
                  <th className="py-2 pr-3">Demo Amount</th>
                  <th className="py-2 pr-3">Lev</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                {users.map((u) => {
                  const acct = accounts.find((a) => a.userId === u.userId);
                  return (
                    <tr key={u.userId} className="hover:bg-obsidian-850/40">
                      <td className="py-2.5 pr-3">
                        <div className="font-sans font-semibold text-white">{u.fullName}</div>
                        <div className="text-[11px] text-slate-400">{u.email}</div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="px-2 py-0.5 rounded bg-obsidian-950 border border-slate-800 text-cyan-300 text-[10px]">
                          {u.role}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">{acct?.accountNumber || '-'}</td>
                      <td className="py-2.5 pr-3 text-emerald-300 font-semibold">
                        {acct ? `$${acct.balance}` : '-'}
                      </td>
                      <td className="py-2.5 pr-3">
                        {acct ? (
                          <select
                            value={acct.leverage}
                            onChange={(e) =>
                              handleUpdateAccount(acct.accountId, { leverage: Number(e.target.value) })
                            }
                            className="bg-obsidian-950 border border-slate-800 rounded px-1.5 py-0.5 text-[11px]"
                          >
                            {[20, 50, 100, 200].map((lv) => (
                              <option key={lv} value={lv}>
                                {lv}x
                              </option>
                            ))}
                          </select>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="py-2.5 text-right space-x-1.5">
                        {acct && (
                          <button
                            onClick={() => handleTopupAccount(acct.accountId)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[11px]"
                          >
                            <PlusCircle className="w-3 h-3" />
                            <span>+$10k</span>
                          </button>
                        )}
                        <button
                          onClick={() => handleToggleUserStatus(u)}
                          className={`px-2 py-1 rounded-lg border text-[11px] ${
                            u.status === 'ACTIVE'
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                              : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                          }`}
                        >
                          {u.status}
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

      {/* TAB 2: INSTRUMENTS & PRICING */}
      {subTab === 'INSTRUMENTS' && (
        <div className="space-y-4">
          {editingInst && (
            <form
              onSubmit={handleSaveInstrument}
              className="bg-obsidian-900 border border-cyan-500/40 rounded-2xl p-5 grid grid-cols-2 md:grid-cols-6 gap-3 items-end"
            >
              <div>
                <label className="text-[11px] text-cyan-300 font-mono">Broker Alias ({editingInst.canonicalSymbol})</label>
                <input
                  value={editingInst.brokerAlias}
                  onChange={(e) => setEditingInst({ ...editingInst, brokerAlias: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs font-mono text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Markup (bps)</label>
                <input
                  value={editingInst.spreadMarkupBps}
                  onChange={(e) => setEditingInst({ ...editingInst, spreadMarkupBps: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs font-mono text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Comm / Lot ($)</label>
                <input
                  value={editingInst.commissionPerLot}
                  onChange={(e) => setEditingInst({ ...editingInst, commissionPerLot: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs font-mono text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Max Leverage</label>
                <input
                  type="number"
                  value={editingInst.maxLeverage}
                  onChange={(e) => setEditingInst({ ...editingInst, maxLeverage: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs font-mono text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Max Order Vol</label>
                <input
                  value={editingInst.maxOrderVolume}
                  onChange={(e) => setEditingInst({ ...editingInst, maxOrderVolume: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs font-mono text-white"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-cyan-500 text-obsidian-950 font-bold text-xs flex items-center justify-center gap-1"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingInst(null)}
                  className="px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs text-slate-400"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="bg-obsidian-900 border border-slate-800 rounded-2xl p-5 overflow-x-auto">
            <div className="text-sm font-bold text-white mb-4">Instrument Master &amp; Pricing Rules</div>
            <table className="w-full text-xs text-left font-mono">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Canonical</th>
                  <th className="py-2 pr-3">Broker Alias</th>
                  <th className="py-2 pr-3">Markup</th>
                  <th className="py-2 pr-3">Comm / Lot</th>
                  <th className="py-2 pr-3">Max Lev</th>
                  <th className="py-2 pr-3">Max Vol</th>
                  <th className="py-2 pr-3">Ver</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {instruments.map((inst) => {
                  const cfg = inst.brokerConfig;
                  return (
                    <tr key={inst.instrumentId} className="hover:bg-obsidian-850/40">
                      <td className="py-2.5 pr-3 text-white font-semibold">{inst.canonicalSymbol}</td>
                      <td className="py-2.5 pr-3 text-slate-300">{cfg?.brokerAlias}</td>
                      <td className="py-2.5 pr-3">{cfg?.spreadMarkupBps} bps</td>
                      <td className="py-2.5 pr-3">${cfg?.commissionPerLot}</td>
                      <td className="py-2.5 pr-3">{cfg?.maxLeverage}x</td>
                      <td className="py-2.5 pr-3">{cfg?.maxOrderVolume}</td>
                      <td className="py-2.5 pr-3 text-slate-400">v{cfg?.version}</td>
                      <td className="py-2.5 pr-3">
                        <span className={cfg?.enabled ? 'text-emerald-400' : 'text-rose-400'}>
                          {cfg?.enabled ? 'ENABLED' : 'DISABLED'}
                        </span>
                      </td>
                      <td className="py-2.5 text-right space-x-2">
                        <button
                          onClick={() =>
                            setEditingInst({
                              instrumentId: inst.instrumentId,
                              canonicalSymbol: inst.canonicalSymbol,
                              brokerAlias: cfg?.brokerAlias || inst.canonicalSymbol,
                              spreadMarkupBps: cfg?.spreadMarkupBps || '0.5',
                              commissionPerLot: cfg?.commissionPerLot || '3.50',
                              maxLeverage: cfg?.maxLeverage || 100,
                              maxOrderVolume: cfg?.maxOrderVolume || inst.maxVolume,
                              enabled: cfg?.enabled ?? true,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleToggleInstrument(inst.instrumentId, cfg?.enabled)}
                          className="px-2.5 py-1 rounded-lg bg-obsidian-950 border border-slate-700 text-amber-300"
                        >
                          {cfg?.enabled ? 'Disable' : 'Enable'}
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

      {/* TAB 3: TENANT & RISK SETTINGS */}
      {subTab === 'SETTINGS' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleSaveTenantSettings}
            className="lg:col-span-7 bg-obsidian-900 border border-slate-800 rounded-2xl p-5 space-y-4"
          >
            <div className="text-sm font-bold text-white">Tenant Branding &amp; Risk Policy</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-slate-400">Brand Name</label>
                <input
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Support Email</label>
                <input
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Max Order Notional (USD)</label>
                <input
                  value={maxOrderNotional}
                  onChange={(e) => setMaxOrderNotional(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs font-mono text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Max Account Exposure (USD)</label>
                <input
                  value={maxExposure}
                  onChange={(e) => setMaxExposure(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs font-mono text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Margin Call Level (%)</label>
                <input
                  value={marginCallPct}
                  onChange={(e) => setMarginCallPct(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs font-mono text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Stop Out Level (%)</label>
                <input
                  value={stopOutPct}
                  onChange={(e) => setStopOutPct(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs font-mono text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 text-obsidian-950 font-bold text-xs inline-flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Versioned Configuration</span>
            </button>
          </form>

          <div className="lg:col-span-5 space-y-4">
            <div className="bg-obsidian-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="text-sm font-bold text-white">Execution Adapter Routing</div>
              <p className="text-xs text-slate-400">
                Select which normalized sandbox execution adapter handles orders for this broker tenant.
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {['SIMULATOR', 'MOCK_LP'].map((adp) => (
                  <button
                    key={adp}
                    onClick={() => handleUpdateAdapter(adp)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-mono border flex items-center justify-center gap-1.5 ${
                      tenant?.executionProfile?.defaultAdapter === adp
                        ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300 font-bold'
                        : 'bg-obsidian-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    {tenant?.executionProfile?.defaultAdapter === adp && <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>{adp}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-obsidian-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="text-sm font-bold text-white">Tenant Trading Kill Switch</div>
              <p className="text-xs text-slate-400">
                Immediately halts all new demo order submissions for this tenant with an audit record.
              </p>
              <button
                onClick={handleToggleKillSwitch}
                className={`w-full py-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-2 ${
                  tenant?.riskSettings?.killSwitchActive
                    ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                    : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                }`}
              >
                <Power className="w-4 h-4" />
                <span>
                  {tenant?.riskSettings?.killSwitchActive ? 'Deactivate Kill Switch' : 'Activate Tenant Kill Switch'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ORDERS & AUDIT TRAIL */}
      {subTab === 'REPORTS' && (
        <div className="space-y-4">
          <div className="bg-obsidian-900 border border-slate-800 rounded-2xl p-5 overflow-x-auto">
            <div className="text-sm font-bold text-white mb-3">
              Recent Tenant Orders ({recentOrders?.length || 0}) &amp; Open Positions ({openPositions?.length || 0})
            </div>
            <table className="w-full text-xs text-left font-mono">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Order ID</th>
                  <th className="py-2 pr-3">Symbol</th>
                  <th className="py-2 pr-3">Side / Type</th>
                  <th className="py-2 pr-3">Volume</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Adapter / Code</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {(recentOrders || []).slice(0, 15).map((o) => (
                  <tr key={o.orderId}>
                    <td className="py-2 pr-3 text-cyan-300">{o.orderId.slice(0, 12)}</td>
                    <td className="py-2 pr-3 text-white">{o.canonicalSymbol}</td>
                    <td className="py-2 pr-3">{o.side} {o.orderType}</td>
                    <td className="py-2 pr-3">{o.volume}</td>
                    <td className="py-2 pr-3">{o.status}</td>
                    <td className="py-2 text-slate-400">{o.rejectionCode || o.adapterUsed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-obsidian-900 border border-slate-800 rounded-2xl p-5 overflow-x-auto">
            <div className="text-sm font-bold text-white mb-3">Append-Only Tenant Audit Trail</div>
            <table className="w-full text-xs text-left font-mono">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 pr-3">Actor Role</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Resource</th>
                  <th className="py-2">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {(auditEvents || []).slice(0, 20).map((a) => (
                  <tr key={a.auditId}>
                    <td className="py-1.5 pr-3 text-slate-400">{new Date(a.occurredAt).toLocaleString()}</td>
                    <td className="py-1.5 pr-3 text-cyan-300">{a.actorRole}</td>
                    <td className="py-1.5 pr-3 text-white">{a.action}</td>
                    <td className="py-1.5 pr-3 text-slate-300">{a.resourceType}:{a.resourceId.slice(0, 14)}</td>
                    <td className="py-1.5 text-slate-400">{a.reason || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
