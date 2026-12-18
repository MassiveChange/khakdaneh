import {
  CheckCircle2,
  MessageSquarePlus,
  Pencil,
  Phone,
  Search,
  ShoppingBag,
  UserPlus,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import {
  CrmInteraction,
  CrmInteractionType,
  CurrencyDisplayUnit,
  Customer,
  CustomerType,
  SalesInvoice,
  ServiceAppointment,
  ServiceAppointmentStatus,
} from '../types';
import {
  formatJalaliDateTime,
  formatPersianNumber,
  formatPriceDisplay,
} from '../utils/formatters';

interface CrmViewProps {
  customers: Customer[];
  interactions: CrmInteraction[];
  invoices: SalesInvoice[];
  appointments?: ServiceAppointment[];
  currencyUnit: CurrencyDisplayUnit;
  onSaveCustomer: (customer: Customer) => void;
  onAddInteraction: (interaction: Omit<CrmInteraction, 'id' | 'createdAt'>) => void;
  onToggleInteractionStatus: (id: string) => void;
  onUpdateAppointmentStatus?: (
    appointmentId: string,
    status: ServiceAppointmentStatus,
  ) => void;
  onStartOrderForCustomer: (customerId: string) => void;
  canManageCrm?: boolean;
  canOperatePos?: boolean;
  openCreateSignal?: number;
}

const CUSTOMER_TYPE_LABELS: Record<CustomerType, string> = {
  retail: 'مصرف‌کننده خانگی',
  wholesale: 'عمده‌فروش / همکار',
  landscaper: 'مجری فضای سبز',
  greenhouse: 'گلخانه و باغداری',
};

const INTERACTION_TYPE_LABELS: Record<CrmInteractionType, string> = {
  call: 'تماس تلفنی',
  visit: 'مراجعه حضوری',
  quote: 'ارسال پیش‌فاکتور',
  support: 'پشتیبانی و مشاوره',
  followup: 'پیگیری فروش',
};

export function CrmView({
  customers,
  interactions,
  invoices,
  appointments = [],
  currencyUnit,
  onSaveCustomer,
  onAddInteraction,
  onToggleInteractionStatus,
  onUpdateAppointmentStatus,
  onStartOrderForCustomer,
  canManageCrm = true,
  canOperatePos = true,
  openCreateSignal = 0,
}: CrmViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<CustomerType | 'all'>('all');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(
    customers[0]?.id || 'cust-walkin',
  );
  const [showForm, setShowForm] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  // Customer form state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [city, setCity] = useState('شیراز');
  const [address, setAddress] = useState('');
  const [custType, setCustType] = useState<CustomerType>('retail');
  const [notes, setNotes] = useState('');

  // CRM interaction form state
  const [intType, setIntType] = useState<CrmInteractionType>('call');
  const [intSummary, setIntSummary] = useState('');
  const [nextFollowUp, setNextFollowUp] = useState('');

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (typeFilter !== 'all' && c.type !== typeFilter) return false;
      if (q) {
        const hay = `${c.name} ${c.phone} ${c.companyName || ''} ${c.city || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [customers, search, typeFilter]);

  const selectedCustomer =
    customers.find((c) => c.id === selectedCustomerId) || filteredCustomers[0] || customers[0];

  const customerInvoices = useMemo(() => {
    if (!selectedCustomer) return [];
    return invoices.filter((i) => i.customerId === selectedCustomer.id);
  }, [invoices, selectedCustomer]);

  const customerInteractions = useMemo(() => {
    if (!selectedCustomer) return [];
    return interactions.filter((x) => x.customerId === selectedCustomer.id);
  }, [interactions, selectedCustomer]);

  const customerAppointments = useMemo(() => {
    if (!selectedCustomer) return [];
    return appointments.filter(
      (a) =>
        a.customerId === selectedCustomer.id ||
        (selectedCustomer.phone !== '—' && a.customerPhone === selectedCustomer.phone),
    );
  }, [appointments, selectedCustomer]);

  const totalDebtors = customers.filter((c) => c.balanceRials > 0).length;
  const openFollowups = interactions.filter((x) => x.status !== 'done').length;

  const openCreateForm = () => {
    setEditingCustomer(null);
    setName('');
    setPhone('');
    setCompanyName('');
    setNationalId('');
    setCity('شیراز');
    setAddress('');
    setCustType('retail');
    setNotes('');
    setShowForm(true);
  };

  useEffect(() => {
    if (openCreateSignal > 0 && canManageCrm) {
      openCreateForm();
    }
  }, [openCreateSignal, canManageCrm]);

  const openEditForm = (c: Customer) => {
    setEditingCustomer(c);
    setName(c.name);
    setPhone(c.phone);
    setCompanyName(c.companyName || '');
    setNationalId(c.nationalId || '');
    setCity(c.city || '');
    setAddress(c.address || '');
    setCustType(c.type);
    setNotes(c.notes || '');
    setShowForm(true);
  };

  const handleSaveCustomerForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const nowIso = new Date().toISOString();
    const record: Customer = editingCustomer
      ? {
          ...editingCustomer,
          name: name.trim(),
          phone: phone.trim() || '—',
          companyName: companyName.trim() || undefined,
          nationalId: nationalId.trim() || undefined,
          city: city.trim() || undefined,
          address: address.trim() || undefined,
          type: custType,
          notes: notes.trim() || undefined,
          updatedAt: nowIso,
        }
      : {
          id: `cust-${Date.now()}`,
          name: name.trim(),
          phone: phone.trim() || '—',
          companyName: companyName.trim() || undefined,
          nationalId: nationalId.trim() || undefined,
          city: city.trim() || undefined,
          address: address.trim() || undefined,
          type: custType,
          notes: notes.trim() || undefined,
          balanceRials: 0,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
    onSaveCustomer(record);
    setSelectedCustomerId(record.id);
    setShowForm(false);
  };

  const handleCreateInteraction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer || !intSummary.trim()) return;
    onAddInteraction({
      customerId: selectedCustomer.id,
      customerName: selectedCustomer.name,
      type: intType,
      status: nextFollowUp.trim() ? 'scheduled' : 'open',
      summary: intSummary.trim(),
      nextFollowUpDate: nextFollowUp.trim() || undefined,
    });
    setIntSummary('');
    setNextFollowUp('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            مدیریت مشتریان و ارتباط با مشتری (CRM)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            تعریف پرونده مشتریان، دسته‌بندی خریداران، پیگیری تماس‌ها و سوابق خرید شرکت خاک دانه
          </p>
        </div>

        {canManageCrm && (
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex cursor-pointer items-center gap-2 self-start whitespace-nowrap rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
          >
            <UserPlus className="h-4 w-4" />
            <span>تعریف مشتری جدید</span>
          </button>
        )}
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">تعداد کل مشتریان</div>
          <div className="tabular-nums mt-1.5 text-2xl font-bold text-slate-900">
            {formatPersianNumber(customers.length)} پرونده
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">مشتریان دارای مانده حساب بدهکار</div>
          <div className="tabular-nums mt-1.5 text-2xl font-bold text-amber-700">
            {formatPersianNumber(totalDebtors)} مشتری
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">پیگیری‌های باز CRM</div>
          <div className="tabular-nums mt-1.5 text-2xl font-bold text-slate-900">
            {formatPersianNumber(openFollowups)} مورد
          </div>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSaveCustomerForm}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
        >
          <h2 className="text-base font-bold text-slate-900">
            {editingCustomer ? 'ویرایش مشخصات مشتری' : 'ثبت پرونده مشتری جدید'}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">نام و نام خانوادگی</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">شماره تماس</label>
              <input
                type="text"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">نوع مشتری</label>
              <select
                value={custType}
                onChange={(e) => setCustType(e.target.value as CustomerType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                {(Object.keys(CUSTOMER_TYPE_LABELS) as CustomerType[]).map((k) => (
                  <option key={k} value={k}>
                    {CUSTOMER_TYPE_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">نام مجموعه / شرکت</label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">کد ملی / شناسه</label>
              <input
                type="text"
                dir="ltr"
                value={nationalId}
                onChange={(e) => setNationalId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">شهر</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">نشانی</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">یادداشت CRM</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs text-slate-700"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
            >
              ذخیره پرونده مشتری
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Customer Directory */}
        <div className="space-y-3 lg:col-span-5">
          <div className="flex gap-2 rounded-xl border border-slate-200 bg-white p-3">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجوی نام، تلفن یا شهر..."
                className="w-full rounded-lg border border-slate-300 py-1.5 pr-8 pl-2 text-xs"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as CustomerType | 'all')}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="all">همه گروه‌ها</option>
              {(Object.keys(CUSTOMER_TYPE_LABELS) as CustomerType[]).map((k) => (
                <option key={k} value={k}>
                  {CUSTOMER_TYPE_LABELS[k]}
                </option>
              ))}
            </select>
          </div>

          <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {filteredCustomers.map((c) => {
              const active = selectedCustomer?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCustomerId(c.id)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-right transition-colors ${
                    active ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-slate-900">{c.name}</div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {CUSTOMER_TYPE_LABELS[c.type]} · {c.city || '—'}
                    </div>
                  </div>
                  <div className="shrink-0 text-left">
                    <div dir="ltr" className="tabular-nums text-xs text-slate-700">
                      {c.phone}
                    </div>
                    {c.balanceRials > 0 && (
                      <div className="tabular-nums mt-0.5 text-[11px] font-semibold text-amber-700">
                        بدهی: {formatPriceDisplay(c.balanceRials, currencyUnit)}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Customer CRM Workspace */}
        <div className="space-y-5 lg:col-span-7">
          {selectedCustomer && (
            <>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{selectedCustomer.name}</h2>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{CUSTOMER_TYPE_LABELS[selectedCustomer.type]}</span>
                      {selectedCustomer.companyName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{selectedCustomer.companyName}</span>
                        </>
                      )}
                      {selectedCustomer.city && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{selectedCustomer.city}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {canManageCrm && (
                      <button
                        type="button"
                        onClick={() => openEditForm(selectedCustomer)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>ویرایش</span>
                      </button>
                    )}
                    {canOperatePos && (
                      <button
                        type="button"
                        onClick={() => onStartOrderForCustomer(selectedCustomer.id)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        <span>ثبت سفارش در فروشگاه</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                  <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <div className="text-slate-500">تلفن تماس</div>
                    <div dir="ltr" className="tabular-nums mt-1 flex items-center justify-end gap-1.5 font-semibold text-slate-900">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      <span>{selectedCustomer.phone}</span>
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <div className="text-slate-500">تعداد فاکتورهای ثبت‌شده</div>
                    <div className="tabular-nums mt-1 font-semibold text-slate-900">
                      {formatPersianNumber(customerInvoices.length)} فاکتور
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <div className="text-slate-500">مانده حساب مشتری</div>
                    <div
                      className={`tabular-nums mt-1 font-bold ${
                        selectedCustomer.balanceRials > 0
                          ? 'text-amber-700'
                          : 'text-emerald-800'
                      }`}
                    >
                      {selectedCustomer.balanceRials > 0
                        ? `بدهکار: ${formatPriceDisplay(selectedCustomer.balanceRials, currencyUnit)}`
                        : 'تسویه کامل'}
                    </div>
                  </div>
                </div>

                {selectedCustomer.address && (
                  <div className="mt-3 text-xs text-slate-600">
                    نشانی: {selectedCustomer.address}
                  </div>
                )}
              </div>

              {/* CRM Interaction & Follow-up Log */}
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="mb-3 text-sm font-bold text-slate-900">
                  ثبت تماس، پیگیری و یادداشت CRM
                </h3>
                {canManageCrm && (
                  <form onSubmit={handleCreateInteraction} className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <select
                        value={intType}
                        onChange={(e) => setIntType(e.target.value as CrmInteractionType)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        {(Object.keys(INTERACTION_TYPE_LABELS) as CrmInteractionType[]).map((k) => (
                          <option key={k} value={k}>
                            {INTERACTION_TYPE_LABELS[k]}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={nextFollowUp}
                        onChange={(e) => setNextFollowUp(e.target.value)}
                        placeholder="تاریخ پیگیری بعدی (مثلاً ۱۴۰۵/۱۰/۰۲ - اختیاری)"
                        className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={intSummary}
                        onChange={(e) => setIntSummary(e.target.value)}
                        placeholder="خلاصه مذاکره، درخواست قیمت، یا نتیجه تماس..."
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                      <button
                        type="submit"
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
                      >
                        <MessageSquarePlus className="h-3.5 w-3.5" />
                        <span>ثبت</span>
                      </button>
                    </div>
                  </form>
                )}

                <div className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {customerInteractions.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500">
                      هنوز تماسی یا پیگیری برای این مشتری ثبت نشده است.
                    </div>
                  ) : (
                    customerInteractions.map((item) => (
                      <div key={item.id} className="flex items-start justify-between gap-3 p-3 text-xs">
                        <div>
                          <div className="font-semibold text-slate-900">
                            {INTERACTION_TYPE_LABELS[item.type]} ·{' '}
                            <span className="font-normal text-slate-500">
                              {formatJalaliDateTime(item.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-slate-700">{item.summary}</p>
                          {item.nextFollowUpDate && (
                            <div className="mt-1 text-[11px] text-amber-700">
                              پیگیری بعدی: {item.nextFollowUpDate}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleInteractionStatus(item.id)}
                          className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium ${
                            item.status === 'done'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          <span>{item.status === 'done' ? 'انجام شد' : 'باز / در انتظار'}</span>
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Customer Repotting & Plant Checkup Appointments */}
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="mb-3 text-sm font-bold text-slate-900">
                  نوبت‌های تعویض گلدان و معاینه گیاه ({formatPersianNumber(customerAppointments.length)})
                </h3>
                {customerAppointments.length === 0 ? (
                  <div className="rounded-lg border border-slate-100 bg-slate-50 p-4 text-center text-xs text-slate-500">
                    نوبت خدماتی برای این مشتری ثبت نشده است.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {customerAppointments.map((app) => (
                      <div
                        key={app.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-3 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">
                            {app.serviceType === 'repotting' ? 'تعویض گلدان' : 'معاینه گیاه'} —{' '}
                            {app.plantName} ({app.potSizeOrCount})
                          </div>
                          <div className="tabular-nums mt-0.5 text-[11px] text-slate-500">
                            {app.preferredDateJalali} · {app.timeSlot} · کد{' '}
                            <span dir="ltr" className="font-mono-code">
                              {app.appointmentCode}
                            </span>
                          </div>
                          {app.symptomsOrNotes && (
                            <div className="mt-0.5 text-[11px] text-slate-600">
                              {app.symptomsOrNotes}
                            </div>
                          )}
                        </div>
                        {canManageCrm && onUpdateAppointmentStatus ? (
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
                            <option value="pending">در انتظار تایید</option>
                            <option value="confirmed">تایید نهایی</option>
                            <option value="completed">انجام شده</option>
                            <option value="cancelled">لغو</option>
                          </select>
                        ) : (
                          <span className="font-medium text-emerald-800">{app.status}</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
