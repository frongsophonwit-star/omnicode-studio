import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Monitor,
  Play,
  RotateCw,
  Smartphone,
  Terminal,
  Trash2,
  Wrench,
} from 'lucide-react';
import { ConsoleEntry, Project } from '../types';
import { buildPreviewHtml } from '../utils/previewBuilder';

interface LivePreviewProps {
  project: Project;
  consoleEntries: ConsoleEntry[];
  onAddConsoleEntry: (entry: ConsoleEntry) => void;
  onClearConsole: () => void;
  onSendErrorsToAi: (errors: string[]) => void;
}

export const LivePreview: React.FC<LivePreviewProps> = ({
  project,
  consoleEntries,
  onAddConsoleEntry,
  onClearConsole,
  onSendErrorsToAi,
}) => {
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [runNonce, setRunNonce] = useState(0);
  const [consoleOpen, setConsoleOpen] = useState(true);

  const srcDoc = useMemo(() => buildPreviewHtml(project), [project, runNonce]);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (!event.data || event.data.source !== 'omnicode-preview') return;
      const level = event.data.level as ConsoleEntry['level'];
      const message = String(event.data.message || '');
      onAddConsoleEntry({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        level: ['log', 'info', 'warn', 'error'].includes(level) ? level : 'log',
        message,
        timestamp: new Date().toLocaleTimeString(),
      });
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [onAddConsoleEntry]);

  const errorEntries = useMemo(
    () => consoleEntries.filter((c) => c.level === 'error'),
    [consoleEntries]
  );

  const handleRun = () => {
    onClearConsole();
    setRunNonce((n) => n + 1);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#090D14] overflow-hidden">
      {/* Preview Toolbar */}
      <div className="h-9 px-3 border-b border-slate-800/80 bg-[#0D121D] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex items-center p-0.5 rounded-md bg-slate-900 border border-slate-800">
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                viewport === 'desktop'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Monitor className="w-3 h-3" />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                viewport === 'mobile'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Smartphone className="w-3 h-3" />
              <span>Mobile</span>
            </button>
          </div>

          <span className="text-xs text-slate-500 hidden md:inline">
            Sandboxed iframe · {project.name}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {errorEntries.length > 0 && (
            <button
              type="button"
              onClick={() => onSendErrorsToAi(errorEntries.map((e) => e.message))}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium bg-red-500/15 text-red-300 hover:bg-red-500/25 border border-red-500/30 transition-colors whitespace-nowrap"
            >
              <Wrench className="w-3 h-3" />
              <span>Fix {errorEntries.length} Error(s)</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleRun}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium bg-emerald-600 hover:bg-emerald-500 text-white transition-colors whitespace-nowrap"
          >
            <Play className="w-3 h-3" />
            <span>Run</span>
          </button>

          <button
            type="button"
            onClick={() => setRunNonce((n) => n + 1)}
            title="Refresh Preview"
            className="p-1.5 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Sandboxed Iframe Container */}
      <div className="flex-1 overflow-auto flex justify-center items-stretch p-3 bg-[#090D14]">
        <div
          className={`transition-all duration-200 bg-white rounded-lg overflow-hidden border border-slate-800 shadow-lg flex flex-col ${
            viewport === 'mobile' ? 'w-[390px] max-w-full my-2' : 'w-full h-full'
          }`}
        >
          <iframe
            key={`${project.id}-${runNonce}`}
            title={`Live Preview - ${project.name}`}
            srcDoc={srcDoc}
            sandbox="allow-scripts allow-forms allow-modals allow-popups"
            className="w-full h-full border-0 bg-[#0B0F17]"
          />
        </div>
      </div>

      {/* Expandable Console & Error Log */}
      <div className="border-t border-slate-800/90 bg-[#0D121D] shrink-0">
        <div className="h-8 px-3 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => setConsoleOpen((o) => !o)}
            className="flex items-center gap-2 text-slate-300 hover:text-white font-medium"
          >
            <Terminal className="w-3.5 h-3.5 text-slate-400" />
            <span>Console & Error Log</span>
            <span className="text-[11px] font-mono text-slate-500 tabular-nums">
              ({consoleEntries.length})
            </span>
            {errorEntries.length > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] text-red-400 font-mono tabular-nums">
                <AlertTriangle className="w-3 h-3" />
                {errorEntries.length} error
              </span>
            )}
            {consoleOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
            )}
          </button>

          <button
            type="button"
            onClick={onClearConsole}
            className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 px-1.5 py-0.5 rounded hover:bg-slate-800"
          >
            <Trash2 className="w-3 h-3" />
            <span>Clear</span>
          </button>
        </div>

        {consoleOpen && (
          <div className="h-32 overflow-y-auto border-t border-slate-800/80 bg-[#090D14] font-mono text-[12px] divide-y divide-slate-800/50">
            {consoleEntries.length === 0 ? (
              <div className="px-3 py-4 text-slate-500 text-xs">
                No console output yet. Click Run or interact with the preview to capture logs and runtime errors.
              </div>
            ) : (
              consoleEntries.map((entry) => (
                <div
                  key={entry.id}
                  className={`px-3 py-1.5 flex items-start gap-3 ${
                    entry.level === 'error'
                      ? 'bg-red-500/10 text-red-300'
                      : entry.level === 'warn'
                        ? 'bg-amber-500/10 text-amber-300'
                        : 'text-slate-300'
                  }`}
                >
                  <span className="text-[11px] text-slate-500 shrink-0 tabular-nums">
                    {entry.timestamp}
                  </span>
                  <span className="uppercase text-[10px] font-semibold w-10 shrink-0 opacity-80">
                    {entry.level}
                  </span>
                  <span className="break-all whitespace-pre-wrap">{entry.message}</span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
