import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  List,
  MapPin,
  Plus,
  Printer,
  Search,
  Sprout,
  Stethoscope,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import {
  CurrencyDisplayUnit,
  Customer,
  ServiceAppointment,
  ServiceAppointmentStatus,
  ServiceAppointmentType,
} from '../types';
import { isValidIranianMobile, normalizeIranianMobile } from '../utils/auth';
import {
  formatJalaliDateOnly,
  formatPersianNumber,
  formatPriceDisplay,
  toEnglishDigits,
} from '../utils/formatters';

interface AppointmentsViewProps {
  appointments: ServiceAppointment[];
  customers: Customer[];
  currencyUnit: CurrencyDisplayUnit;
  openCreateSignal?: number;
  onCreateAppointment: (payload: {
    serviceType: ServiceAppointmentType;
    customerName: string;
    customerMobile: string;
    preferredDateJalali: string;
    timeSlot: string;
    visitLocation: 'in_store' | 'on_site';
    plantName: string;
    potSizeOrCount: string;
    symptomsOrNotes?: string;
    estimatedFeeRials: number;
  }) => ServiceAppointment;
  onUpdateAppointmentStatus: (
    appointmentId: string,
    status: ServiceAppointmentStatus,
  ) => void;
}

const TIME_SLOTS = [
  '۰۹:۰۰ تا ۱۱:۰۰',
  '۱۱:۰۰ تا ۱۳:۰۰',
  '۱۶:۰۰ تا ۱۸:۰۰',
  '۱۸:۰۰ تا ۲۰:۰۰',
];

const WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

const STATUS_LABELS: Record<ServiceAppointmentStatus, string> = {
  pending: 'در انتظار تایید',
  confirmed: 'تایید و رزرو شده',
  completed: 'انجام شده',
  cancelled: 'لغو شده',
};

const PLANT_PRESETS = [
  'فیکوس و بنسای',
  'سانسوریا و زامیفولیا',
  'کاکتوس و ساکولنت',
  'آپارتمانی برگ‌دار',
  'گل‌دار و باغچه‌ای',
];

const POT_PRESETS = [
  '۱ گلدان کوچک',
  '۱ گلدان متوسط',
  '۱ گلدان بزرگ',
  '۲ تا ۳ گلدان',
  '۴ گلدان و بیشتر',
];

function getJalaliParts(date: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-US-u-ca-persian', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(date);
  const year = Number(parts.find((p) => p.type === 'year')?.value.replace(/\D/g, '') || 1405);
  const month = Number(parts.find((p) => p.type === 'month')?.value.replace(/\D/g, '') || 1);
  const day = Number(parts.find((p) => p.type === 'day')?.value.replace(/\D/g, '') || 1);
  return { year, month, day };
}

function addMonthsJalaliAnchor(baseDate: Date, monthOffset: number): Date {
  let cursor = new Date(baseDate.getTime());
  // Move roughly 30 days per step and snap to day 15 of target Jalali month
  const baseParts = getJalaliParts(baseDate);
  let targetMonthIndex = baseParts.year * 12 + (baseParts.month - 1) + monthOffset;
  const targetYear = Math.floor(targetMonthIndex / 12);
  const targetMonth = (targetMonthIndex % 12) + 1;

  cursor = new Date(baseDate.getTime() + monthOffset * 30 * 86400000);
  for (let i = 0; i < 45; i++) {
    const p = getJalaliParts(cursor);
    const diffMonths = targetYear * 12 + targetMonth - (p.year * 12 + p.month);
    if (diffMonths === 0) break;
    cursor = new Date(cursor.getTime() + diffMonths * 15 * 86400000);
  }
  return cursor;
}

interface JalaliDayCell {
  iso: string;
  jalaliStr: string;
  normalizedKey: string;
  dayNumber: number;
  isToday: boolean;
  weekdayCol: number;
}

function buildJalaliMonthGrid(monthOffset: number): {
  monthTitle: string;
  leadingBlanks: number;
  days: JalaliDayCell[];
  todayNormalizedKey: string;
} {
  const now = new Date();
  const todayJalali = formatJalaliDateOnly(now.toISOString());
  const todayNormalizedKey = toEnglishDigits(todayJalali);

  const anchor = addMonthsJalaliAnchor(now, monthOffset);
  const { year: targetYear, month: targetMonth } = getJalaliParts(anchor);

  // Rewind to day 1 of targetMonth
  let firstDay = new Date(anchor.getTime());
  while (getJalaliParts(firstDay).day > 1) {
    firstDay = new Date(firstDay.getTime() - 86400000);
  }

  const monthTitle = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    month: 'long',
    year: 'numeric',
  }).format(firstDay);

  const leadingBlanks = (firstDay.getDay() + 1) % 7;
  const days: JalaliDayCell[] = [];
  let cursor = new Date(firstDay.getTime());
  for (let i = 0; i < 31; i++) {
    const p = getJalaliParts(cursor);
    if (p.year !== targetYear || p.month !== targetMonth) break;
    const iso = cursor.toISOString();
    const jalaliStr = formatJalaliDateOnly(iso);
    const normalizedKey = toEnglishDigits(jalaliStr);
    days.push({
      iso,
      jalaliStr,
      normalizedKey,
      dayNumber: p.day,
      isToday: normalizedKey === todayNormalizedKey,
      weekdayCol: (cursor.getDay() + 1) % 7,
    });
    cursor = new Date(cursor.getTime() + 86400000);
  }

  return { monthTitle, leadingBlanks, days, todayNormalizedKey };
}

export function AppointmentsView({
  appointments,
  customers,
  currencyUnit,
  openCreateSignal,
  onCreateAppointment,
  onUpdateAppointmentStatus,
}: AppointmentsViewProps) {
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [monthOffset, setMonthOffset] = useState(0);
  const [statusFilter, setStatusFilter] = useState<'all' | ServiceAppointmentStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | ServiceAppointmentType>('all');
  const [search, setSearch] = useState('');

  const monthData = useMemo(() => buildJalaliMonthGrid(monthOffset), [monthOffset]);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(monthData.todayNormalizedKey);

  // Modal state for Staff New Appointment + Print Preview
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [previewApt, setPreviewApt] = useState<ServiceAppointment | null>(null);

  const [newCustomerId, setNewCustomerId] = useState<string>('custom');
  const [newName, setNewName] = useState('');
  const [newMobile, setNewMobile] = useState('');
  const [newServiceType, setNewServiceType] = useState<ServiceAppointmentType>('repotting');
  const [newLocation, setNewLocation] = useState<'in_store' | 'on_site'>('in_store');
  const [newDateJalali, setNewDateJalali] = useState<string>(
    monthData.days.find((d) => d.normalizedKey === monthData.todayNormalizedKey)?.jalaliStr ||
      formatJalaliDateOnly(new Date().toISOString()),
  );
  const [newSlot, setNewSlot] = useState<string>(TIME_SLOTS[0]);
  const [newPlant, setNewPlant] = useState<string>(PLANT_PRESETS[0]);
  const [newPotSize, setNewPotSize] = useState<string>(POT_PRESETS[1]);
  const [newNotes, setNewNotes] = useState('');
  const [createError, setCreateError] = useState('');

  useEffect(() => {
    if (openCreateSignal && openCreateSignal > 0) {
      const targetDay = monthData.days.find((d) => d.normalizedKey === selectedDateKey);
      if (targetDay) setNewDateJalali(targetDay.jalaliStr);
      setShowCreateModal(true);
    }
  }, [openCreateSignal]);

  const filteredAppointments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments.filter((app) => {
      if (statusFilter !== 'all' && app.status !== statusFilter) return false;
      if (typeFilter !== 'all' && app.serviceType !== typeFilter) return false;
      if (q) {
        const hay = `${app.appointmentCode} ${app.customerName} ${app.customerPhone} ${app.plantName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [appointments, statusFilter, typeFilter, search]);

  const appointmentsByDateKey = useMemo(() => {
    const map = new Map<string, ServiceAppointment[]>();
    for (const app of filteredAppointments) {
      const key = toEnglishDigits(app.preferredDateJalali);
      const list = map.get(key) || [];
      list.push(app);
      map.set(key, list);
    }
    return map;
  }, [filteredAppointments]);

  const selectedDayCell =
    monthData.days.find((d) => d.normalizedKey === selectedDateKey) ||
    monthData.days.find((d) => d.isToday) ||
    monthData.days[0];

  const selectedDayAppointments = useMemo(() => {
    if (!selectedDayCell) return [];
    return appointmentsByDateKey.get(selectedDayCell.normalizedKey) || [];
  }, [appointmentsByDateKey, selectedDayCell]);

  const kpi = useMemo(() => {
    const pending = appointments.filter((a) => a.status === 'pending').length;
    const confirmed = appointments.filter((a) => a.status === 'confirmed').length;
    const repotting = appointments.filter((a) => a.serviceType === 'repotting').length;
    const checkup = appointments.filter((a) => a.serviceType === 'plant_checkup').length;
    return { total: appointments.length, pending, confirmed, repotting, checkup };
  }, [appointments]);

  const handleSelectCustomerPreset = (cid: string) => {
    setNewCustomerId(cid);
    if (cid === 'custom') {
      setNewName('');
      setNewMobile('');
      return;
    }
    const found = customers.find((c) => c.id === cid);
    if (found) {
      setNewName(found.name);
      setNewMobile(found.phone !== '—' ? found.phone : '');
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    if (!newName.trim()) {
      setCreateError('نام مشتری را وارد کنید.');
      return;
    }
    if (!isValidIranianMobile(newMobile)) {
      setCreateError('شماره موبایل معتبر ۱۱ رقمی (شروع با ۰۹) وارد کنید.');
      return;
    }

    const baseFee =
      newServiceType === 'repotting'
        ? newLocation === 'in_store'
          ? 1500000
          : 3500000
        : newLocation === 'in_store'
          ? 1000000
          : 2800000;

    const created = onCreateAppointment({
      serviceType: newServiceType,
      customerName: newName.trim(),
      customerMobile: normalizeIranianMobile(newMobile),
      preferredDateJalali: newDateJalali,
      timeSlot: newSlot,
      visitLocation: newLocation,
      plantName: newPlant,
      potSizeOrCount: newPotSize,
      symptomsOrNotes: newNotes.trim() || undefined,
      estimatedFeeRials: baseFee,
    });

    setSelectedDateKey(toEnglishDigits(created.preferredDateJalali));
    setShowCreateModal(false);
    setNewNotes('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            مدیریت نوبت‌های تعویض گلدان و معاینه گیاه
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            تقویم شمسی رزرواسیون کلینیک گیاه‌پزشکی و خدمات تعویض گلدان خاک دانه به همراه زمان‌بندی روزانه
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                viewMode === 'calendar'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarIcon className="h-3.5 w-3.5" />
              <span>نمای تقویمی</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                viewMode === 'list'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>نمای لیست</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (selectedDayCell) setNewDateJalali(selectedDayCell.jalaliStr);
              setShowCreateModal(true);
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" />
            <span>ثبت نوبت جدید</span>
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">مجموع نوبت‌های ثبت‌شده</div>
          <div className="tabular-nums mt-1.5 text-2xl font-bold text-slate-900">
            {formatPersianNumber(kpi.total)} نوبت
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">در انتظار تایید کارشناس</div>
          <div className="tabular-nums mt-1.5 text-2xl font-bold text-amber-700">
            {formatPersianNumber(kpi.pending)} نوبت
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">تعویض گلدان</div>
          <div className="tabular-nums mt-1.5 text-2xl font-bold text-emerald-800">
            {formatPersianNumber(kpi.repotting)} مورد
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">معاینه تخصصی گیاه</div>
          <div className="tabular-nums mt-1.5 text-2xl font-bold text-sky-800">
            {formatPersianNumber(kpi.checkup)} مورد
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجو بر اساس کد نوبت، نام مشتری، موبایل یا گیاه..."
            className="w-full rounded-lg border border-slate-300 py-1.5 pr-8 pl-3 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | ServiceAppointmentType)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="all">همه خدمات</option>
            <option value="repotting">تعویض گلدان</option>
            <option value="plant_checkup">معاینه گیاه</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ServiceAppointmentStatus)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="all">همه وضعیت‌ها</option>
            <option value="pending">در انتظار تایید</option>
            <option value="confirmed">تایید و رزرو شده</option>
            <option value="completed">انجام شده</option>
            <option value="cancelled">لغو شده</option>
          </select>
        </div>
      </div>

      {viewMode === 'calendar' ? (
        /* Interactive Jalali Calendar Grid + Selected Day Agenda */
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Calendar Month Grid */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">{monthData.monthTitle}</h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMonthOffset((m) => m - 1)}
                  className="cursor-pointer rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50"
                  title="ماه قبل"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMonthOffset(0);
                    setSelectedDateKey(monthData.todayNormalizedKey);
                  }}
                  className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  امروز
                </button>
                <button
                  type="button"
                  onClick={() => setMonthOffset((m) => m + 1)}
                  className="cursor-pointer rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50"
                  title="ماه بعد"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Weekday Header (Saturday First) */}
            <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-slate-500">
              {WEEKDAYS_SHORT.map((w) => (
                <div key={w} className="py-1.5">
                  {w}
                </div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: monthData.leadingBlanks }).map((_, idx) => (
                <div key={`blank-${idx}`} className="min-h-[78px] rounded-lg bg-slate-50/50" />
              ))}

              {monthData.days.map((day) => {
                const dayApps = appointmentsByDateKey.get(day.normalizedKey) || [];
                const repotCount = dayApps.filter((a) => a.serviceType === 'repotting').length;
                const checkCount = dayApps.filter((a) => a.serviceType === 'plant_checkup').length;
                const isSelected = selectedDayCell?.normalizedKey === day.normalizedKey;

                return (
                  <button
                    key={day.normalizedKey}
                    type="button"
                    onClick={() => setSelectedDateKey(day.normalizedKey)}
                    className={`flex min-h-[78px] cursor-pointer flex-col justify-between rounded-lg border p-2 text-right transition-colors ${
                      isSelected
                        ? 'border-emerald-700 bg-emerald-50/80 ring-1 ring-emerald-700'
                        : day.isToday
                          ? 'border-slate-400 bg-slate-50'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`tabular-nums text-xs font-bold ${
                          day.isToday ? 'text-emerald-800' : 'text-slate-800'
                        }`}
                      >
                        {formatPersianNumber(day.dayNumber)}
                      </span>
                      {dayApps.length > 0 && (
                        <span className="tabular-nums text-[10px] font-bold text-slate-600">
                          {formatPersianNumber(dayApps.length)}
                        </span>
                      )}
                    </div>

                    <div className="space-y-0.5 text-[10px]">
                      {repotCount > 0 && (
                        <div className="truncate font-medium text-emerald-800">
                          گلدان: {formatPersianNumber(repotCount)}
                        </div>
                      )}
                      {checkCount > 0 && (
                        <div className="truncate font-medium text-sky-800">
                          معاینه: {formatPersianNumber(checkCount)}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Day Slot Agenda */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <div className="text-xs text-slate-500">برنامه زمانی روز انتخاب‌شده</div>
                <h3 className="tabular-nums mt-0.5 text-base font-bold text-slate-900">
                  {selectedDayCell?.jalaliStr}
                  {selectedDayCell?.isToday ? ' (امروز)' : ''}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (selectedDayCell) setNewDateJalali(selectedDayCell.jalaliStr);
                  setShowCreateModal(true);
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-emerald-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>نوبت جدید</span>
              </button>
            </div>

            <div className="space-y-3">
              {TIME_SLOTS.map((slot) => {
                const slotApps = selectedDayAppointments.filter((a) => a.timeSlot === slot);
                return (
                  <div key={slot} className="rounded-lg border border-slate-200 p-3">
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="tabular-nums inline-flex items-center gap-1.5 font-bold text-slate-800">
                        <Clock className="h-3.5 w-3.5 text-emerald-700" />
                        <span>{slot}</span>
                      </span>
                      <span className="tabular-nums text-[11px] text-slate-500">
                        {formatPersianNumber(slotApps.length)} نوبت
                      </span>
                    </div>

                    {slotApps.length === 0 ? (
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>ظرفیت خالی</span>
                        <button
                          type="button"
                          onClick={() => {
                            if (selectedDayCell) setNewDateJalali(selectedDayCell.jalaliStr);
                            setNewSlot(slot);
                            setShowCreateModal(true);
                          }}
                          className="cursor-pointer font-medium text-emerald-700 hover:underline"
                        >
                          + رزرو این بازه
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {slotApps.map((app) => (
                          <div
                            key={app.id}
                            className="space-y-1.5 rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 font-bold text-slate-900">
                                {app.serviceType === 'repotting' ? (
                                  <Sprout className="h-3.5 w-3.5 text-emerald-700" />
                                ) : (
                                  <Stethoscope className="h-3.5 w-3.5 text-sky-700" />
                                )}
                                <span>{app.customerName}</span>
                              </span>
                              <span dir="ltr" className="font-mono-code text-[10px] text-slate-500">
                                {app.appointmentCode}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-600">
                              {app.plantName} · {app.potSizeOrCount} ·{' '}
                              {app.visitLocation === 'in_store' ? 'حضوری' : 'اعزام به محل'}
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-1">
                              <select
                                value={app.status}
                                onChange={(e) =>
                                  onUpdateAppointmentStatus(
                                    app.id,
                                    e.target.value as ServiceAppointmentStatus,
                                  )
                                }
                                className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px]"
                              >
                                <option value="pending">در انتظار تایید</option>
                                <option value="confirmed">تایید شده</option>
                                <option value="completed">انجام شد</option>
                                <option value="cancelled">لغو</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => setPreviewApt(app)}
                                className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-slate-700 hover:text-emerald-800"
                              >
                                <Printer className="h-3 w-3" />
                                <span>چاپ برگه</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* Tabular List View */
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[840px] border-collapse text-right text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3">کد نوبت</th>
                <th className="px-4 py-3">نوع خدمت</th>
                <th className="px-4 py-3">مشتری و موبایل</th>
                <th className="px-4 py-3">گیاه و حجم</th>
                <th className="px-4 py-3">تاریخ و ساعت</th>
                <th className="px-4 py-3">تعرفه برآوردی</th>
                <th className="px-4 py-3">وضعیت</th>
                <th className="px-4 py-3 text-center">برگه نوبت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAppointments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    هیچ نوبتی مطابق فیلتر انتخاب‌شده یافت نشد.
                  </td>
                </tr>
              ) : (
                filteredAppointments.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50">
                    <td dir="ltr" className="font-mono-code px-4 py-3 text-right font-semibold">
                      {app.appointmentCode}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {app.serviceType === 'repotting' ? 'تعویض گلدان' : 'معاینه گیاه'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{app.customerName}</div>
                      <div dir="ltr" className="tabular-nums text-right text-[11px] text-slate-500">
                        {app.customerPhone}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div>
                        {app.plantName} ({app.potSizeOrCount})
                      </div>
                      {app.symptomsOrNotes && (
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {app.symptomsOrNotes}
                        </div>
                      )}
                    </td>
                    <td className="tabular-nums px-4 py-3">
                      <div>
                        {app.preferredDateJalali} · {app.timeSlot}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {app.visitLocation === 'in_store' ? 'حضوری در فروشگاه' : 'اعزام به محل'}
                      </div>
                    </td>
                    <td className="tabular-nums px-4 py-3 font-bold text-emerald-800">
                      {formatPriceDisplay(app.estimatedFeeRials, currencyUnit)}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={app.status}
                        onChange={(e) =>
                          onUpdateAppointmentStatus(
                            app.id,
                            e.target.value as ServiceAppointmentStatus,
                          )
                        }
                        className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px]"
                      >
                        <option value="pending">{STATUS_LABELS.pending}</option>
                        <option value="confirmed">{STATUS_LABELS.confirmed}</option>
                        <option value="completed">{STATUS_LABELS.completed}</option>
                        <option value="cancelled">{STATUS_LABELS.cancelled}</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => setPreviewApt(app)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-slate-700 hover:bg-slate-100"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>چاپ</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Staff Quick-Book Appointment Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateSubmit}
            className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                ثبت نوبت جدید تعویض گلدان / معاینه گیاه
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="cursor-pointer rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setNewServiceType('repotting')}
                className={`cursor-pointer rounded-xl border p-3 text-right text-xs font-bold ${
                  newServiceType === 'repotting'
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                تعویض گلدان
              </button>
              <button
                type="button"
                onClick={() => setNewServiceType('plant_checkup')}
                className={`cursor-pointer rounded-xl border p-3 text-right text-xs font-bold ${
                  newServiceType === 'plant_checkup'
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                معاینه گیاه
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                انتخاب مشتری از پرونده CRM (یا ورود جدید)
              </label>
              <select
                value={newCustomerId}
                onChange={(e) => handleSelectCustomerPreset(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="custom">ثبت با نام و موبایل جدید...</option>
                {customers
                  .filter((c) => c.id !== 'cust-walkin')
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.phone})
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">نام مشتری *</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">موبایل *</label>
                <input
                  type="tel"
                  dir="ltr"
                  value={newMobile}
                  onChange={(e) => setNewMobile(toEnglishDigits(e.target.value))}
                  placeholder="09123456789"
                  className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">تاریخ شمسی</label>
                <input
                  type="text"
                  value={newDateJalali}
                  onChange={(e) => setNewDateJalali(e.target.value)}
                  className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">بازه زمانی</label>
                <select
                  value={newSlot}
                  onChange={(e) => setNewSlot(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
                >
                  {TIME_SLOTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">محل انجام</label>
                <select
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value as 'in_store' | 'on_site')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
                >
                  <option value="in_store">حضوری در فروشگاه</option>
                  <option value="on_site">اعزام به محل</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">نوع گیاه</label>
                <select
                  value={newPlant}
                  onChange={(e) => setNewPlant(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  {PLANT_PRESETS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">تعداد / سایز گلدان</label>
                <select
                  value={newPotSize}
                  onChange={(e) => setNewPotSize(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  {POT_PRESETS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <input
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="علائم گیاه یا خاک مورد نیاز (اختیاری)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />

            {createError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {createError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-xs text-slate-700"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-lg bg-emerald-700 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                ثبت نوبت در تقویم
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Appointment Ticket Modal */}
      {previewApt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">برگه نوبت کلینیک خاک دانه</h3>
                <div dir="ltr" className="font-mono-code text-right text-xs text-slate-500">
                  {previewApt.appointmentCode}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewApt(null)}
                className="no-print cursor-pointer rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">خدمت:</span>
                <strong>{previewApt.serviceType === 'repotting' ? 'تعویض گلدان' : 'معاینه گیاه'}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">مشتری:</span>
                <strong>{previewApt.customerName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">تلفن:</span>
                <strong dir="ltr">{previewApt.customerPhone}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">زمان:</span>
                <strong className="tabular-nums">
                  {previewApt.preferredDateJalali} · {previewApt.timeSlot}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">محل:</span>
                <strong className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  <span>{previewApt.visitLocation === 'in_store' ? 'فروشگاه' : 'اعزام به محل'}</span>
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">گیاه:</span>
                <strong>
                  {previewApt.plantName} ({previewApt.potSizeOrCount})
                </strong>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold">
                <span>تعرفه پایه:</span>
                <span className="tabular-nums text-emerald-800">
                  {formatPriceDisplay(previewApt.estimatedFeeRials, currencyUnit)}
                </span>
              </div>
            </div>

            <div className="no-print mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
              >
                <Printer className="h-4 w-4" />
                <span>چاپ</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewApt(null)}
                className="cursor-pointer rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white"
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
