import React, { useEffect, useState } from 'react';
import { Users, Link2, DollarSign, Copy, Check } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function PartnerPortal({ token }) {
  const [data, setData] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    apiFetch('/partner/overview', { token }).then(setData).catch(() => {});
  }, [token]);

  if (!data) {
    return <div className="p-6 text-sm text-slate-400 font-mono">Loading Partner / IB Portal...</div>;
  }

  function copyLink() {
    navigator.clipboard?.writeText(data.referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="p-4 max-w-[1400px] mx-auto space-y-4">
      <div className="bg-obsidian-900 border border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">Introducing Broker (IB) / Partner Portal</h2>
          <p className="text-xs text-slate-400">
            Strictly scoped to your attributed client relationships &amp; demo rebate statements.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-obsidian-950 border border-slate-800 rounded-xl px-3 py-2">
          <Link2 className="w-4 h-4 text-cyan-400" />
          <span className="text-xs font-mono text-slate-300">{data.referralLink}</span>
          <button
            onClick={copyLink}
            className="ml-2 px-2.5 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 text-xs font-medium flex items-center gap-1"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-obsidian-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <Users className="w-4 h-4 text-cyan-400" />
            <span>Attributed Clients</span>
          </div>
          <div className="text-2xl font-mono font-bold text-white">{data.attributedClients?.length || 0}</div>
        </div>
        <div className="bg-obsidian-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <DollarSign className="w-4 h-4 text-emerald-400" />
            <span>Demo Commission Rebate Rate</span>
          </div>
          <div className="text-2xl font-mono font-bold text-cyan-300">{data.commissionRatePct}%</div>
        </div>
        <div className="bg-obsidian-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <DollarSign className="w-4 h-4 text-emerald-400" />
            <span>Total Accrued Demo Rebates</span>
          </div>
          <div className="text-2xl font-mono font-bold text-emerald-400">${data.totalRebateUsd}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-obsidian-900 border border-slate-800 rounded-xl p-4">
          <h3 className="text-sm font-semibold text-white mb-3">Attributed Traders</h3>
          <table className="w-full text-xs text-left font-mono">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2">Name</th>
                <th className="py-2">Email</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {(data.attributedClients || []).map((c) => (
                <tr key={c.userId}>
                  <td className="py-2 font-sans text-white">{c.fullName}</td>
                  <td className="py-2 text-slate-400">{c.email}</td>
                  <td className="py-2 text-emerald-300">{c.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-obsidian-900 border border-slate-800 rounded-xl p-4">
          <h3 className="text-sm font-semibold text-white mb-3">Commission Accrual Statement</h3>
          {(data.commissionEvents || []).length === 0 ? (
            <div className="text-xs text-slate-500 py-4">
              No closed trades by attributed clients yet. Rebates accrue automatically when attributed traders close demo positions.
            </div>
          ) : (
            <table className="w-full text-xs text-left font-mono">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2">Symbol</th>
                  <th className="py-2">Volume</th>
                  <th className="py-2 text-right">Rebate (USD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {data.commissionEvents.map((ev) => (
                  <tr key={ev.eventId}>
                    <td className="py-2 text-white">{ev.payload?.symbol}</td>
                    <td className="py-2">{ev.payload?.volume}</td>
                    <td className="py-2 text-right text-emerald-400">+${ev.payload?.rebateUsd}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
