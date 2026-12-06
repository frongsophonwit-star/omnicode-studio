import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, CreditCard, QrCode, Upload, X } from 'lucide-react';
import { BillingSubscriber, StudioSettings, SubscriptionPlanTier } from '../types';

interface PlansModalProps {
  open: boolean;
  settings: StudioSettings;
  currentSubscription: BillingSubscriber | null;
  onClose: () => void;
  onSubmitSlip: (payload: {
    name: string;
    email: string;
    plan: SubscriptionPlanTier;
    amountThb: number;
    referenceNote: string;
    slipDataUrl: string;
    slipFileName: string;
  }) => void;
}

const PLAN_CONFIG: Record<
  SubscriptionPlanTier,
  {
    name: string;
    audience: string;
    priceThb: number;
    durationDays: number;
    highlight?: string;
    limits: Array<{ label: string; value: string }>;
  }
> = {
  MONTHLY: {
    name: 'Monthly Plan',
    audience: 'For solo builders & rapid prototypes',
    priceThb: 290,
    durationDays: 30,
    limits: [
      { label: 'Duration', value: '30 days' },
      { label: 'Workspace Projects', value: 'Unlimited local + .ZIP' },
      { label: 'AI Copilot & Inline Diff', value: 'Full Thai / English' },
      { label: 'Auto-Deploy (GitHub → Cloudflare)', value: 'Unlimited pushes' },
      { label: 'System Flow (n8n Map)', value: 'All 5 core nodes' },
    ],
  },
  YEARLY: {
    name: 'Yearly Plan',
    audience: 'For full-time operators & scaling workflows',
    priceThb: 2490,
    durationDays: 365,
    highlight: 'Best Value · Save ฿990/yr',
    limits: [
      { label: 'Duration', value: '365 days' },
      { label: 'Workspace Projects', value: 'Unlimited local + .ZIP' },
      { label: 'AI Copilot & Auto-Queue', value: 'Full Thai / English + Rollback' },
      { label: 'Auto-Deploy (GitHub + Colab)', value: 'Unlimited + Deploy Hooks' },
      { label: 'Priority Owner Billing Support', value: 'Included' },
    ],
  },
};

function PromptPayQrSvg({ seed }: { seed: string }) {
  const cells = useMemo(() => {
    const size = 21;
    const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const border = r === 0 || r === 6 || c === 0 || c === 6;
          const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          grid[r0 + r][c0 + c] = border || center;
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inFinder =
          (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
        if (inFinder) continue;
        hash = Math.imul(hash ^ (r * 31 + c * 17), 16777619);
        grid[r][c] = (hash >>> 24) % 2 === 0;
      }
    }
    return grid;
  }, [seed]);

  return (
    <svg viewBox="0 0 21 21" className="w-40 h-40 bg-white p-2 rounded-lg" shapeRendering="crispEdges">
      {cells.map((row, r) =>
        row.map((filled, c) =>
          filled ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#0F172A" /> : null
        )
      )}
    </svg>
  );
}

export const PlansModal: React.FC<PlansModalProps> = ({
  open,
  settings,
  currentSubscription,
  onClose,
  onSubmitSlip,
}) => {
  const [selectedTier, setSelectedTier] = useState<SubscriptionPlanTier | null>(null);
  const [payerName, setPayerName] = useState(currentSubscription?.name || 'Workspace Member');
  const [payerEmail, setPayerEmail] = useState(currentSubscription?.email || 'studio@omnicode.app');
  const [referenceNote, setReferenceNote] = useState('');
  const [slipDataUrl, setSlipDataUrl] = useState('');
  const [slipFileName, setSlipFileName] = useState('');
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  if (!open) return null;

  const handleSlipUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSlipFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setSlipDataUrl(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleCheckoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTier || !slipDataUrl) return;
    const planMeta = PLAN_CONFIG[selectedTier];
    onSubmitSlip({
      name: payerName.trim() || 'Workspace Member',
      email: payerEmail.trim() || 'studio@omnicode.app',
      plan: selectedTier,
      amountThb: planMeta.priceThb,
      referenceNote: referenceNote.trim() || `PromptPay ${selectedTier} transfer`,
      slipDataUrl,
      slipFileName,
    });
    setSubmittedSuccess(true);
  };

  const resetAndClose = () => {
    setSelectedTier(null);
    setSubmittedSuccess(false);
    setSlipDataUrl('');
    setSlipFileName('');
    setReferenceNote('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
      <div className="w-full max-w-3xl max-h-[90vh] rounded-xl bg-[#111726] border border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            {selectedTier && !submittedSuccess && (
              <button
                type="button"
                onClick={() => setSelectedTier(null)}
                className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-100"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <CreditCard className="w-4 h-4 text-blue-400" />
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Plans (Monthly / Yearly)
              </h2>
              <p className="text-xs text-slate-400">
                2-tier PromptPay QR billing with slip verification in Owner Billing
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {submittedSuccess ? (
            <div className="py-10 text-center space-y-4 max-w-md mx-auto">
              <div className="w-11 h-11 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center mx-auto">
                <Check className="w-5 h-5 text-emerald-400" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-slate-100">
                  Payment Slip Submitted (PENDING)
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  ส่งสลิปโอนเงินเรียบร้อยแล้ว รายการถูกบันทึกเป็นสถานะ PENDING ในหน้า Owner Billing เพื่อรอตรวจสอบและอนุมัติ (+30d / +365d)
                </p>
              </div>
              <button
                type="button"
                onClick={resetAndClose}
                className="px-5 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white"
              >
                Return to Studio
              </button>
            </div>
          ) : !selectedTier ? (
            <div className="space-y-5">
              {currentSubscription && (
                <div className="px-4 py-3 rounded-lg bg-[#0B0F17] border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="text-slate-300">
                    Current Plan:{' '}
                    <span className="font-semibold text-white">{currentSubscription.plan}</span> ·{' '}
                    <span
                      className={
                        currentSubscription.status === 'ACTIVE'
                          ? 'text-emerald-400 font-medium'
                          : currentSubscription.status === 'PENDING'
                            ? 'text-amber-400 font-medium'
                            : 'text-red-400 font-medium'
                      }
                    >
                      {currentSubscription.status}
                    </span>
                  </div>
                  <div className="text-slate-400 font-mono tabular-nums">
                    Expires: {new Date(currentSubscription.expiresAt).toLocaleDateString()}
                  </div>
                </div>
              )}

              <div className="grid md:grid-cols-2 gap-4">
                {(['MONTHLY', 'YEARLY'] as SubscriptionPlanTier[]).map((tier) => {
                  const plan = PLAN_CONFIG[tier];
                  const isBestValue = tier === 'YEARLY';
                  return (
                    <div
                      key={tier}
                      className={`rounded-xl p-5 flex flex-col justify-between border ${
                        isBestValue
                          ? 'bg-[#0F172A] border-blue-500/60'
                          : 'bg-[#0B0F17] border-slate-800'
                      }`}
                    >
                      <div className="space-y-4">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold text-slate-100">{plan.name}</h3>
                            {plan.highlight && (
                              <span className="text-[11px] font-semibold text-blue-400">
                                {plan.highlight}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">{plan.audience}</p>
                        </div>

                        <div className="flex items-baseline gap-1.5 border-y border-slate-800/80 py-3">
                          <span className="text-3xl font-bold text-white tabular-nums">
                            ฿{plan.priceThb.toLocaleString()}
                          </span>
                          <span className="text-xs text-slate-400">
                            / {plan.durationDays} days
                          </span>
                        </div>

                        <dl className="space-y-2.5 text-xs">
                          {plan.limits.map((row) => (
                            <div key={row.label} className="flex items-center justify-between gap-3">
                              <dt className="text-slate-400">{row.label}</dt>
                              <dd className="text-slate-200 font-medium text-right">{row.value}</dd>
                            </div>
                          ))}
                        </dl>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedTier(tier)}
                        className={`mt-6 w-full py-2.5 px-4 rounded-lg text-xs font-semibold transition-colors ${
                          isBestValue
                            ? 'bg-blue-600 hover:bg-blue-500 text-white'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                        }`}
                      >
                        Pay via PromptPay QR
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <form onSubmit={handleCheckoutSubmit} className="grid md:grid-cols-2 gap-6 items-start">
              {/* Left: PromptPay QR Box */}
              <div className="rounded-xl bg-[#0B0F17] border border-slate-800 p-5 flex flex-col items-center text-center space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-400">
                  <QrCode className="w-4 h-4" />
                  <span>Thai QR PromptPay</span>
                </div>
                <PromptPayQrSvg
                  seed={`${settings.promptPayId}-${selectedTier}-${PLAN_CONFIG[selectedTier].priceThb}`}
                />
                <div className="space-y-1">
                  <div className="text-xl font-bold text-white tabular-nums">
                    ฿{PLAN_CONFIG[selectedTier].priceThb.toLocaleString()}.00
                  </div>
                  <div className="text-xs text-slate-300 font-medium">
                    {settings.promptPayName}
                  </div>
                  <div className="text-xs font-mono text-slate-400 tabular-nums">
                    PromptPay: {settings.promptPayId}
                  </div>
                  <div className="text-[11px] text-slate-500 pt-1">
                    {PLAN_CONFIG[selectedTier].name} ({PLAN_CONFIG[selectedTier].durationDays} days)
                  </div>
                </div>
              </div>

              {/* Right: Slip Upload Form */}
              <div className="space-y-3.5">
                <div className="space-y-1">
                  <label className="block text-xs text-slate-400">Full Name</label>
                  <input
                    type="text"
                    required
                    value={payerName}
                    onChange={(e) => setPayerName(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#0B0F17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs text-slate-400">Account Email</label>
                  <input
                    type="email"
                    required
                    value={payerEmail}
                    onChange={(e) => setPayerEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#0B0F17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs text-slate-400">
                    Transfer Reference / Time (Optional)
                  </label>
                  <input
                    type="text"
                    value={referenceNote}
                    onChange={(e) => setReferenceNote(e.target.value)}
                    placeholder="เช่น โอนจาก KBank เวลา 15:30"
                    className="w-full px-3 py-2 text-xs bg-[#0B0F17] border border-slate-800 rounded-md text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs text-slate-400">
                    Upload Payment Slip (Required)
                  </label>
                  <label className="flex flex-col items-center justify-center gap-2 p-4 rounded-lg border border-dashed border-slate-700 hover:border-blue-500/60 bg-[#0B0F17] cursor-pointer transition-colors">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleSlipUpload}
                      className="hidden"
                    />
                    {slipDataUrl ? (
                      <div className="flex items-center gap-3 w-full">
                        <img
                          src={slipDataUrl}
                          alt="Payment slip preview"
                          className="w-12 h-12 object-cover rounded border border-slate-700 shrink-0"
                        />
                        <div className="min-w-0 text-left">
                          <div className="text-xs font-medium text-emerald-400 truncate">
                            {slipFileName}
                          </div>
                          <div className="text-[11px] text-slate-400">Click to replace slip</div>
                        </div>
                      </div>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 text-slate-400" />
                        <span className="text-xs text-slate-300">
                          Click to upload PromptPay transfer slip
                        </span>
                        <span className="text-[11px] text-slate-500">PNG, JPG, WEBP</span>
                      </>
                    )}
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={!slipDataUrl}
                  className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors disabled:opacity-45"
                >
                  Submit Slip for Owner Approval
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
