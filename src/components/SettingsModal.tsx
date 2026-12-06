import React, { useState } from 'react';
import { Eye, EyeOff, Save, Settings, X } from 'lucide-react';
import { StudioSettings } from '../types';

interface SettingsModalProps {
  open: boolean;
  settings: StudioSettings;
  onClose: () => void;
  onSave: (next: StudioSettings) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onClose,
  onSave,
}) => {
  const [draft, setDraft] = useState<StudioSettings>(settings);
  const [showSecrets, setShowSecrets] = useState(false);

  React.useEffect(() => {
    if (open) {
      setDraft(settings);
    }
  }, [open, settings]);

  if (!open) return null;

  const updateField = <K extends keyof StudioSettings>(key: K, value: StudioSettings[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl max-h-[90vh] rounded-xl bg-[#111726] border border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Settings className="w-4 h-4 text-blue-400" />
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Settings</h2>
              <p className="text-xs text-slate-400">
                Stored locally in browser localStorage · Synced to Auto-Deploy & n8n Flow Map
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSecrets((s) => !s)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs text-slate-300 hover:bg-slate-800"
            >
              {showSecrets ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showSecrets ? 'Hide Tokens' : 'Reveal Tokens'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* AI Engine Section */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-200 border-b border-slate-800 pb-2">
              01. AI Engine Configuration
            </h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => updateField('aiEngine', 'gemini')}
                className={`p-3 rounded-lg border text-left transition-colors ${
                  draft.aiEngine === 'gemini'
                    ? 'bg-blue-600/15 border-blue-500/60'
                    : 'bg-[#0B0F17] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-semibold text-slate-100">
                  Built-in Gemini Engine (Recommended)
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Server-managed Gemini API via /api/ai/* routes with full Thai & English thinking
                </div>
              </button>
              <button
                type="button"
                onClick={() => updateField('aiEngine', 'colab')}
                className={`p-3 rounded-lg border text-left transition-colors ${
                  draft.aiEngine === 'colab'
                    ? 'bg-blue-600/15 border-blue-500/60'
                    : 'bg-[#0B0F17] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-semibold text-slate-100">Custom Colab Endpoint</div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Route Copilot chat & /deploy_cloudflare through your Google Colab tunnel URL
                </div>
              </button>
            </div>
            <div className="space-y-1">
              <label className="block text-xs text-slate-400">Colab Endpoint URL</label>
              <input
                type="url"
                value={draft.colabEndpoint}
                onChange={(e) => updateField('colabEndpoint', e.target.value)}
                placeholder="https://xxxx.ngrok-free.app"
                className="w-full px-3 py-2 text-xs font-mono bg-[#0B0F17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>
          </section>

          {/* GitHub & Cloudflare Pages */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-200 border-b border-slate-800 pb-2">
              02. GitHub & Cloudflare Pages Auto-Deploy
            </h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1 sm:col-span-2">
                <label className="block text-xs text-slate-400">
                  GitHub Personal Access Token (repo scope)
                </label>
                <input
                  type={showSecrets ? 'text' : 'password'}
                  value={draft.githubToken}
                  onChange={(e) => updateField('githubToken', e.target.value)}
                  placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                  className="w-full px-3 py-2 text-xs font-mono bg-[#0B0F17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-slate-400">Repository (owner/repo)</label>
                <input
                  type="text"
                  value={draft.githubRepo}
                  onChange={(e) => updateField('githubRepo', e.target.value)}
                  placeholder="username/web--main"
                  className="w-full px-3 py-2 text-xs font-mono bg-[#0B0F17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-slate-400">Branch</label>
                <input
                  type="text"
                  value={draft.githubBranch}
                  onChange={(e) => updateField('githubBranch', e.target.value)}
                  placeholder="main"
                  className="w-full px-3 py-2 text-xs font-mono bg-[#0B0F17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-slate-400">Cloudflare Account ID</label>
                <input
                  type="text"
                  value={draft.cloudflareAccountId}
                  onChange={(e) => updateField('cloudflareAccountId', e.target.value)}
                  placeholder="Optional (for Colab deploy)"
                  className="w-full px-3 py-2 text-xs font-mono bg-[#0B0F17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-slate-400">Cloudflare Pages Project Name</label>
                <input
                  type="text"
                  value={draft.cloudflareProjectName}
                  onChange={(e) => updateField('cloudflareProjectName', e.target.value)}
                  placeholder="omnicode-web-main"
                  className="w-full px-3 py-2 text-xs font-mono bg-[#0B0F17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="block text-xs text-slate-400">
                  Cloudflare Deploy Hook URL (Optional)
                </label>
                <input
                  type="url"
                  value={draft.cloudflareDeployHook}
                  onChange={(e) => updateField('cloudflareDeployHook', e.target.value)}
                  placeholder="https://api.cloudflare.com/client/v4/pages/webhooks/deploy_hooks/..."
                  className="w-full px-3 py-2 text-xs font-mono bg-[#0B0F17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 cursor-pointer">
              <span className="text-xs text-slate-300">
                Auto-Deploy after AI finishes editing
              </span>
              <input
                type="checkbox"
                checked={draft.autoDeployAfterAi}
                onChange={(e) => updateField('autoDeployAfterAi', e.target.checked)}
                className="w-4 h-4 accent-blue-500 rounded"
              />
            </label>
          </section>

          {/* GAS, n8n, Owner & Demo Data */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-200 border-b border-slate-800 pb-2">
              03. Google Apps Script, n8n, Billing & Owner Security
            </h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1 sm:col-span-2">
                <label className="block text-xs text-slate-400">
                  Google Apps Script Web App URL (Code.gs)
                </label>
                <input
                  type="url"
                  value={draft.gasWebAppUrl}
                  onChange={(e) => updateField('gasWebAppUrl', e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full px-3 py-2 text-xs font-mono bg-[#0B0F17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="block text-xs text-slate-400">n8n Webhook URL</label>
                <input
                  type="url"
                  value={draft.n8nWebhookUrl}
                  onChange={(e) => updateField('n8nWebhookUrl', e.target.value)}
                  placeholder="https://n8n.yourdomain.com/webhook/omnicode"
                  className="w-full px-3 py-2 text-xs font-mono bg-[#0B0F17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-slate-400">OWNER_SECRET_KEY</label>
                <input
                  type={showSecrets ? 'text' : 'password'}
                  value={draft.ownerSecretKey}
                  onChange={(e) => updateField('ownerSecretKey', e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#0B0F17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-slate-400">Owner Mode PIN</label>
                <input
                  type={showSecrets ? 'text' : 'password'}
                  value={draft.ownerPin}
                  onChange={(e) => updateField('ownerPin', e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#0B0F17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-slate-400">PromptPay ID (Phone / Tax ID)</label>
                <input
                  type="text"
                  value={draft.promptPayId}
                  onChange={(e) => updateField('promptPayId', e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#0B0F17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-slate-400">PromptPay Account Name</label>
                <input
                  type="text"
                  value={draft.promptPayName}
                  onChange={(e) => updateField('promptPayName', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#0B0F17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 cursor-pointer">
              <div>
                <div className="text-xs font-medium text-slate-200">Demo Data Toggle</div>
                <div className="text-[11px] text-slate-400">
                  Show sample subscribers in Owner Billing for testing approval & expiry flows
                </div>
              </div>
              <input
                type="checkbox"
                checked={draft.demoDataEnabled}
                onChange={(e) => updateField('demoDataEnabled', e.target.checked)}
                className="w-4 h-4 accent-blue-500 rounded shrink-0"
              />
            </label>
          </section>

          <div className="pt-2 border-t border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Settings</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
