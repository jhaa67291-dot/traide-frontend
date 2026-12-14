import React, { useEffect, useState } from 'react';
import { ShieldAlert, Activity, Power, RefreshCw, AlertOctagon, CheckCircle2, Lock } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function DealerRiskPortal({ token, userRole }) {
  const [data, setData] = useState(null);
  const [killReason, setKillReason] = useState('Volatility risk halt');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [message, setMessage] = useState('');

  const isReadOnly = userRole === 'AUDITOR';

  async function load() {
    const res = await apiFetch('/risk/exposure', { token });
    setData(res);
  }

  useEffect(() => {
    load();
  }, [token]);

  async function toggleKillSwitch(active) {
    if (isReadOnly || !killReason.trim()) return;
    await apiFetch('/risk/kill-switch', {
      method: 'POST',
      token,
      body: { active, reason: killReason },
    });
    setMessage(active ? 'KILL SWITCH ACTIVATED' : 'Kill switch deactivated');
    await load();
  }

  async function handleRunReconciliation() {
    if (isReadOnly) return;
    const res = await apiFetch('/reconciliation/run', { method: 'POST', token, body: {} });
    setMessage(`Reconciliation complete: checked ${res.ordersChecked} orders, found ${res.exceptionsFound} exception(s).`);
    await load();
  }

  async function handleResolveCase(caseId) {
    if (isReadOnly) return;
    await apiFetch(`/reconciliation/${caseId}`, {
      method: 'PATCH',
      token,
      body: { status: 'RESOLVED', resolutionNote: 'Verified and cleared by Dealer/Risk desk.' },
    });
    setMessage(`Reconciliation case ${caseId.slice(0, 10)} resolved.`);
    await load();
  }

  if (!data) {
    return <div className="p-6 text-sm text-slate-400 font-mono">Loading Dealer &amp; Risk Workspace...</div>;
  }

  const { tenant, accountSummaries, exposureBySymbol, recentOrders, reconciliationCases, domainEvents } = data;
  const killActive = Boolean(tenant?.riskSettings?.killSwitchActive);
  const filteredOrders = recentOrders.filter((o) => statusFilter === 'ALL' || o.status === statusFilter);

  return (
    <div className="p-4 lg:p-6 max-w-[1600px] mx-auto space-y-5">
      {/* Top Risk Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-obsidian-900 via-obsidian-900 to-obsidian-850 border border-slate-800 rounded-2xl p-5">
        <div className="flex items-center gap-3.5">
          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center border ${killActive ? 'bg-rose-500/20 border-rose-500/40' : 'bg-amber-500/15 border-amber-500/30'}`}>
            <ShieldAlert className={`w-5 h-5 ${killActive ? 'text-rose-400' : 'text-amber-400'}`} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">
              {isReadOnly ? 'Compliance & Audit Surveillance (Read-Only)' : 'Dealer Operations & Risk Surveillance'}
            </h2>
            <p className="text-xs text-slate-400 font-mono">
              Live Order Blotter • Net Exposure • Margin Monitoring • Reconciliation
            </p>
          </div>
        </div>

        {isReadOnly ? (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 text-xs font-mono">
            <Lock className="w-3.5 h-3.5 text-amber-400" />
            <span>AUDITOR READ-ONLY MODE (MUTATIONS DISABLED)</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={killReason}
              onChange={(e) => setKillReason(e.target.value)}
              placeholder="Mandatory reason..."
              className="px-3 py-2 rounded-xl bg-obsidian-950 border border-slate-800 text-xs text-white"
            />
            <button
              onClick={() => toggleKillSwitch(!killActive)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                killActive
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{killActive ? 'Disable Kill Switch' : 'Activate Kill Switch'}</span>
            </button>
            <button
              onClick={handleRunReconciliation}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-semibold"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Run Reconciliation</span>
            </button>
          </div>
        )}
      </div>

      {message && (
        <div className="px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs font-mono">
          {message}
        </div>
      )}

      {/* Exposure & Account Margin Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-obsidian-900 border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-white mb-3">
            <Activity className="w-4 h-4 text-cyan-400" />
            <span>Net Instrument Exposure</span>
          </div>
          {exposureBySymbol.length === 0 ? (
            <div className="text-xs text-slate-500 py-4">No active open exposure across tenant accounts.</div>
          ) : (
            <table className="w-full text-xs text-left font-mono">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2">Symbol</th>
                  <th className="py-2">Buy Lots</th>
                  <th className="py-2">Sell Lots</th>
                  <th className="py-2 text-right">Net Notional (USD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {exposureBySymbol.map((ex) => (
                  <tr key={ex.symbol}>
                    <td className="py-2 text-white font-semibold">{ex.symbol}</td>
                    <td className="py-2 text-emerald-400">{ex.buyLots.toFixed(2)}</td>
                    <td className="py-2 text-rose-400">{ex.sellLots.toFixed(2)}</td>
                    <td className="py-2 text-right text-cyan-300">${ex.netNotionalUsd.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="bg-obsidian-900 border border-slate-800 rounded-2xl p-5">
          <div className="text-sm font-bold text-white mb-3">Account Margin &amp; Equity Surveillance</div>
          <table className="w-full text-xs text-left font-mono">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2">Account #</th>
                <th className="py-2">Demo Amount</th>
                <th className="py-2">Equity</th>
                <th className="py-2">Used Margin</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {accountSummaries.map(({ account }) => (
                <tr key={account.accountId}>
                  <td className="py-2 text-white">{account.accountNumber}</td>
                  <td className="py-2 text-emerald-300">${account.balance}</td>
                  <td className="py-2 text-cyan-300">${account.equity}</td>
                  <td className="py-2">${account.usedMargin}</td>
                  <td className="py-2 text-emerald-300">{account.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Demo Order Blotter */}
      <div className="bg-obsidian-900 border border-slate-800 rounded-2xl p-5 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="text-sm font-bold text-white">Live-Style Demo Order Blotter</div>
          <div className="flex gap-1.5">
            {['ALL', 'FILLED', 'REJECTED', 'ACKNOWLEDGED', 'CANCELLED'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border ${
                  statusFilter === st
                    ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                    : 'bg-obsidian-950 text-slate-400 border-slate-800'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
        <table className="w-full text-xs text-left font-mono">
          <thead className="text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2 pr-3">Order ID</th>
              <th className="py-2 pr-3">Symbol</th>
              <th className="py-2 pr-3">Side / Type</th>
              <th className="py-2 pr-3">Vol</th>
              <th className="py-2 pr-3">State</th>
              <th className="py-2 pr-3">Adapter</th>
              <th className="py-2 pr-3">Correlation ID</th>
              <th className="py-2">Reason / Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {filteredOrders.map((o) => (
              <tr key={o.orderId}>
                <td className="py-2 pr-3 text-cyan-300">{o.orderId.slice(0, 12)}</td>
                <td className="py-2 pr-3 text-white">{o.canonicalSymbol}</td>
                <td className="py-2 pr-3">{o.side} {o.orderType}</td>
                <td className="py-2 pr-3">{o.volume}</td>
                <td className="py-2 pr-3">
                  <span className={o.status === 'REJECTED' ? 'text-rose-400' : o.status === 'FILLED' ? 'text-emerald-400' : 'text-amber-300'}>
                    {o.status}
                  </span>
                </td>
                <td className="py-2 pr-3">{o.adapterUsed}</td>
                <td className="py-2 pr-3 text-slate-400">{o.correlationId.slice(0, 14)}</td>
                <td className="py-2 text-slate-400">{o.rejectionCode || 'OK'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Reconciliation & Domain Events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-obsidian-900 border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-white mb-3">
            <AlertOctagon className="w-4 h-4 text-amber-400" />
            <span>Reconciliation Exception Queue ({reconciliationCases.length})</span>
          </div>
          {reconciliationCases.length === 0 ? (
            <div className="text-xs text-emerald-400 font-mono py-3">No reconciliation breaks detected.</div>
          ) : (
            <div className="space-y-2">
              {reconciliationCases.map((c) => (
                <div key={c.caseId} className="p-3 rounded-xl bg-obsidian-950 border border-rose-500/30 text-xs flex items-center justify-between gap-3">
                  <div>
                    <div className="font-mono text-rose-300">{c.issueType} • {c.severity} • {c.status}</div>
                    <div className="text-slate-300 mt-1">{c.details}</div>
                  </div>
                  {!isReadOnly && c.status !== 'RESOLVED' && (
                    <button
                      onClick={() => handleResolveCase(c.caseId)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono shrink-0 flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Resolve</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-obsidian-900 border border-slate-800 rounded-2xl p-5 max-h-[280px] overflow-y-auto">
          <div className="text-sm font-bold text-white mb-3">Domain Event Stream</div>
          <div className="space-y-1.5 font-mono text-[11px]">
            {domainEvents.map((ev) => (
              <div key={ev.eventId} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-obsidian-950 border border-slate-800/80">
                <span className="text-cyan-300">{ev.eventType}</span>
                <span className="text-slate-400 truncate">{ev.aggregateId.slice(0, 14)}</span>
                <span className="text-slate-500">{new Date(ev.occurredAt).toLocaleTimeString()}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
