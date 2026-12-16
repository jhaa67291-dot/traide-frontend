import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Star,
  PlusCircle,
  Download,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  TrendingUp,
  Bot,
  SlidersHorizontal,
  ChevronDown,
  ChevronRight,
  Bell,
  Pencil,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import CandlestickChart from './CandlestickChart';
import AiCopilotPanel from './AiCopilotPanel';

export default function TraderTerminal({ token, user, tenant, quotesMap, lastDomainEvent, wsConnected }) {
  const [accounts, setAccounts] = useState([]);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [summary, setSummary] = useState(null);
  const [instruments, setInstruments] = useState([]);
  const [selectedInstId, setSelectedInstId] = useState('inst_eurusd');
  const [timeframe, setTimeframe] = useState('5m');
  const [candles, setCandles] = useState([]);
  const [orders, setOrders] = useState([]);
  const [executions, setExecutions] = useState([]);
  const [journals, setJournals] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [watchlist, setWatchlist] = useState(user?.watchlist || []);

  // Position SL/TP inline editor
  const [editingPos, setEditingPos] = useState(null);
  // New alert form
  const [alertCond, setAlertCond] = useState('ABOVE');
  const [alertPrice, setAlertPrice] = useState('');

  // Market watch search & filter
  const [searchTerm, setSearchTerm] = useState('');
  const [assetFilter, setAssetFilter] = useState('ALL');

  // Bottom tabs
  const [bottomTab, setBottomTab] = useState('POSITIONS'); // POSITIONS | PENDING | ORDERS | EXECUTIONS | LEDGER
  const [expandedOrderId, setExpandedOrderId] = useState(null);

  // Right rail tab (Ticket vs Copilot on smaller screens, both accessible)
  const [rightTab, setRightTab] = useState('TICKET'); // TICKET | COPILOT

  // Order ticket state
  const [side, setSide] = useState('BUY');
  const [orderType, setOrderType] = useState('MARKET');
  const [volume, setVolume] = useState('0.10');
  const [limitPrice, setLimitPrice] = useState('');
  const [stopPrice, setStopPrice] = useState('');
  const [stopLoss, setStopLoss] = useState('');
  const [takeProfit, setTakeProfit] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ticketFeedback, setTicketFeedback] = useState(null);

  // Load initial accounts & instruments
  async function loadAll(targetAccountId) {
    try {
      const [acctRes, instRes] = await Promise.all([
        apiFetch('/accounts', { token }),
        apiFetch('/instruments', { token }),
      ]);
      const acctList = acctRes.accounts || [];
      setAccounts(acctList);
      const acctId = targetAccountId || selectedAccountId || acctList[0]?.accountId || '';
      setSelectedAccountId(acctId);
      setInstruments(instRes.instruments || []);

      if (acctId) {
        const [sumRes, ordRes, exeRes, jrnRes, alrtRes] = await Promise.all([
          apiFetch(`/accounts/${acctId}/summary`, { token }),
          apiFetch(`/orders?accountId=${acctId}`, { token }),
          apiFetch(`/executions?accountId=${acctId}`, { token }),
          apiFetch('/transactions', { token }),
          apiFetch('/alerts', { token }),
        ]);
        setSummary(sumRes);
        setOrders(ordRes.orders || []);
        setExecutions(exeRes.executions || []);
        setJournals(jrnRes.journals || []);
        setAlerts(alrtRes.alerts || []);
      }
    } catch (err) {
      console.error('Load terminal error:', err);
    }
  }

  useEffect(() => {
    loadAll();
  }, [token]);

  // Refresh when domain events arrive via WebSocket
  useEffect(() => {
    if (lastDomainEvent && selectedAccountId) {
      loadAll(selectedAccountId);
    }
  }, [lastDomainEvent]);

  // Fallback polling when WebSocket is unavailable (e.g. serverless deployment)
  useEffect(() => {
    if (wsConnected) return;
    const id = setInterval(() => {
      apiFetch('/instruments', { token })
        .then((res) => setInstruments(res.instruments || []))
        .catch(() => {});
    }, 4000);
    return () => clearInterval(id);
  }, [wsConnected, token]);

  // Load candles for selected instrument & timeframe
  useEffect(() => {
    if (!selectedInstId) return;
    apiFetch(`/instruments/${selectedInstId}/candles?timeframe=${timeframe}`, { token })
      .then((res) => setCandles(res.candles || []))
      .catch(() => {});
  }, [selectedInstId, timeframe, token]);

  // Live selected instrument & quote
  const selectedInstrument = useMemo(
    () => instruments.find((i) => i.instrumentId === selectedInstId) || instruments[0],
    [instruments, selectedInstId]
  );

  const getLiveQuote = (inst) => {
    if (!inst) return null;
    return quotesMap[inst.instrumentId] || inst.quote;
  };

  const activeQuote = getLiveQuote(selectedInstrument);

  // Update live unrealized P&L dynamically as quotes tick
  const livePositions = useMemo(() => {
    if (!summary?.openPositions) return [];
    return summary.openPositions.map((pos) => {
      const inst = instruments.find((i) => i.instrumentId === pos.instrumentId);
      const q = getLiveQuote(inst);
      if (!q || !inst) return pos;
      const closePx = pos.side === 'BUY' ? Number(q.bid) : Number(q.ask);
      const entryPx = Number(pos.entryPrice);
      const diff = pos.side === 'BUY' ? closePx - entryPx : entryPx - closePx;
      const cs = Number(inst.contractSize);
      const vol = Number(pos.volume);
      const pnl =
        inst.quoteCurrency === 'USD'
          ? diff * vol * cs
          : closePx > 0
          ? (diff * vol * cs) / closePx
          : diff * vol * cs;
      return {
        ...pos,
        markPrice: closePx.toFixed(inst.pricePrecision),
        unrealizedPnl: pnl.toFixed(2),
      };
    });
  }, [summary, quotesMap, instruments]);

  const liveMetrics = useMemo(() => {
    const acct = summary?.account;
    if (!acct) return null;
    const openPnl = livePositions.reduce((s, p) => s + Number(p.unrealizedPnl || 0), 0);
    const bal = Number(acct.balance); // Available Demo Amount (after margin reserved in open trades)
    const credit = Number(acct.credit || 0);
    const usedMargin = Number(acct.usedMargin || 0);
    const equity = bal + credit + usedMargin + openPnl;
    const freeMargin = bal + credit + openPnl;
    const marginLevel = usedMargin > 0 ? (equity / usedMargin) * 100 : 9999;
    return {
      ...acct,
      equity: equity.toFixed(2),
      freeMargin: freeMargin.toFixed(2),
      unrealizedPnl: openPnl.toFixed(2),
      marginLevelPct: marginLevel.toFixed(2),
    };
  }, [summary, livePositions]);

  // Estimate required margin for Order Ticket preview
  const ticketEstimate = useMemo(() => {
    if (!selectedInstrument || !activeQuote || !liveMetrics) {
      return { notional: '0.00', margin: '0.00' };
    }
    const vol = Number(volume) || 0;
    const px = side === 'BUY' ? Number(activeQuote.ask) : Number(activeQuote.bid);
    const cs = Number(selectedInstrument.contractSize);
    const notional =
      selectedInstrument.quoteCurrency === 'USD' ? vol * cs * px : vol * cs;
    const levRate = 1 / Math.min(liveMetrics.leverage || 100, selectedInstrument.brokerConfig?.maxLeverage || 100);
    const instRate = Number(selectedInstrument.marginRate || 0.01);
    const rate = Math.max(levRate, instRate);
    return {
      notional: notional.toFixed(2),
      margin: (notional * rate).toFixed(2),
    };
  }, [selectedInstrument, activeQuote, liveMetrics, volume, side]);

  const filteredInstruments = useMemo(() => {
    return instruments.filter((inst) => {
      const matchAsset =
        assetFilter === 'ALL' ||
        (assetFilter === 'FAV' && watchlist.includes(inst.canonicalSymbol)) ||
        inst.assetClass === assetFilter;
      const matchSearch =
        !searchTerm ||
        inst.canonicalSymbol.toLowerCase().includes(searchTerm.toLowerCase()) ||
        inst.displayName.toLowerCase().includes(searchTerm.toLowerCase());
      return matchAsset && matchSearch;
    });
  }, [instruments, assetFilter, searchTerm, watchlist]);

  async function handleSubmitOrder(e) {
    e.preventDefault();
    if (!selectedAccountId || !selectedInstrument) return;
    setSubmitting(true);
    setTicketFeedback(null);
    const idempotencyKey = `web_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      const res = await apiFetch('/orders', {
        method: 'POST',
        token,
        headers: { 'Idempotency-Key': idempotencyKey },
        body: {
          account_id: selectedAccountId,
          instrument_id: selectedInstrument.instrumentId,
          side,
          order_type: orderType,
          volume,
          limit_price: orderType === 'LIMIT' ? limitPrice : null,
          stop_price: orderType === 'STOP' ? stopPrice : null,
          stop_loss: stopLoss || null,
          take_profit: takeProfit || null,
          execution_mode: 'DEMO',
        },
      });
      setTicketFeedback({
        ok: true,
        title: `Order ${res.status}`,
        message: `${side} ${volume} ${selectedInstrument.canonicalSymbol} (${res.order_id.slice(0, 12)})`,
      });
      await loadAll(selectedAccountId);
    } catch (err) {
      setTicketFeedback({
        ok: false,
        title: err.code || 'ORDER_REJECTED',
        message: err.message,
        details: err.details,
      });
      await loadAll(selectedAccountId);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleClosePosition(positionId, volumeToClose = null) {
    try {
      await apiFetch(`/positions/${positionId}/close`, {
        method: 'POST',
        token,
        body: volumeToClose ? { volume: volumeToClose } : {},
      });
      await loadAll(selectedAccountId);
    } catch (err) {
      setTicketFeedback({ ok: false, title: err.code, message: err.message });
    }
  }

  async function handleSaveSlTp(e) {
    e.preventDefault();
    if (!editingPos) return;
    try {
      await apiFetch(`/positions/${editingPos.positionId}/sl-tp`, {
        method: 'PATCH',
        token,
        body: {
          stop_loss: editingPos.stopLoss || null,
          take_profit: editingPos.takeProfit || null,
        },
      });
      setEditingPos(null);
      await loadAll(selectedAccountId);
    } catch (err) {
      setTicketFeedback({ ok: false, title: err.code, message: err.message });
    }
  }

  async function handleCreateAlert(e) {
    e.preventDefault();
    if (!selectedInstrument || !alertPrice) return;
    await apiFetch('/alerts', {
      method: 'POST',
      token,
      body: {
        canonicalId: selectedInstrument.instrumentId,
        symbol: selectedInstrument.canonicalSymbol,
        condition: alertCond,
        targetPrice: alertPrice,
      },
    });
    setAlertPrice('');
    await loadAll(selectedAccountId);
  }

  async function handleDeleteAlert(alertId) {
    await apiFetch(`/alerts/${alertId}`, { method: 'DELETE', token });
    await loadAll(selectedAccountId);
  }

  async function handleCancelOrder(orderId) {
    try {
      await apiFetch(`/orders/${orderId}/cancel`, { method: 'POST', token, body: {} });
      await loadAll(selectedAccountId);
    } catch (err) {
      setTicketFeedback({ ok: false, title: err.code, message: err.message });
    }
  }

  async function handleDemoTopup() {
    if (!selectedAccountId) return;
    await apiFetch(`/accounts/${selectedAccountId}/demo-topup`, {
      method: 'POST',
      token,
      body: { amount: '10000.00' },
    });
    await loadAll(selectedAccountId);
  }

  async function handleDownloadStatement() {
    if (!selectedAccountId) return;
    const data = await apiFetch(`/statements/${selectedAccountId}`, { token });
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `traide-demo-statement-${selectedAccountId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function toggleWatchlist(symbol) {
    const next = watchlist.includes(symbol)
      ? watchlist.filter((s) => s !== symbol)
      : [...watchlist, symbol];
    setWatchlist(next);
    await apiFetch('/watchlists', { method: 'PUT', token, body: { watchlist: next } }).catch(() => {});
  }

  const pendingOrders = orders.filter((o) => ['ACKNOWLEDGED', 'PARTIALLY_FILLED', 'APPROVED'].includes(o.status));

  return (
    <div className="flex flex-col gap-3 p-3 max-w-[1920px] mx-auto">
      {/* Top Account Metrics Ribbon */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-2.5 bg-obsidian-900 border border-slate-800/80 rounded-xl p-3">
        <div className="col-span-2 md:col-span-2 xl:col-span-2 flex items-center justify-between gap-2 pr-2 border-b xl:border-b-0 xl:border-r border-slate-800/80 pb-2 xl:pb-0">
          <div>
            <div className="text-[11px] text-slate-400 font-mono">ACTIVE DEMO ACCOUNT</div>
            <div className="flex items-center gap-2 mt-0.5">
              <select
                value={selectedAccountId}
                onChange={(e) => {
                  setSelectedAccountId(e.target.value);
                  loadAll(e.target.value);
                }}
                className="bg-obsidian-950 border border-slate-800 rounded-lg px-2.5 py-1 text-xs font-mono text-white"
              >
                {accounts.map((a) => (
                  <option key={a.accountId} value={a.accountId}>
                    {a.accountNumber} ({a.leverage}x)
                  </option>
                ))}
              </select>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono">
                {liveMetrics?.status || 'ACTIVE'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleDemoTopup}
              title="Add +$10,000 Demo Funds"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 text-xs font-medium transition"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>+$10k Demo</span>
            </button>
            <button
              onClick={handleDownloadStatement}
              title="Download Demo Statement"
              className="p-1.5 rounded-lg bg-obsidian-950 hover:bg-obsidian-800 text-slate-300 border border-slate-800 transition"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {[
          ['Demo Amount', `$${liveMetrics?.balance || '0.00'}`, 'text-white'],
          ['Equity', `$${liveMetrics?.equity || '0.00'}`, 'text-cyan-300'],
          ['Used Margin', `$${liveMetrics?.usedMargin || '0.00'}`, 'text-amber-300'],
          ['Free Margin', `$${liveMetrics?.freeMargin || '0.00'}`, 'text-emerald-300'],
          ['Margin Level', `${liveMetrics?.marginLevelPct || '0.00'}%`, Number(liveMetrics?.marginLevelPct) < 120 ? 'text-amber-400' : 'text-slate-200'],
          [
            'Open P&L',
            `${Number(liveMetrics?.unrealizedPnl || 0) >= 0 ? '+' : ''}$${liveMetrics?.unrealizedPnl || '0.00'}`,
            Number(liveMetrics?.unrealizedPnl || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400',
          ],
        ].map(([label, val, cls]) => (
          <div key={label} className="flex flex-col justify-center px-2">
            <span className="text-[11px] text-slate-400">{label}</span>
            <span className={`text-sm font-mono font-semibold tabular-nums ${cls}`}>{val}</span>
          </div>
        ))}
      </div>

      {/* Kill Switch Banner if active */}
      {tenant?.riskSettings?.killSwitchActive && (
        <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>
            <strong>KILL SWITCH ACTIVE:</strong> New orders are currently halted ({tenant.riskSettings.killSwitchReason}).
          </span>
        </div>
      )}

      {/* Main 3-Column Trading Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* LEFT: Market Watch */}
        <div className="lg:col-span-3 xl:col-span-3 flex flex-col bg-obsidian-900 border border-slate-800/80 rounded-xl overflow-hidden max-h-[320px] lg:max-h-[760px]">
          <div className="p-3 border-b border-slate-800/80 bg-obsidian-850/70 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white tracking-wide uppercase">Market Watch</span>
              <span className="text-[10px] font-mono text-amber-300">SIMULATED QUOTES</span>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter symbol..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-obsidian-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {['ALL', 'FAV', 'FOREX', 'METALS', 'INDICES', 'CRYPTO_CFD'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setAssetFilter(cat)}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono transition ${
                    assetFilter === cat
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      : 'bg-obsidian-950 text-slate-400 border border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {cat === 'CRYPTO_CFD' ? 'CRYPTO' : cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/50">
            {filteredInstruments.map((inst) => {
              const q = getLiveQuote(inst);
              const isSelected = inst.instrumentId === selectedInstrument?.instrumentId;
              const isFav = watchlist.includes(inst.canonicalSymbol);
              const chg = Number(q?.changePct || 0);
              return (
                <div
                  key={inst.instrumentId}
                  onClick={() => setSelectedInstId(inst.instrumentId)}
                  className={`px-3 py-2.5 cursor-pointer transition flex items-center justify-between gap-2 ${
                    isSelected ? 'bg-cyan-500/10 border-l-2 border-l-cyan-400' : 'hover:bg-obsidian-850'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleWatchlist(inst.canonicalSymbol);
                        }}
                        className="text-slate-500 hover:text-amber-400"
                      >
                        <Star className={`w-3 h-3 ${isFav ? 'fill-amber-400 text-amber-400' : ''}`} />
                      </button>
                      <span className="text-xs font-semibold text-white">{inst.canonicalSymbol}</span>
                      {q?.isStale && (
                        <span className="text-[9px] px-1 rounded bg-rose-500/20 text-rose-300 font-mono">STALE</span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate pl-4.5">
                      Spd: {q?.spread || '-'} • {inst.assetClass}
                    </div>
                  </div>

                  <div className="text-right font-mono tabular-nums">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-rose-400 font-medium">{q?.bid || '-'}</span>
                      <span className="text-emerald-400 font-medium">{q?.ask || '-'}</span>
                    </div>
                    <div className={`text-[10px] ${chg >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {chg >= 0 ? '+' : ''}
                      {q?.changePct || '0.00'}%
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* CENTER: Chart + Positions/Orders/Ledger */}
        <div className="lg:col-span-6 xl:col-span-6 flex flex-col gap-3">
          <CandlestickChart
            instrument={selectedInstrument}
            quote={activeQuote}
            candles={candles}
            timeframe={timeframe}
            onTimeframeChange={setTimeframe}
            openPositions={livePositions}
          />

          {/* Bottom Workspace Tabs */}
          <div className="bg-obsidian-900 border border-slate-800/80 rounded-xl overflow-hidden flex flex-col min-h-[290px]">
            <div className="flex items-center gap-1 px-3 py-2 border-b border-slate-800/80 bg-obsidian-850/70 overflow-x-auto whitespace-nowrap">
              {[
                ['POSITIONS', `Open Positions (${livePositions.length})`],
                ['PENDING', `Pending Orders (${pendingOrders.length})`],
                ['ORDERS', `Order Lifecycle (${orders.length})`],
                ['EXECUTIONS', `Executions (${executions.length})`],
                ['LEDGER', `Double-Entry Ledger (${journals.length})`],
                ['ALERTS', `Alerts (${alerts.length})`],
              ].map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setBottomTab(id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                    bottomTab === id
                      ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-x-auto overflow-y-auto max-h-[260px]">
              {editingPos && bottomTab === 'POSITIONS' && (
                <form
                  onSubmit={handleSaveSlTp}
                  className="p-3 bg-obsidian-950 border-b border-cyan-500/30 flex flex-wrap items-center gap-2 text-xs"
                >
                  <span className="font-mono text-cyan-300 font-semibold">
                    Edit SL/TP ({editingPos.canonicalSymbol}):
                  </span>
                  <input
                    placeholder="Stop Loss"
                    value={editingPos.stopLoss}
                    onChange={(e) => setEditingPos({ ...editingPos, stopLoss: e.target.value })}
                    className="px-2.5 py-1 rounded bg-obsidian-900 border border-slate-700 font-mono text-white w-28"
                  />
                  <input
                    placeholder="Take Profit"
                    value={editingPos.takeProfit}
                    onChange={(e) => setEditingPos({ ...editingPos, takeProfit: e.target.value })}
                    className="px-2.5 py-1 rounded bg-obsidian-900 border border-slate-700 font-mono text-white w-28"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1 rounded bg-cyan-500 text-obsidian-950 font-semibold"
                  >
                    Save SL/TP
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingPos(null)}
                    className="px-2.5 py-1 rounded bg-slate-800 text-slate-300"
                  >
                    Cancel
                  </button>
                </form>
              )}

              {bottomTab === 'POSITIONS' && (
                <table className="w-full text-xs text-left">
                  <thead className="bg-obsidian-950/60 text-slate-400 font-mono text-[11px]">
                    <tr>
                      <th className="px-3 py-2">Symbol</th>
                      <th className="px-3 py-2">Side</th>
                      <th className="px-3 py-2">Volume</th>
                      <th className="px-3 py-2">Entry</th>
                      <th className="px-3 py-2">Mark</th>
                      <th className="px-3 py-2">SL / TP</th>
                      <th className="px-3 py-2">Margin</th>
                      <th className="px-3 py-2">Unrealized P&amp;L</th>
                      <th className="px-3 py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                    {livePositions.length === 0 ? (
                      <tr>
                        <td colSpan="9" className="px-4 py-8 text-center text-slate-500 font-sans">
                          No open demo positions. Use the Order Ticket to place a simulated trade.
                        </td>
                      </tr>
                    ) : (
                      livePositions.map((p) => {
                        const pnl = Number(p.unrealizedPnl || 0);
                        return (
                          <tr key={p.positionId} className="hover:bg-obsidian-850/60">
                            <td className="px-3 py-2 font-semibold text-white">{p.canonicalSymbol}</td>
                            <td className={`px-3 py-2 font-semibold ${p.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {p.side}
                            </td>
                            <td className="px-3 py-2">{p.volume}</td>
                            <td className="px-3 py-2">{p.entryPrice}</td>
                            <td className="px-3 py-2 text-cyan-300">{p.markPrice}</td>
                            <td className="px-3 py-2 text-slate-400">
                              {p.stopLoss || '-'} / {p.takeProfit || '-'}
                            </td>
                            <td className="px-3 py-2">${p.marginUsed}</td>
                            <td className={`px-3 py-2 font-semibold ${pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {pnl >= 0 ? '+' : ''}${p.unrealizedPnl}
                            </td>
                            <td className="px-3 py-2 text-right space-x-1.5 whitespace-nowrap">
                              <button
                                onClick={() =>
                                  setEditingPos({
                                    positionId: p.positionId,
                                    canonicalSymbol: p.canonicalSymbol,
                                    stopLoss: p.stopLoss || '',
                                    takeProfit: p.takeProfit || '',
                                  })
                                }
                                title="Edit SL/TP"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-obsidian-950 hover:bg-obsidian-800 text-cyan-300 border border-slate-700 text-[11px] font-sans"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>SL/TP</span>
                              </button>
                              {Number(p.volume) >= 0.02 && (
                                <button
                                  onClick={() => handleClosePosition(p.positionId, (Number(p.volume) / 2).toFixed(2))}
                                  className="px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[11px] font-sans"
                                >
                                  50%
                                </button>
                              )}
                              <button
                                onClick={() => handleClosePosition(p.positionId)}
                                className="px-2.5 py-1 rounded bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 text-[11px] font-sans font-medium"
                              >
                                Close
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              )}

              {bottomTab === 'PENDING' && (
                <table className="w-full text-xs text-left">
                  <thead className="bg-obsidian-950/60 text-slate-400 font-mono text-[11px]">
                    <tr>
                      <th className="px-3 py-2">Symbol</th>
                      <th className="px-3 py-2">Type</th>
                      <th className="px-3 py-2">Side</th>
                      <th className="px-3 py-2">Vol</th>
                      <th className="px-3 py-2">Trigger Price</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                    {pendingOrders.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="px-4 py-8 text-center text-slate-500 font-sans">
                          No pending limit or stop orders.
                        </td>
                      </tr>
                    ) : (
                      pendingOrders.map((o) => (
                        <tr key={o.orderId}>
                          <td className="px-3 py-2 text-white font-semibold">{o.canonicalSymbol}</td>
                          <td className="px-3 py-2">{o.orderType}</td>
                          <td className={o.side === 'BUY' ? 'px-3 py-2 text-emerald-400' : 'px-3 py-2 text-rose-400'}>{o.side}</td>
                          <td className="px-3 py-2">{o.volume}</td>
                          <td className="px-3 py-2">{o.limitPrice || o.stopPrice}</td>
                          <td className="px-3 py-2 text-amber-300">{o.status}</td>
                          <td className="px-3 py-2 text-right">
                            <button
                              onClick={() => handleCancelOrder(o.orderId)}
                              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-rose-500/20 text-slate-200 border border-slate-700 text-[11px] font-sans"
                            >
                              Cancel
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {bottomTab === 'ORDERS' && (
                <table className="w-full text-xs text-left">
                  <thead className="bg-obsidian-950/60 text-slate-400 font-mono text-[11px]">
                    <tr>
                      <th className="px-3 py-2">Order ID</th>
                      <th className="px-3 py-2">Symbol</th>
                      <th className="px-3 py-2">Side / Type</th>
                      <th className="px-3 py-2">Filled / Total</th>
                      <th className="px-3 py-2">Avg Px</th>
                      <th className="px-3 py-2">State</th>
                      <th className="px-3 py-2">Reason / Adapter</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                    {orders.map((o) => {
                      const isExp = expandedOrderId === o.orderId;
                      return (
                        <React.Fragment key={o.orderId}>
                          <tr
                            onClick={() => setExpandedOrderId(isExp ? null : o.orderId)}
                            className="hover:bg-obsidian-850/60 cursor-pointer"
                          >
                            <td className="px-3 py-2 text-cyan-300 flex items-center gap-1">
                              {isExp ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                              <span>{o.orderId.slice(0, 12)}</span>
                            </td>
                            <td className="px-3 py-2 text-white">{o.canonicalSymbol}</td>
                            <td className="px-3 py-2">
                              <span className={o.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}>{o.side}</span> {o.orderType}
                            </td>
                            <td className="px-3 py-2">{o.filledVolume} / {o.volume}</td>
                            <td className="px-3 py-2">{o.avgFillPrice || '-'}</td>
                            <td className="px-3 py-2">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] ${
                                  o.status === 'FILLED'
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : o.status === 'REJECTED'
                                    ? 'bg-rose-500/15 text-rose-300'
                                    : 'bg-amber-500/15 text-amber-300'
                                }`}
                              >
                                {o.status}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-slate-400 truncate max-w-[200px]">
                              {o.rejectionCode || o.adapterUsed}
                            </td>
                          </tr>
                          {isExp && (
                            <tr className="bg-obsidian-950/80">
                              <td colSpan="7" className="px-4 py-2.5 text-[11px]">
                                <div className="text-slate-400 mb-1">
                                  Correlation ID: <span className="text-cyan-300">{o.correlationId}</span> | Idempotency: <span className="text-slate-300">{o.idempotencyKey}</span>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {(o.stateHistory || []).map((st, idx) => (
                                    <span key={idx} className="px-2 py-0.5 rounded bg-obsidian-800 border border-slate-700 text-slate-200">
                                      {st.to}
                                    </span>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              )}

              {bottomTab === 'EXECUTIONS' && (
                <table className="w-full text-xs text-left">
                  <thead className="bg-obsidian-950/60 text-slate-400 font-mono text-[11px]">
                    <tr>
                      <th className="px-3 py-2">Exec ID</th>
                      <th className="px-3 py-2">Symbol</th>
                      <th className="px-3 py-2">Side</th>
                      <th className="px-3 py-2">Vol</th>
                      <th className="px-3 py-2">Fill Px</th>
                      <th className="px-3 py-2">Comm</th>
                      <th className="px-3 py-2">Realized P&amp;L</th>
                      <th className="px-3 py-2">Adapter</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                    {executions.map((ex) => (
                      <tr key={ex.executionId}>
                        <td className="px-3 py-2 text-cyan-300">{ex.executionId.slice(0, 12)}</td>
                        <td className="px-3 py-2 text-white">{ex.canonicalSymbol}</td>
                        <td className={ex.side === 'BUY' ? 'px-3 py-2 text-emerald-400' : 'px-3 py-2 text-rose-400'}>{ex.side}</td>
                        <td className="px-3 py-2">{ex.fillVolume}</td>
                        <td className="px-3 py-2">{ex.fillPrice}</td>
                        <td className="px-3 py-2 text-slate-300">${ex.commission}</td>
                        <td className={`px-3 py-2 ${Number(ex.realizedPnl) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          ${ex.realizedPnl}
                        </td>
                        <td className="px-3 py-2 text-slate-400">{ex.sourceAdapter}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {bottomTab === 'LEDGER' && (
                <table className="w-full text-xs text-left">
                  <thead className="bg-obsidian-950/60 text-slate-400 font-mono text-[11px]">
                    <tr>
                      <th className="px-3 py-2">Journal ID</th>
                      <th className="px-3 py-2">Type</th>
                      <th className="px-3 py-2">Double-Entry Lines (Dr / Cr)</th>
                      <th className="px-3 py-2">Balance After</th>
                      <th className="px-3 py-2">Posted At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                    {journals.map((j) => (
                      <tr key={j.journalId}>
                        <td className="px-3 py-2 text-cyan-300">{j.journalId.slice(0, 12)}</td>
                        <td className="px-3 py-2 text-amber-300">{j.entryType}</td>
                        <td className="px-3 py-2">
                          <div className="space-y-0.5">
                            {(j.lines || []).map((l, idx) => (
                              <div key={idx} className="text-[11px]">
                                <span className={l.direction === 'DEBIT' ? 'text-rose-300' : 'text-emerald-300'}>
                                  {l.direction}
                                </span>{' '}
                                <span className="text-slate-300">{l.ledgerAccount}</span>: ${l.amount}
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-white font-semibold">${j.balanceAfter}</td>
                        <td className="px-3 py-2 text-slate-400">{new Date(j.postedAt).toLocaleTimeString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {bottomTab === 'ALERTS' && (
                <div className="p-3 space-y-3">
                  <form onSubmit={handleCreateAlert} className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono text-cyan-300 flex items-center gap-1">
                      <Bell className="w-3.5 h-3.5" />
                      <span>{selectedInstrument?.canonicalSymbol}:</span>
                    </span>
                    <select
                      value={alertCond}
                      onChange={(e) => setAlertCond(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-obsidian-950 border border-slate-800 font-mono text-white"
                    >
                      <option value="ABOVE">Crosses ABOVE</option>
                      <option value="BELOW">Crosses BELOW</option>
                    </select>
                    <input
                      required
                      placeholder={activeQuote?.mid || 'Target price'}
                      value={alertPrice}
                      onChange={(e) => setAlertPrice(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-obsidian-950 border border-slate-800 font-mono text-white w-32"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-cyan-500 text-obsidian-950 font-semibold"
                    >
                      Set Alert
                    </button>
                  </form>

                  <div className="divide-y divide-slate-800/60 font-mono text-xs">
                    {alerts.length === 0 ? (
                      <div className="py-4 text-center text-slate-500 font-sans">No price alerts configured.</div>
                    ) : (
                      alerts.map((al) => {
                        const liveQ = quotesMap[al.canonicalId];
                        const mid = liveQ ? Number(liveQ.mid) : null;
                        const target = Number(al.targetPrice);
                        const hit =
                          mid !== null &&
                          ((al.condition === 'ABOVE' && mid >= target) ||
                            (al.condition === 'BELOW' && mid <= target));
                        return (
                          <div key={al.alertId} className="py-2 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="text-white font-semibold">{al.symbol}</span>
                              <span className="text-slate-400">{al.condition}</span>
                              <span className="text-cyan-300">{al.targetPrice}</span>
                              {hit && (
                                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px]">
                                  TRIGGERED
                                </span>
                              )}
                            </div>
                            <button
                              onClick={() => handleDeleteAlert(al.alertId)}
                              className="p-1 text-slate-500 hover:text-rose-400"
                              title="Delete Alert"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT: Order Ticket & AI Copilot Switcher */}
        <div className="lg:col-span-3 xl:col-span-3 flex flex-col gap-3">
          {/* Switcher Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-obsidian-900 border border-slate-800/80">
            <button
              onClick={() => setRightTab('TICKET')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
                rightTab === 'TICKET'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Order Ticket</span>
            </button>
            <button
              onClick={() => setRightTab('COPILOT')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
                rightTab === 'COPILOT'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>AI Copilot</span>
            </button>
          </div>

          {rightTab === 'TICKET' ? (
            <form
              onSubmit={handleSubmitOrder}
              className="bg-obsidian-900 border border-slate-800/80 rounded-xl p-4 flex flex-col gap-3.5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-white">{selectedInstrument?.canonicalSymbol || 'EUR/USD'}</div>
                  <div className="text-[11px] text-slate-400">{selectedInstrument?.displayName}</div>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/30">
                  DEMO EXECUTION
                </span>
              </div>

              {/* Buy / Sell Dual Price Buttons */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSide('SELL')}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    side === 'SELL'
                      ? 'bg-rose-500/20 border-rose-500 text-white shadow-lg shadow-rose-500/10'
                      : 'bg-obsidian-950 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="text-[10px] font-mono uppercase">Sell / Bid</div>
                  <div className="text-base font-mono font-bold tabular-nums text-rose-400">
                    {activeQuote?.bid || '-'}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setSide('BUY')}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    side === 'BUY'
                      ? 'bg-emerald-500/20 border-emerald-500 text-white shadow-lg shadow-emerald-500/10'
                      : 'bg-obsidian-950 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div className="text-[10px] font-mono uppercase">Buy / Ask</div>
                  <div className="text-base font-mono font-bold tabular-nums text-emerald-400">
                    {activeQuote?.ask || '-'}
                  </div>
                </button>
              </div>

              {/* Order Type */}
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Order Type</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {['MARKET', 'LIMIT', 'STOP'].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setOrderType(t)}
                      className={`py-1.5 rounded-lg text-xs font-mono border transition ${
                        orderType === t
                          ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300 font-semibold'
                          : 'bg-obsidian-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Volume */}
              <div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                  <span>Volume (Lots)</span>
                  <span className="font-mono">
                    Step {selectedInstrument?.volumeStep || '0.01'}
                  </span>
                </div>
                <input
                  type="number"
                  step={selectedInstrument?.volumeStep || '0.01'}
                  min={selectedInstrument?.minVolume || '0.01'}
                  value={volume}
                  onChange={(e) => setVolume(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-obsidian-950 border border-slate-800 font-mono text-sm text-white focus:outline-none focus:border-cyan-500"
                />
                <div className="grid grid-cols-4 gap-1.5 mt-1.5">
                  {['0.01', '0.10', '0.50', '1.00'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setVolume(preset)}
                      className="py-1 rounded bg-obsidian-850 hover:bg-obsidian-800 border border-slate-800 text-[11px] font-mono text-slate-300"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {orderType === 'LIMIT' && (
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Limit Price</label>
                  <input
                    type="text"
                    value={limitPrice}
                    onChange={(e) => setLimitPrice(e.target.value)}
                    placeholder={activeQuote?.mid || '1.08400'}
                    className="w-full px-3 py-2 rounded-lg bg-obsidian-950 border border-slate-800 font-mono text-xs text-white"
                  />
                </div>
              )}

              {orderType === 'STOP' && (
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Stop Trigger Price</label>
                  <input
                    type="text"
                    value={stopPrice}
                    onChange={(e) => setStopPrice(e.target.value)}
                    placeholder={activeQuote?.mid || '1.08600'}
                    className="w-full px-3 py-2 rounded-lg bg-obsidian-950 border border-slate-800 font-mono text-xs text-white"
                  />
                </div>
              )}

              {/* SL / TP */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Stop Loss (Opt)</label>
                  <input
                    type="text"
                    value={stopLoss}
                    onChange={(e) => setStopLoss(e.target.value)}
                    placeholder="Price"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-obsidian-950 border border-slate-800 font-mono text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Take Profit (Opt)</label>
                  <input
                    type="text"
                    value={takeProfit}
                    onChange={(e) => setTakeProfit(e.target.value)}
                    placeholder="Price"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-obsidian-950 border border-slate-800 font-mono text-xs text-white"
                  />
                </div>
              </div>

              {/* Margin & Notional Preview */}
              <div className="p-3 rounded-xl bg-obsidian-950 border border-slate-800/80 space-y-1.5 text-xs font-mono">
                <div className="flex justify-between text-slate-400">
                  <span>Notional Value</span>
                  <span className="text-slate-200">${ticketEstimate.notional}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Est. Required Margin</span>
                  <span className="text-cyan-300 font-semibold">${ticketEstimate.margin}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Spread / Source</span>
                  <span className="text-slate-300">{activeQuote?.spread || '-'} • {activeQuote?.sourceType}</span>
                </div>
              </div>

              {ticketFeedback && (
                <div
                  className={`p-3 rounded-xl border text-xs ${
                    ticketFeedback.ok
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                      : 'bg-rose-500/10 border-rose-500/40 text-rose-200'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-mono font-semibold mb-0.5">
                    {ticketFeedback.ok ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-rose-400" />
                    )}
                    <span>{ticketFeedback.title}</span>
                  </div>
                  <div>{ticketFeedback.message}</div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || activeQuote?.isStale}
                className={`w-full py-3 rounded-xl font-semibold text-sm transition flex items-center justify-center gap-2 disabled:opacity-50 ${
                  side === 'BUY'
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-obsidian-950'
                    : 'bg-rose-500 hover:bg-rose-400 text-white'
                }`}
              >
                <TrendingUp className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'Routing via Trade Core...'
                    : `Place Demo ${side} ${orderType}`}
                </span>
              </button>
            </form>
          ) : (
            <div className="h-[620px]">
              <AiCopilotPanel token={token} accountId={selectedAccountId} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
