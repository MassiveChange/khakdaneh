import { KeyRound, ShieldCheck, X } from 'lucide-react';
import React, { useState } from 'react';
import { StaffUser } from '../types';
import { ROLE_PERMISSIONS, verifyStaffPin } from '../utils/auth';
import { toEnglishDigits } from '../utils/formatters';

interface StaffLoginModalProps {
  isOpen: boolean;
  staffUsers: StaffUser[];
  onClose: () => void;
  onLoginStaff: (user: StaffUser) => void;
}

export function StaffLoginModal({
  isOpen,
  staffUsers,
  onClose,
  onLoginStaff,
}: StaffLoginModalProps) {
  const activeStaff = staffUsers.filter((u) => u.active);
  const [selectedStaffId, setSelectedStaffId] = useState<string>(
    activeStaff[0]?.id || '',
  );
  const [pinInput, setPinInput] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);

  if (!isOpen) return null;

  const selectedStaff =
    activeStaff.find((u) => u.id === selectedStaffId) || activeStaff[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!selectedStaff) {
      setError('حساب کاربری فعالی یافت نشد.');
      return;
    }
    setVerifying(true);
    try {
      const ok = await verifyStaffPin(pinInput, selectedStaff);
      if (!ok) {
        setError('رمز عبور (پین) وارد شده صحیح نیست.');
        return;
      }
      setPinInput('');
      onLoginStaff(selectedStaff);
      onClose();
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-[#111C17] text-slate-100">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="text-base font-bold text-white">ورود پرسنل و مدیران</h2>
              <p className="text-[11px] text-slate-300">
                پنل اختصاصی مدیریت، فروش و حسابداری شرکت خاک دانه
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="بستن"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label
              htmlFor="modal-staff-select"
              className="mb-1.5 block text-xs font-medium text-slate-200"
            >
              انتخاب سمت / حساب کاربری
            </label>
            <select
              id="modal-staff-select"
              value={selectedStaff?.id || ''}
              onChange={(e) => {
                setSelectedStaffId(e.target.value);
                setError('');
              }}
              className="w-full rounded-lg border border-white/15 bg-[#192821] px-3 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
            >
              {activeStaff.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName} ({ROLE_PERMISSIONS[u.role].label})
                </option>
              ))}
            </select>
          </div>

          {selectedStaff && (
            <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs leading-5 text-slate-300">
              {ROLE_PERMISSIONS[selectedStaff.role].description}
            </div>
          )}

          <div>
            <label
              htmlFor="modal-staff-pin"
              className="mb-1.5 block text-xs font-medium text-slate-200"
            >
              رمز عبور (پین پرسنلی)
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="modal-staff-pin"
                type="password"
                dir="ltr"
                value={pinInput}
                onChange={(e) => {
                  setPinInput(toEnglishDigits(e.target.value));
                  setError('');
                }}
                placeholder="••••"
                autoFocus
                className="tabular-nums w-full rounded-lg border border-white/15 bg-[#192821] py-2.5 pr-10 pl-3 text-left text-base text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-red-400/40 bg-red-950/50 px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}

          <div className="text-[11px] text-slate-400">
            پین پیش‌فرض اولیه برای همه نقش‌ها <span dir="ltr" className="font-mono-code text-slate-200">1234</span> است.
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
            >
              بازگشت به فروشگاه
            </button>
            <button
              type="submit"
              disabled={verifying}
              className="cursor-pointer rounded-lg bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
            >
              {verifying ? 'در حال ورود...' : 'ورود به پنل'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
