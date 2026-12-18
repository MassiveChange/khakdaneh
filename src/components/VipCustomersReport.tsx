import {
  Award,
  Crown,
  Download,
  Gem,
  HeartHandshake,
  Medal,
  Phone,
  Search,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  CurrencyDisplayUnit,
  Customer,
  CustomerType,
  SalesInvoice,
  ServiceAppointment,
} from '../types';
import {
  formatJalaliDateOnly,
  formatPersianNumber,
  formatPriceDisplay,
} from '../utils/formatters';

interface VipCustomersReportProps {
  customers: Customer[];
  invoices: SalesInvoice[];
  appointments?: ServiceAppointment[];
  currencyUnit: CurrencyDisplayUnit;
  onNavigateToCrmCustomer?: (customerId: string) => void;
}

type VipTier = 'diamond' | 'gold' | 'silver' | 'high_potential' | 'regular';

interface AnalyzedCustomer {
  customer: Customer;
  orderCount: number;
  totalSpendRials: number;
  avgOrderValueRials: number;
  totalDiscountRials: number;
  appointmentCount: number;
  lastOrderDateJalali: string;
  vipTier: VipTier;
  tierLabel: string;
  tierColor: string;
}

const CUSTOMER_TYPE_LABELS: Record<CustomerType, string> = {
  retail: 'مصرف‌کننده خانگی',
  wholesale: 'عمده‌فروش / همکار',
  landscaper: 'مجری فضای سبز',
  greenhouse: 'گلخانه و باغداری',
};

export function VipCustomersReport({
  customers,
  invoices,
  appointments = [],
  currencyUnit,
  onNavigateToCrmCustomer,
}: VipCustomersReportProps) {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | 'vip_only' | 'diamond' | 'gold' | 'silver'>(
    'vip_only',
  );
  const [typeFilter, setTypeFilter] = useState<CustomerType | 'all'>('all');
  const [sortBy, setSortBy] = useState<'spend_desc' | 'orders_desc' | 'avg_desc'>('spend_desc');

  // Customer Invoices & Appointments Aggregation
  const analyzedCustomers = useMemo(() => {
    const validInvoices = invoices.filter((i) => i.status !== 'cancelled');

    const invoiceStatsByCustomer = new Map<
      string,
      { count: number; spend: number; discounts: number; latestIso: string }
    >();

    for (const inv of validInvoices) {
      const prev = invoiceStatsByCustomer.get(inv.customerId) || {
        count: 0,
        spend: 0,
        discounts: 0,
        latestIso: '',
      };
      prev.count += 1;
      prev.spend += inv.totalRials;
      prev.discounts += inv.discountRials;
      if (!prev.latestIso || inv.createdAt > prev.latestIso) {
        prev.latestIso = inv.createdAt;
      }
      invoiceStatsByCustomer.set(inv.customerId, prev);
    }

    const aptCountByCustomer = new Map<string, number>();
    for (const a of appointments) {
      if (a.status !== 'cancelled') {
        aptCountByCustomer.set(a.customerId, (aptCountByCustomer.get(a.customerId) || 0) + 1);
      }
    }

    return customers.map((c): AnalyzedCustomer => {
      const invStats = invoiceStatsByCustomer.get(c.id) || {
        count: 0,
        spend: 0,
        discounts: 0,
        latestIso: '',
      };
      const aptCount = aptCountByCustomer.get(c.id) || 0;
      const orderCount = invStats.count;
      const totalSpendRials = invStats.spend;
      const avgOrderValueRials = orderCount > 0 ? Math.round(totalSpendRials / orderCount) : 0;
      const lastOrderDateJalali = invStats.latestIso
        ? formatJalaliDateOnly(invStats.latestIso)
        : '—';

      // VIP Tier Determination
      let vipTier: VipTier = 'regular';
      let tierLabel = 'مشتری عادی';
      let tierColor = 'bg-slate-100 text-slate-700';

      if (orderCount >= 3 && totalSpendRials >= 50_000_000) {
        vipTier = 'diamond';
        tierLabel = '💎 VIP الماس';
        tierColor = 'bg-purple-100 text-purple-800 border-purple-200';
      } else if (orderCount >= 2 && totalSpendRials >= 25_000_000) {
        vipTier = 'gold';
        tierLabel = '🥇 VIP طلایی';
        tierColor = 'bg-amber-100 text-amber-800 border-amber-200';
      } else if (orderCount >= 2) {
        vipTier = 'silver';
        tierLabel = '🥈 مشتری وفادار تکرارشونده';
        tierColor = 'bg-blue-100 text-blue-800 border-blue-200';
      } else if (totalSpendRials >= 15_000_000) {
        vipTier = 'high_potential';
        tierLabel = '🥉 خرید پرارزش (پتانسیل بالا)';
        tierColor = 'bg-emerald-100 text-emerald-800 border-emerald-200';
      }

      return {
        customer: c,
        orderCount,
        totalSpendRials,
        avgOrderValueRials,
        totalDiscountRials: invStats.discounts,
        appointmentCount: aptCount,
        lastOrderDateJalali,
        vipTier,
        tierLabel,
        tierColor,
      };
    });
  }, [customers, invoices, appointments]);

  // Overall Business Intelligence Stats
  const stats = useMemo(() => {
    let totalVipCustomers = 0;
    let totalVipSpendRials = 0;
    let totalAllSpendRials = 0;
    let diamondCount = 0;
    let goldCount = 0;
    let repeatCount = 0;

    for (const c of analyzedCustomers) {
      totalAllSpendRials += c.totalSpendRials;
      if (c.vipTier !== 'regular') {
        totalVipCustomers++;
        totalVipSpendRials += c.totalSpendRials;
      }
      if (c.vipTier === 'diamond') diamondCount++;
      if (c.vipTier === 'gold') goldCount++;
      if (c.orderCount >= 2) repeatCount++;
    }

    const vipRevenueSharePct =
      totalAllSpendRials > 0 ? (totalVipSpendRials / totalAllSpendRials) * 100 : 0;
    const avgVipOrderValue =
      totalVipCustomers > 0 ? Math.round(totalVipSpendRials / totalVipCustomers) : 0;

    return {
      totalCustomers: customers.length,
      totalVipCustomers,
      diamondCount,
      goldCount,
      repeatCount,
      totalVipSpendRials,
      vipRevenueSharePct,
      avgVipOrderValue,
    };
  }, [analyzedCustomers, customers]);

  // Filter & Sort
  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return analyzedCustomers
      .filter((item) => {
        if (tierFilter === 'vip_only' && item.vipTier === 'regular') {
          return false;
        }
        if (tierFilter === 'diamond' && item.vipTier !== 'diamond') return false;
        if (tierFilter === 'gold' && item.vipTier !== 'gold') return false;
        if (tierFilter === 'silver' && item.vipTier !== 'silver') return false;

        if (typeFilter !== 'all' && item.customer.type !== typeFilter) {
          return false;
        }

        if (q) {
          const hay = `${item.customer.name} ${item.customer.phone} ${item.customer.city || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'spend_desc') {
          return b.totalSpendRials - a.totalSpendRials;
        }
        if (sortBy === 'orders_desc') {
          return b.orderCount - a.orderCount || b.totalSpendRials - a.totalSpendRials;
        }
        return b.avgOrderValueRials - a.avgOrderValueRials;
      });
  }, [analyzedCustomers, tierFilter, typeFilter, search, sortBy]);

  return (
    <div className="space-y-6">
      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>مشتریان وفادار و VIP</span>
            <Crown className="h-4 w-4 text-purple-700" />
          </div>
          <div className="tabular-nums mt-1.5 text-2xl font-bold text-purple-900">
            {formatPersianNumber(stats.totalVipCustomers)} مشتری
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {formatPersianNumber(stats.diamondCount)} الماس · {formatPersianNumber(stats.goldCount)} طلایی
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>مجموع ارزش خرید مشتریان VIP</span>
            <TrendingUp className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="tabular-nums mt-1.5 text-xl font-bold text-emerald-800">
            {formatPriceDisplay(stats.totalVipSpendRials, currencyUnit)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            ارزش طول عمر مشتریان وفادار (LTV)
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>سهم درآمدی VIP (اصل پارتو ۸۰/۲۰)</span>
            <Sparkles className="h-4 w-4 text-amber-600" />
          </div>
          <div className="tabular-nums mt-1.5 text-2xl font-bold text-amber-700">
            {formatPersianNumber(stats.vipRevenueSharePct, 1)}٪
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            سهم از کل فروش فاکتورهای فروشگاه
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>مشتریان با تکرار خرید (Repeat)</span>
            <HeartHandshake className="h-4 w-4 text-blue-700" />
          </div>
          <div className="tabular-nums mt-1.5 text-2xl font-bold text-slate-900">
            {formatPersianNumber(stats.repeatCount)} نفر
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            حداقل ۲ بار ثبت فاکتور موفق
          </div>
        </div>
      </div>

      {/* Control & Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی نام، تلفن یا شهر..."
              className="w-full rounded-lg border border-slate-300 py-1.5 pr-8 pl-3 text-xs"
            />
          </div>

          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value as any)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="vip_only">مشتریان VIP و تکرارشونده ({formatPersianNumber(stats.totalVipCustomers)})</option>
            <option value="all">همه مشتریان ({formatPersianNumber(customers.length)})</option>
            <option value="diamond">فقط VIP الماس ({formatPersianNumber(stats.diamondCount)})</option>
            <option value="gold">فقط VIP طلایی ({formatPersianNumber(stats.goldCount)})</option>
            <option value="silver">فقط خریداران تکرارشونده ({formatPersianNumber(stats.repeatCount)})</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as any)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="all">همه گروه‌ها</option>
            {(Object.keys(CUSTOMER_TYPE_LABELS) as CustomerType[]).map((k) => (
              <option key={k} value={k}>
                {CUSTOMER_TYPE_LABELS[k]}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="spend_desc">بیشترین حجم خرید کل</option>
            <option value="orders_desc">بیشترین تعداد سفارش</option>
            <option value="avg_desc">بیشترین میانگین سبد خرید</option>
          </select>
        </div>

        <div className="text-xs text-slate-500">
          تعداد ردیف: {formatPersianNumber(filteredCustomers.length)} پرونده
        </div>
      </div>

      {/* Main Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 flex items-center justify-between">
          <div className="text-sm font-bold text-slate-900">
            فهرست مشتریان سودآور و تکرارشونده شرکت خاک دانه
          </div>
          <span className="text-xs text-slate-500">
            مرتب‌سازی بر اساس {sortBy === 'spend_desc' ? 'بیشترین مبلغ خرید' : 'تعداد فاکتور'}
          </span>
        </div>

        {filteredCustomers.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500">
            مشتری با این مشخصات یافت نشد.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-right text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3">رتبه</th>
                  <th className="px-4 py-3">نام مشتری</th>
                  <th className="px-4 py-3">شماره تماس</th>
                  <th className="px-4 py-3">گروه مشتری</th>
                  <th className="px-4 py-3">سطح وفاداری و VIP</th>
                  <th className="px-4 py-3">تعداد فاکتور</th>
                  <th className="px-4 py-3">مجموع خرید (LTV)</th>
                  <th className="px-4 py-3">میانگین هر سفارش</th>
                  <th className="px-4 py-3">آخرین خرید</th>
                  <th className="px-4 py-3 text-center">اقدام</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCustomers.map((item, idx) => (
                  <tr key={item.customer.id} className="hover:bg-slate-50 transition-colors">
                    <td className="tabular-nums px-4 py-3 font-semibold text-slate-400">
                      {formatPersianNumber(idx + 1)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{item.customer.name}</div>
                      {item.customer.companyName && (
                        <div className="text-[11px] text-slate-500">{item.customer.companyName}</div>
                      )}
                    </td>
                    <td dir="ltr" className="font-mono-code px-4 py-3 text-right text-slate-700">
                      {item.customer.phone}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {CUSTOMER_TYPE_LABELS[item.customer.type]}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${item.tierColor}`}
                      >
                        <span>{item.tierLabel}</span>
                      </span>
                    </td>
                    <td className="tabular-nums px-4 py-3 font-bold text-slate-800">
                      {formatPersianNumber(item.orderCount)} سفارش
                      {item.appointmentCount > 0 && (
                        <span className="mr-1 text-[10px] text-emerald-700 font-normal">
                          (+{formatPersianNumber(item.appointmentCount)} نوبت)
                        </span>
                      )}
                    </td>
                    <td className="tabular-nums px-4 py-3 font-bold text-emerald-800">
                      {formatPriceDisplay(item.totalSpendRials, currencyUnit)}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-slate-600">
                      {formatPriceDisplay(item.avgOrderValueRials, currencyUnit)}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-slate-500">
                      {item.lastOrderDateJalali}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <a
                          href={`tel:${item.customer.phone}`}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-50"
                          title="تماس مستقیم"
                        >
                          <Phone className="h-3.5 w-3.5 text-emerald-700" />
                        </a>
                        {onNavigateToCrmCustomer && (
                          <button
                            type="button"
                            onClick={() => onNavigateToCrmCustomer(item.customer.id)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#111C17] px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-emerald-900"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            <span>پرونده CRM</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
