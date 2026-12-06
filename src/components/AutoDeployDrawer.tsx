import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  GitBranch,
  Loader2,
  Rocket,
  Server,
  Settings,
  X,
  XCircle,
} from 'lucide-react';
import { DeployRecord, DeployStepLog, Project, StudioSettings } from '../types';

interface AutoDeployDrawerProps {
  open: boolean;
  project: Project;
  settings: StudioSettings;
  ownerMode: boolean;
  deploying: boolean;
  liveSteps: DeployStepLog[];
  history: DeployRecord[];
  onClose: () => void;
  onDeploy: (method: 'github-cloudflare' | 'colab-cloudflare', commitMessage: string) => void;
  onToggleAutoDeployAfterAi: (value: boolean) => void;
  onOpenSettings: () => void;
}

export const AutoDeployDrawer: React.FC<AutoDeployDrawerProps> = ({
  open,
  project,
  settings,
  ownerMode,
  deploying,
  liveSteps,
  history,
  onClose,
  onDeploy,
  onToggleAutoDeployAfterAi,
  onOpenSettings,
}) => {
  const [method, setMethod] = useState<'github-cloudflare' | 'colab-cloudflare'>('github-cloudflare');
  const [commitMessage, setCommitMessage] = useState(
    `${settings.githubCommitPrefix || 'deploy(omnicode):'} update ${project.name}`
  );

  if (!open) return null;

  const githubReady = Boolean(settings.githubToken.trim() && settings.githubRepo.trim());
  const colabReady = Boolean(settings.colabEndpoint.trim());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (deploying) return;
    onDeploy(method, commitMessage.trim() || `OmniCode auto-deploy: ${project.name}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-[#0E131F] border-l border-slate-800 h-full flex flex-col shadow-2xl">
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600/15 border border-blue-500/30 flex items-center justify-center">
              <Rocket className="w-4 h-4 text-blue-400" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Auto-Deploy</h2>
              <p className="text-xs text-slate-400">
                GitHub REST API → Cloudflare Pages · {project.name} ({project.files.length} files)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Method Switcher */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#0B0F17] border border-slate-800">
            <button
              type="button"
              onClick={() => setMethod('github-cloudflare')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-medium transition-colors ${
                method === 'github-cloudflare'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>GitHub → Cloudflare</span>
            </button>
            <button
              type="button"
              onClick={() => setMethod('colab-cloudflare')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-medium transition-colors ${
                method === 'colab-cloudflare'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Server className="w-3.5 h-3.5" />
              <span>Colab /deploy_cloudflare</span>
            </button>
          </div>

          {/* Target Summary */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {method === 'github-cloudflare' ? (
              <div className="rounded-lg bg-[#111726] border border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Repository</span>
                  <span className="font-mono text-slate-200">
                    {settings.githubRepo || 'Not configured'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Branch</span>
                  <span className="font-mono text-slate-200">{settings.githubBranch || 'main'}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">GitHub PAT</span>
                  <span className={settings.githubToken ? 'text-emerald-400' : 'text-amber-400'}>
                    {settings.githubToken ? 'Configured' : 'Missing in Settings'}
                  </span>
                </div>
                {settings.cloudflareProjectName && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Cloudflare Pages Project</span>
                    <span className="font-mono text-slate-200">
                      {settings.cloudflareProjectName}
                    </span>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-800 space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">Commit Message</label>
                  <input
                    type="text"
                    value={commitMessage}
                    onChange={(e) => setCommitMessage(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0B0F17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>

                {!githubReady && (
                  <div className="flex items-center justify-between gap-2 pt-1 text-xs text-amber-300">
                    <span>Add GitHub PAT & Repo in Settings to enable 1-click push.</span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSettings();
                      }}
                      className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 font-medium whitespace-nowrap"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>Open Settings</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-lg bg-[#111726] border border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Colab Backend Endpoint</span>
                  <span className="font-mono text-slate-200 truncate max-w-[240px]">
                    {settings.colabEndpoint ? `${settings.colabEndpoint}/deploy_cloudflare` : 'Not configured'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Cloudflare Project</span>
                  <span className="font-mono text-slate-200">
                    {settings.cloudflareProjectName || project.name}
                  </span>
                </div>
                {!colabReady && (
                  <div className="flex items-center justify-between gap-2 pt-1 text-xs text-amber-300">
                    <span>Configure Colab Endpoint URL in Settings first.</span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSettings();
                      }}
                      className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 font-medium whitespace-nowrap"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>Open Settings</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Auto-Deploy after AI toggle */}
            <label className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-[#111726] border border-slate-800 cursor-pointer">
              <div>
                <div className="text-xs font-medium text-slate-200">
                  Auto-Deploy after AI finishes editing
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Automatically push committed files once AI Auto-Queue completes
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.autoDeployAfterAi}
                onChange={(e) => onToggleAutoDeployAfterAi(e.target.checked)}
                className="w-4 h-4 accent-blue-500 rounded shrink-0"
              />
            </label>

            {/* Owner-Only WIP Module — completely hidden from public visitors */}
            {ownerMode && (
              <div className="rounded-lg bg-[#111726] border border-amber-500/30 p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-slate-200">
                    Cloudflare Workers & Edge KV Auto-Sync
                  </div>
                  <div className="text-[11px] text-amber-300 mt-0.5">
                    In Progress · กำลังพัฒนาระบบ
                  </div>
                </div>
                <span className="text-[11px] font-mono text-slate-500">Owner Preview</span>
              </div>
            )}

            <button
              type="submit"
              disabled={deploying || (method === 'github-cloudflare' ? !githubReady : !colabReady)}
              className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors disabled:opacity-45 flex items-center justify-center gap-2"
            >
              {deploying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Deploying Project...</span>
                </>
              ) : (
                <>
                  <Rocket className="w-4 h-4" />
                  <span>
                    {method === 'github-cloudflare'
                      ? 'Commit & Push to Cloudflare Pages'
                      : 'Deploy via Colab Backend'}
                  </span>
                </>
              )}
            </button>
          </form>

          {/* Live Step Logs */}
          {liveSteps.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-200">Live Deployment Logs</div>
              <div className="rounded-lg bg-[#090D14] border border-slate-800 divide-y divide-slate-800/70">
                {liveSteps.map((step, idx) => (
                  <div key={idx} className="px-3.5 py-2.5 flex items-start gap-2.5 text-xs">
                    {step.status === 'running' ? (
                      <Loader2 className="w-3.5 h-3.5 text-blue-400 animate-spin mt-0.5 shrink-0" />
                    ) : step.status === 'done' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-red-400 mt-0.5 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-200">{step.label}</span>
                        <span className="text-[10px] font-mono text-slate-500 tabular-nums">
                          {new Date(step.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5 break-all">
                        {step.detail}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Deploy History */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">Deploy History</span>
              <span className="text-[11px] text-slate-500 tabular-nums">{history.length} runs</span>
            </div>

            {history.length === 0 ? (
              <div className="rounded-lg border border-slate-800 bg-[#0B0F17] p-4 text-xs text-slate-500 text-center">
                No deployments yet. Run Auto-Deploy to record commit SHAs and build triggers.
              </div>
            ) : (
              <div className="rounded-lg border border-slate-800 bg-[#0B0F17] divide-y divide-slate-800/70">
                {history.map((rec) => (
                  <div key={rec.id} className="p-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {rec.status === 'success' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                        )}
                        <span className="font-medium text-slate-200 truncate">
                          {rec.projectName}
                        </span>
                        <span className="text-slate-500 font-mono text-[11px]">
                          {rec.branch ? `@${rec.branch}` : rec.method}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500 font-mono tabular-nums shrink-0 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(rec.createdAt).toLocaleString()}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="font-mono truncate">{rec.target}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="tabular-nums">{rec.fileCount} files</span>
                        {rec.commitSha && rec.commitUrl && (
                          <a
                            href={rec.commitUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 font-mono"
                          >
                            <span>{rec.commitSha.slice(0, 7)}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>

                    {rec.error && (
                      <div className="text-[11px] text-red-300 bg-red-950/30 border border-red-900/50 rounded px-2 py-1">
                        {rec.error}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
