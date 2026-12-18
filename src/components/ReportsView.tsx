import { Award, Download, Printer } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  AbandonedCart,
  AccountingEntry,
  ChequeRecord,
  CurrencyDisplayUnit,
  Customer,
  InvoiceStatus,
  PaymentMethod,
  Product,
  ProductCategory,
  SalesInvoice,
  ServiceAppointment,
  SupplierPurchase,
} from '../types';
import { AbandonedCartsPanel } from './AbandonedCartsPanel';
import { DeadStockReport } from './DeadStockReport';
import { RestockReport } from './RestockReport';
import { VipCustomersReport } from './VipCustomersReport';
import {
  formatJalaliDateOnly,
  formatPersianNumber,
  formatPriceDisplay,
  formatUsdDisplay,
} from '../utils/formatters';

interface ReportsViewProps {
  products: Product[];
  categories: ProductCategory[];
  customers: Customer[];
  invoices: SalesInvoice[];
  appointments: ServiceAppointment[];
  accountingEntries: AccountingEntry[];
  cheques: ChequeRecord[];
  purchases: SupplierPurchase[];
  abandonedCarts: AbandonedCart[];
  currencyUnit: CurrencyDisplayUnit;
  currentUsdRials: number;
  printSignal?: number;
  onUpdateInvoiceStatus: (
    invoiceId: string,
    status: InvoiceStatus,
    paidAmountRials?: number,
  ) => void;
  onConvertToInvoice: (cart: AbandonedCart) => void;
  onDeleteAbandonedCart: (id: string) => void;
  onApplySpecialOffer?: (productId: string, discountPct: number, label: string) => void;
  onNavigateToCrmCustomer?: (customerId: string) => void;
}

type ReportTab =
  | 'accounting'
  | 'store'
  | 'inventory'
  | 'deadstock'
  | 'restock'
  | 'vip_customers'
  | 'abandoned';

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'نقدی صندوق',
  pos: 'کارتخوان (POS)',
  card_transfer: 'کارت به کارت',
  online_gateway: 'درگاه پرداخت آنلاین',
  credit_check: 'نسیه / چک',
};

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent =
    '\uFEFF' +
    [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ReportsView({
  products,
  categories,
  customers,
  invoices,
  appointments,
  accountingEntries,
  cheques,
  purchases,
  abandonedCarts,
  currencyUnit,
  currentUsdRials,
  printSignal = 0,
  onUpdateInvoiceStatus,
  onConvertToInvoice,
  onDeleteAbandonedCart,
  onApplySpecialOffer,
  onNavigateToCrmCustomer,
}: ReportsViewProps) {
  const [activeTab, setActiveTab] = useState<ReportTab>('accounting');

  useEffect(() => {
    if (printSignal > 0) {
      window.print();
    }
  }, [printSignal]);

  // 1. Accounting Report Computations
  const accountingStats = useMemo(() => {
    const invoiceSales = invoices
      .filter((i) => i.status !== 'cancelled')
      .reduce((s, i) => s + i.totalRials, 0);
    const vatCollectedOnInvoices = invoices
      .filter((i) => i.status !== 'cancelled')
      .reduce((s, i) => s + i.taxRials, 0);
    const estimated10PctVat = Math.round(invoiceSales * 0.1);

    const journalSalesIncome = accountingEntries
      .filter((e) => e.type === 'income' && e.category === 'sales_revenue')
      .reduce((s, e) => s + e.amountRials, 0);
    const otherIncome = accountingEntries
      .filter((e) => e.type === 'income' && e.category !== 'sales_revenue')
      .reduce((s, e) => s + e.amountRials, 0);
    const purchaseExpense = accountingEntries
      .filter((e) => e.type === 'expense' && e.category === 'inventory_purchase')
      .reduce((s, e) => s + e.amountRials, 0);
    const operatingExpense = accountingEntries
      .filter((e) => e.type === 'expense' && e.category !== 'inventory_purchase')
      .reduce((s, e) => s + e.amountRials, 0);

    const totalRevenue = Math.max(invoiceSales, journalSalesIncome) + otherIncome;
    const totalExpenses = purchaseExpense + operatingExpense;
    const netProfit = totalRevenue - totalExpenses;
    const profitMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

    const totalReceivables = customers.reduce((s, c) => s + Math.max(0, c.balanceRials), 0);
    const totalSupplierPayables = purchases.reduce(
      (s, p) => s + Math.max(0, p.totalRials - p.paidRials),
      0,
    );

    const chequeBreakdown = {
      receivedPending: cheques
        .filter((c) => c.direction === 'received' && c.status === 'pending')
        .reduce((s, c) => s + c.amountRials, 0),
      receivedCleared: cheques
        .filter((c) => c.direction === 'received' && c.status === 'cleared')
        .reduce((s, c) => s + c.amountRials, 0),
      receivedBounced: cheques
        .filter((c) => c.direction === 'received' && c.status === 'bounced')
        .reduce((s, c) => s + c.amountRials, 0),
      receivedEndorsed: cheques
        .filter((c) => c.direction === 'received' && c.status === 'endorsed')
        .reduce((s, c) => s + c.amountRials, 0),
      paidPending: cheques
        .filter((c) => c.direction === 'paid' && c.status === 'pending')
        .reduce((s, c) => s + c.amountRials, 0),
      paidCleared: cheques
        .filter((c) => c.direction === 'paid' && c.status === 'cleared')
        .reduce((s, c) => s + c.amountRials, 0),
      paidBounced: cheques
        .filter((c) => c.direction === 'paid' && c.status === 'bounced')
        .reduce((s, c) => s + c.amountRials, 0),
    };

    return {
      invoiceSales,
      vatCollectedOnInvoices,
      estimated10PctVat,
      otherIncome,
      purchaseExpense,
      operatingExpense,
      totalRevenue,
      totalExpenses,
      netProfit,
      profitMargin,
      totalReceivables,
      totalSupplierPayables,
      chequeBreakdown,
    };
  }, [invoices, accountingEntries, customers, purchases, cheques]);

  // 2. Store & Sales Report Computations
  const storeStats = useMemo(() => {
    const validInvoices = invoices.filter((i) => i.status !== 'cancelled');
    const grossSales = validInvoices.reduce((s, i) => s + i.subtotalRials, 0);
    const totalDiscounts = validInvoices.reduce((s, i) => s + i.discountRials, 0);
    const totalShipping = validInvoices.reduce((s, i) => s + i.shippingRials, 0);
    const netSales = validInvoices.reduce((s, i) => s + i.totalRials, 0);

    const kioskInvoices = validInvoices.filter((i) => i.origin === 'kiosk');
    const staffInvoices = validInvoices.filter((i) => i.origin !== 'kiosk');

    const kioskTotal = kioskInvoices.reduce((s, i) => s + i.totalRials, 0);
    const staffTotal = staffInvoices.reduce((s, i) => s + i.totalRials, 0);

    const byPayment: Record<PaymentMethod, { count: number; total: number }> = {
      cash: { count: 0, total: 0 },
      pos: { count: 0, total: 0 },
      card_transfer: { count: 0, total: 0 },
      online_gateway: { count: 0, total: 0 },
      credit_check: { count: 0, total: 0 },
    };

    const productSalesMap = new Map<
      string,
      { code: string; name: string; qty: number; revenue: number }
    >();

    for (const inv of validInvoices) {
      byPayment[inv.paymentMethod].count += 1;
      byPayment[inv.paymentMethod].total += inv.totalRials;
      for (const item of inv.items) {
        const prev = productSalesMap.get(item.productId) || {
          code: item.productCode,
          name: item.productName,
          qty: 0,
          revenue: 0,
        };
        prev.qty += item.quantity;
        prev.revenue += item.lineTotalRials;
        productSalesMap.set(item.productId, prev);
      }
    }

    const topProducts = Array.from(productSalesMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 15);

    const repottingApts = appointments.filter((a) => a.serviceType === 'repotting');
    const checkupApts = appointments.filter((a) => a.serviceType === 'plant_checkup');
    const repottingRevenue = repottingApts
      .filter((a) => a.status !== 'cancelled')
      .reduce((s, a) => s + a.estimatedFeeRials, 0);
    const checkupRevenue = checkupApts
      .filter((a) => a.status !== 'cancelled')
      .reduce((s, a) => s + a.estimatedFeeRials, 0);

    // Staff & Cashier Sales Performance Ranking
    const staffSalesMap = new Map<
      string,
      {
        name: string;
        invoiceCount: number;
        totalSalesRials: number;
        itemsCount: number;
        avgTicketRials: number;
        sharePct: number;
      }
    >();

    for (const inv of staffInvoices) {
      const staffName = inv.issuedByName?.trim() || 'صندوق فروش (ثبت عمومی)';
      const prev = staffSalesMap.get(staffName) || {
        name: staffName,
        invoiceCount: 0,
        totalSalesRials: 0,
        itemsCount: 0,
        avgTicketRials: 0,
        sharePct: 0,
      };
      prev.invoiceCount += 1;
      prev.totalSalesRials += inv.totalRials;
      prev.itemsCount += inv.items.reduce((sum, item) => sum + item.quantity, 0);
      staffSalesMap.set(staffName, prev);
    }

    const topStaffSales = Array.from(staffSalesMap.values())
      .map((item) => ({
        ...item,
        avgTicketRials:
          item.invoiceCount > 0 ? Math.round(item.totalSalesRials / item.invoiceCount) : 0,
        sharePct: staffTotal > 0 ? (item.totalSalesRials / staffTotal) * 100 : 0,
      }))
      .sort((a, b) => b.totalSalesRials - a.totalSalesRials);

    return {
      count: validInvoices.length,
      grossSales,
      totalDiscounts,
      totalShipping,
      netSales,
      kioskCount: kioskInvoices.length,
      kioskTotal,
      staffCount: staffInvoices.length,
      staffTotal,
      byPayment,
      topProducts,
      topStaffSales,
      repottingCount: repottingApts.length,
      repottingCompleted: repottingApts.filter((a) => a.status === 'completed').length,
      repottingRevenue,
      checkupCount: checkupApts.length,
      checkupCompleted: checkupApts.filter((a) => a.status === 'completed').length,
      checkupRevenue,
    };
  }, [invoices, appointments]);

  // 3. Inventory & Basalam Report Computations
  const inventoryStats = useMemo(() => {
    let totalUnits = 0;
    let totalValueRials = 0;

    for (const p of products) {
      const qty = Math.max(0, p.stock);
      totalUnits += qty;
      totalValueRials += qty * Math.max(0, p.priceRials);
    }

    const totalUsdValue = currentUsdRials > 0 ? totalValueRials / currentUsdRials : 0;

    const categoryRows = categories.map((cat) => {
      const catProds = products.filter((p) => p.categoryId === cat.id);
      const units = catProds.reduce((s, p) => s + Math.max(0, p.stock), 0);
      const valueRials = catProds.reduce(
        (s, p) => s + Math.max(0, p.stock) * Math.max(0, p.priceRials),
        0,
      );
      const sharePct = totalValueRials > 0 ? (valueRials / totalValueRials) * 100 : 0;
      return {
        category: cat,
        itemCount: catProds.length,
        units,
        valueRials,
        sharePct,
      };
    });

    const lowOrNegativeProducts = products.filter((p) => p.stock <= 0);
    const unregisteredBasalamProducts = products.filter((p) => !p.basalamId);

    return {
      totalUnits,
      totalValueRials,
      totalUsdValue,
      categoryRows,
      lowOrNegativeProducts,
      unregisteredBasalamProducts,
    };
  }, [products, categories, currentUsdRials]);

  const handleExportCsv = () => {
    const unitLabel = currencyUnit === 'toman' ? 'تومان' : 'ریال';
    const scale = (r: number) => (currencyUnit === 'toman' ? Math.round(r / 10) : r);
    const dateTag = new Date().toISOString().slice(0, 10);

    if (activeTab === 'accounting') {
      downloadCsv(
        `khakdaneh-accounting-report-${dateTag}.csv`,
        ['سرفصل گزارش حسابداری ۱۴۰۵', `مبلغ (${unitLabel})`, 'توضیحات'],
        [
          ['فروش ناخالص فاکتورها', scale(accountingStats.invoiceSales), 'کل فاکتورهای معتبر'],
          ['سایر درآمدهای ثبت‌شده', scale(accountingStats.otherIncome), 'دفتر روزنامه'],
          ['بهای تمام‌شده و خرید کالا', scale(accountingStats.purchaseExpense), 'خرید از تامین‌کنندگان'],
          ['هزینه‌های عملیاتی و جاری', scale(accountingStats.operatingExpense), 'حمل، حقوق، اجاره و ...'],
          ['سود / زیان خالص دوره', scale(accountingStats.netProfit), `حاشیه سود: ${accountingStats.profitMargin.toFixed(1)}%`],
          ['مالیات ارزش افزوده ثبت‌شده (۱۰٪)', scale(accountingStats.vatCollectedOnInvoices), 'ماده قانون بودجه ۱۴۰۵'],
          ['مطالبات باز مشتریان', scale(accountingStats.totalReceivables), 'حساب‌های دریافتنی'],
          ['بدهی باز به تامین‌کنندگان', scale(accountingStats.totalSupplierPayables), 'حساب‌های پرداختنی'],
          ['چک‌های صیادی دریافتی در جریان', scale(accountingStats.chequeBreakdown.receivedPending), 'اسناد دریافتنی'],
          ['چک‌های صیادی پرداختی در جریان', scale(accountingStats.chequeBreakdown.paidPending), 'اسناد پرداختنی'],
        ],
      );
      return;
    }

    if (activeTab === 'store') {
      const rows: (string | number)[][] = [
        ['=== رتبه‌بندی عملکرد کارمندان و صندوق‌داران در فروش ===', '', '', '', '', '', ''],
        [
          'رتبه',
          'نام کارمند / صندوق‌دار',
          'تعداد فاکتورهای صندوق',
          'تعداد اقلام فروخته‌شده',
          `مجموع فروش (${unitLabel})`,
          `میانگین هر فاکتور (${unitLabel})`,
          'سهم از فروش صندوق',
        ],
        ...storeStats.topStaffSales.map((st, idx) => [
          idx + 1,
          st.name,
          st.invoiceCount,
          st.itemsCount,
          scale(st.totalSalesRials),
          scale(st.avgTicketRials),
          `${st.sharePct.toFixed(1)}%`,
        ]),
        ['', '', '', '', '', '', ''],
        ['=== پرفروش‌ترین محصولات فروشگاه ===', '', '', '', '', '', ''],
        ['کد کالا', 'نام کالا', 'تعداد فروش', `جمع فروش (${unitLabel})`, '', '', ''],
        ...storeStats.topProducts.map((tp) => [
          tp.code,
          tp.name,
          tp.qty,
          scale(tp.revenue),
          '',
          '',
          '',
        ]),
      ];
      downloadCsv(
        `khakdaneh-store-and-staff-sales-${dateTag}.csv`,
        ['گزارش فروش فروشگاه و عملکرد صندوق‌داران'],
        rows,
      );
      return;
    }

    if (activeTab === 'deadstock') {
      const salesMap = new Map<string, number>();
      for (const inv of invoices) {
        if (inv.status === 'cancelled') continue;
        for (const item of inv.items) {
          salesMap.set(item.productId, (salesMap.get(item.productId) || 0) + item.quantity);
        }
      }
      const deadItems = products
        .filter((p) => p.stock > 0 && (salesMap.get(p.id) || 0) === 0)
        .map((p) => {
          const cat = categories.find((c) => c.id === p.categoryId);
          return [
            p.code,
            p.name,
            cat?.name || 'سایر',
            p.stock,
            scale(p.priceRials),
            scale(p.stock * p.priceRials),
            'رسوب مطلق (فروش صفر)',
          ];
        });
      downloadCsv(
        `khakdaneh-dead-stock-${dateTag}.csv`,
        [
          'کد کالا',
          'نام کالا',
          'دسته‌بندی',
          'موجودی راکد',
          `قیمت واحد (${unitLabel})`,
          `ارزش سرمایه بلوکه‌شده (${unitLabel})`,
          'وضعیت رسوب',
        ],
        deadItems,
      );
      return;
    }

    if (activeTab === 'restock') {
      const restockRows = products
        .filter((p) => p.stock <= 5)
        .map((p) => {
          const cat = categories.find((c) => c.id === p.categoryId);
          const deficit = p.stock < 0 ? Math.abs(p.stock) : 0;
          const suggested = Math.max(10, deficit + 10);
          const estCost = Math.round(p.priceRials * 0.7);
          return [
            p.code,
            p.name,
            cat?.name || 'سایر',
            p.stock,
            p.stock <= 0 ? 'کسری بحرانی' : 'هشدار اتمام',
            suggested,
            scale(estCost),
            scale(suggested * estCost),
          ];
        });
      downloadCsv(
        `khakdaneh-restock-order-${dateTag}.csv`,
        [
          'کد کالا',
          'نام کالا',
          'دسته‌بندی',
          'موجودی فعلی',
          'اولویت تامین',
          'تعداد سفارش پیشنهادی',
          `برآورد هزینه خرید واحد (${unitLabel})`,
          `برآورد کل هزینه خرید (${unitLabel})`,
        ],
        restockRows,
      );
      return;
    }

    if (activeTab === 'vip_customers') {
      const spendMap = new Map<string, { count: number; spend: number }>();
      for (const inv of invoices) {
        if (inv.status === 'cancelled') continue;
        const prev = spendMap.get(inv.customerId) || { count: 0, spend: 0 };
        prev.count += 1;
        prev.spend += inv.totalRials;
        spendMap.set(inv.customerId, prev);
      }
      const customerRows = customers.map((c) => {
        const cStats = spendMap.get(c.id) || { count: 0, spend: 0 };
        const avg = cStats.count > 0 ? Math.round(cStats.spend / cStats.count) : 0;
        let tier = 'عادی';
        if (cStats.count >= 3 && cStats.spend >= 50_000_000) tier = '💎 VIP الماس';
        else if (cStats.count >= 2 && cStats.spend >= 25_000_000) tier = '🥇 VIP طلایی';
        else if (cStats.count >= 2) tier = '🥈 مشتری وفادار تکرارشونده';
        else if (cStats.spend >= 15_000_000) tier = '🥉 پتانسیل بالا';
        return [
          c.name,
          c.phone,
          c.type,
          tier,
          cStats.count,
          scale(cStats.spend),
          scale(avg),
        ];
      });
      downloadCsv(
        `khakdaneh-vip-customers-${dateTag}.csv`,
        [
          'نام مشتری',
          'تلفن',
          'گروه مشتری',
          'سطح VIP',
          'تعداد سفارش',
          `جمع خرید کل (${unitLabel})`,
          `میانگین هر سفارش (${unitLabel})`,
        ],
        customerRows,
      );
      return;
    }

    if (activeTab === 'abandoned') {
      const unpaidRows = invoices
        .filter(
          (i) =>
            i.status !== 'cancelled' &&
            (i.status === 'unpaid' || i.status === 'partial' || i.status === 'awaiting_counter'),
        )
        .map((i) => [
          i.invoiceNumber,
          i.customerName,
          i.customerPhone,
          scale(i.totalRials),
          scale(i.paidAmountRials),
          scale(Math.max(0, i.totalRials - i.paidAmountRials)),
          i.status,
        ]);
      downloadCsv(
        `khakdaneh-unpaid-invoices-${dateTag}.csv`,
        [
          'شماره فاکتور',
          'مشتری',
          'تلفن',
          `مبلغ کل (${unitLabel})`,
          `پرداختی (${unitLabel})`,
          `مانده بدهی (${unitLabel})`,
          'وضعیت',
        ],
        unpaidRows,
      );
      return;
    }

    downloadCsv(
      `khakdaneh-inventory-report-${dateTag}.csv`,
      ['کد کالا', 'نام کالا', 'دسته‌بندی', 'موجودی', `قیمت واحد (${unitLabel})`, `ارزش کل (${unitLabel})`, 'ثبت در باسلام'],
      products.map((p) => {
        const cat = categories.find((c) => c.id === p.categoryId);
        return [
          p.code,
          p.name,
          cat?.name || 'سایر',
          p.stock,
          scale(p.priceRials),
          scale(Math.max(0, p.stock) * Math.max(0, p.priceRials)),
          p.basalamId ? 'بله' : 'خیر',
        ];
      }),
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            گزارش‌های جامع و هوش تجاری مدیریت (۱۴۰۵)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            تحلیل سود و زیان مالی، گردش و رسوب انبار، لیست تامین کالا، شناسایی خریداران VIP و پیگیری فاکتورهای معوق شرکت خاک دانه
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            <span>خروجی اکسل (CSV)</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#111C17] px-4 py-2 text-xs font-medium text-white hover:bg-emerald-900"
          >
            <Printer className="h-4 w-4" />
            <span>چاپ گزارش</span>
          </button>
        </div>
      </div>

      {/* Print Header Banner */}
      <div className="hidden print:block border-b border-slate-300 pb-3 mb-4">
        <div className="flex items-center justify-between text-xs">
          <strong className="text-base">شرکت خاک دانه — گزارش رسمی مدیریت</strong>
          <span>تاریخ چاپ: {formatJalaliDateOnly(new Date().toISOString())}</span>
        </div>
      </div>

      {/* Report Sub-tabs */}
      <div className="no-print flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5">
        {(
          [
            { id: 'accounting', label: 'حسابداری و سود/زیان' },
            { id: 'store', label: 'عملکرد فروش و نوبت‌دهی' },
            { id: 'inventory', label: 'موجودی انبار و باسلام' },
            { id: 'deadstock', label: 'کالاهای رسوب‌شده (Dead Stock)' },
            { id: 'restock', label: 'لیست سفارش خرید انبار (Restock)' },
            { id: 'vip_customers', label: 'مشتریان VIP و تکرارشونده' },
            { id: 'abandoned', label: 'سبدهای رهاشده و فاکتورهای معوق' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`cursor-pointer whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === tab.id
                ? 'bg-[#111C17] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ACCOUNTING REPORT */}
      {activeTab === 'accounting' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">جمع درآمد دوره</div>
              <div className="tabular-nums mt-1.5 text-xl font-bold text-emerald-800">
                {formatPriceDisplay(accountingStats.totalRevenue, currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                فروش فاکتورها + سایر درآمدها
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">جمع هزینه‌ها و خرید کالا</div>
              <div className="tabular-nums mt-1.5 text-xl font-bold text-red-700">
                {formatPriceDisplay(accountingStats.totalExpenses, currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                بهای خرید + هزینه‌های جاری
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">سود / زیان خالص</div>
              <div
                className={`tabular-nums mt-1.5 text-xl font-bold ${
                  accountingStats.netProfit >= 0 ? 'text-slate-900' : 'text-red-700'
                }`}
              >
                {formatPriceDisplay(accountingStats.netProfit, currencyUnit)}
              </div>
              <div className="tabular-nums mt-1 text-[11px] text-slate-500">
                حاشیه سود: {formatPersianNumber(accountingStats.profitMargin, 1)}٪
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">مالیات ارزش افزوده (۱۰٪ - ۱۴۰۵)</div>
              <div className="tabular-nums mt-1.5 text-xl font-bold text-slate-900">
                {formatPriceDisplay(accountingStats.vatCollectedOnInvoices, currencyUnit)}
              </div>
              <div className="tabular-nums mt-1 text-[11px] text-slate-500">
                مالیات ۱۰٪ کل فروش: {formatPriceDisplay(accountingStats.estimated10PctVat, currencyUnit)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* P&L Table */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold text-slate-900">
                صورت سود و زیان استاندارد دوره
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                <div className="flex items-center justify-between px-5 py-3">
                  <span className="text-slate-700">درآمد فروش کالا و خدمات</span>
                  <span className="tabular-nums font-semibold text-emerald-800">
                    {formatPriceDisplay(accountingStats.invoiceSales, currencyUnit)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-5 py-3">
                  <span className="text-slate-700">سایر درآمدهای غیرعملیاتی</span>
                  <span className="tabular-nums font-semibold text-emerald-800">
                    {formatPriceDisplay(accountingStats.otherIncome, currencyUnit)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-5 py-3">
                  <span className="text-slate-700">هزینه خرید موجودی از تامین‌کنندگان</span>
                  <span className="tabular-nums font-semibold text-red-700">
                    ({formatPriceDisplay(accountingStats.purchaseExpense, currencyUnit)})
                  </span>
                </div>
                <div className="flex items-center justify-between px-5 py-3">
                  <span className="text-slate-700">هزینه‌های عملیاتی (حقوق، اجاره، حمل و تبلیغات)</span>
                  <span className="tabular-nums font-semibold text-red-700">
                    ({formatPriceDisplay(accountingStats.operatingExpense, currencyUnit)})
                  </span>
                </div>
                <div className="flex items-center justify-between bg-slate-50 px-5 py-3.5 text-sm font-bold">
                  <span className="text-slate-900">سود (زیان) خالص دوره</span>
                  <span
                    className={`tabular-nums ${
                      accountingStats.netProfit >= 0 ? 'text-emerald-800' : 'text-red-700'
                    }`}
                  >
                    {formatPriceDisplay(accountingStats.netProfit, currencyUnit)}
                  </span>
                </div>
              </div>
            </div>

            {/* Sayadi Cheques & Balances */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold text-slate-900">
                وضعیت چک‌های صیادی و حساب‌های دریافتنی / پرداختنی
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                <div className="flex items-center justify-between px-5 py-3">
                  <span className="text-slate-700">چک‌های دریافتی در جریان وصول</span>
                  <span className="tabular-nums font-semibold text-amber-700">
                    {formatPriceDisplay(accountingStats.chequeBreakdown.receivedPending, currencyUnit)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-5 py-3">
                  <span className="text-slate-700">چک‌های دریافتی وصول‌شده</span>
                  <span className="tabular-nums font-semibold text-emerald-800">
                    {formatPriceDisplay(accountingStats.chequeBreakdown.receivedCleared, currencyUnit)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-5 py-3">
                  <span className="text-slate-700">چک‌های دریافتی برگشتی / خرج‌شده</span>
                  <span className="tabular-nums font-semibold text-slate-700">
                    {formatPriceDisplay(
                      accountingStats.chequeBreakdown.receivedBounced +
                        accountingStats.chequeBreakdown.receivedEndorsed,
                      currencyUnit,
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between px-5 py-3">
                  <span className="text-slate-700">چک‌های پرداختی در تعهد</span>
                  <span className="tabular-nums font-semibold text-red-700">
                    {formatPriceDisplay(accountingStats.chequeBreakdown.paidPending, currencyUnit)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-5 py-3">
                  <span className="text-slate-700">مطالبات باز از مشتریان</span>
                  <span className="tabular-nums font-semibold text-emerald-800">
                    {formatPriceDisplay(accountingStats.totalReceivables, currencyUnit)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-5 py-3">
                  <span className="text-slate-700">بدهی باز به تامین‌کنندگان</span>
                  <span className="tabular-nums font-semibold text-red-700">
                    {formatPriceDisplay(accountingStats.totalSupplierPayables, currencyUnit)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: STORE & SALES REPORT */}
      {activeTab === 'store' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">فروش ناخالص ({formatPersianNumber(storeStats.count)} فاکتور)</div>
              <div className="tabular-nums mt-1.5 text-xl font-bold text-slate-900">
                {formatPriceDisplay(storeStats.grossSales, currencyUnit)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">تخفیف‌ها و کرایه حمل</div>
              <div className="tabular-nums mt-1.5 text-sm font-bold text-slate-900">
                تخفیف: {formatPriceDisplay(storeStats.totalDiscounts, currencyUnit)}
              </div>
              <div className="tabular-nums mt-1 text-xs text-slate-500">
                حمل: {formatPriceDisplay(storeStats.totalShipping, currencyUnit)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">فروش خالص نهایی</div>
              <div className="tabular-nums mt-1.5 text-xl font-bold text-emerald-800">
                {formatPriceDisplay(storeStats.netSales, currencyUnit)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">تفکیک کانال فروش</div>
              <div className="tabular-nums mt-1.5 text-xs font-semibold text-slate-800">
                کیوسک: {formatPersianNumber(storeStats.kioskCount)} ({formatPriceDisplay(storeStats.kioskTotal, currencyUnit)})
              </div>
              <div className="tabular-nums mt-1 text-xs font-semibold text-emerald-800">
                صندوق: {formatPersianNumber(storeStats.staffCount)} ({formatPriceDisplay(storeStats.staffTotal, currencyUnit)})
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Payment methods breakdown */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold text-slate-900">
                فروش به تفکیک روش پرداخت
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((method) => (
                  <div key={method} className="flex items-center justify-between px-5 py-3">
                    <div>
                      <span className="font-semibold text-slate-900">{PAYMENT_LABELS[method]}</span>
                      <span className="mr-2 text-slate-500">
                        ({formatPersianNumber(storeStats.byPayment[method].count)} فاکتور)
                      </span>
                    </div>
                    <span className="tabular-nums font-bold text-slate-900">
                      {formatPriceDisplay(storeStats.byPayment[method].total, currencyUnit)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Services / Appointments Summary */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold text-slate-900">
                گزارش خدمات نوبت‌دهی (تعویض گلدان و معاینه گیاه)
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                <div className="flex items-center justify-between px-5 py-3.5">
                  <div>
                    <div className="font-bold text-slate-900">نوبت‌های تعویض گلدان</div>
                    <div className="mt-0.5 text-slate-500">
                      کل نوبت‌ها: {formatPersianNumber(storeStats.repottingCount)} · تکمیل‌شده:{' '}
                      {formatPersianNumber(storeStats.repottingCompleted)}
                    </div>
                  </div>
                  <div className="tabular-nums font-bold text-emerald-800">
                    {formatPriceDisplay(storeStats.repottingRevenue, currencyUnit)}
                  </div>
                </div>
                <div className="flex items-center justify-between px-5 py-3.5">
                  <div>
                    <div className="font-bold text-slate-900">نوبت‌های معاینه و گیاه‌پزشکی</div>
                    <div className="mt-0.5 text-slate-500">
                      کل نوبت‌ها: {formatPersianNumber(storeStats.checkupCount)} · تکمیل‌شده:{' '}
                      {formatPersianNumber(storeStats.checkupCompleted)}
                    </div>
                  </div>
                  <div className="tabular-nums font-bold text-emerald-800">
                    {formatPriceDisplay(storeStats.checkupRevenue, currencyUnit)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Top 15 Best-Selling Products */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold text-slate-900">
              ۱۵ محصول پرفروش فروشگاه
            </div>
            {storeStats.topProducts.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                هنوز کالایی در فاکتورهای فروش ثبت نشده است.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-right text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">رتبه</th>
                      <th className="px-4 py-2.5">کد کالا</th>
                      <th className="px-4 py-2.5">نام کالا</th>
                      <th className="px-4 py-2.5">تعداد فروش</th>
                      <th className="px-4 py-2.5">مبلغ کل فروش</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {storeStats.topProducts.map((tp, idx) => (
                      <tr key={tp.code + idx} className="hover:bg-slate-50">
                        <td className="tabular-nums px-4 py-2.5 font-semibold text-slate-500">
                          {formatPersianNumber(idx + 1)}
                        </td>
                        <td dir="ltr" className="font-mono-code px-4 py-2.5 text-right text-slate-500">
                          {tp.code}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-slate-900">{tp.name}</td>
                        <td className="tabular-nums px-4 py-2.5 font-bold text-slate-800">
                          {formatPersianNumber(tp.qty)}
                        </td>
                        <td className="tabular-nums px-4 py-2.5 font-bold text-emerald-800">
                          {formatPriceDisplay(tp.revenue, currencyUnit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Top Selling Staff & Cashiers at POS */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Award className="h-4 w-4 text-amber-600" />
                  <span>رتبه‌بندی عملکرد کارمندان و صندوق‌داران در فروش</span>
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  شناسایی پرسنلی که بیشترین حجم فروش را در صندوق ثبت کرده‌اند
                </p>
              </div>
              <span className="tabular-nums text-xs font-bold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-lg border border-emerald-200">
                کل فروش صندوق کارمندان: {formatPriceDisplay(storeStats.staffTotal, currencyUnit)}
              </span>
            </div>

            {storeStats.topStaffSales.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                هنوز فاکتوری توسط کارمندان در صندوق ثبت نشده است.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-right text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-3">رتبه</th>
                      <th className="px-4 py-3">نام کارمند / صندوق‌دار</th>
                      <th className="px-4 py-3">تعداد فاکتورهای صندوق</th>
                      <th className="px-4 py-3">تعداد اقلام فروخته‌شده</th>
                      <th className="px-4 py-3">مجموع مبلغ فروش</th>
                      <th className="px-4 py-3">میانگین هر فاکتور</th>
                      <th className="px-4 py-3">سهم از کل فروش صندوق</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {storeStats.topStaffSales.map((staff, idx) => (
                      <tr key={staff.name + idx} className="hover:bg-slate-50 transition-colors">
                        <td className="px-4 py-3">
                          {idx === 0 ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 border border-amber-300">
                              <span>🥇 رتبه ۱</span>
                              <span className="text-[10px] bg-amber-200/90 text-amber-900 font-extrabold px-1.5 py-0.2 rounded-xs">
                                برترین فروشنده
                              </span>
                            </span>
                          ) : idx === 1 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-800">
                              <span>🥈 رتبه ۲</span>
                            </span>
                          ) : idx === 2 ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                              <span>🥉 رتبه ۳</span>
                            </span>
                          ) : (
                            <span className="tabular-nums font-semibold text-slate-500 mr-2">
                              {formatPersianNumber(idx + 1)}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{staff.name}</div>
                        </td>
                        <td className="tabular-nums px-4 py-3 font-semibold text-slate-800">
                          {formatPersianNumber(staff.invoiceCount)} فاکتور
                        </td>
                        <td className="tabular-nums px-4 py-3 text-slate-700">
                          {formatPersianNumber(staff.itemsCount)} واحد کالا
                        </td>
                        <td className="tabular-nums px-4 py-3 font-bold text-emerald-800 text-sm">
                          {formatPriceDisplay(staff.totalSalesRials, currencyUnit)}
                        </td>
                        <td className="tabular-nums px-4 py-3 text-slate-600">
                          {formatPriceDisplay(staff.avgTicketRials, currencyUnit)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-emerald-600"
                                style={{ width: `${Math.min(100, Math.round(staff.sharePct))}%` }}
                              />
                            </div>
                            <span className="tabular-nums font-semibold text-slate-700">
                              {formatPersianNumber(staff.sharePct, 1)}٪
                            </span>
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
      )}

      {/* TAB 3: INVENTORY REPORT */}
      {activeTab === 'inventory' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">تعداد کل اقلام کاتالوگ</div>
              <div className="tabular-nums mt-1.5 text-xl font-bold text-slate-900">
                {formatPersianNumber(products.length)} قلم
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">مجموع تعداد موجودی مثبت انبار</div>
              <div className="tabular-nums mt-1.5 text-xl font-bold text-slate-900">
                {formatPersianNumber(inventoryStats.totalUnits)} واحد
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">ارزش کل موجودی انبار</div>
              <div className="tabular-nums mt-1.5 text-xl font-bold text-emerald-800">
                {formatPriceDisplay(inventoryStats.totalValueRials, currencyUnit)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">معادل دلاری ارزش انبار</div>
              <div dir="ltr" className="tabular-nums mt-1.5 text-right text-xl font-bold text-slate-900">
                {formatUsdDisplay(inventoryStats.totalUsdValue)}
              </div>
            </div>
          </div>

          {/* Breakdown across PDF color categories */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold text-slate-900">
              ارزش موجودی به تفکیک دسته‌بندی‌های رنگی PDF
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-right text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">دسته‌بندی</th>
                    <th className="px-4 py-2.5">تعداد تنوع کالا</th>
                    <th className="px-4 py-2.5">مجموع واحد موجود</th>
                    <th className="px-4 py-2.5">ارزش ریالی/تومانی</th>
                    <th className="px-4 py-2.5">سهم از ارزش کل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inventoryStats.categoryRows.map((row) => (
                    <tr key={row.category.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-semibold text-slate-900">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="h-3 w-3 shrink-0 rounded-xs"
                            style={{ backgroundColor: row.category.hex }}
                          />
                          <span>{row.category.name}</span>
                        </span>
                      </td>
                      <td className="tabular-nums px-4 py-2.5">
                        {formatPersianNumber(row.itemCount)} قلم
                      </td>
                      <td className="tabular-nums px-4 py-2.5">
                        {formatPersianNumber(row.units)}
                      </td>
                      <td className="tabular-nums px-4 py-2.5 font-bold text-emerald-800">
                        {formatPriceDisplay(row.valueRials, currencyUnit)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(100, Math.round(row.sharePct))}%`,
                                backgroundColor: row.category.hex,
                              }}
                            />
                          </div>
                          <span className="tabular-nums font-medium text-slate-700">
                            {formatPersianNumber(row.sharePct, 1)}٪
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Low / Zero / Negative Stock */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold text-slate-900">
                کالاهای ناموجود یا دارای موجودی منفی ({formatPersianNumber(inventoryStats.lowOrNegativeProducts.length)} قلم)
              </div>
              <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
                {inventoryStats.lowOrNegativeProducts.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-900">{p.name}</div>
                      <div dir="ltr" className="font-mono-code text-right text-[11px] text-slate-400">
                        {p.code}
                      </div>
                    </div>
                    <span
                      className={`tabular-nums shrink-0 font-bold ${
                        p.stock < 0 ? 'text-red-700' : 'text-amber-700'
                      }`}
                    >
                      {formatPersianNumber(p.stock)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Unregistered in Basalam */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-sm font-bold text-slate-900">
                کالاهای ثبت‌نشده در باسلام ({formatPersianNumber(inventoryStats.unregisteredBasalamProducts.length)} قلم)
              </div>
              <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
                {inventoryStats.unregisteredBasalamProducts.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-900">{p.name}</div>
                      <div dir="ltr" className="font-mono-code text-right text-[11px] text-slate-400">
                        {p.code}
                      </div>
                    </div>
                    <span className="tabular-nums shrink-0 font-medium text-slate-700">
                      {formatPriceDisplay(p.priceRials, currencyUnit)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'deadstock' && (
        <DeadStockReport
          products={products}
          categories={categories}
          invoices={invoices}
          currencyUnit={currencyUnit}
          currentUsdRials={currentUsdRials}
          onApplySpecialOffer={onApplySpecialOffer}
        />
      )}

      {activeTab === 'restock' && (
        <RestockReport
          products={products}
          categories={categories}
          invoices={invoices}
          purchases={purchases}
          currencyUnit={currencyUnit}
          currentUsdRials={currentUsdRials}
        />
      )}

      {activeTab === 'vip_customers' && (
        <VipCustomersReport
          customers={customers}
          invoices={invoices}
          appointments={appointments}
          currencyUnit={currencyUnit}
          onNavigateToCrmCustomer={onNavigateToCrmCustomer}
        />
      )}

      {activeTab === 'abandoned' && (
        <AbandonedCartsPanel
          invoices={invoices}
          abandonedCarts={abandonedCarts}
          products={products}
          currencyUnit={currencyUnit}
          onUpdateInvoiceStatus={onUpdateInvoiceStatus}
          onConvertToInvoice={onConvertToInvoice}
          onDeleteAbandonedCart={onDeleteAbandonedCart}
        />
      )}
    </div>
  );
}
