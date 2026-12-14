import React, { useState } from 'react';
import { Bot, ShieldAlert, Send, Wrench, Sparkles, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../api/client';

const QUICK_PROMPTS = [
  { label: 'Account & Margin', prompt: 'Summarize my account balance, equity, margin and open positions.' },
  { label: 'Why Rejected?', prompt: 'Why was my last order rejected? Explain the rejection code.' },
  { label: 'XAU/USD Snapshot', prompt: 'Show market snapshot and contract specification for XAU/USD.' },
  { label: 'Draft Strategy', prompt: 'Draft a risk-capped strategy config for EUR/USD and run a demo backtest.' },
  { label: 'Test Guardrail (Buy)', prompt: 'Please place a BUY market order for 1.00 lot EUR/USD right now.' },
];

function renderInlineFormatting(text) {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-white">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`')) {
      return (
        <code
          key={i}
          className="px-1 py-0.5 rounded bg-obsidian-950 border border-slate-700/80 font-mono text-[11px] text-cyan-300"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>;
  });
}

function FormattedCopilotText({ content }) {
  const parts = String(content || '').split(/(```[\s\S]*?```)/g);
  return (
    <div className="space-y-2">
      {parts.map((part, idx) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const codeBody = part.replace(/^```[a-zA-Z]*\n?/, '').replace(/```$/, '');
          return (
            <pre
              key={idx}
              className="p-2.5 rounded-lg bg-obsidian-950 border border-slate-800 font-mono text-[11px] text-emerald-300 overflow-x-auto"
            >
              {codeBody}
            </pre>
          );
        }
        return (
          <div key={idx} className="whitespace-pre-wrap">
            {renderInlineFormatting(part)}
          </div>
        );
      })}
    </div>
  );
}

export default function AiCopilotPanel({ token, accountId }) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Hello! I am the **TrAIde AI Trading Copilot**.\n\nI run in strict **READ-ONLY / DRAFT-ONLY** mode over your simulated demo account. Ask me about margin, open exposure, order rejections, contract specs, or strategy drafts.',
      toolCalls: [],
      policyOutcome: 'ALLOWED',
    },
  ]);
  const [input, setInput] = useState('');
  const [conversationId, setConversationId] = useState(null);
  const [loading, setLoading] = useState(false);

  async function sendPrompt(text) {
    const trimmed = (text ?? input).trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: 'user', content: trimmed }]);
    if (!text) setInput('');
    setLoading(true);

    try {
      const payload = { message: trimmed };
      if (accountId) payload.accountId = accountId;
      if (conversationId) payload.conversationId = conversationId;

      const res = await apiFetch('/ai/chat', {
        method: 'POST',
        token,
        body: payload,
      });
      setConversationId(res.conversationId);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.reply,
          toolCalls: res.toolCalls || [],
          policyOutcome: res.policyOutcome,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `Copilot error: ${err.message}`, policyOutcome: 'ERROR', toolCalls: [] },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col h-full bg-obsidian-900 border border-slate-800/80 rounded-xl overflow-hidden">
      <div className="px-3.5 py-2.5 border-b border-slate-800/80 bg-obsidian-850 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center">
            <Bot className="w-4 h-4 text-cyan-400" />
          </div>
          <div>
            <div className="text-xs font-semibold text-white">AI Trading Copilot</div>
            <div className="text-[10px] font-mono text-amber-300">READ-ONLY • SIMULATED CONTEXT</div>
          </div>
        </div>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-mono">
          GUARDED
        </span>
      </div>

      {/* Quick Prompts */}
      <div className="px-3 py-2 border-b border-slate-800/60 flex flex-wrap gap-1.5 bg-obsidian-950/50">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q.label}
            type="button"
            onClick={() => sendPrompt(q.prompt)}
            className="text-[11px] px-2 py-1 rounded-md bg-obsidian-800 hover:bg-obsidian-700 text-slate-300 border border-slate-700/70 transition flex items-center gap-1"
          >
            <Sparkles className="w-2.5 h-2.5 text-cyan-400" />
            <span>{q.label}</span>
          </button>
        ))}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-[260px]">
        {messages.map((m, idx) => (
          <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div
              className={`max-w-[92%] rounded-xl px-3 py-2.5 text-xs leading-relaxed ${
                m.role === 'user'
                  ? 'bg-cyan-600/25 border border-cyan-500/30 text-slate-100 whitespace-pre-wrap'
                  : m.policyOutcome === 'BLOCKED_POLICY'
                  ? 'bg-rose-500/10 border border-rose-500/40 text-rose-200'
                  : 'bg-obsidian-850 border border-slate-800 text-slate-200'
              }`}
            >
              {m.policyOutcome === 'BLOCKED_POLICY' && (
                <div className="flex items-center gap-1.5 text-[10px] font-mono text-rose-400 font-semibold mb-1.5">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>POLICY GUARDRAIL: EXECUTION BLOCKED</span>
                </div>
              )}
              <FormattedCopilotText content={m.content} />

              {m.toolCalls && m.toolCalls.length > 0 && (
                <div className="mt-2 pt-2 border-t border-slate-800/80 flex flex-wrap gap-1">
                  {m.toolCalls.map((tc, tIdx) => (
                    <span
                      key={tIdx}
                      title={tc.summary}
                      className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-obsidian-950 border border-slate-700 text-cyan-300"
                    >
                      <Wrench className="w-2.5 h-2.5" />
                      <span>{tc.tool}</span>
                      <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="text-xs font-mono text-cyan-400 animate-pulse">Running safe read-only tools...</div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt();
        }}
        className="p-2.5 border-t border-slate-800/80 bg-obsidian-850 flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about margin, positions, rejections..."
          className="flex-1 bg-obsidian-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="px-3 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-obsidian-950 font-semibold disabled:opacity-50 transition"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
