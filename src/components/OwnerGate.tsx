import React, { useState } from 'react';
import { CreditCard, Lock, ShieldCheck, X } from 'lucide-react';
import { BillingSubscriber } from '../types';

interface OwnerPinModalProps {
  open: boolean;
  expectedPin: string;
  expectedSecret: string;
  onClose: () => void;
  onUnlock: () => void;
}

export const OwnerPinModal: React.FC<OwnerPinModalProps> = ({
  open,
  expectedPin,
  expectedSecret,
  onClose,
  onUnlock,
}) => {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = value.trim();
    if (cleaned === expectedPin || cleaned === expectedSecret) {
      setValue('');
      setError(null);
      onUnlock();
      onClose();
    } else {
      setError('Invalid Owner PIN or OWNER_SECRET_KEY.');
    }
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
      <div className="w-full max-w-sm rounded-xl bg-[#111726] border border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            <span>Unlock Owner Mode</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-800 text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-xs text-slate-400 leading-relaxed">
            Enter your Owner PIN or OWNER_SECRET_KEY to access Owner Billing and view Owner-only work-in-progress modules.
          </p>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">PIN or Secret Key</label>
            <input
              type="password"
              autoFocus
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError(null);
              }}
              placeholder="Default PIN: 2026"
              className="w-full px-3 py-2 text-sm font-mono bg-[#0B0F17] border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500"
            />
            {error && <p className="text-xs text-red-400">{error}</p>}
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg text-xs text-slate-400 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white"
            >
              Unlock
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface ExpiryLockScreenProps {
  subscription: BillingSubscriber;
  onOpenPlans: () => void;
  onUnlockOwner: () => void;
}

export const ExpiryLockScreen: React.FC<ExpiryLockScreenProps> = ({
  subscription,
  onOpenPlans,
  onUnlockOwner,
}) => {
  return (
    <div className="fixed inset-0 z-40 bg-[#080B12]/95 backdrop-blur-sm flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-2xl bg-[#111726] border border-slate-800 p-7 text-center space-y-5 shadow-2xl">
        <div className="w-12 h-12 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5 text-red-400" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold text-slate-100">
            Subscription {subscription.status === 'SUSPENDED' ? 'Suspended' : 'Expired'}
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            บัญชีใช้งาน OmniCode Studio ({subscription.email}) หมดอายุเมื่อ{' '}
            <span className="font-mono text-slate-200">
              {new Date(subscription.expiresAt).toLocaleDateString()}
            </span>{' '}
            กรุณาต่ออายุแพ็กเกจ Monthly หรือ Yearly ผ่าน PromptPay QR เพื่อใช้งานต่อ
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={onOpenPlans}
            className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white"
          >
            <CreditCard className="w-4 h-4" />
            <span>Renew via PromptPay</span>
          </button>
          <button
            type="button"
            onClick={onUnlockOwner}
            className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200"
          >
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            <span>Owner Mode</span>
          </button>
        </div>
      </div>
    </div>
  );
};
