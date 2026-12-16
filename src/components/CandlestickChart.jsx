import React, { useMemo, useState } from 'react';
import { Activity, BarChart2, TrendingUp } from 'lucide-react';

const TIMEFRAMES = ['1m', '5m', '15m', '1h', '4h', '1D'];

export default function CandlestickChart({
  instrument,
  quote,
  candles = [],
  timeframe,
  onTimeframeChange,
  openPositions = [],
}) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const [chartMode, setChartMode] = useState('CANDLES'); // CANDLES | LINE
  const [showSma, setShowSma] = useState(true);

  const precision = instrument?.pricePrecision ?? 5;
  const visibleBars = useMemo(() => candles.slice(-70), [candles]);

  const { minPrice, maxPrice, smaPoints } = useMemo(() => {
    if (visibleBars.length === 0) {
      return { minPrice: 0, maxPrice: 1, smaPoints: [] };
    }
    let min = Infinity;
    let max = -Infinity;
    for (const b of visibleBars) {
      if (b.low < min) min = b.low;
      if (b.high > max) max = b.high;
    }
    const pad = (max - min) * 0.12 || 0.001;
    min -= pad;
    max += pad;

    const sma = visibleBars.map((_, idx) => {
      const start = Math.max(0, idx - 13);
      const slice = visibleBars.slice(start, idx + 1);
      const avg = slice.reduce((a, c) => a + c.close, 0) / slice.length;
      return avg;
    });

    return { minPrice: min, maxPrice: max, smaPoints: sma };
  }, [visibleBars]);

  const width = 880;
  const height = 340;
  const padLeft = 14;
  const padRight = 76;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const yForPrice = (p) => {
    if (maxPrice === minPrice) return padTop + plotH / 2;
    return padTop + ((maxPrice - p) / (maxPrice - minPrice)) * plotH;
  };

  const xForIdx = (i) => {
    if (visibleBars.length <= 1) return padLeft + plotW / 2;
    return padLeft + (i / (visibleBars.length - 1)) * plotW;
  };

  const barWidth = Math.max(3, Math.min(10, (plotW / Math.max(visibleBars.length, 1)) * 0.65));

  const gridLevels = useMemo(() => {
    const steps = 5;
    const arr = [];
    for (let i = 0; i <= steps; i++) {
      const price = minPrice + ((maxPrice - minPrice) * i) / steps;
      arr.push({ price, y: yForPrice(price) });
    }
    return arr;
  }, [minPrice, maxPrice]);

  const smaPath = useMemo(() => {
    if (!showSma || smaPoints.length < 2) return '';
    return smaPoints
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xForIdx(i).toFixed(1)} ${yForPrice(p).toFixed(1)}`)
      .join(' ');
  }, [showSma, smaPoints, minPrice, maxPrice]);

  const lineAreaPath = useMemo(() => {
    if (visibleBars.length < 2) return { line: '', area: '' };
    const line = visibleBars
      .map((b, i) => `${i === 0 ? 'M' : 'L'} ${xForIdx(i).toFixed(1)} ${yForPrice(b.close).toFixed(1)}`)
      .join(' ');
    const area = `${line} L ${xForIdx(visibleBars.length - 1).toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${xForIdx(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;
    return { line, area };
  }, [visibleBars, minPrice, maxPrice]);

  const hoveredBar = hoverIdx !== null ? visibleBars[hoverIdx] : visibleBars[visibleBars.length - 1];
  const currentMid = quote ? Number(quote.mid) : hoveredBar?.close || 0;
  const currentY = yForPrice(currentMid);

  const symbolPositions = openPositions.filter((p) => p.instrumentId === instrument?.instrumentId);

  return (
    <div className="flex flex-col bg-obsidian-900 border border-slate-800/80 rounded-xl overflow-hidden">
      {/* Chart Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-800/80 bg-obsidian-850/70">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-white tracking-tight">
              {instrument?.canonicalSymbol || 'EUR/USD'}
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
              {instrument?.assetClass || 'FOREX'}
            </span>
            <span
              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                quote?.isStale
                  ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                  : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
              }`}
            >
              {quote?.isStale ? 'FEED STALE (BLOCKED)' : 'SIMULATED CHART • DEMO'}
            </span>
          </div>

          {hoveredBar && (
            <div className="hidden xl:flex items-center gap-3 text-xs font-mono tabular-nums text-slate-400">
              <span>O <strong className="text-slate-200">{hoveredBar.open.toFixed(precision)}</strong></span>
              <span>H <strong className="text-emerald-400">{hoveredBar.high.toFixed(precision)}</strong></span>
              <span>L <strong className="text-rose-400">{hoveredBar.low.toFixed(precision)}</strong></span>
              <span>C <strong className="text-slate-200">{hoveredBar.close.toFixed(precision)}</strong></span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-obsidian-950 rounded-lg p-0.5 border border-slate-800">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                onClick={() => onTimeframeChange(tf)}
                className={`px-2 py-1 text-xs font-mono rounded-md transition ${
                  timeframe === tf
                    ? 'bg-cyan-500/20 text-cyan-300 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          <button
            onClick={() => setChartMode(chartMode === 'CANDLES' ? 'LINE' : 'CANDLES')}
            className="flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-slate-800 bg-obsidian-950 text-slate-300 hover:border-cyan-500/40"
            title="Toggle Chart Type"
          >
            {chartMode === 'CANDLES' ? <BarChart2 className="w-3.5 h-3.5 text-cyan-400" /> : <Activity className="w-3.5 h-3.5 text-cyan-400" />}
            <span>{chartMode === 'CANDLES' ? 'Candles' : 'Area'}</span>
          </button>

          <button
            onClick={() => setShowSma(!showSma)}
            className={`flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border transition ${
              showSma
                ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                : 'border-slate-800 bg-obsidian-950 text-slate-400'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>SMA(14)</span>
          </button>
        </div>
      </div>

      {/* SVG Interactive Chart */}
      <div className="relative w-full h-[230px] sm:h-[320px] select-none bg-[#090d14]">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          className="w-full h-full"
          onMouseLeave={() => setHoverIdx(null)}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = ((e.clientX - rect.left) / rect.width) * width;
            const idx = Math.round(((relX - padLeft) / plotW) * (visibleBars.length - 1));
            if (idx >= 0 && idx < visibleBars.length) {
              setHoverIdx(idx);
            }
          }}
        >
          <defs>
            <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Price Grid */}
          {gridLevels.map((g, i) => (
            <g key={i}>
              <line
                x1={padLeft}
                y1={g.y}
                x2={width - padRight}
                y2={g.y}
                stroke="#1e293b"
                strokeDasharray="3 3"
                strokeWidth="0.7"
              />
              <text
                x={width - padRight + 6}
                y={g.y + 3}
                fill="#64748b"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {g.price.toFixed(precision)}
              </text>
            </g>
          ))}

          {/* Chart Body */}
          {chartMode === 'LINE' ? (
            <>
              <path d={lineAreaPath.area} fill="url(#areaGrad)" />
              <path d={lineAreaPath.line} fill="none" stroke="#22d3ee" strokeWidth="1.8" />
            </>
          ) : (
            visibleBars.map((b, i) => {
              const cx = xForIdx(i);
              const isBull = b.close >= b.open;
              const color = isBull ? '#10b981' : '#f43f5e';
              const yOpen = yForPrice(b.open);
              const yClose = yForPrice(b.close);
              const yHigh = yForPrice(b.high);
              const yLow = yForPrice(b.low);
              const top = Math.min(yOpen, yClose);
              const bodyH = Math.max(1.5, Math.abs(yClose - yOpen));
              return (
                <g key={b.time}>
                  <line x1={cx} y1={yHigh} x2={cx} y2={yLow} stroke={color} strokeWidth="1.1" />
                  <rect
                    x={cx - barWidth / 2}
                    y={top}
                    width={barWidth}
                    height={bodyH}
                    fill={color}
                    rx="0.8"
                  />
                </g>
              );
            })
          )}

          {/* SMA 14 Overlay */}
          {showSma && smaPath && (
            <path d={smaPath} fill="none" stroke="#f59e0b" strokeWidth="1.4" strokeOpacity="0.85" />
          )}

          {/* Open Position Entry / SL / TP Lines */}
          {symbolPositions.map((pos) => {
            const entryY = yForPrice(Number(pos.entryPrice));
            return (
              <g key={pos.positionId}>
                {entryY >= padTop && entryY <= padTop + plotH && (
                  <>
                    <line
                      x1={padLeft}
                      y1={entryY}
                      x2={width - padRight}
                      y2={entryY}
                      stroke={pos.side === 'BUY' ? '#10b981' : '#f43f5e'}
                      strokeDasharray="5 3"
                      strokeWidth="1"
                    />
                    <rect x={padLeft + 4} y={entryY - 9} width="128" height="16" rx="3" fill="#0f172a" stroke="#334155" strokeWidth="0.6" />
                    <text x={padLeft + 8} y={entryY + 2} fill="#e2e8f0" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                      {pos.side} {pos.volume} @ {pos.entryPrice}
                    </text>
                  </>
                )}
              </g>
            );
          })}

          {/* Live Market Price Line */}
          {currentMid > 0 && currentY >= padTop && currentY <= padTop + plotH && (
            <g>
              <line
                x1={padLeft}
                y1={currentY}
                x2={width - padRight}
                y2={currentY}
                stroke="#22d3ee"
                strokeDasharray="2 2"
                strokeWidth="1"
              />
              <rect
                x={width - padRight + 2}
                y={currentY - 9}
                width={padRight - 6}
                height="18"
                rx="3"
                fill="#0891b2"
              />
              <text
                x={width - padRight + 7}
                y={currentY + 3.5}
                fill="#ffffff"
                fontSize="10"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                {currentMid.toFixed(precision)}
              </text>
            </g>
          )}

          {/* Hover Crosshair */}
          {hoverIdx !== null && visibleBars[hoverIdx] && (
            <line
              x1={xForIdx(hoverIdx)}
              y1={padTop}
              x2={xForIdx(hoverIdx)}
              y2={padTop + plotH}
              stroke="#475569"
              strokeDasharray="2 2"
              strokeWidth="0.9"
            />
          )}
        </svg>

        {/* Subtle Watermark */}
        <div className="pointer-events-none absolute bottom-3 left-4 text-[11px] font-mono text-slate-600/80">
          TrAIde.Online • Simulated Market Data • Demo Only
        </div>
      </div>
    </div>
  );
}
