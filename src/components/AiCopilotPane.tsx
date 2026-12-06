import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Brain,
  Check,
  ChevronDown,
  ChevronRight,
  FileCode2,
  ListChecks,
  Loader2,
  RotateCcw,
  Send,
  Trash2,
} from 'lucide-react';
import { AiFileChange, ChatMessage, StudioSettings } from '../types';

interface AiCopilotPaneProps {
  messages: ChatMessage[];
  loading: boolean;
  autoQueue: boolean;
  queueProgress: { current: number; total: number; filePath: string } | null;
  canRollback: boolean;
  settings: StudioSettings;
  onToggleAutoQueue: (next: boolean) => void;
  onSendPrompt: (prompt: string) => void;
  onApplyFiles: (messageId: string, files: AiFileChange[]) => void;
  onRollbackLastBatch: () => void;
  onSelectFile: (path: string) => void;
  onClearChat: () => void;
}

const QUICK_CHIPS = [
  { label: 'Fix Errors', prompt: 'ช่วยตรวจสอบและแก้ไข error ในโปรเจกต์ปัจจุบันทั้งหมด พร้อมอธิบายสาเหตุ' },
  { label: 'Add Feature', prompt: 'Add a useful interactive feature to this project with clean Thai/English UI support' },
  { label: 'Beautify UI', prompt: 'ปรับปรุงดีไซน์ UI ให้สวย คมชัด อ่านง่าย และรองรับมือถือมากขึ้น' },
  { label: 'Explain Code', prompt: 'อธิบายโครงสร้างและการทำงานของไฟล์ที่เปิดอยู่ตอนนี้แบบละเอียด' },
];

export const AiCopilotPane: React.FC<AiCopilotPaneProps> = ({
  messages,
  loading,
  autoQueue,
  queueProgress,
  canRollback,
  settings,
  onToggleAutoQueue,
  onSendPrompt,
  onApplyFiles,
  onRollbackLastBatch,
  onSelectFile,
  onClearChat,
}) => {
  const [input, setInput] = useState('');
  const [expandedThinking, setExpandedThinking] = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, queueProgress]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    onSendPrompt(input.trim());
    setInput('');
  };

  const toggleThinking = (id: string) => {
    setExpandedThinking((prev) => ({ ...prev, [id]: !(prev[id] ?? true) }));
  };

  return (
    <aside className="w-80 xl:w-96 bg-[#0D121D] border-l border-slate-800/90 flex flex-col shrink-0">
      {/* Header */}
      <div className="h-10 px-3 border-b border-slate-800/80 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
          <Bot className="w-3.5 h-3.5 text-blue-400" />
          <span>AI Copilot</span>
          <span className="text-[11px] font-normal text-slate-500">
            · {settings.aiEngine === 'colab' ? 'Colab' : 'Gemini'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoQueue}
              onChange={(e) => onToggleAutoQueue(e.target.checked)}
              className="w-3.5 h-3.5 accent-blue-500 rounded"
            />
            <span>Auto-Queue</span>
          </label>

          {canRollback && (
            <button
              type="button"
              onClick={onRollbackLastBatch}
              title="Rollback last applied AI batch"
              className="p-1 rounded hover:bg-slate-800 text-amber-400 hover:text-amber-300 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onClearChat}
            title="Clear Chat History"
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Chips */}
      <div className="px-3 py-2 border-b border-slate-800/60 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
        {QUICK_CHIPS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            disabled={loading}
            onClick={() => onSendPrompt(chip.prompt)}
            className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Sequential Multi-File Auto-Queue Progress Banner */}
      {queueProgress && (
        <div className="px-3 py-2 bg-blue-950/40 border-b border-blue-500/30 flex items-center justify-between gap-2 text-xs text-blue-200 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400 shrink-0" />
            <span className="truncate font-mono text-[11px]">
              Applying {queueProgress.filePath}
            </span>
          </div>
          <span className="font-mono text-[11px] tabular-nums shrink-0 text-blue-300">
            {queueProgress.current}/{queueProgress.total}
          </span>
        </div>
      )}

      {/* Messages Feed */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3.5">
        {messages.length === 0 ? (
          <div className="py-10 px-3 text-center space-y-2.5">
            <div className="w-9 h-9 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto">
              <Brain className="w-4 h-4 text-blue-400" />
            </div>
            <div className="text-xs font-semibold text-slate-200">
              AI Copilot Ready (Thai & English)
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              สั่งสร้างฟีเจอร์ แก้บั๊ก ปรับ UI หรือเขียน Google Apps Script ได้เลย ระบบจะสร้าง Thinking Plan และอัปเดตไฟล์ทีละไฟล์อย่างปลอดภัยผ่าน Auto-Queue
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[90%] rounded-lg bg-blue-600/20 border border-blue-500/30 px-3 py-2 text-xs text-slate-100 whitespace-pre-wrap leading-relaxed">
                    {msg.content}
                  </div>
                </div>
              );
            }

            const hasThinking =
              (msg.thinkingSteps && msg.thinkingSteps.length > 0) ||
              (msg.executionPlan && msg.executionPlan.length > 0);
            const isThinkingOpen = expandedThinking[msg.id] ?? true;

            return (
              <div key={msg.id} className="space-y-2">
                {/* Collapsible AI Thinking & Execution Plan Card */}
                {hasThinking && (
                  <div className="rounded-lg bg-[#0A0F1A] border border-slate-800 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleThinking(msg.id)}
                      className="w-full px-3 py-2 flex items-center justify-between text-xs font-medium text-slate-300 hover:bg-slate-900/70 transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <Brain className="w-3.5 h-3.5 text-sky-400" />
                        <span>AI Thinking & Execution Plan</span>
                      </span>
                      {isThinkingOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                      )}
                    </button>

                    {isThinkingOpen && (
                      <div className="px-3 pb-3 pt-1 border-t border-slate-800/70 space-y-2.5 text-[11.5px]">
                        {msg.thinkingSteps && msg.thinkingSteps.length > 0 && (
                          <div className="space-y-1">
                            <div className="text-[11px] font-medium text-slate-400">
                              Thinking Steps
                            </div>
                            <ol className="space-y-1 text-slate-300 leading-relaxed">
                              {msg.thinkingSteps.map((step, i) => (
                                <li key={i} className="flex gap-2">
                                  <span className="font-mono text-slate-500 tabular-nums shrink-0">
                                    {i + 1}.
                                  </span>
                                  <span>{step}</span>
                                </li>
                              ))}
                            </ol>
                          </div>
                        )}

                        {msg.executionPlan && msg.executionPlan.length > 0 && (
                          <div className="space-y-1 pt-1.5 border-t border-slate-800/60">
                            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                              <ListChecks className="w-3 h-3 text-emerald-400" />
                              <span>Execution Plan</span>
                            </div>
                            <ul className="space-y-1 text-slate-300 leading-relaxed">
                              {msg.executionPlan.map((planItem, i) => (
                                <li key={i} className="flex gap-2">
                                  <span className="text-emerald-400 shrink-0">-</span>
                                  <span>{planItem}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Assistant Reply Body */}
                <div
                  className={`rounded-lg px-3 py-2.5 text-xs leading-relaxed whitespace-pre-wrap border ${
                    msg.error
                      ? 'bg-red-950/30 border-red-800/60 text-red-200'
                      : 'bg-[#111726] border-slate-800/90 text-slate-200'
                  }`}
                >
                  {msg.error || msg.content}
                </div>

                {/* Multi-File Changes + Apply to Editor */}
                {msg.files && msg.files.length > 0 && (
                  <div className="rounded-lg bg-[#0A0F1A] border border-slate-800 overflow-hidden">
                    <div className="px-3 py-2 border-b border-slate-800/80 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-slate-300 tabular-nums">
                        Proposed Changes ({msg.files.length} file{msg.files.length > 1 ? 's' : ''})
                      </span>
                      <button
                        type="button"
                        disabled={Boolean(queueProgress)}
                        onClick={() => onApplyFiles(msg.id, msg.files || [])}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          msg.applied
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25'
                            : 'bg-blue-600 hover:bg-blue-500 text-white'
                        }`}
                      >
                        <Check className="w-3 h-3" />
                        <span>{msg.applied ? 'Re-Apply to Editor' : 'Apply to Editor'}</span>
                      </button>
                    </div>
                    <div className="divide-y divide-slate-800/60">
                      {msg.files.map((f) => (
                        <button
                          key={f.path}
                          type="button"
                          onClick={() => onSelectFile(f.path)}
                          className="w-full text-left px-3 py-2 hover:bg-slate-900/70 transition-colors flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[11.5px] font-mono text-slate-200 truncate">
                              <FileCode2 className="w-3 h-3 text-blue-400 shrink-0" />
                              <span className="truncate">{f.path}</span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                              {f.summary}
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-mono uppercase shrink-0 ${
                              f.action === 'delete'
                                ? 'text-red-400'
                                : f.action === 'create'
                                  ? 'text-emerald-400'
                                  : 'text-blue-400'
                            }`}
                          >
                            {f.action}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}

        {loading && (
          <div className="rounded-lg bg-[#111726] border border-slate-800 p-3 flex items-center gap-2.5 text-xs text-slate-300">
            <Loader2 className="w-4 h-4 animate-spin text-blue-400 shrink-0" />
            <span>Thinking & planning changes...</span>
          </div>
        )}
      </div>

      {/* Chat Prompt Composer */}
      <form onSubmit={handleSubmit} className="p-3 border-t border-slate-800/80 bg-[#0B0F17] shrink-0">
        <div className="relative">
          <textarea
            rows={3}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            placeholder="พิมพ์คำสั่งภาษาไทยหรือ English... (Enter to send, Shift+Enter newline)"
            className="w-full pl-3 pr-10 py-2.5 text-xs bg-[#111726] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 resize-none leading-relaxed"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            title="Send Prompt"
            className="absolute right-2 bottom-2.5 p-1.5 rounded-md bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-40 transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>
    </aside>
  );
};
