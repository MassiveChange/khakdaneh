import {
  ArrowUpDown,
  Award,
  Calendar,
  Check,
  Copy,
  CreditCard,
  FileText,
  Minus,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  Store,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  CartItem,
  CurrencyDisplayUnit,
  Customer,
  CustomerType,
  InvoiceItem,
  PaymentMethod,
  Product,
  ProductCategory,
  SalesInvoice,
  ServiceAppointment,
} from '../types';
import {
  formatJalaliDateTime,
  formatPersianNumber,
  formatPriceDisplay,
  toEnglishDigits,
} from '../utils/formatters';
import { ProductThumb } from './ProductThumb';


interface StoreViewProps {
  products: Product[];
  categories: ProductCategory[];
  customers: Customer[];
  invoices: SalesInvoice[];
  appointments: ServiceAppointment[];
  cart: CartItem[];
  preselectedCustomerId?: string;
  currencyUnit: CurrencyDisplayUnit;
  companyCardNumber: string;
  companyCardOwner: string;
  companyBankName: string;
  onUpdateCart: (cart: CartItem[]) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAddCustomer: (data: {
    name: string;
    phone: string;
    city?: string;
    type: CustomerType;
  }) => Customer;
  onCreateInvoice: (payload: {
    customerId: string;
    items: InvoiceItem[];
    discountRials: number;
    shippingRials: number;
    taxRials: number;
    paidAmountRials: number;
    paymentMethod: PaymentMethod;
    paymentRef?: string;
    cardLast4?: string;
    notes?: string;
  }) => SalesInvoice;
  onSettleKioskInvoice?: (invoiceId: string, method: PaymentMethod) => void;
  onOpenAppointments?: () => void;
  onOpenKiosk?: () => void;
}

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'نقدی',
  pos: 'کارتخوان (POS)',
  card_transfer: 'کارت به کارت',
  online_gateway: 'درگاه پرداخت آنلاین',
  credit_check: 'اعتباری / چکی',
};

export function StoreView({
  products,
  categories,
  customers,
  invoices,
  appointments,
  cart,
  preselectedCustomerId,
  currencyUnit,
  companyCardNumber,
  companyCardOwner,
  companyBankName,
  onUpdateCart,
  onSelectProduct,
  onQuickAddCustomer,
  onCreateInvoice,
  onSettleKioskInvoice,
  onOpenAppointments,
  onOpenKiosk,
}: StoreViewProps) {
  const [subTab, setSubTab] = useState<'pos' | 'invoices'>('pos');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<
    'all' | 'awaiting_counter' | 'paid'
  >('all');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'featured' | 'newest' | 'price_asc' | 'price_desc' | 'stock_desc'>('featured');
  const [onlyWithPhoto, setOnlyWithPhoto] = useState(false);
  const [posPage, setPosPage] = useState(1);
  const posPageSize = 24;

  const [customerId, setCustomerId] = useState(
    preselectedCustomerId || customers[0]?.id || 'cust-walkin',
  );
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustCity, setNewCustCity] = useState('شیراز');

  const [discountInput, setDiscountInput] = useState('0');
  const [shippingInput, setShippingInput] = useState('0');
  const [applyTax, setApplyTax] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pos');
  const [paymentRef, setPaymentRef] = useState('');
  const [cardLast4, setCardLast4] = useState('');
  const [copiedCard, setCopiedCard] = useState(false);
  const [paidInput, setPaidInput] = useState('');
  const [notes, setNotes] = useState('');

  const [previewInvoice, setPreviewInvoice] = useState<SalesInvoice | null>(null);

  React.useEffect(() => {
    if (preselectedCustomerId) setCustomerId(preselectedCustomerId);
  }, [preselectedCustomerId]);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (catFilter !== 'all' && p.categoryId !== catFilter) return false;
      if (onlyWithPhoto && !p.photoUrl) return false;
      if (q) {
        const hay = `${p.name} ${p.code}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'price_asc') return a.priceRials - b.priceRials;
      if (sortBy === 'price_desc') return b.priceRials - a.priceRials;
      if (sortBy === 'stock_desc') return b.stock - a.stock;
      if (sortBy === 'newest') {
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
      const aHasPhoto = a.photoUrl ? 1 : 0;
      const bHasPhoto = b.photoUrl ? 1 : 0;
      if (aHasPhoto !== bHasPhoto) return bHasPhoto - aHasPhoto;
      return (a.rowNumber || 9999) - (b.rowNumber || 9999);
    });
    return sorted;
  }, [products, catFilter, onlyWithPhoto, search, sortBy]);

  const totalPosPages = Math.max(1, Math.ceil(filteredCatalog.length / posPageSize));
  const safePosPage = Math.min(posPage, totalPosPages);
  const posPageProducts = useMemo(() => {
    const start = (safePosPage - 1) * posPageSize;
    return filteredCatalog.slice(start, start + posPageSize);
  }, [filteredCatalog, safePosPage]);

  const addToCart = (p: Product) => {
    const existing = cart.find((c) => c.productId === p.id);
    if (existing) {
      onUpdateCart(
        cart.map((c) =>
          c.productId === p.id ? { ...c, quantity: c.quantity + 1 } : c,
        ),
      );
    } else {
      onUpdateCart([
        ...cart,
        { productId: p.id, quantity: 1, unitPriceRials: p.priceRials },
      ]);
    }
  };

  const updateQuantity = (productId: string, qty: number) => {
    if (qty <= 0) {
      onUpdateCart(cart.filter((c) => c.productId !== productId));
    } else {
      onUpdateCart(
        cart.map((c) => (c.productId === productId ? { ...c, quantity: qty } : c)),
      );
    }
  };

  const subtotalRials = cart.reduce((sum, item) => {
    return sum + item.unitPriceRials * item.quantity;
  }, 0);

  const toRials = (val: string) => {
    const num = Number(toEnglishDigits(val).replace(/[,،\s]/g, '')) || 0;
    return Math.max(0, currencyUnit === 'toman' ? num * 10 : num);
  };

  const discountRials = toRials(discountInput);
  const shippingRials = toRials(shippingInput);
  const taxableBase = Math.max(0, subtotalRials - discountRials);
  const taxRials = applyTax ? Math.round(taxableBase * 0.1) : 0;
  const totalRials = Math.max(0, taxableBase + shippingRials + taxRials);

  const effectivePaidRials =
    paidInput.trim() === ''
      ? paymentMethod === 'credit_check'
        ? 0
        : totalRials
      : Math.min(totalRials, toRials(paidInput));

  const staffSalesLeaderboard = useMemo(() => {
    const staffInvoices = invoices.filter(
      (i) => i.status !== 'cancelled' && i.origin !== 'kiosk',
    );
    const map = new Map<string, { name: string; count: number; totalRials: number }>();
    for (const inv of staffInvoices) {
      const name = inv.issuedByName?.trim() || 'صندوق کارمندان';
      const prev = map.get(name) || { name, count: 0, totalRials: 0 };
      prev.count += 1;
      prev.totalRials += inv.totalRials;
      map.set(name, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.totalRials - a.totalRials);
  }, [invoices]);

  const handleQuickCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim()) return;
    const created = onQuickAddCustomer({
      name: newCustName.trim(),
      phone: newCustPhone.trim() || '—',
      city: newCustCity.trim() || 'شیراز',
      type: 'retail',
    });
    setCustomerId(created.id);
    setNewCustName('');
    setNewCustPhone('');
    setShowNewCustomer(false);
  };

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;

    const invoiceItems: InvoiceItem[] = cart
      .map((item) => {
        const prod = productMap.get(item.productId);
        if (!prod) return null;
        return {
          productId: prod.id,
          productCode: prod.code,
          productName: prod.name,
          unitLabel: prod.unitLabel,
          quantity: item.quantity,
          unitPriceRials: item.unitPriceRials,
          lineTotalRials: item.unitPriceRials * item.quantity,
        };
      })
      .filter((x): x is InvoiceItem => Boolean(x));

    const createdInvoice = onCreateInvoice({
      customerId,
      items: invoiceItems,
      discountRials,
      shippingRials,
      taxRials,
      paidAmountRials: effectivePaidRials,
      paymentMethod,
      paymentRef: paymentRef.trim() || undefined,
      cardLast4: cardLast4.trim() || undefined,
      notes: notes.trim() || undefined,
    });

    setDiscountInput('0');
    setShippingInput('0');
    setPaidInput('');
    setPaymentRef('');
    setCardLast4('');
    setNotes('');
    setPreviewInvoice(createdInvoice);
  };

  const handleCopyCard = () => {
    const rawDigits = toEnglishDigits(companyCardNumber).replace(/-/g, '');
    navigator.clipboard?.writeText(rawDigits).catch(() => {});
    setCopiedCard(true);
    setTimeout(() => setCopiedCard(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            فروشگاه و صندوق فروش کارمندان
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            میز اختصاصی کارمندان فروش و مدیر فروشگاه برای ثبت سفارش، تسویه فاکتورهای کیوسک و صدور رسید رسمی
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenKiosk && (
            <button
              type="button"
              onClick={onOpenKiosk}
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Store className="h-3.5 w-3.5 text-emerald-700" />
              <span>حالت کیوسک مشتریان</span>
            </button>
          )}
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setSubTab('pos')}
              className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium ${
                subTab === 'pos'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              صندوق فروش ({formatPersianNumber(cart.length)})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('invoices')}
              className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium ${
                subTab === 'invoices'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              فاکتورها ({formatPersianNumber(invoices.length)})
            </button>
            {onOpenAppointments && (
              <button
                type="button"
                onClick={onOpenAppointments}
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-emerald-800"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>تقویم نوبت‌ها ({formatPersianNumber(appointments.filter((a) => a.status === 'pending').length)})</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {subTab === 'pos' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Store Product Showcase */}
          <div className="space-y-4 lg:col-span-7">
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPosPage(1);
                    }}
                    placeholder="جستجوی محصول برای افزودن به فاکتور..."
                    className="w-full rounded-lg border border-slate-300 py-2 pr-9 pl-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
                <select
                  value={catFilter}
                  onChange={(e) => {
                    setCatFilter(e.target.value);
                    setPosPage(1);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
                >
                  <option value="all">همه دسته‌بندی‌ها</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-2.5 text-xs">
                <div className="relative">
                  <ArrowUpDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <select
                    value={sortBy}
                    onChange={(e) => {
                      setSortBy(
                        e.target.value as
                          | 'featured'
                          | 'newest'
                          | 'price_asc'
                          | 'price_desc'
                          | 'stock_desc',
                      );
                      setPosPage(1);
                    }}
                    className="rounded-lg border border-slate-300 bg-white py-1.5 pr-8 pl-3 text-xs text-slate-700"
                  >
                    <option value="featured">مرتب‌سازی: تصویر‌دار اول</option>
                    <option value="newest">جدیدترین کالاها</option>
                    <option value="price_asc">کمترین قیمت</option>
                    <option value="price_desc">بیشترین قیمت</option>
                    <option value="stock_desc">بیشترین موجودی</option>
                  </select>
                </div>

                <label className="flex cursor-pointer items-center gap-1.5 text-slate-700">
                  <input
                    type="checkbox"
                    checked={onlyWithPhoto}
                    onChange={(e) => {
                      setOnlyWithPhoto(e.target.checked);
                      setPosPage(1);
                    }}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-700"
                  />
                  <span>فقط کالاهای تصویر‌دار باسلام</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {posPageProducts.length === 0 ? (
                <div className="col-span-full rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                  محصولی مطابق جستجو یا دسته‌بندی انتخاب‌شده یافت نشد.
                </div>
              ) : (
                posPageProducts.map((p) => {
                  const cat = categoryMap.get(p.categoryId);
                  const inCart = cart.find((c) => c.productId === p.id);
                  return (
                    <div
                      key={p.id}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5"
                    >
                      <div className="flex items-start gap-3">
                        <ProductThumb
                          src={p.photoUrl}
                          alt={p.name}
                          className="h-14 w-14 rounded-lg"
                          iconClassName="h-5 w-5"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                            <span className="inline-flex items-center gap-1.5 truncate">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-xs"
                                style={{ backgroundColor: cat?.hex || '#64748B' }}
                              />
                              <span className="truncate">{cat?.name}</span>
                            </span>
                            <span dir="ltr" className="font-mono-code shrink-0">
                              {p.code}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectProduct(p)}
                            className="mt-1 line-clamp-2 cursor-pointer text-right text-sm font-bold text-slate-900 hover:text-emerald-800 hover:underline"
                          >
                            {p.name}
                          </button>
                          <div className="mt-1 text-xs text-slate-500">
                            موجودی:{' '}
                            <span className="tabular-nums font-medium">
                              {formatPersianNumber(p.stock)}
                            </span>{' '}
                            {p.unitLabel}
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                        <span className="tabular-nums text-sm font-bold text-emerald-800">
                          {formatPriceDisplay(p.priceRials, currencyUnit)}
                        </span>
                        <button
                          type="button"
                          onClick={() => addToCart(p)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
                        >
                          <ShoppingBag className="h-3.5 w-3.5" />
                          <span>
                            {inCart
                              ? `در سبد (${formatPersianNumber(inCart.quantity)})`
                              : 'افزودن'}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {filteredCatalog.length > posPageSize && (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
                <span className="tabular-nums">
                  صفحه {formatPersianNumber(safePosPage)} از {formatPersianNumber(totalPosPages)}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePosPage <= 1}
                    onClick={() => setPosPage((p) => Math.max(1, p - 1))}
                    className="cursor-pointer rounded border border-slate-300 px-2.5 py-1 disabled:opacity-40"
                  >
                    قبلی
                  </button>
                  <button
                    type="button"
                    disabled={safePosPage >= totalPosPages}
                    onClick={() => setPosPage((p) => Math.min(totalPosPages, p + 1))}
                    className="cursor-pointer rounded border border-slate-300 px-2.5 py-1 disabled:opacity-40"
                  >
                    بعدی
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Cart, Customer, Payment & Invoice Issuance */}
          <div className="lg:col-span-5">
            <form
              onSubmit={handleCheckout}
              className="sticky top-20 space-y-4 rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-base font-bold text-slate-900">پیش‌فاکتور و تسویه</h2>
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onUpdateCart([])}
                    className="cursor-pointer text-xs text-red-600 hover:text-red-800"
                  >
                    خالی کردن سبد
                  </button>
                )}
              </div>

              {/* Customer Selection */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">انتخاب مشتری</label>
                  <button
                    type="button"
                    onClick={() => setShowNewCustomer((v) => !v)}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-900"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>تعریف مشتری جدید</span>
                  </button>
                </div>

                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.phone !== '—' ? `(${c.phone})` : ''}
                    </option>
                  ))}
                </select>

                {showNewCustomer && (
                  <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={newCustName}
                        onChange={(e) => setNewCustName(e.target.value)}
                        placeholder="نام مشتری / شرکت"
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={newCustPhone}
                        onChange={(e) => setNewCustPhone(e.target.value)}
                        placeholder="شماره تماس"
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-left text-xs"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={newCustCity}
                        onChange={(e) => setNewCustCity(e.target.value)}
                        placeholder="شهر"
                        className="w-32 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleQuickCreateCustomer}
                        className="cursor-pointer rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
                      >
                        ثبت و انتخاب
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Cart Items */}
              <div className="max-h-60 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                {cart.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    سبد خرید خالی است. از لیست سمت راست کالاها را اضافه کنید.
                  </div>
                ) : (
                  cart.map((item) => {
                    const prod = productMap.get(item.productId);
                    if (!prod) return null;
                    return (
                      <div key={item.productId} className="flex items-center justify-between gap-2 p-2.5 text-xs">
                        <ProductThumb
                          src={prod.photoUrl}
                          alt={prod.name}
                          className="h-9 w-9 rounded-md"
                          iconClassName="h-4 w-4"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium text-slate-900">{prod.name}</div>
                          <div className="tabular-nums text-[11px] text-slate-500">
                            {formatPriceDisplay(item.unitPriceRials, currencyUnit)} × {formatPersianNumber(item.quantity)}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                            className="cursor-pointer rounded border border-slate-200 p-1 hover:bg-slate-100"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="tabular-nums w-6 text-center font-semibold">
                            {formatPersianNumber(item.quantity)}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                            className="cursor-pointer rounded border border-slate-200 p-1 hover:bg-slate-100"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId, 0)}
                            className="cursor-pointer p-1 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Discount, Shipping, Tax */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="mb-1 block text-slate-600">
                    تخفیف ({currencyUnit === 'toman' ? 'تومان' : 'ریال'})
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    className="tabular-nums w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-left"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-600">
                    هزینه ارسال ({currencyUnit === 'toman' ? 'تومان' : 'ریال'})
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={shippingInput}
                    onChange={(e) => setShippingInput(e.target.value)}
                    className="tabular-nums w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-left"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={applyTax}
                  onChange={(e) => setApplyTax(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                />
                <span>اعمال مالیات بر ارزش افزوده (۱۰٪)</span>
              </label>

              {/* Payment Method */}
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <label className="block text-xs font-semibold text-slate-700">روش پرداخت</label>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`cursor-pointer rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                        paymentMethod === method
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {PAYMENT_LABELS[method]}
                    </button>
                  ))}
                </div>

                {paymentMethod === 'card_transfer' && (
                  <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-bold text-emerald-950">
                        <CreditCard className="h-3.5 w-3.5 text-emerald-700" />
                        <span>کارت مقصد واریز</span>
                      </span>
                      <span className="text-[11px] text-slate-600">{companyBankName}</span>
                    </div>
                    <div className="flex items-center justify-between rounded-md border border-emerald-200 bg-white px-2.5 py-2">
                      <div>
                        <div dir="ltr" className="font-mono-code font-bold text-slate-900">
                          {companyCardNumber}
                        </div>
                        <div className="text-[11px] text-slate-500">{companyCardOwner}</div>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyCard}
                        className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-50"
                      >
                        {copiedCard ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-700" />
                            <span>کپی شد</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>کپی کارت</span>
                          </>
                        )}
                      </button>
                    </div>
                    <input
                      type="text"
                      dir="ltr"
                      maxLength={4}
                      value={cardLast4}
                      onChange={(e) => setCardLast4(toEnglishDigits(e.target.value))}
                      placeholder="۴ رقم آخر کارت مشتری (اختیاری)"
                      className="tabular-nums w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-left text-xs"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                  <div>
                    <label className="mb-1 block text-slate-600">
                      مبلغ دریافتی الان ({currencyUnit === 'toman' ? 'تومان' : 'ریال'})
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={paidInput}
                      onChange={(e) => setPaidInput(e.target.value)}
                      placeholder={
                        paymentMethod === 'credit_check'
                          ? '۰ (اعتباری)'
                          : String(
                              currencyUnit === 'toman'
                                ? Math.round(totalRials / 10)
                                : totalRials,
                            )
                      }
                      className="tabular-nums w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-left"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-600">شماره پیگیری / چک</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={paymentRef}
                      onChange={(e) => setPaymentRef(e.target.value)}
                      placeholder="اختیاری"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-left"
                    />
                  </div>
                </div>
              </div>

              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="توضیحات فاکتور (اختیاری)..."
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
              />

              {/* Totals Summary */}
              <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>جمع اقلام:</span>
                  <span className="tabular-nums">{formatPriceDisplay(subtotalRials, currencyUnit)}</span>
                </div>
                {taxRials > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>مالیات (۱۰٪):</span>
                    <span className="tabular-nums">{formatPriceDisplay(taxRials, currencyUnit)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-900">
                  <span>مبلغ قابل پرداخت:</span>
                  <span className="tabular-nums text-emerald-800">
                    {formatPriceDisplay(totalRials, currencyUnit)}
                  </span>
                </div>
                {effectivePaidRials < totalRials && (
                  <div className="flex justify-between text-[11px] font-medium text-amber-800">
                    <span>مانده بدهی در حساب مشتری:</span>
                    <span className="tabular-nums">
                      {formatPriceDisplay(totalRials - effectivePaidRials, currencyUnit)}
                    </span>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={cart.length === 0}
                className="w-full cursor-pointer rounded-lg bg-emerald-700 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                ثبت نهایی فروش و صدور فاکتور
              </button>
            </form>
          </div>
        </div>
      ) : (
        /* Issued Invoices List */
        <div className="space-y-4">
          {/* Top Cashier Sales Leaderboard */}
          {staffSalesLeaderboard.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50/70 via-white to-amber-50/40 p-4 shadow-xs">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/60 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500 text-white shadow-xs">
                    <Award className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-xs font-bold text-amber-950">
                      رتبه‌بندی عملکرد پرسنل و فروشندگان صندوق
                    </h3>
                    <p className="text-[10px] text-amber-800/80">
                      ثبت فروش و فاکتورهای صادر شده توسط کارمندان در صندوق فروشگاه
                    </p>
                  </div>
                </div>
                <span className="tabular-nums rounded-md border border-amber-200 bg-amber-100/80 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                  {formatPersianNumber(staffSalesLeaderboard.length)} کارمند فعال در فروش
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {staffSalesLeaderboard.slice(0, 4).map((seller, idx) => (
                  <div
                    key={seller.name}
                    className={`flex items-center justify-between rounded-lg border p-2.5 transition-shadow hover:shadow-xs ${
                      idx === 0
                        ? 'border-amber-300 bg-amber-50/90'
                        : idx === 1
                          ? 'border-slate-300 bg-slate-50/90'
                          : idx === 2
                            ? 'border-amber-200/80 bg-white'
                            : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-lg shrink-0">
                        {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '🎖️'}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-slate-900">
                          {seller.name}
                        </div>
                        <div className="tabular-nums text-[10px] text-slate-500">
                          {formatPersianNumber(seller.count)} فاکتور صادرشده
                        </div>
                      </div>
                    </div>
                    <div className="text-left shrink-0">
                      <span className="tabular-nums text-xs font-bold text-emerald-800 block">
                        {formatPriceDisplay(seller.totalRials, currencyUnit)}
                      </span>
                      {idx === 0 && (
                        <span className="inline-block text-[9px] font-bold text-amber-900 bg-amber-200/80 px-1 rounded-xs">
                          بیشترین فروش
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs">
            <span className="font-semibold text-slate-700">فیلتر فاکتورها:</span>
            <button
              type="button"
              onClick={() => setInvoiceStatusFilter('all')}
              className={`cursor-pointer rounded-md px-3 py-1.5 font-medium ${
                invoiceStatusFilter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              همه ({formatPersianNumber(invoices.length)})
            </button>
            <button
              type="button"
              onClick={() => setInvoiceStatusFilter('awaiting_counter')}
              className={`cursor-pointer rounded-md px-3 py-1.5 font-medium ${
                invoiceStatusFilter === 'awaiting_counter'
                  ? 'bg-amber-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              در انتظار تسویه کیوسک ({formatPersianNumber(invoices.filter((i) => i.status === 'awaiting_counter').length)})
            </button>
            <button
              type="button"
              onClick={() => setInvoiceStatusFilter('paid')}
              className={`cursor-pointer rounded-md px-3 py-1.5 font-medium ${
                invoiceStatusFilter === 'paid'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              تسویه کامل ({formatPersianNumber(invoices.filter((i) => i.status === 'paid').length)})
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[840px] border-collapse text-right text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3">شماره فاکتور</th>
                  <th className="px-4 py-3">تاریخ</th>
                  <th className="px-4 py-3">مبدا صدور</th>
                  <th className="px-4 py-3">مشتری</th>
                  <th className="px-4 py-3">مبلغ کل</th>
                  <th className="px-4 py-3">پرداخت‌شده</th>
                  <th className="px-4 py-3">روش پرداخت</th>
                  <th className="px-4 py-3">وضعیت</th>
                  <th className="px-4 py-3 text-center">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.filter((inv) =>
                  invoiceStatusFilter === 'all' ? true : inv.status === invoiceStatusFilter,
                ).length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-500">
                      فاکتوری در این وضعیت ثبت نشده است.
                    </td>
                  </tr>
                ) : (
                  invoices
                    .filter((inv) =>
                      invoiceStatusFilter === 'all' ? true : inv.status === invoiceStatusFilter,
                    )
                    .map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-50">
                        <td dir="ltr" className="font-mono-code px-4 py-3 text-right font-semibold text-slate-900">
                          {inv.invoiceNumber}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-slate-600">
                          {formatJalaliDateTime(inv.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {inv.origin === 'kiosk'
                            ? 'کیوسک مشتریان'
                            : inv.issuedByName || 'صندوق کارمندان'}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">{inv.customerName}</td>
                        <td className="tabular-nums px-4 py-3 font-semibold text-slate-900">
                          {formatPriceDisplay(inv.totalRials, currencyUnit)}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-emerald-800">
                          {formatPriceDisplay(inv.paidAmountRials, currencyUnit)}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{PAYMENT_LABELS[inv.paymentMethod]}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-medium ${
                              inv.status === 'paid'
                                ? 'text-emerald-700'
                                : inv.status === 'awaiting_counter' || inv.status === 'partial'
                                  ? 'text-amber-700'
                                  : 'text-red-700'
                            }`}
                          >
                            {inv.status === 'paid'
                              ? 'تسویه کامل'
                              : inv.status === 'awaiting_counter'
                                ? 'در انتظار صندوق'
                                : inv.status === 'partial'
                                  ? 'پرداخت جزئی'
                                  : 'بدهکار / اعتباری'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="inline-flex items-center gap-1.5">
                            {inv.status === 'awaiting_counter' && onSettleKioskInvoice && (
                              <button
                                type="button"
                                onClick={() => onSettleKioskInvoice(inv.id, 'pos')}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-800"
                              >
                                <Check className="h-3 w-3" />
                                <span>تسویه صندوق</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setPreviewInvoice(inv)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-slate-700 hover:bg-slate-100"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              <span>مشاهده</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Printable Invoice Modal */}
      {previewInvoice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  فاکتور فروش شرکت خاک دانه
                </h3>
                <div className="mt-0.5 text-xs text-slate-500">
                  شماره: <span dir="ltr" className="font-mono-code">{previewInvoice.invoiceNumber}</span> ·{' '}
                  تاریخ: {formatJalaliDateTime(previewInvoice.createdAt)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewInvoice(null)}
                className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              <div>
                <span className="text-slate-500">خریدار: </span>
                <strong className="text-slate-900">{previewInvoice.customerName}</strong>
              </div>
              <div>
                <span className="text-slate-500">تلفن: </span>
                <strong dir="ltr" className="tabular-nums text-slate-900">
                  {previewInvoice.customerPhone}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">روش پرداخت: </span>
                <strong className="text-slate-900">
                  {PAYMENT_LABELS[previewInvoice.paymentMethod]}
                </strong>
              </div>
              {previewInvoice.paymentRef && (
                <div>
                  <span className="text-slate-500">شماره مرجع: </span>
                  <strong dir="ltr" className="font-mono-code text-slate-900">
                    {previewInvoice.paymentRef}
                  </strong>
                </div>
              )}
            </div>

            <table className="mb-4 w-full border-collapse border border-slate-200 text-right text-xs">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  <th className="border border-slate-200 px-3 py-2">کد</th>
                  <th className="border border-slate-200 px-3 py-2">شرح کالا</th>
                  <th className="border border-slate-200 px-3 py-2 text-center">تعداد</th>
                  <th className="border border-slate-200 px-3 py-2">فی</th>
                  <th className="border border-slate-200 px-3 py-2">جمع کل</th>
                </tr>
              </thead>
              <tbody>
                {previewInvoice.items.map((it) => (
                  <tr key={it.productId}>
                    <td dir="ltr" className="font-mono-code border border-slate-200 px-3 py-2 text-right">
                      {it.productCode}
                    </td>
                    <td className="border border-slate-200 px-3 py-2 font-medium">
                      {it.productName}
                    </td>
                    <td className="tabular-nums border border-slate-200 px-3 py-2 text-center">
                      {formatPersianNumber(it.quantity)}
                    </td>
                    <td className="tabular-nums border border-slate-200 px-3 py-2">
                      {formatPriceDisplay(it.unitPriceRials, currencyUnit)}
                    </td>
                    <td className="tabular-nums border border-slate-200 px-3 py-2 font-semibold">
                      {formatPriceDisplay(it.lineTotalRials, currencyUnit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="space-y-1.5 rounded-lg border border-slate-200 p-3 text-xs">
              <div className="flex justify-between">
                <span>جمع کل اقلام:</span>
                <span className="tabular-nums">{formatPriceDisplay(previewInvoice.subtotalRials, currencyUnit)}</span>
              </div>
              {previewInvoice.discountRials > 0 && (
                <div className="flex justify-between text-red-700">
                  <span>تخفیف:</span>
                  <span className="tabular-nums">-{formatPriceDisplay(previewInvoice.discountRials, currencyUnit)}</span>
                </div>
              )}
              {previewInvoice.shippingRials > 0 && (
                <div className="flex justify-between">
                  <span>هزینه ارسال:</span>
                  <span className="tabular-nums">{formatPriceDisplay(previewInvoice.shippingRials, currencyUnit)}</span>
                </div>
              )}
              {previewInvoice.taxRials > 0 && (
                <div className="flex justify-between">
                  <span>مالیات (۱۰٪):</span>
                  <span className="tabular-nums">{formatPriceDisplay(previewInvoice.taxRials, currencyUnit)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold">
                <span>مبلغ نهایی فاکتور:</span>
                <span className="tabular-nums text-emerald-800">
                  {formatPriceDisplay(previewInvoice.totalRials, currencyUnit)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>پرداخت‌شده:</span>
                <span className="tabular-nums">{formatPriceDisplay(previewInvoice.paidAmountRials, currencyUnit)}</span>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4" />
                <span>چاپ فاکتور</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewInvoice(null)}
                className="cursor-pointer rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800"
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
