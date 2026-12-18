import { Check, KeyRound, ShieldCheck, UserPlus, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { StaffUser, UserRole } from '../types';
import { hashPin, ROLE_PERMISSIONS, STAFF_ROLES } from '../utils/auth';
import { formatJalaliDateTime, toEnglishDigits } from '../utils/formatters';

interface AccessControlViewProps {
  staffUsers: StaffUser[];
  currentUserId?: string;
  openAddSignal?: number;
  onSaveStaffUser: (user: StaffUser) => void;
}

const PERMISSION_MATRIX_ROWS: {
  label: string;
  check: (role: UserRole) => boolean;
}[] = [
  { label: 'مشاهده محصولات و قیمت‌ها', check: (r) => ROLE_PERMISSIONS[r].canViewProducts },
  { label: 'ویرایش کالا، درصد قیمت و موجودی', check: (r) => ROLE_PERMISSIONS[r].canEditProducts },
  { label: 'مدیریت دسته‌بندی رنگی', check: (r) => ROLE_PERMISSIONS[r].canManageCategories },
  { label: 'همگام‌سازی و استخراج از باسلام', check: (r) => ROLE_PERMISSIONS[r].canSyncBasalam },
  { label: 'صندوق فروش کارمندان و صدور فاکتور', check: (r) => ROLE_PERMISSIONS[r].canOperatePos },
  { label: 'ثبت فروش کیوسک و فاکتور الکترونیکی', check: (r) => r === 'customer' },
  { label: 'نوبت‌دهی تعویض گلدان و معاینه گیاه (تقویم)', check: (r) => ROLE_PERMISSIONS[r].canManageAppointments },
  { label: 'مدیریت پرونده مشتریان و CRM', check: (r) => ROLE_PERMISSIONS[r].canManageCrm },
  { label: 'حسابداری ۱۴۰۵، چک صیادی و دفتر روزنامه', check: (r) => ROLE_PERMISSIONS[r].canViewAccounting },
  { label: 'تایید تعدیل نرخ دلار و تتر ۲۴ آذر', check: (r) => ROLE_PERMISSIONS[r].canManageCurrencyRates },
  { label: 'گزارش‌های استاندارد مالی، فروش و انبار', check: (r) => ROLE_PERMISSIONS[r].canViewReports },
  { label: 'مدیریت کاربران و سطوح دسترسی', check: (r) => ROLE_PERMISSIONS[r].canManageAccess },
];

export function AccessControlView({
  staffUsers,
  currentUserId,
  openAddSignal,
  onSaveStaffUser,
}: AccessControlViewProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<Exclude<UserRole, 'customer'>>('sales_staff');
  const [pin, setPin] = useState('1234');

  const [resettingUserId, setResettingUserId] = useState<string | null>(null);
  const [newPin, setNewPin] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (openAddSignal && openAddSignal > 0) {
      setShowAddForm(true);
    }
  }, [openAddSignal]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !username.trim() || !pin.trim()) return;
    const salt = `kd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const pinHash = await hashPin(pin, salt);

    const newUser: StaffUser = {
      id: `staff-${Date.now()}`,
      fullName: fullName.trim(),
      username: username.trim().toLowerCase(),
      role,
      pinSalt: salt,
      pinHash,
      active: true,
      createdAt: new Date().toISOString(),
    };
    onSaveStaffUser(newUser);
    setFullName('');
    setUsername('');
    setPin('1234');
    setShowAddForm(false);
    setStatusMessage(`حساب کاربری «${newUser.fullName}» ایجاد شد.`);
  };

  const handleResetPin = async (user: StaffUser) => {
    const clean = toEnglishDigits(newPin).trim();
    if (clean.length < 4) return;
    const pinHash = await hashPin(clean, user.pinSalt);
    onSaveStaffUser({ ...user, pinHash });
    setResettingUserId(null);
    setNewPin('');
    setStatusMessage(`رمز عبور «${user.fullName}» با موفقیت بروزرسانی شد.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            مدیریت پرسنل و ماتریس سطوح دسترسی
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            تعریف و کنترل دسترسی برای مدیر کل، مدیر فروشگاه، مدیر مالی، کارمندان فروش، کارمندان حسابداری و مشتریان کیوسک
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex cursor-pointer items-center gap-2 self-start whitespace-nowrap rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
        >
          <UserPlus className="h-4 w-4" />
          <span>افزودن کاربر پرسنلی</span>
        </button>
      </div>

      {statusMessage && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage('')}
            className="cursor-pointer text-emerald-700 hover:text-emerald-950"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleCreateUser}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
        >
          <h2 className="text-base font-bold text-slate-900">تعریف کاربر جدید پرسنلی</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">نام و نام خانوادگی</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                placeholder="مثال: سارا رضایی"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">نام کاربری</label>
              <input
                type="text"
                dir="ltr"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-xs"
                placeholder="sales_2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">نقش و سطح دسترسی</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as Exclude<UserRole, 'customer'>)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                {STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_PERMISSIONS[r].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">رمز ورود (حداقل ۴ رقم)</label>
              <input
                type="text"
                dir="ltr"
                value={pin}
                onChange={(e) => setPin(toEnglishDigits(e.target.value))}
                required
                className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs text-slate-700"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              ایجاد حساب پرسنلی
            </button>
          </div>
        </form>
      )}

      {/* Staff Accounts Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold text-slate-800">
          فهرست حساب‌های پرسنل و مدیران
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-right text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3">نام کامل</th>
                <th className="px-4 py-3">نام کاربری</th>
                <th className="px-4 py-3">سطح دسترسی (نقش)</th>
                <th className="px-4 py-3">تاریخ ایجاد</th>
                <th className="px-4 py-3">وضعیت</th>
                <th className="px-4 py-3">تغییر رمز / فعال‌سازی</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staffUsers.map((user) => {
                const isSelf = user.id === currentUserId;
                return (
                  <tr key={user.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {user.fullName}
                      {isSelf && <span className="mr-1.5 text-[11px] text-emerald-700">(شما)</span>}
                    </td>
                    <td dir="ltr" className="font-mono-code px-4 py-3 text-right text-slate-600">
                      {user.username}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={user.role}
                        disabled={isSelf}
                        onChange={(e) =>
                          onSaveStaffUser({
                            ...user,
                            role: e.target.value as Exclude<UserRole, 'customer'>,
                          })
                        }
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs disabled:opacity-60"
                      >
                        {STAFF_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_PERMISSIONS[r].label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="tabular-nums px-4 py-3 text-slate-500">
                      {formatJalaliDateTime(user.createdAt)}
                    </td>
                    <td className="px-4 py-3 font-medium">
                      <span className={user.active ? 'text-emerald-700' : 'text-red-700'}>
                        {user.active ? 'فعال' : 'غیرفعال'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {resettingUserId === user.id ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              dir="ltr"
                              value={newPin}
                              onChange={(e) => setNewPin(toEnglishDigits(e.target.value))}
                              placeholder="پین جدید"
                              className="tabular-nums w-24 rounded border border-slate-300 px-2 py-1 text-left text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleResetPin(user)}
                              className="cursor-pointer rounded bg-emerald-700 px-2.5 py-1 text-[11px] font-medium text-white"
                            >
                              ذخیره
                            </button>
                            <button
                              type="button"
                              onClick={() => setResettingUserId(null)}
                              className="cursor-pointer rounded border border-slate-200 px-2 py-1 text-[11px]"
                            >
                              لغو
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setResettingUserId(user.id);
                              setNewPin('');
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <KeyRound className="h-3 w-3" />
                            <span>تغییر رمز</span>
                          </button>
                        )}

                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => onSaveStaffUser({ ...user, active: !user.active })}
                            className="cursor-pointer rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                          >
                            {user.active ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Role Permissions Matrix Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold text-slate-800">
          <ShieldCheck className="h-4 w-4 text-emerald-700" />
          <span>ماتریس مجوزها و سطوح دسترسی سامانه</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-right text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3">بخش / قابلیت سیستم</th>
                {[...STAFF_ROLES, 'customer' as const].map((r) => (
                  <th key={r} className="px-3 py-3 text-center">
                    {ROLE_PERMISSIONS[r].shortLabel}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PERMISSION_MATRIX_ROWS.map((row) => (
                <tr key={row.label} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{row.label}</td>
                  {[...STAFF_ROLES, 'customer' as const].map((r) => {
                    const allowed = row.check(r);
                    return (
                      <td key={r} className="px-3 py-3 text-center">
                        {allowed ? (
                          <Check className="mx-auto h-4 w-4 text-emerald-700" />
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
