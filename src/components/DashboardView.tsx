import {
  ArrowUpLeft,
  Calculator,
  Calendar,
  DollarSign,
  FileBarChart2,
  Package,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Users,
} from 'lucide-react';
import {
  AccountingEntry,
  ActiveTab,
  CurrencyDisplayUnit,
  Customer,
  Product,
  SalesInvoice,
  ServiceAppointment,
  UserRole,
} from '../types';
import { ROLE_PERMISSIONS } from '../utils/auth';
import { formatJalaliDateTime, formatPersianNumber, formatPriceDisplay } from '../utils/formatters';

interface DashboardViewProps {
  role: UserRole;
  displayName: string;
  products: Product[];
  customers: Customer[];
  invoices: SalesInvoice[];
  appointments?: ServiceAppointment[];
  accountingEntries: AccountingEntry[];
  currencyUnit: CurrencyDisplayUnit;
  currentUsdRials: number;
  currentUsdtRials: number;
  baseline24AzarUsdRials: number;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenProductsSubTab?: (sub: 'catalog' | 'categories' | 'basalam') => void;
  onOpenFinanceSubTab?: (sub: 'accounting' | 'currency' | 'history') => void;
  onSelectProduct: (product: Product) => void;
  onOpenKioskPreview: () => void;
}

export function DashboardView({
  role,
  displayName,
  products,
  customers,
  invoices,
  appointments = [],
  accountingEntries,
  currencyUnit,
  currentUsdRials,
  currentUsdtRials,
  baseline24AzarUsdRials,
  onNavigateTab,
  onOpenProductsSubTab,
  onOpenFinanceSubTab,
  onSelectProduct,
  onOpenKioskPreview,
}: DashboardViewProps) {
  const perms = ROLE_PERMISSIONS[role];
  const pendingAppointmentsCount = appointments.filter((a) => a.status === 'pending').length;

  const basalamMissingCount = products.filter((p) => !p.basalamId).length;
  const lowOrZeroStock = products.filter((p) => p.stock <= 0);
  const awaitingCounterInvoices = invoices.filter((i) => i.status === 'awaiting_counter');

  const totalSalesRials = invoices.reduce((s, inv) => s + inv.totalRials, 0);
  const totalReceivablesRials = customers.reduce((s, c) => s + Math.max(0, c.balanceRials), 0);

  let totalIncome = 0;
  let totalExpense = 0;
  for (const e of accountingEntries) {
    if (e.type === 'expense') totalExpense += e.amountRials;
    else totalIncome += e.amountRials;
  }

  const usdDeltaPct =
    baseline24AzarUsdRials > 0
      ? ((currentUsdRials - baseline24AzarUsdRials) / baseline24AzarUsdRials) * 100
      : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <div className="text-xs font-medium text-emerald-800">
            سطح دسترسی فعال: {perms.label}
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            خوش آمدید، {displayName}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{perms.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {perms.canOperatePos && (
            <button
              type="button"
              onClick={() => onNavigateTab('store')}
              className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>صندوق فروش کارمندان</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenKioskPreview}
            className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <span>رفتن به کیوسک مشتریان</span>
            <ArrowUpLeft className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Role-Specific 4-Column KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {perms.canViewProducts && (
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">مجموع اقلام کاتالوگ</div>
            <div className="tabular-nums mt-1.5 text-2xl font-bold text-slate-900">
              {formatPersianNumber(products.length)} قلم
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {formatPersianNumber(lowOrZeroStock.length)} قلم موجودی صفر یا منفی
            </div>
          </div>
        )}

        {(perms.canOperatePos || perms.canViewAccounting) && (
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">کل فروش فاکتورهای ثبت‌شده</div>
            <div className="tabular-nums mt-1.5 text-2xl font-bold text-emerald-800">
              {formatPriceDisplay(totalSalesRials, currencyUnit)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {formatPersianNumber(invoices.length)} فاکتور ({formatPersianNumber(awaitingCounterInvoices.length)} در انتظار صندوق)
            </div>
          </div>
        )}

        {perms.canViewAccounting && (
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">تراز مالی ثبت‌شده</div>
            <div className="tabular-nums mt-1.5 text-2xl font-bold text-slate-900">
              {formatPriceDisplay(totalIncome - totalExpense, currencyUnit)}
            </div>
            <div className="mt-1 text-xs text-amber-700">
              مطالبات باز: {formatPriceDisplay(totalReceivablesRials, currencyUnit)}
            </div>
          </div>
        )}

        {perms.canViewCurrencyRates ? (
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">نرخ لحظه‌ای دلار / تتر</div>
            <div className="tabular-nums mt-1.5 text-xl font-bold text-slate-900">
              {formatPriceDisplay(currentUsdRials, currencyUnit)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              تتر: {formatPriceDisplay(currentUsdtRials, currencyUnit)} ·{' '}
              {usdDeltaPct >= 0 ? '+' : ''}
              {formatPersianNumber(usdDeltaPct, 1)}٪ از ۲۴ آذر
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">تعداد پرونده مشتریان</div>
            <div className="tabular-nums mt-1.5 text-2xl font-bold text-slate-900">
              {formatPersianNumber(customers.length)} مشتری
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {formatPersianNumber(basalamMissingCount)} محصول ثبت‌نشده در باسلام
            </div>
          </div>
        )}
      </div>

      {/* Quick Module Launchers for Allowed Capabilities */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {perms.canOperatePos && (
          <button
            type="button"
            onClick={() => onNavigateTab('store')}
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-right transition-colors hover:border-emerald-600"
          >
            <ShoppingBag className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <div className="text-sm font-bold text-slate-900">بخش فروشگاه و صندوق کارمندان</div>
              <div className="mt-1 text-xs text-slate-500">
                ثبت سفارش مشتریان، تسویه فاکتورهای کیوسک و صدور فاکتور با ۵ روش پرداخت
              </div>
            </div>
          </button>
        )}

        {perms.canViewProducts && (
          <button
            type="button"
            onClick={() =>
              onOpenProductsSubTab
                ? onOpenProductsSubTab('catalog')
                : onNavigateTab('products_hub')
            }
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-right transition-colors hover:border-emerald-600"
          >
            <Package className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <div className="text-sm font-bold text-slate-900">بخش محصولات، دسته‌بندی و باسلام</div>
              <div className="mt-1 text-xs text-slate-500">
                {perms.canEditProducts
                  ? 'مدیریت ۲۴۹ قلم کاتالوگ ۲۴ آذر، دسته‌بندی رنگی و فیلتر باسلام'
                  : 'مشاهده فهرست کالاها، موجودی انبار و راهنمای رنگ دسته‌بندی‌ها'}
              </div>
            </div>
          </button>
        )}

        {perms.canViewAccounting && (
          <button
            type="button"
            onClick={() =>
              onOpenFinanceSubTab
                ? onOpenFinanceSubTab('accounting')
                : onNavigateTab('finance_hub')
            }
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-right transition-colors hover:border-emerald-600"
          >
            <Calculator className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <div className="text-sm font-bold text-slate-900">بخش حسابداری، دلار و تاریخچه</div>
              <div className="mt-1 text-xs text-slate-500">
                دفتر روزنامه، تعدیل تورمی نرخ ارز و تاریخچه تغییرات قیمت
              </div>
            </div>
          </button>
        )}

        {perms.canSyncBasalam && (
          <button
            type="button"
            onClick={() =>
              onOpenProductsSubTab
                ? onOpenProductsSubTab('basalam')
                : onNavigateTab('products_hub')
            }
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-right transition-colors hover:border-emerald-600"
          >
            <RefreshCw className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <div className="text-sm font-bold text-slate-900">همگام‌سازی غرفه باسلام</div>
              <div className="mt-1 text-xs text-slate-500">
                {formatPersianNumber(basalamMissingCount)} محصول هنوز در باسلام ثبت نشده‌اند
              </div>
            </div>
          </button>
        )}

        {perms.canViewCurrencyRates && (
          <button
            type="button"
            onClick={() =>
              onOpenFinanceSubTab
                ? onOpenFinanceSubTab('currency')
                : onNavigateTab('finance_hub')
            }
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-right transition-colors hover:border-emerald-600"
          >
            <DollarSign className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <div className="text-sm font-bold text-slate-900">تعدیل تورمی دلار و تتر ۲۴ آذر</div>
              <div className="mt-1 text-xs text-slate-500">
                پیشنهاد تعدیل قیمت بر اساس نرخ لحظه‌ای ارز با تایید مدیر مالی / مدیر کل
              </div>
            </div>
          </button>
        )}

        {perms.canManageAppointments && (
          <button
            type="button"
            onClick={() => onNavigateTab('appointments')}
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-right transition-colors hover:border-emerald-600"
          >
            <Calendar className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <div className="text-sm font-bold text-slate-900">تقویم نوبت‌های تعویض گلدان و معاینه</div>
              <div className="mt-1 text-xs text-slate-500">
                {pendingAppointmentsCount > 0
                  ? `${formatPersianNumber(pendingAppointmentsCount)} نوبت جدید در انتظار تایید و زمان‌بندی`
                  : 'برنامه ماهانه شمسی نوبت‌های حضوری و اعزام کارشناس گیاه'}
              </div>
            </div>
          </button>
        )}

        {perms.canViewReports && (
          <button
            type="button"
            onClick={() => onNavigateTab('reports')}
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-right transition-colors hover:border-emerald-600"
          >
            <FileBarChart2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <div className="text-sm font-bold text-slate-900">گزارش‌های جامع و هوش تجاری مدیریت</div>
              <div className="mt-1 text-xs text-slate-500">
                سود و زیان ۱۴۰۵، تحلیل رسوب انبار (Dead Stock)، لیست خرید هوشمند، و مشتریان وفادار VIP
              </div>
            </div>
          </button>
        )}

        {perms.canViewCrm && (
          <button
            type="button"
            onClick={() => onNavigateTab('crm')}
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-right transition-colors hover:border-emerald-600"
          >
            <Users className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <div className="text-sm font-bold text-slate-900">مشتریان و CRM</div>
              <div className="mt-1 text-xs text-slate-500">
                پرونده خریداران، مانده حساب بدهکاران و ثبت تماس‌ها و پیگیری‌ها
              </div>
            </div>
          </button>
        )}

        {perms.canManageAccess && (
          <button
            type="button"
            onClick={() => onNavigateTab('access_control')}
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-right transition-colors hover:border-emerald-600"
          >
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <div className="text-sm font-bold text-slate-900">کاربران و سطوح دسترسی</div>
              <div className="mt-1 text-xs text-slate-500">
                تعریف پرسنل، تغییر رمز عبور نقش‌ها و بررسی ماتریس مجوزها
              </div>
            </div>
          </button>
        )}
      </div>

      {/* Operational Alerts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent / Pending Invoices */}
        {(perms.canOperatePos || perms.canViewAccounting) && (
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                آخرین فاکتورها و سفارش‌های کیوسک
              </h2>
              {perms.canOperatePos && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('store')}
                  className="cursor-pointer text-xs font-medium text-emerald-700 hover:underline"
                >
                  مشاهده همه
                </button>
              )}
            </div>
            {invoices.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                هنوز فاکتوری صادر نشده است.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {invoices.slice(0, 6).map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {inv.customerName}{' '}
                        <span dir="ltr" className="font-mono-code text-[11px] text-slate-400">
                          ({inv.invoiceNumber})
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {formatJalaliDateTime(inv.createdAt)} ·{' '}
                        {inv.origin === 'kiosk' ? 'کیوسک مشتریان' : 'صندوق کارمندان'}
                      </div>
                    </div>
                    <div className="text-left">
                      <div className="tabular-nums font-bold text-slate-900">
                        {formatPriceDisplay(inv.totalRials, currencyUnit)}
                      </div>
                      <div
                        className={`text-[11px] font-medium ${
                          inv.status === 'paid'
                            ? 'text-emerald-700'
                            : inv.status === 'awaiting_counter'
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }`}
                      >
                        {inv.status === 'paid'
                          ? 'تسویه کامل'
                          : inv.status === 'awaiting_counter'
                            ? 'در انتظار پرداخت صندوق'
                            : 'دارای مانده'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Low / Out of Stock Products */}
        {perms.canViewProducts && (
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                کالاهای نیازمند شارژ موجودی ({formatPersianNumber(lowOrZeroStock.length)} قلم)
              </h2>
              <button
                type="button"
                onClick={() =>
                  onOpenProductsSubTab
                    ? onOpenProductsSubTab('catalog')
                    : onNavigateTab('products_hub')
                }
                className="cursor-pointer text-xs font-medium text-emerald-700 hover:underline"
              >
                مدیریت انبار
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {lowOrZeroStock.slice(0, 6).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectProduct(p)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 py-2.5 text-right text-xs hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900">{p.name}</div>
                    <div dir="ltr" className="font-mono-code text-right text-[11px] text-slate-400">
                      {p.code}
                    </div>
                  </div>
                  <span
                    className={`tabular-nums shrink-0 font-bold ${
                      p.stock < 0 ? 'text-red-600' : 'text-amber-700'
                    }`}
                  >
                    موجودی: {formatPersianNumber(p.stock)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
