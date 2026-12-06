import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Ban,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  Lock,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import { BillingSubscriber, SubscriptionStatus } from '../types';

interface OwnerBillingModalProps {
  open: boolean;
  ownerMode: boolean;
  subscribers: BillingSubscriber[];
  onClose: () => void;
  onRequestOwnerUnlock: () => void;
  onApprove: (id: string, days: 30 | 365) => void;
  onSwitchPlan: (id: string) => void;
  onToggleSuspend: (id: string) => void;
  onSimulateExpiry: (id: string) => void;
}

export const OwnerBillingModal: React.FC<OwnerBillingModalProps> = ({
  open,
  ownerMode,
  subscribers,
  onClose,
  onRequestOwnerUnlock,
  onApprove,
  onSwitchPlan,
  onToggleSuspend,
  onSimulateExpiry,
}) => {
  const [filter, setFilter] = useState<'ALL' | SubscriptionStatus>('ALL');
  const [search, setSearch] = useState('');
  const [previewSlip, setPreviewSlip] = useState<BillingSubscriber | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subscribers.filter((sub) => {
      if (filter !== 'ALL' && sub.status !== filter) return false;
      if (!q) return true;
      return (
        sub.name.toLowerCase().includes(q) ||
        sub.email.toLowerCase().includes(q) ||
        sub.plan.toLowerCase().includes(q)
      );
    });
  }, [subscribers, filter, search]);

  const stats = useMemo(() => {
    const pending = subscribers.filter((s) => s.status === 'PENDING').length;
    const active = subscribers.filter((s) => s.status === 'ACTIVE').length;
    const totalRevenue = subscribers
      .filter((s) => s.status === 'ACTIVE')
      .reduce((acc, s) => acc + s.amountThb, 0);
    return { pending, active, totalRevenue };
  }, [subscribers]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
      <div className="w-full max-w-5xl max-h-[90vh] rounded-xl bg-[#111726] border border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Wallet className="w-4 h-4 text-amber-400" />
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Owner Billing</h2>
              <p className="text-xs text-slate-400">
                Approve +30d/+365d PromptPay slips, switch plan tiers, suspend, or test expiry lock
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

        {/* Owner Gate if locked */}
        {!ownerMode ? (
          <div className="p-10 text-center space-y-4">
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto">
              <Lock className="w-5 h-5 text-amber-400" />
            </div>
            <div className="space-y-1 max-w-sm mx-auto">
              <h3 className="text-sm font-semibold text-slate-100">
                Owner Mode Required
              </h3>
              <p className="text-xs text-slate-400">
                Unlock Owner Mode using your PIN or OWNER_SECRET_KEY to manage subscriber approvals and billing status.
              </p>
            </div>
            <button
              type="button"
              onClick={onRequestOwnerUnlock}
              className="px-5 py-2 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white"
            >
              Unlock Owner Mode
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* Summary Strip */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3.5 rounded-lg bg-[#0B0F17] border border-slate-800">
                <div className="text-[11px] text-slate-400">Pending Slips</div>
                <div className="text-xl font-bold text-amber-400 tabular-nums mt-0.5">
                  {stats.pending}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-[#0B0F17] border border-slate-800">
                <div className="text-[11px] text-slate-400">Active Subscribers</div>
                <div className="text-xl font-bold text-emerald-400 tabular-nums mt-0.5">
                  {stats.active}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-[#0B0F17] border border-slate-800">
                <div className="text-[11px] text-slate-400">Active Revenue (THB)</div>
                <div className="text-xl font-bold text-slate-100 tabular-nums mt-0.5">
                  ฿{stats.totalRevenue.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Filter & Search Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B0F17] border border-slate-800">
                {(['ALL', 'PENDING', 'ACTIVE', 'EXPIRED', 'SUSPENDED'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                      filter === tab
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <div className="relative w-60">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search member or email..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#0B0F17] border border-slate-800 rounded-md text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {/* Subscribers Table */}
            <div className="rounded-lg border border-slate-800 bg-[#0B0F17] overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] text-slate-400 bg-[#0E131F]">
                    <th className="py-2.5 px-3 font-medium">Subscriber</th>
                    <th className="py-2.5 px-3 font-medium">Plan & Price</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 px-3 font-medium">Expiry</th>
                    <th className="py-2.5 px-3 font-medium">Slip</th>
                    <th className="py-2.5 px-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No billing records match the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((sub) => {
                      const daysLeft = Math.ceil(
                        (new Date(sub.expiresAt).getTime() - Date.now()) / 86400000
                      );
                      return (
                        <tr key={sub.id} className="hover:bg-slate-900/50 transition-colors">
                          <td className="py-3 px-3">
                            <div className="font-medium text-slate-100">
                              {sub.name}{' '}
                              {sub.isCurrentUser && (
                                <span className="text-[11px] text-blue-400 font-normal">
                                  (This Workspace)
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">{sub.email}</div>
                            {sub.referenceNote && (
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {sub.referenceNote}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="font-medium text-slate-200">{sub.plan}</div>
                            <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                              ฿{sub.amountThb.toLocaleString()}
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`font-semibold text-[11px] ${
                                sub.status === 'ACTIVE'
                                  ? 'text-emerald-400'
                                  : sub.status === 'PENDING'
                                    ? 'text-amber-400'
                                    : 'text-red-400'
                              }`}
                            >
                              {sub.status}
                            </span>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px] tabular-nums text-slate-300">
                            <div>{new Date(sub.expiresAt).toLocaleDateString()}</div>
                            <div className="text-slate-500">
                              {daysLeft >= 0 ? `${daysLeft}d remaining` : `${Math.abs(daysLeft)}d overdue`}
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            {sub.slipDataUrl ? (
                              <button
                                type="button"
                                onClick={() => setPreviewSlip(sub)}
                                className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 text-[11px]"
                              >
                                <ImageIcon className="w-3.5 h-3.5" />
                                <span>View Slip</span>
                              </button>
                            ) : (
                              <span className="text-slate-600 text-[11px]">
                                {sub.slipFileName || '—'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onApprove(sub.id, 30)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>+30d</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onApprove(sub.id, 365)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>+365d</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onSwitchPlan(sub.id)}
                                title="Switch Plan (Monthly <-> Yearly)"
                                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                              >
                                <ArrowLeftRight className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onToggleSuspend(sub.id)}
                                title={sub.status === 'SUSPENDED' ? 'Reactivate' : 'Suspend'}
                                className="p-1.5 rounded bg-slate-800 hover:bg-red-500/20 text-slate-300 hover:text-red-300"
                              >
                                <Ban className="w-3 h-3" />
                              </button>
                              {sub.isCurrentUser && (
                                <button
                                  type="button"
                                  onClick={() => onSimulateExpiry(sub.id)}
                                  title="Simulate Expiry Lock Screen (when Owner Mode is turned off)"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] bg-slate-800 hover:bg-amber-500/20 text-slate-300 hover:text-amber-300"
                                >
                                  <Clock className="w-3 h-3" />
                                  <span>Expire</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Slip Image Preview Lightbox */}
        {previewSlip && previewSlip.slipDataUrl && (
          <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/80 p-4">
            <div className="max-w-md w-full rounded-xl bg-[#111726] border border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold text-slate-100">
                  Slip · {previewSlip.name} (฿{previewSlip.amountThb.toLocaleString()})
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewSlip(null)}
                  className="p-1 rounded hover:bg-slate-800 text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <img
                src={previewSlip.slipDataUrl}
                alt="PromptPay Slip"
                className="w-full max-h-[60vh] object-contain rounded-lg bg-slate-950 border border-slate-800"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onApprove(previewSlip.id, previewSlip.plan === 'YEARLY' ? 365 : 30);
                    setPreviewSlip(null);
                  }}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  Approve +{previewSlip.plan === 'YEARLY' ? '365d' : '30d'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
