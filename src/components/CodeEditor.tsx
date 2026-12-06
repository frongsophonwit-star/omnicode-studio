import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  FileImage,
  Loader2,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { ProjectFile, StudioSettings } from '../types';
import { computeLineDiff } from '../utils/diffUtils';

interface CodeEditorProps {
  file: ProjectFile | null;
  settings: StudioSettings;
  lastSavedAt: string | null;
  onChangeContent: (path: string, newContent: string) => void;
}

interface SelectionEditState {
  start: number;
  end: number;
  selectedText: string;
  instruction: string;
  loading: boolean;
  editedCode: string | null;
  explanation: string;
  error: string | null;
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  file,
  settings,
  lastSavedAt,
  onChangeContent,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 });
  const [ghostSuggestion, setGhostSuggestion] = useState<string | null>(null);
  const [ghostInsertOffset, setGhostInsertOffset] = useState<number>(0);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);

  const [selectionEdit, setSelectionEdit] = useState<SelectionEditState | null>(null);

  const lines = useMemo(() => {
    if (!file || file.isBinary) return [];
    return file.content.split('\n');
  }, [file]);

  const diffLines = useMemo(() => {
    if (!selectionEdit || selectionEdit.editedCode === null) return [];
    return computeLineDiff(selectionEdit.selectedText, selectionEdit.editedCode);
  }, [selectionEdit]);

  const syncScroll = () => {
    if (textareaRef.current && gutterRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  const updateCursorTelemetry = () => {
    const el = textareaRef.current;
    if (!el || !file) return;
    const pos = el.selectionStart || 0;
    const before = file.content.slice(0, pos);
    const split = before.split('\n');
    setCursorPos({ line: split.length, col: split[split.length - 1].length + 1 });
  };

  const triggerInlineSuggest = async () => {
    if (!file || file.isBinary || !textareaRef.current || suggestLoading) return;
    const el = textareaRef.current;
    const offset = el.selectionStart || 0;
    const prefix = file.content.slice(0, offset);
    const suffix = file.content.slice(offset);

    setSuggestLoading(true);
    setSuggestError(null);
    setGhostSuggestion(null);

    try {
      const res = await fetch('/api/ai/inline-suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filePath: file.path,
          prefix,
          suffix,
          colabEndpoint: settings.colabEndpoint,
          useColab: settings.aiEngine === 'colab',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Inline suggest failed');
      }
      if (data.suggestion) {
        setGhostSuggestion(data.suggestion);
        setGhostInsertOffset(offset);
      }
    } catch (err) {
      setSuggestError(err instanceof Error ? err.message : 'Inline suggest failed');
    } finally {
      setSuggestLoading(false);
    }
  };

  const acceptGhostSuggestion = () => {
    if (!file || ghostSuggestion === null) return;
    const nextContent =
      file.content.slice(0, ghostInsertOffset) +
      ghostSuggestion +
      file.content.slice(ghostInsertOffset);
    onChangeContent(file.path, nextContent);
    const newCaret = ghostInsertOffset + ghostSuggestion.length;
    setGhostSuggestion(null);
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(newCaret, newCaret);
        updateCursorTelemetry();
      }
    });
  };

  const openSelectionEdit = () => {
    if (!file || file.isBinary || !textareaRef.current) return;
    const el = textareaRef.current;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start === end) {
      setSuggestError('Select code lines in the editor first to run Selection Inline Edit.');
      setTimeout(() => setSuggestError(null), 3500);
      return;
    }
    setSelectionEdit({
      start,
      end,
      selectedText: file.content.slice(start, end),
      instruction: '',
      loading: false,
      editedCode: null,
      explanation: '',
      error: null,
    });
  };

  const runSelectionInlineEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !selectionEdit || !selectionEdit.instruction.trim()) return;
    setSelectionEdit((prev) => (prev ? { ...prev, loading: true, error: null } : null));

    try {
      const res = await fetch('/api/ai/inline-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filePath: file.path,
          fullContent: file.content,
          selectedCode: selectionEdit.selectedText,
          instruction: selectionEdit.instruction.trim(),
          colabEndpoint: settings.colabEndpoint,
          useColab: settings.aiEngine === 'colab',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Selection inline edit failed');
      }
      setSelectionEdit((prev) =>
        prev
          ? {
              ...prev,
              loading: false,
              editedCode: data.editedCode,
              explanation: data.explanation || '',
            }
          : null
      );
    } catch (err) {
      setSelectionEdit((prev) =>
        prev
          ? {
              ...prev,
              loading: false,
              error: err instanceof Error ? err.message : 'Inline edit failed',
            }
          : null
      );
    }
  };

  const acceptSelectionDiff = () => {
    if (!file || !selectionEdit || selectionEdit.editedCode === null) return;
    const updated =
      file.content.slice(0, selectionEdit.start) +
      selectionEdit.editedCode +
      file.content.slice(selectionEdit.end);
    onChangeContent(file.path, updated);
    setSelectionEdit(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!file) return;

    // Alt + \ triggers Inline Copilot Suggest
    if (e.altKey && (e.key === '\\' || e.code === 'Backslash')) {
      e.preventDefault();
      triggerInlineSuggest();
      return;
    }

    // Tab accepts ghost suggestion or inserts 2 spaces
    if (e.key === 'Tab') {
      e.preventDefault();
      if (ghostSuggestion !== null) {
        acceptGhostSuggestion();
        return;
      }
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = `${file.content.slice(0, start)}  ${file.content.slice(end)}`;
      onChangeContent(file.path, next);
      requestAnimationFrame(() => {
        el.setSelectionRange(start + 2, start + 2);
      });
      return;
    }

    // Esc dismisses ghost suggestion
    if (e.key === 'Escape' && ghostSuggestion !== null) {
      e.preventDefault();
      setGhostSuggestion(null);
    }
  };

  if (!file) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#0B0F17] text-sm text-slate-500">
        Select or create a file from the Explorer to start editing.
      </div>
    );
  }

  // Binary / image file viewer (preserved intact for ZIP export & deploy)
  if (file.isBinary) {
    const isImage = (file.mimeType || '').startsWith('image/');
    const dataUri = `data:${file.mimeType || 'application/octet-stream'};base64,${file.content}`;
    const sizeKb = Math.max(1, Math.round((file.content.length * 3) / 4 / 1024));

    return (
      <div className="flex-1 flex flex-col bg-[#0B0F17] overflow-hidden">
        <div className="h-9 px-4 border-b border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
          <span className="font-mono text-slate-200">{file.path}</span>
          <span className="tabular-nums">
            Binary Asset · {file.mimeType || 'application/octet-stream'} · {sizeKb} KB
          </span>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-8 gap-4">
          {isImage ? (
            <div className="max-w-lg max-h-[65vh] p-4 rounded-xl border border-slate-800 bg-slate-900/60 flex items-center justify-center">
              <img
                src={dataUri}
                alt={file.path}
                className="max-w-full max-h-[55vh] object-contain rounded"
              />
            </div>
          ) : (
            <div className="p-6 rounded-xl border border-slate-800 bg-slate-900/60 flex flex-col items-center gap-2 text-slate-300">
              <FileImage className="w-8 h-8 text-slate-400" />
              <span className="text-sm font-medium">{file.path}</span>
            </div>
          )}
          <p className="text-xs text-slate-400 text-center max-w-md">
            Binary files are preserved automatically for .ZIP export and GitHub / Cloudflare Pages deployment.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-[#0B0F17] overflow-hidden relative">
      {/* Editor Sub-Toolbar */}
      <div className="h-9 px-3 border-b border-slate-800/80 bg-[#0D121D] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0 text-xs">
          <span className="font-mono text-slate-200 truncate">{file.path}</span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="text-slate-500 whitespace-nowrap tabular-nums">
            Ln {cursorPos.line}, Col {cursorPos.col}
          </span>
          {lastSavedAt && (
            <>
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="text-emerald-400/90 hidden sm:inline whitespace-nowrap">
                Auto-saved
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={triggerInlineSuggest}
            disabled={suggestLoading}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium text-slate-300 hover:text-white bg-slate-800/70 hover:bg-slate-800 border border-slate-700/70 transition-colors whitespace-nowrap disabled:opacity-50"
            title="Shortcut: Alt + \\"
          >
            {suggestLoading ? (
              <Loader2 className="w-3 h-3 animate-spin text-blue-400" />
            ) : (
              <Sparkles className="w-3 h-3 text-blue-400" />
            )}
            <span>Inline Suggest</span>
            <kbd className="text-[10px] font-mono text-slate-400 hidden md:inline">Alt+\</kbd>
          </button>

          <button
            type="button"
            onClick={openSelectionEdit}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium text-slate-300 hover:text-white bg-slate-800/70 hover:bg-slate-800 border border-slate-700/70 transition-colors whitespace-nowrap"
          >
            <Wand2 className="w-3 h-3 text-amber-400" />
            <span>Inline Edit Selection</span>
          </button>
        </div>
      </div>

      {/* Inline Copilot Suggest Banner */}
      {ghostSuggestion !== null && (
        <div className="px-4 py-2.5 bg-[#101829] border-b border-blue-500/40 flex flex-col gap-2 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-blue-300 font-medium">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Inline Suggestion Ready</span>
              <span className="text-slate-400 font-normal">
                Press Tab to accept · Esc to dismiss
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={acceptGhostSuggestion}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium bg-blue-600 hover:bg-blue-500 text-white"
              >
                <Check className="w-3 h-3" />
                <span>Accept (Tab)</span>
              </button>
              <button
                type="button"
                onClick={() => setGhostSuggestion(null)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] text-slate-400 hover:text-slate-200 hover:bg-slate-800"
              >
                <X className="w-3 h-3" />
                <span>Dismiss</span>
              </button>
            </div>
          </div>
          <pre className="p-2.5 rounded-md bg-[#090D14] border border-slate-800 text-xs font-mono text-emerald-300/95 overflow-x-auto max-h-36 whitespace-pre">
            {ghostSuggestion}
          </pre>
        </div>
      )}

      {/* Suggest Error Toast */}
      {suggestError && (
        <div className="px-4 py-2 bg-red-950/50 border-b border-red-800/60 flex items-center justify-between text-xs text-red-300 shrink-0">
          <span>{suggestError}</span>
          <button
            type="button"
            onClick={() => setSuggestError(null)}
            className="text-red-400 hover:text-red-200"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Selection Inline Edit + Before/After Diff Drawer */}
      {selectionEdit && (
        <div className="border-b border-amber-500/40 bg-[#111726] p-3.5 space-y-3 shrink-0 max-h-[52%] overflow-y-auto">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <Wand2 className="w-3.5 h-3.5" />
              <span>Selection Inline Edit (Before / After Diff)</span>
            </div>
            <button
              type="button"
              onClick={() => setSelectionEdit(null)}
              className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <form onSubmit={runSelectionInlineEdit} className="flex items-center gap-2">
            <input
              type="text"
              autoFocus
              value={selectionEdit.instruction}
              onChange={(e) =>
                setSelectionEdit((prev) => (prev ? { ...prev, instruction: e.target.value } : null))
              }
              placeholder="พิมพ์คำสั่งแก้ไขโค้ดที่เลือก (เช่น เพิ่ม validation, แปลเป็นไทย, refactor ให้สะอาด)..."
              className="flex-1 px-3 py-1.5 text-xs bg-[#0B0F17] border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/70"
            />
            <button
              type="submit"
              disabled={selectionEdit.loading || !selectionEdit.instruction.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-amber-600 hover:bg-amber-500 text-white disabled:opacity-50 whitespace-nowrap"
            >
              {selectionEdit.loading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>Generate Diff</span>
            </button>
          </form>

          {selectionEdit.error && (
            <p className="text-xs text-red-400">{selectionEdit.error}</p>
          )}

          {selectionEdit.editedCode !== null && (
            <div className="space-y-2">
              {selectionEdit.explanation && (
                <p className="text-xs text-slate-300">{selectionEdit.explanation}</p>
              )}
              <div className="rounded-md border border-slate-800 bg-[#090D14] overflow-x-auto max-h-56 overflow-y-auto font-mono text-[12px] leading-5">
                {diffLines.map((line, idx) => (
                  <div
                    key={idx}
                    className={`px-3 py-0.5 flex gap-3 whitespace-pre ${
                      line.type === 'removed'
                        ? 'bg-red-500/15 text-red-300'
                        : line.type === 'added'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'text-slate-400'
                    }`}
                  >
                    <span className="w-4 shrink-0 select-none opacity-70">
                      {line.type === 'removed' ? '-' : line.type === 'added' ? '+' : ' '}
                    </span>
                    <span>{line.text}</span>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectionEdit(null)}
                  className="px-3 py-1.5 rounded-md text-xs text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={acceptSelectionDiff}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Accept Changes</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Editor Surface with Synced Line Numbers */}
      <div className="flex-1 flex overflow-hidden relative">
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-12 py-3 pr-3 pl-2 bg-[#0B0F17] border-r border-slate-800/70 text-right font-mono text-[12.5px] leading-6 text-slate-600 select-none overflow-hidden tabular-nums shrink-0"
        >
          {lines.map((_, i) => (
            <div
              key={i}
              className={cursorPos.line === i + 1 ? 'text-slate-300 font-medium' : undefined}
            >
              {i + 1}
            </div>
          ))}
        </div>

        <textarea
          ref={textareaRef}
          value={file.content}
          onChange={(e) => {
            onChangeContent(file.path, e.target.value);
            if (ghostSuggestion !== null) setGhostSuggestion(null);
            updateCursorTelemetry();
          }}
          onScroll={syncScroll}
          onKeyUp={updateCursorTelemetry}
          onClick={updateCursorTelemetry}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          wrap="off"
          className="flex-1 w-full h-full py-3 px-4 bg-[#0B0F17] text-slate-100 font-mono text-[13px] leading-6 resize-none focus:outline-none overflow-auto whitespace-pre"
        />
      </div>
    </div>
  );
};
