import {
  BookOpen,
  Building2,
  Check,
  CreditCard,
  Download,
  FileSpreadsheet,
  Plus,
  Search,
  ShieldCheck,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccountingCategory,
  AccountingEntry,
  AccountingEntryType,
  ChequeDirection,
  ChequeRecord,
  ChequeStatus,
  CurrencyDisplayUnit,
  Customer,
  PaymentMethod,
  SalesInvoice,
  SupplierPurchase,
} from '../types';
import {
  formatJalaliDateOnly,
  formatJalaliDateTime,
  formatPersianNumber,
  formatPriceDisplay,
  toEnglishDigits,
} from '../utils/formatters';

interface AccountingViewProps {
  entries: AccountingEntry[];
  customers: Customer[];
  invoices: SalesInvoice[];
  cheques: ChequeRecord[];
  purchases: SupplierPurchase[];
  currencyUnit: CurrencyDisplayUnit;
  companyCardNumber: string;
  companyCardOwner: string;
  companyBankName: string;
  companySheba: string;
  openAddSignal?: number;
  onAddEntry: (payload: {
    type: AccountingEntryType;
    category: AccountingCategory;
    categoryLabel: string;
    title: string;
    amountRials: number;
    paymentMethod: PaymentMethod;
    customerId?: string;
    notes?: string;
  }) => void;
  onSettleCustomerDebt: (customerId: string, amountRials: number, method: PaymentMethod) => void;
  onAddCheque: (payload: Omit<ChequeRecord, 'id' | 'createdAt' | 'createdAtJalali'>) => void;
  onUpdateChequeStatus: (chequeId: string, status: ChequeStatus) => void;
  onAddPurchase: (payload: Omit<SupplierPurchase, 'id' | 'createdAt' | 'createdAtJalali'>) => void;
  onSettlePurchase: (purchaseId: string, method: PaymentMethod) => void;
  onUpdateBankSettings: (payload: {
    companyCardNumber: string;
    companyCardOwner: string;
    companyBankName: string;
    companySheba: string;
  }) => void;
}

const CATEGORY_OPTIONS: {
  id: AccountingCategory;
  label: string;
  type: AccountingEntryType;
}[] = [
  { id: 'sales_revenue', label: 'فروش کالا و خدمات', type: 'income' },
  { id: 'other_income', label: 'سایر درآمدها', type: 'income' },
  { id: 'inventory_purchase', label: 'خرید کالا و مواد اولیه', type: 'expense' },
  { id: 'shipping_logistics', label: 'حمل و نقل و باربری', type: 'expense' },
  { id: 'rent_utilities', label: 'اجاره، آب، برق و انبارداری', type: 'expense' },
  { id: 'salary_wages', label: 'حقوق و دستمزد', type: 'expense' },
  { id: 'marketing', label: 'تبلیغات و باسلام', type: 'expense' },
  { id: 'other_expense', label: 'سایر هزینه‌های جاری', type: 'expense' },
];

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'نقدی',
  pos: 'کارتخوان (POS)',
  card_transfer: 'کارت به کارت',
  online_gateway: 'درگاه آنلاین',
  credit_check: 'اعتباری / چکی',
};

const BANK_OPTIONS = [
  'بانک ملی ایران',
  'بانک ملت',
  'بانک صادرات',
  'بانک تجارت',
  'بانک پاسارگاد',
  'بانک سامان',
  'بانک پارسیان',
  'بانک سپه',
  'بانک کشاورزی',
];

const CHEQUE_STATUS_LABELS: Record<ChequeStatus, string> = {
  pending: 'در جریان وصول',
  cleared: 'پاس شده',
  bounced: 'برگشت خورده',
  endorsed: 'خرج‌شده (واگذارشده)',
};

export function AccountingView({
  entries,
  customers,
  invoices,
  cheques,
  purchases,
  currencyUnit,
  companyCardNumber,
  companyCardOwner,
  companyBankName,
  companySheba,
  openAddSignal,
  onAddEntry,
  onSettleCustomerDebt,
  onAddCheque,
  onUpdateChequeStatus,
  onAddPurchase,
  onSettlePurchase,
  onUpdateBankSettings,
}: AccountingViewProps) {
  const [subTab, setSubTab] = useState<'journal' | 'cheques' | 'suppliers' | 'ledger_vat'>(
    'journal',
  );

  // Journal form state
  const titleInputRef = useRef<HTMLInputElement>(null);
  const [entryType, setEntryType] = useState<'income' | 'expense'>('expense');
  const [category, setCategory] = useState<AccountingCategory>('inventory_purchase');
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card_transfer');
  const [notes, setNotes] = useState('');
  const [filterType, setFilterType] = useState<'all' | AccountingEntryType>('all');
  const [search, setSearch] = useState('');

  // Sayadi Cheque form state
  const [chequeDirection, setChequeDirection] = useState<ChequeDirection>('received');
  const [sayadiId, setSayadiId] = useState('');
  const [chequeNumber, setChequeNumber] = useState('');
  const [bankName, setBankName] = useState(BANK_OPTIONS[0]);
  const [partyName, setPartyName] = useState('');
  const [chequeCustomerId, setChequeCustomerId] = useState('');
  const [chequeAmountInput, setChequeAmountInput] = useState('');
  const [chequeDueDate, setChequeDueDate] = useState(
    formatJalaliDateOnly(new Date(Date.now() + 30 * 86400000).toISOString()),
  );
  const [chequeNotes, setChequeNotes] = useState('');
  const [chequeError, setChequeError] = useState('');
  const [chequeStatusFilter, setChequeStatusFilter] = useState<'all' | ChequeStatus>('all');

  // Supplier purchase form state
  const [suppInvNumber, setSuppInvNumber] = useState('');
  const [suppName, setSuppName] = useState('');
  const [suppPhone, setSuppPhone] = useState('');
  const [suppDesc, setSuppDesc] = useState('');
  const [suppTotalInput, setSuppTotalInput] = useState('');
  const [suppPaidInput, setSuppPaidInput] = useState('');
  const [suppMethod, setSuppMethod] = useState<PaymentMethod>('card_transfer');

  // Bank & Card Settings state
  const [cardNumEdit, setCardNumEdit] = useState(companyCardNumber);
  const [cardOwnerEdit, setCardOwnerEdit] = useState(companyCardOwner);
  const [bankNameEdit, setBankNameEdit] = useState(companyBankName);
  const [shebaEdit, setShebaEdit] = useState(companySheba);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');

  useEffect(() => {
    if (openAddSignal && openAddSignal > 0) {
      setSubTab('journal');
      setTimeout(() => titleInputRef.current?.focus(), 60);
    }
  }, [openAddSignal]);

  const toRials = (val: string) => {
    const num = Number(toEnglishDigits(val).replace(/[,،\s]/g, '')) || 0;
    return Math.max(0, currencyUnit === 'toman' ? num * 10 : num);
  };

  const debtorCustomers = useMemo(
    () => customers.filter((c) => c.balanceRials > 0),
    [customers],
  );

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    const byMethod: Record<PaymentMethod, number> = {
      cash: 0,
      pos: 0,
      card_transfer: 0,
      online_gateway: 0,
      credit_check: 0,
    };

    for (const e of entries) {
      if (e.type === 'income' || e.type === 'receivable_payment') {
        income += e.amountRials;
        byMethod[e.paymentMethod] = (byMethod[e.paymentMethod] || 0) + e.amountRials;
      } else if (e.type === 'expense') {
        expense += e.amountRials;
      }
    }

    const totalReceivables = debtorCustomers.reduce((sum, c) => sum + c.balanceRials, 0);
    const totalPayables = purchases.reduce(
      (sum, p) => sum + Math.max(0, p.totalRials - p.paidRials),
      0,
    );
    const pendingReceivedCheques = cheques
      .filter((c) => c.direction === 'received' && c.status === 'pending')
      .reduce((s, c) => s + c.amountRials, 0);
    const pendingPaidCheques = cheques
      .filter((c) => c.direction === 'paid' && c.status === 'pending')
      .reduce((s, c) => s + c.amountRials, 0);
    const collectedVat10 = invoices.reduce((s, inv) => s + inv.taxRials, 0);

    return {
      income,
      expense,
      netProfit: income - expense,
      totalReceivables,
      totalPayables,
      pendingReceivedCheques,
      pendingPaidCheques,
      collectedVat10,
      byMethod,
    };
  }, [entries, debtorCustomers, purchases, cheques, invoices]);

  // Chart of Accounts Trial Balance (دفتر کل و تراز آزمایشی استاندارد ۱۴۰۵)
  const trialBalanceRows = useMemo(() => {
    const cashReceipts = entries
      .filter((e) => e.type !== 'expense' && e.paymentMethod === 'cash')
      .reduce((s, e) => s + e.amountRials, 0);
    const cashPayments = entries
      .filter((e) => e.type === 'expense' && e.paymentMethod === 'cash')
      .reduce((s, e) => s + e.amountRials, 0);

    const bankReceipts = entries
      .filter(
        (e) =>
          e.type !== 'expense' &&
          (e.paymentMethod === 'pos' ||
            e.paymentMethod === 'card_transfer' ||
            e.paymentMethod === 'online_gateway'),
      )
      .reduce((s, e) => s + e.amountRials, 0);
    const bankPayments = entries
      .filter(
        (e) =>
          e.type === 'expense' &&
          (e.paymentMethod === 'pos' ||
            e.paymentMethod === 'card_transfer' ||
            e.paymentMethod === 'online_gateway'),
      )
      .reduce((s, e) => s + e.amountRials, 0);

    const salesRev = entries
      .filter((e) => e.category === 'sales_revenue' || e.category === 'other_income')
      .reduce((s, e) => s + e.amountRials, 0);
    const cogsPurchase = entries
      .filter((e) => e.category === 'inventory_purchase')
      .reduce((s, e) => s + e.amountRials, 0);
    const opExpenses = entries
      .filter((e) => e.type === 'expense' && e.category !== 'inventory_purchase')
      .reduce((s, e) => s + e.amountRials, 0);

    return [
      {
        code: '۱۰۱',
        account: 'صندوق نقدی فروشگاه',
        debit: cashReceipts,
        credit: cashPayments,
      },
      {
        code: '۱۰۲',
        account: 'موجودی بانک، کارتخوان (POS) و کارت‌به‌کارت',
        debit: bankReceipts,
        credit: bankPayments,
      },
      {
        code: '۱۰۳',
        account: 'حساب‌های دریافتنی تجاری (بدهی مشتریان)',
        debit: totals.totalReceivables,
        credit: 0,
      },
      {
        code: '۱۰۴',
        account: 'اسناد دریافتنی (چک‌های صیادی در جریان)',
        debit: totals.pendingReceivedCheques,
        credit: 0,
      },
      {
        code: '۲۰۱',
        account: 'حساب‌های پرداختنی (بستانکاران و تامین‌کنندگان)',
        debit: 0,
        credit: totals.totalPayables,
      },
      {
        code: '۲۰۲',
        account: 'اسناد پرداختنی (چک‌های صیادی صادره)',
        debit: 0,
        credit: totals.pendingPaidCheques,
      },
      {
        code: '۲۰۳',
        account: 'مالیات بر ارزش افزوده ۱۰٪ (قانون بودجه ۱۴۰۵)',
        debit: 0,
        credit: totals.collectedVat10,
      },
      {
        code: '۴۰۱',
        account: 'درآمد فروش کالا و خدمات گیاهی',
        debit: 0,
        credit: salesRev,
      },
      {
        code: '۵۰۱',
        account: 'بهای تمام‌شده و خرید موجودی کالا',
        debit: cogsPurchase,
        credit: 0,
      },
      {
        code: '۶۰۱',
        account: 'هزینه‌های عملیاتی، حمل، اجاره و حقوق',
        debit: opExpenses,
        credit: 0,
      },
    ];
  }, [entries, totals]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (filterType !== 'all' && e.type !== filterType) return false;
      if (q) {
        const hay = `${e.title} ${e.categoryLabel} ${e.customerName || ''} ${e.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, filterType, search]);

  const filteredCheques = useMemo(() => {
    if (chequeStatusFilter === 'all') return cheques;
    return cheques.filter((c) => c.status === chequeStatusFilter);
  }, [cheques, chequeStatusFilter]);

  const handleSubmitJournal = (e: React.FormEvent) => {
    e.preventDefault();
    const amountRials = toRials(amountInput);
    if (!title.trim() || amountRials <= 0) return;

    const catObj = CATEGORY_OPTIONS.find((c) => c.id === category);
    onAddEntry({
      type: entryType,
      category,
      categoryLabel: catObj?.label || 'سایر',
      title: title.trim(),
      amountRials,
      paymentMethod,
      notes: notes.trim() || undefined,
    });
    setTitle('');
    setAmountInput('');
    setNotes('');
  };

  const handleSubmitCheque = (e: React.FormEvent) => {
    e.preventDefault();
    setChequeError('');
    const cleanSayadi = toEnglishDigits(sayadiId).replace(/\D/g, '');
    const amountRials = toRials(chequeAmountInput);
    if (cleanSayadi.length !== 16) {
      setChequeError('شناسه صیادی باید دقیقاً ۱۶ رقم باشد.');
      return;
    }
    if (!partyName.trim() || amountRials <= 0 || !chequeNumber.trim()) {
      setChequeError('لطفاً شماره چک، نام طرف حساب و مبلغ معتبر را وارد کنید.');
      return;
    }

    onAddCheque({
      direction: chequeDirection,
      sayadiId: cleanSayadi,
      chequeNumber: toEnglishDigits(chequeNumber.trim()),
      bankName,
      partyName: partyName.trim(),
      customerId: chequeCustomerId || undefined,
      amountRials,
      dueDateJalali: chequeDueDate.trim(),
      status: 'pending',
      notes: chequeNotes.trim() || undefined,
    });

    setSayadiId('');
    setChequeNumber('');
    setPartyName('');
    setChequeCustomerId('');
    setChequeAmountInput('');
    setChequeNotes('');
  };

  const handleSubmitPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    const totalRials = toRials(suppTotalInput);
    const paidRials = suppPaidInput.trim() === '' ? totalRials : Math.min(totalRials, toRials(suppPaidInput));
    if (!suppName.trim() || !suppDesc.trim() || totalRials <= 0) return;

    onAddPurchase({
      invoiceNumber: suppInvNumber.trim() || `BUY-${purchases.length + 101}`,
      supplierName: suppName.trim(),
      supplierPhone: suppPhone.trim() || undefined,
      description: suppDesc.trim(),
      totalRials,
      paidRials,
      paymentMethod: suppMethod,
    });

    setSuppInvNumber('');
    setSuppName('');
    setSuppPhone('');
    setSuppDesc('');
    setSuppTotalInput('');
    setSuppPaidInput('');
  };

  const handleSaveBankConfig = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateBankSettings({
      companyCardNumber: cardNumEdit.trim(),
      companyCardOwner: cardOwnerEdit.trim(),
      companyBankName: bankNameEdit.trim(),
      companySheba: shebaEdit.trim().toUpperCase(),
    });
    setSettingsSavedMsg('اطلاعات حساب بانکی، کارت‌به‌کارت و شماره شبا ذخیره شد.');
    setTimeout(() => setSettingsSavedMsg(''), 3500);
  };

  const handleExportJournalCsv = () => {
    const unitLabel = currencyUnit === 'toman' ? 'تومان' : 'ریال';
    const headers = ['تاریخ', 'نوع سند', 'سرفصل', 'شرح', `مبلغ (${unitLabel})`, 'روش پرداخت', 'مشتری'];
    const rows = filteredEntries.map((e) => [
      e.createdAtJalali,
      e.type === 'expense' ? 'هزینه' : e.type === 'receivable_payment' ? 'دریافت بدهی' : 'درآمد',
      `"${e.categoryLabel}"`,
      `"${e.title.replace(/"/g, '""')}"`,
      currencyUnit === 'toman' ? Math.round(e.amountRials / 10) : e.amountRials,
      PAYMENT_LABELS[e.paymentMethod],
      `"${e.customerName || ''}"`,
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `khakdaneh-accounting-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            حسابداری استاندارد ایران ۱۴۰۵، چک صیادی و دفتر کل
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            دفتر روزنامه، مدیریت چک‌های صیادی، حساب تامین‌کنندگان، تراز آزمایشی کل، مالیات ارزش افزوده ۱۰٪ و تنظیمات بانکی
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportJournalCsv}
          className="inline-flex cursor-pointer items-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-4 w-4" />
          <span>خروجی دفتر روزنامه (CSV)</span>
        </button>
      </div>

      {/* 4-Column Accounting KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">مجموع دریافتی و درآمدها</div>
          <div className="tabular-nums mt-1.5 text-xl font-bold text-emerald-800">
            {formatPriceDisplay(totals.income, currencyUnit)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            مالیات ارزش افزوده ۱۰٪: {formatPriceDisplay(totals.collectedVat10, currencyUnit)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">مجموع هزینه‌ها و خریدها</div>
          <div className="tabular-nums mt-1.5 text-xl font-bold text-red-700">
            {formatPriceDisplay(totals.expense, currencyUnit)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            تراز خالص: {formatPriceDisplay(totals.netProfit, currencyUnit)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">مطالبات و چک‌های دریافتی در جریان</div>
          <div className="tabular-nums mt-1.5 text-xl font-bold text-amber-700">
            {formatPriceDisplay(totals.totalReceivables + totals.pendingReceivedCheques, currencyUnit)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            چک دریافتنی: {formatPriceDisplay(totals.pendingReceivedCheques, currencyUnit)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">بدهی تامین‌کنندگان و چک صادره</div>
          <div className="tabular-nums mt-1.5 text-xl font-bold text-slate-900">
            {formatPriceDisplay(totals.totalPayables + totals.pendingPaidCheques, currencyUnit)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            چک پرداختنی: {formatPriceDisplay(totals.pendingPaidCheques, currencyUnit)}
          </div>
        </div>
      </div>

      {/* Accounting Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5">
        <button
          type="button"
          onClick={() => setSubTab('journal')}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
            subTab === 'journal'
              ? 'bg-[#111C17] text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>دفتر روزنامه و وصول مطالبات</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('cheques')}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
            subTab === 'cheques'
              ? 'bg-[#111C17] text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>چک‌های صیادی ({formatPersianNumber(cheques.length)})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('suppliers')}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
            subTab === 'suppliers'
              ? 'bg-[#111C17] text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Building2 className="h-3.5 w-3.5" />
          <span>تامین‌کنندگان و فاکتور خرید ({formatPersianNumber(purchases.length)})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('ledger_vat')}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
            subTab === 'ledger_vat'
              ? 'bg-[#111C17] text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" />
          <span>تراز آزمایشی، مالیات ۱۴۰۵ و کارت بانکی</span>
        </button>
      </div>

      {subTab === 'journal' && (
        <>
          {/* Cash / Bank / Channel Breakdown */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-3 text-xs font-semibold text-slate-700">
              تفکیک ورودی نقدینگی بر اساس روش پرداخت
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((m) => (
                <div key={m} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
                  <div className="text-slate-500">{PAYMENT_LABELS[m]}</div>
                  <div className="tabular-nums mt-1 font-bold text-slate-900">
                    {formatPriceDisplay(totals.byMethod[m] || 0, currencyUnit)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Manual Voucher / Income & Expense Form */}
            <form
              onSubmit={handleSubmitJournal}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5"
            >
              <h2 className="text-base font-bold text-slate-900">ثبت سند درآمد یا هزینه</h2>

              <div className="flex gap-2 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setEntryType('expense');
                    setCategory('inventory_purchase');
                  }}
                  className={`flex-1 cursor-pointer rounded-md py-1.5 text-xs font-medium ${
                    entryType === 'expense'
                      ? 'bg-white text-red-700 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  ثبت هزینه (-)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEntryType('income');
                    setCategory('other_income');
                  }}
                  className={`flex-1 cursor-pointer rounded-md py-1.5 text-xs font-medium ${
                    entryType === 'income'
                      ? 'bg-white text-emerald-800 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  ثبت درآمد (+)
                </button>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">سرفصل حساب</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as AccountingCategory)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {CATEGORY_OPTIONS.filter((c) => c.type === entryType).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">شرح سند</label>
                <input
                  ref={titleInputRef}
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: خرید کیسه بسته‌بندی یا کرایه باربری"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    مبلغ ({currencyUnit === 'toman' ? 'تومان' : 'ریال'})
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">حساب / روش</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  >
                    {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((m) => (
                      <option key={m} value={m}>
                        {PAYMENT_LABELS[m]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="توضیحات تکمیلی (اختیاری)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />

              <button
                type="submit"
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-emerald-700 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <Plus className="h-4 w-4" />
                <span>ثبت در دفتر روزنامه</span>
              </button>
            </form>

            {/* Accounts Receivable (Debtors) */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
              <h2 className="mb-3 text-base font-bold text-slate-900">
                حساب‌های دریافتنی (بدهی مشتریان) — {formatPersianNumber(debtorCustomers.length)} مورد
              </h2>

              {debtorCustomers.length === 0 ? (
                <div className="rounded-lg border border-slate-100 bg-slate-50 p-8 text-center text-xs text-slate-500">
                  در حال حاضر هیچ مشتری بدهکاری وجود ندارد و تمام حساب‌ها تسویه هستند.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {debtorCustomers.map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-900">{c.name}</div>
                        <div className="mt-0.5 text-slate-500">تلفن: {c.phone}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="tabular-nums font-bold text-amber-700">
                          {formatPriceDisplay(c.balanceRials, currencyUnit)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSettleCustomerDebt(c.id, c.balanceRials, 'card_transfer')}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>ثبت تسویه کامل</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* General Journal Ledger */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <h2 className="text-base font-bold text-slate-900">
                دفتر روزنامه اسناد مالی ({formatPersianNumber(filteredEntries.length)} سند)
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="جستجوی شرح سند..."
                    className="rounded-lg border border-slate-300 py-1.5 pr-8 pl-3 text-xs"
                  />
                </div>

                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as 'all' | AccountingEntryType)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="all">همه اسناد</option>
                  <option value="income">درآمدها و فروش</option>
                  <option value="receivable_payment">تسویه بدهی</option>
                  <option value="expense">هزینه‌ها</option>
                </select>
              </div>
            </div>

            <div className="max-h-96 overflow-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-right text-xs">
                <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">زمان ثبت</th>
                    <th className="px-3 py-2.5">نوع</th>
                    <th className="px-3 py-2.5">سرفصل</th>
                    <th className="px-3 py-2.5">شرح سند</th>
                    <th className="px-3 py-2.5">روش پرداخت</th>
                    <th className="px-3 py-2.5">مبلغ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEntries.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        هنوز سند مالی ثبت نشده است.
                      </td>
                    </tr>
                  ) : (
                    filteredEntries.map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50">
                        <td className="tabular-nums px-3 py-2.5 text-slate-500">
                          {formatJalaliDateTime(entry.createdAt)}
                        </td>
                        <td className="px-3 py-2.5 font-medium">
                          <span
                            className={
                              entry.type === 'expense' ? 'text-red-700' : 'text-emerald-700'
                            }
                          >
                            {entry.type === 'expense'
                              ? 'هزینه'
                              : entry.type === 'receivable_payment'
                                ? 'وصول مطالبات'
                                : 'درآمد'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">{entry.categoryLabel}</td>
                        <td className="px-3 py-2.5 font-medium text-slate-900">
                          {entry.title}
                          {entry.customerName ? ` (${entry.customerName})` : ''}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {PAYMENT_LABELS[entry.paymentMethod]}
                        </td>
                        <td
                          className={`tabular-nums px-3 py-2.5 font-bold ${
                            entry.type === 'expense' ? 'text-red-700' : 'text-emerald-800'
                          }`}
                        >
                          {entry.type === 'expense' ? '-' : '+'}
                          {formatPriceDisplay(entry.amountRials, currencyUnit)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {subTab === 'cheques' && (
        /* Sayadi Cheques Manager */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSubmitCheque}
            className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4"
          >
            <h2 className="text-base font-bold text-slate-900">ثبت چک صیادی (بنفش)</h2>
            <div className="flex gap-2 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setChequeDirection('received')}
                className={`flex-1 cursor-pointer rounded-md py-1.5 text-xs font-medium ${
                  chequeDirection === 'received'
                    ? 'bg-white text-emerald-800 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                چک دریافتی (از مشتری)
              </button>
              <button
                type="button"
                onClick={() => setChequeDirection('paid')}
                className={`flex-1 cursor-pointer rounded-md py-1.5 text-xs font-medium ${
                  chequeDirection === 'paid'
                    ? 'bg-white text-red-700 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                چک پرداختی (بابت خرید)
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                شناسه ۱۶ رقمی صیادی *
              </label>
              <input
                type="text"
                dir="ltr"
                maxLength={16}
                value={sayadiId}
                onChange={(e) => {
                  setSayadiId(toEnglishDigits(e.target.value).replace(/\D/g, ''));
                  setChequeError('');
                }}
                placeholder="16 digits Sayadi ID"
                className="font-mono-code tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">سریال / شماره چک *</label>
                <input
                  type="text"
                  dir="ltr"
                  value={chequeNumber}
                  onChange={(e) => setChequeNumber(toEnglishDigits(e.target.value))}
                  className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">بانک صادرکننده</label>
                <select
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
                >
                  {BANK_OPTIONS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {chequeDirection === 'received' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  اتصال به حساب مشتری (جهت تسویه خودکار هنگام پاس شدن)
                </label>
                <select
                  value={chequeCustomerId}
                  onChange={(e) => {
                    const cid = e.target.value;
                    setChequeCustomerId(cid);
                    const c = customers.find((x) => x.id === cid);
                    if (c) setPartyName(c.name);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="">انتخاب دستی صادرکننده...</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.balanceRials > 0 ? `(بدهکار)` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">نام طرف حساب / ذی‌نفع *</label>
              <input
                type="text"
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  مبلغ چک ({currencyUnit === 'toman' ? 'تومان' : 'ریال'}) *
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={chequeAmountInput}
                  onChange={(e) => setChequeAmountInput(e.target.value)}
                  className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">تاریخ سررسید شمسی</label>
                <input
                  type="text"
                  value={chequeDueDate}
                  onChange={(e) => setChequeDueDate(e.target.value)}
                  className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <input
              type="text"
              value={chequeNotes}
              onChange={(e) => setChequeNotes(e.target.value)}
              placeholder="توضیحات ثبت صیادی (اختیاری)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />

            {chequeError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {chequeError}
              </div>
            )}

            <button
              type="submit"
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-emerald-700 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Plus className="h-4 w-4" />
              <span>ثبت چک صیادی در دفتر اسناد</span>
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900">
                دفتر اسناد دریافتنی و پرداختنی صیادی ({formatPersianNumber(filteredCheques.length)})
              </h2>
              <select
                value={chequeStatusFilter}
                onChange={(e) => setChequeStatusFilter(e.target.value as 'all' | ChequeStatus)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="all">همه وضعیت‌ها</option>
                <option value="pending">در جریان وصول</option>
                <option value="cleared">پاس‌شده</option>
                <option value="bounced">برگشت‌خورده</option>
                <option value="endorsed">خرج‌شده</option>
              </select>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[740px] border-collapse text-right text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">نوع</th>
                    <th className="px-3 py-2.5">شناسه صیادی</th>
                    <th className="px-3 py-2.5">بانک / شماره</th>
                    <th className="px-3 py-2.5">طرف حساب</th>
                    <th className="px-3 py-2.5">سررسید</th>
                    <th className="px-3 py-2.5">مبلغ</th>
                    <th className="px-3 py-2.5">وضعیت و عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCheques.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        هنوز چکی ثبت نشده است. با پاس شدن هر چک، سند مالی متناظر خودکار ثبت می‌شود.
                      </td>
                    </tr>
                  ) : (
                    filteredCheques.map((ch) => (
                      <tr key={ch.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-semibold">
                          <span className={ch.direction === 'received' ? 'text-emerald-700' : 'text-red-700'}>
                            {ch.direction === 'received' ? 'دریافتی' : 'پرداختی'}
                          </span>
                        </td>
                        <td dir="ltr" className="font-mono-code px-3 py-2.5 text-right text-[11px]">
                          {ch.sayadiId}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-slate-900">{ch.bankName}</div>
                          <div dir="ltr" className="tabular-nums text-right text-[11px] text-slate-500">
                            {ch.chequeNumber}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-medium text-slate-900">{ch.partyName}</td>
                        <td className="tabular-nums px-3 py-2.5 text-slate-700">{ch.dueDateJalali}</td>
                        <td className="tabular-nums px-3 py-2.5 font-bold text-slate-900">
                          {formatPriceDisplay(ch.amountRials, currencyUnit)}
                        </td>
                        <td className="px-3 py-2.5">
                          {ch.status === 'pending' ? (
                            <div className="flex flex-wrap items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onUpdateChequeStatus(ch.id, 'cleared')}
                                className="cursor-pointer rounded bg-emerald-700 px-2 py-1 text-[11px] font-medium text-white hover:bg-emerald-800"
                              >
                                پاس شد
                              </button>
                              <button
                                type="button"
                                onClick={() => onUpdateChequeStatus(ch.id, 'bounced')}
                                className="cursor-pointer rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700"
                              >
                                برگشت
                              </button>
                            </div>
                          ) : (
                            <span
                              className={`font-semibold ${
                                ch.status === 'cleared'
                                  ? 'text-emerald-700'
                                  : ch.status === 'bounced'
                                    ? 'text-red-700'
                                    : 'text-slate-600'
                              }`}
                            >
                              {CHEQUE_STATUS_LABELS[ch.status]}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'suppliers' && (
        /* Supplier Purchases & Accounts Payable */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSubmitPurchase}
            className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4"
          >
            <h2 className="text-base font-bold text-slate-900">ثبت فاکتور خرید انبار / تامین‌کننده</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">نام تامین‌کننده *</label>
                <input
                  type="text"
                  value={suppName}
                  onChange={(e) => setSuppName(e.target.value)}
                  placeholder="مثلاً: گلخانه سپهر"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">شماره فاکتور</label>
                <input
                  type="text"
                  dir="ltr"
                  value={suppInvNumber}
                  onChange={(e) => setSuppInvNumber(e.target.value)}
                  placeholder="BUY-101"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">شرح کالاهای خریداری‌شده *</label>
              <input
                type="text"
                value={suppDesc}
                onChange={(e) => setSuppDesc(e.target.value)}
                placeholder="مثال: ۱۰۰ کیسه کوکوپیت و ۵۰ لیتر کود"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  مبلغ کل ({currencyUnit === 'toman' ? 'تومان' : 'ریال'}) *
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={suppTotalInput}
                  onChange={(e) => setSuppTotalInput(e.target.value)}
                  className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  پرداخت‌شده الان
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={suppPaidInput}
                  onChange={(e) => setSuppPaidInput(e.target.value)}
                  placeholder="خالی = تسویه کامل"
                  className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">تلفن تامین‌کننده</label>
                <input
                  type="tel"
                  dir="ltr"
                  value={suppPhone}
                  onChange={(e) => setSuppPhone(toEnglishDigits(e.target.value))}
                  className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">روش پرداخت</label>
                <select
                  value={suppMethod}
                  onChange={(e) => setSuppMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
                >
                  {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((m) => (
                    <option key={m} value={m}>
                      {PAYMENT_LABELS[m]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-emerald-700 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Plus className="h-4 w-4" />
              <span>ثبت فاکتور خرید</span>
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
            <h2 className="mb-4 text-base font-bold text-slate-900">
              دفتر خرید از تامین‌کنندگان و حساب‌های پرداختنی
            </h2>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[700px] border-collapse text-right text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">شماره / تاریخ</th>
                    <th className="px-3 py-2.5">تامین‌کننده</th>
                    <th className="px-3 py-2.5">شرح خرید</th>
                    <th className="px-3 py-2.5">جمع کل</th>
                    <th className="px-3 py-2.5">مانده بدهی</th>
                    <th className="px-3 py-2.5 text-center">تسویه</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {purchases.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        هنوز فاکتور خریدی از تامین‌کنندگان ثبت نشده است.
                      </td>
                    </tr>
                  ) : (
                    purchases.map((p) => {
                      const remaining = Math.max(0, p.totalRials - p.paidRials);
                      return (
                        <tr key={p.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5">
                            <div dir="ltr" className="font-mono-code text-right font-semibold">
                              {p.invoiceNumber}
                            </div>
                            <div className="tabular-nums text-[11px] text-slate-500">
                              {p.createdAtJalali}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 font-medium text-slate-900">
                            {p.supplierName}
                          </td>
                          <td className="px-3 py-2.5 text-slate-700">{p.description}</td>
                          <td className="tabular-nums px-3 py-2.5 font-semibold">
                            {formatPriceDisplay(p.totalRials, currencyUnit)}
                          </td>
                          <td className="tabular-nums px-3 py-2.5 font-bold">
                            {remaining > 0 ? (
                              <span className="text-red-700">
                                {formatPriceDisplay(remaining, currencyUnit)}
                              </span>
                            ) : (
                              <span className="text-emerald-700">تسویه کامل</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            {remaining > 0 && (
                              <button
                                type="button"
                                onClick={() => onSettlePurchase(p.id, 'card_transfer')}
                                className="inline-flex cursor-pointer items-center gap-1 rounded bg-emerald-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-800"
                              >
                                <Check className="h-3 w-3" />
                                <span>تسویه حساب</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'ledger_vat' && (
        /* Iranian 1405 Trial Balance, 10% VAT & Bank/Card-to-Card Settings */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  تراز آزمایشی دفتر کل و کدینگ حسابداری استاندارد ۱۴۰۵
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  شامل محاسبه خودکار مالیات بر ارزش افزوده ۱۰٪، صندوق، بانک، مطالبات، بستانکاران و چک‌های صیادی
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-right text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">کد حساب</th>
                    <th className="px-3 py-2.5">نام حساب (سرفصل کل)</th>
                    <th className="px-3 py-2.5">گردش بدهکار</th>
                    <th className="px-3 py-2.5">گردش بستانکار</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {trialBalanceRows.map((row) => (
                    <tr key={row.code} className="hover:bg-slate-50">
                      <td className="tabular-nums px-3 py-2.5 font-bold text-slate-600">
                        {row.code}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-slate-900">{row.account}</td>
                      <td className="tabular-nums px-3 py-2.5 text-emerald-800">
                        {row.debit > 0 ? formatPriceDisplay(row.debit, currencyUnit) : '—'}
                      </td>
                      <td className="tabular-nums px-3 py-2.5 text-slate-800">
                        {row.credit > 0 ? formatPriceDisplay(row.credit, currencyUnit) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bank Card & Sheba Settings */}
          <form
            onSubmit={handleSaveBankConfig}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <CreditCard className="h-5 w-5 text-emerald-700" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  تنظیمات کارت‌به‌کارت و شماره شبا (کیوسک و فاکتور)
                </h2>
                <p className="text-[11px] text-slate-500">
                  این اطلاعات مستقیماً هنگام پرداخت کارت‌به‌کارت به مشتریان نمایش داده می‌شود
                </p>
              </div>
            </div>

            {settingsSavedMsg && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
                {settingsSavedMsg}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">شماره کارت ۱۶ رقمی</label>
              <input
                type="text"
                dir="ltr"
                value={cardNumEdit}
                onChange={(e) => setCardNumEdit(toEnglishDigits(e.target.value))}
                className="font-mono-code tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">نام دارنده کارت</label>
                <input
                  type="text"
                  value={cardOwnerEdit}
                  onChange={(e) => setCardOwnerEdit(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">نام بانک</label>
                <input
                  type="text"
                  value={bankNameEdit}
                  onChange={(e) => setBankNameEdit(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">شماره شبا (IBAN ۲۴ رقمی)</label>
              <input
                type="text"
                dir="ltr"
                value={shebaEdit}
                onChange={(e) => setShebaEdit(toEnglishDigits(e.target.value))}
                placeholder="IR..."
                className="font-mono-code w-full rounded-lg border border-slate-300 px-3 py-2 text-left text-xs"
              />
            </div>

            <button
              type="submit"
              className="w-full cursor-pointer rounded-lg bg-emerald-700 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              ذخیره اطلاعات بانکی شرکت
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
