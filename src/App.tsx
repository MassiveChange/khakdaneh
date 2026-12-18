import { useEffect, useMemo, useState } from 'react';
import { AccessControlView } from './components/AccessControlView';
import { AccountingView } from './components/AccountingView';
import { AppointmentsView } from './components/AppointmentsView';
import { BasalamSyncView } from './components/BasalamSyncView';
import { BulkActionModal } from './components/BulkActionModal';
import { CampaignsOccasionsPanel } from './components/CampaignsOccasionsPanel';
import { CatalogView } from './components/CatalogView';
import { CategoriesView } from './components/CategoriesView';
import { CrmView } from './components/CrmView';
import { CurrencyInflationView } from './components/CurrencyInflationView';
import { DashboardView } from './components/DashboardView';
import { HistoryView } from './components/HistoryView';
import { KioskStoreView } from './components/KioskStoreView';
import { ProductDetailView } from './components/ProductDetailView';
import { ProductEditModal } from './components/ProductEditModal';
import { ReportsView } from './components/ReportsView';
import { StaffLoginModal } from './components/StaffLoginModal';
import { StoreView } from './components/StoreView';
import { ContextualHeaderAction, TopNav } from './components/TopNav';
import {
  AbandonedCart,
  CartItem,
  AccountingCategory,
  AccountingEntry,
  AccountingEntryType,
  ActiveTab,
  AppSession,
  BasalamSyncProduct,
  ChequeRecord,
  ChequeStatus,
  CrmInteraction,
  CurrencyDisplayUnit,
  Customer,
  CustomerType,
  DiscountCode,
  ExchangeRateSnapshot,
  IranianOccasion,
  InvoiceItem,
  InvoiceStatus,
  PaymentMethod,
  PriceChangeRecord,
  Product,
  ProductCategory,
  SalesInvoice,
  ServiceAppointment,
  ServiceAppointmentStatus,
  ServiceAppointmentType,
  StaffUser,
  SupplierPurchase,
} from './types';
import {
  createDefaultStaffUsers,
  normalizeIranianMobile,
  ROLE_PERMISSIONS,
} from './utils/auth';
import { inferCategoryFromBasalam, roundToCleanPriceRials } from './utils/catalogBuilder';
import { formatJalaliDateOnly, formatPersianNumber } from './utils/formatters';
import {
  AppSettings,
  loadPersistedState,
  resetToDefaultCatalog,
  savePersistedState,
} from './utils/storage';

const TAB_TITLES: Record<ActiveTab, string> = {
  dashboard: 'میز کار و گزارش کلی',
  store: 'فروشگاه و صندوق کارمندان',
  appointments: 'تقویم نوبت‌های تعویض گلدان و معاینه',
  crm: 'مشتریان و CRM',
  products_hub: 'محصولات، دسته‌بندی رنگی و باسلام',
  finance_hub: 'حسابداری ۱۴۰۵، نرخ ارز و تاریخچه',
  reports: 'گزارش‌های استاندارد حسابداری، فروش و انبار',
  product_detail: 'مشخصات محصول',
  access_control: 'مدیریت پرسنل و سطوح دسترسی',
};

export default function App() {
  const initialState = useMemo(() => loadPersistedState(), []);

  const [session, setSession] = useState<AppSession>(initialState.session);
  const [staffUsers, setStaffUsers] = useState<StaffUser[]>(initialState.staffUsers);
  const [staffLoginOpen, setStaffLoginOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>(
    ROLE_PERMISSIONS[initialState.session.role]?.defaultTab || 'dashboard',
  );
  const [productsSubTab, setProductsSubTab] = useState<
    'catalog' | 'categories' | 'basalam' | 'campaigns'
  >('catalog');
  const [financeSubTab, setFinanceSubTab] = useState<'accounting' | 'currency' | 'history'>(
    'accounting',
  );
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');

  const [products, setProducts] = useState<Product[]>(initialState.products);
  const [categories, setCategories] = useState<ProductCategory[]>(initialState.categories);
  const [usdHistory, setUsdHistory] = useState<ExchangeRateSnapshot[]>(
    initialState.usdHistory,
  );
  const [priceHistory, setPriceHistory] = useState<PriceChangeRecord[]>(
    initialState.priceHistory,
  );
  const [customers, setCustomers] = useState<Customer[]>(initialState.customers);
  const [crmInteractions, setCrmInteractions] = useState<CrmInteraction[]>(
    initialState.crmInteractions,
  );
  const [invoices, setInvoices] = useState<SalesInvoice[]>(initialState.invoices);
  const [appointments, setAppointments] = useState<ServiceAppointment[]>(
    initialState.appointments,
  );
  const [accountingEntries, setAccountingEntries] = useState<AccountingEntry[]>(
    initialState.accountingEntries,
  );
  const [cheques, setCheques] = useState<ChequeRecord[]>(initialState.cheques);
  const [purchases, setPurchases] = useState<SupplierPurchase[]>(initialState.purchases);
  const [discountCodes, setDiscountCodes] = useState<DiscountCode[]>(initialState.discountCodes);
  const [occasions, setOccasions] = useState<IranianOccasion[]>(initialState.occasions);
  const [abandonedCarts, setAbandonedCarts] = useState<AbandonedCart[]>(
    initialState.abandonedCarts,
  );
  const [settings, setSettings] = useState<AppSettings>(initialState.settings);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [kioskCart, setKioskCart] = useState<CartItem[]>([]);
  const [storeCustomerId, setStoreCustomerId] = useState<string | undefined>(undefined);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkMode, setBulkMode] = useState<'edit' | 'percent'>('percent');
  const [bulkIds, setBulkIds] = useState<string[]>([]);

  // Trigger signals for contextual top-bar actions
  const [crmAddSignal, setCrmAddSignal] = useState(0);
  const [categoryAddSignal, setCategoryAddSignal] = useState(0);
  const [basalamSyncSignal, setBasalamSyncSignal] = useState(0);
  const [accountingAddSignal, setAccountingAddSignal] = useState(0);
  const [currencyRefreshSignal, setCurrencyRefreshSignal] = useState(0);
  const [appointmentAddSignal, setAppointmentAddSignal] = useState(0);
  const [accessAddSignal, setAccessAddSignal] = useState(0);
  const [reportsPrintSignal, setReportsPrintSignal] = useState(0);

  // Initialize hashed PINs via Web Crypto on first load if any seeded staff lacks pinHash
  useEffect(() => {
    const needsHashInit = staffUsers.some((u) => !u.pinHash);
    if (!needsHashInit) return;
    let active = true;
    createDefaultStaffUsers().then((hashedDefaults) => {
      if (!active) return;
      setStaffUsers((prev) =>
        prev.map((u) => {
          if (u.pinHash) return u;
          const match = hashedDefaults.find((d) => d.id === u.id);
          return match ? { ...u, pinHash: match.pinHash, pinSalt: match.pinSalt } : u;
        }),
      );
    });
    return () => {
      active = false;
    };
  }, [staffUsers]);

  // Keep activeTab always valid for current role
  const currentPermissions = ROLE_PERMISSIONS[session.role] || ROLE_PERMISSIONS.customer;
  const effectiveTab: ActiveTab = currentPermissions.allowedTabs.includes(activeTab)
    ? activeTab
    : currentPermissions.defaultTab;

  useEffect(() => {
    savePersistedState({
      products,
      categories,
      usdHistory,
      priceHistory,
      customers,
      crmInteractions,
      invoices,
      appointments,
      accountingEntries,
      cheques,
      purchases,
      discountCodes,
      occasions,
      abandonedCarts,
      staffUsers,
      session,
      settings,
    });
  }, [
    products,
    categories,
    usdHistory,
    priceHistory,
    customers,
    crmInteractions,
    invoices,
    appointments,
    accountingEntries,
    cheques,
    purchases,
    discountCodes,
    occasions,
    abandonedCarts,
    staffUsers,
    session,
    settings,
  ]);

  const latestRate = useMemo(() => {
    const sorted = [...usdHistory].sort((a, b) => a.dateJalali.localeCompare(b.dateJalali));
    return (
      sorted[sorted.length - 1] || {
        usdRials: 2869400,
        usdtRials: 2939500,
        dateJalali: '1405/09/26',
      }
    );
  }, [usdHistory]);

  const currentUsdRials = latestRate.usdRials;
  const currentUsdtRials = latestRate.usdtRials;

  useEffect(() => {
    let active = true;
    fetch('/api/rates/live')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.ok) return;
        if (Array.isArray(data.history) && data.history.length > 0) {
          setUsdHistory((prev) => {
            const byDate = new Map(prev.map((item) => [item.dateJalali, item]));
            for (const h of data.history as ExchangeRateSnapshot[]) {
              byDate.set(h.dateJalali, h);
            }
            const latestHist = data.history[data.history.length - 1];
            if (latestHist && (data.usdRials || data.usdtRials)) {
              byDate.set(latestHist.dateJalali, {
                ...latestHist,
                usdRials: data.usdRials || latestHist.usdRials,
                usdtRials: data.usdtRials || latestHist.usdtRials,
                source: `${data.usdSource || 'TGJU'} + ${data.usdtSource || 'Nobitex'}`,
              });
            }
            return Array.from(byDate.values());
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (settings.usdInflationAutoSync === false) return;
    const lastSyncMs = settings.usdInflationLastSyncedAt
      ? new Date(settings.usdInflationLastSyncedAt).getTime()
      : 0;
    const isFresh = lastSyncMs > 0 && Date.now() - lastSyncMs < 12 * 60 * 60 * 1000;
    if (isFresh) return;

    let active = true;
    fetch('/api/rates/usd-inflation')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.ok || typeof data.annualUsdInflationPct !== 'number') return;
        const wbNote = data.worldBank
          ? `بانک جهانی (${data.worldBank.year}): ${data.worldBank.pct.toFixed(2)}٪`
          : undefined;
        setSettings((prev) => {
          if (prev.usdInflationAutoSync === false) return prev;
          return {
            ...prev,
            annualUsdInflationPct: data.annualUsdInflationPct,
            usdInflationAutoSync: true,
            usdInflationSource: data.sourceNameFa || 'صندوق بین‌المللی پول (IMF)',
            usdInflationLastSyncedAt: data.fetchedAt || new Date().toISOString(),
            usdInflationReferenceYear: data.referenceYear,
            usdInflationWorldBankNote: wbNote,
          };
        });
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [settings.usdInflationAutoSync, settings.usdInflationLastSyncedAt]);

  const ensureCustomerByMobile = (mobileRaw: string, nameRaw: string): Customer => {
    const mobile = normalizeIranianMobile(mobileRaw);
    const nowIso = new Date().toISOString();
    const existing = customers.find((c) => normalizeIranianMobile(c.phone) === mobile);
    if (existing) {
      if (nameRaw.trim() && existing.name.startsWith('مشتری ')) {
        const updated = { ...existing, name: nameRaw.trim(), updatedAt: nowIso };
        setCustomers((prev) => prev.map((c) => (c.id === existing.id ? updated : c)));
        return updated;
      }
      return existing;
    }

    const created: Customer = {
      id: `cust-${Date.now()}`,
      name: nameRaw.trim() || `مشتری ${mobile}`,
      phone: mobile,
      city: 'شیراز',
      type: 'retail',
      notes: 'ثبت خودکار از طریق کیوسک مشتریان',
      balanceRials: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setCustomers((prev) => [created, ...prev]);
    return created;
  };

  const handleLoginStaff = (user: StaffUser) => {
    const perms = ROLE_PERMISSIONS[user.role];
    setSession({
      mode: 'staff',
      role: user.role,
      staffUserId: user.id,
      displayName: user.fullName,
    });
    setActiveTab(perms.defaultTab);
    setStaffLoginOpen(false);
  };

  const handleSwitchToKiosk = () => {
    setSession({
      mode: 'kiosk',
      role: 'customer',
      displayName: 'مشتری فروشگاه',
    });
  };

  const handleSaveStaffUser = (user: StaffUser) => {
    if (!currentPermissions.canManageAccess) return;
    setStaffUsers((prev) => {
      const exists = prev.some((u) => u.id === user.id);
      if (exists) return prev.map((u) => (u.id === user.id ? user : u));
      return [...prev, user];
    });
  };

  const appendPriceLogs = (logs: PriceChangeRecord[]) => {
    if (logs.length === 0) return;
    setPriceHistory((prev) => [...logs, ...prev]);
  };

  const handleOpenProductDetail = (product: Product) => {
    setSelectedProductId(product.id);
    setActiveTab('product_detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCategory = (categoryId: string) => {
    setSelectedCategoryFilter(categoryId);
    setProductsSubTab('catalog');
    setActiveTab('products_hub');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddToCart = (product: Product, goToStore: boolean) => {
    if (!currentPermissions.canOperatePos) return;
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === product.id);
      if (existing) {
        return prev.map((c) =>
          c.productId === product.id ? { ...c, quantity: c.quantity + 1 } : c,
        );
      }
      return [
        ...prev,
        { productId: product.id, quantity: 1, unitPriceRials: product.priceRials },
      ];
    });
    if (goToStore) {
      setActiveTab('store');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSaveProduct = (data: {
    id?: string;
    code: string;
    name: string;
    categoryId: string;
    stock: number;
    priceRials: number;
    unitLabel: string;
    description: string;
    currencyIndexed: boolean;
  }) => {
    if (!currentPermissions.canEditProducts) return;
    const nowIso = new Date().toISOString();
    const jalaliToday = formatJalaliDateOnly(nowIso);

    if (data.id) {
      const existing = products.find((p) => p.id === data.id);
      if (!existing) return;
      const oldPrice = existing.priceRials;
      const newPrice = data.priceRials;
      setProducts((prev) =>
        prev.map((p) =>
          p.id === data.id
            ? {
                ...p,
                ...data,
                usdEquivalent:
                  currentUsdRials > 0 ? Number((newPrice / currentUsdRials).toFixed(4)) : 0,
                usdtEquivalent:
                  currentUsdtRials > 0 ? Number((newPrice / currentUsdtRials).toFixed(4)) : 0,
                updatedAt: nowIso,
              }
            : p,
        ),
      );
      if (oldPrice !== newPrice) {
        const pct = oldPrice > 0 ? ((newPrice - oldPrice) / oldPrice) * 100 : 0;
        appendPriceLogs([
          {
            id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            productId: existing.id,
            productCode: data.code,
            productName: data.name,
            oldPriceRials: oldPrice,
            newPriceRials: newPrice,
            changePercent: pct,
            reason: 'manual_single',
            reasonLabel: 'ویرایش تکی محصول',
            appliedRateRials: currentUsdRials,
            createdAt: nowIso,
            createdAtJalali: jalaliToday,
          },
        ]);
      }
    } else {
      const newProduct: Product = {
        id: `manual-${Date.now()}`,
        code: data.code,
        name: data.name,
        categoryId: data.categoryId,
        stock: data.stock,
        priceRials: data.priceRials,
        base24AzarPriceRials: data.priceRials,
        usdEquivalent:
          currentUsdRials > 0 ? Number((data.priceRials / currentUsdRials).toFixed(4)) : 0,
        usdtEquivalent:
          currentUsdtRials > 0 ? Number((data.priceRials / currentUsdtRials).toFixed(4)) : 0,
        currencyIndexed: data.currencyIndexed,
        description: data.description,
        unitLabel: data.unitLabel,
        source: 'manual',
        updatedAt: nowIso,
      };
      setProducts((prev) => [newProduct, ...prev]);
      appendPriceLogs([
        {
          id: `log-${Date.now()}`,
          productId: newProduct.id,
          productCode: newProduct.code,
          productName: newProduct.name,
          oldPriceRials: 0,
          newPriceRials: newProduct.priceRials,
          changePercent: 0,
          reason: 'manual_single',
          reasonLabel: 'افزودن محصول جدید',
          appliedRateRials: currentUsdRials,
          createdAt: nowIso,
          createdAtJalali: jalaliToday,
        },
      ]);
    }

    setEditModalOpen(false);
    setEditingProduct(null);
  };

  const handleDeleteProducts = (ids: string[]) => {
    if (!currentPermissions.canEditProducts) return;
    const idSet = new Set(ids);
    setProducts((prev) => prev.filter((p) => !idSet.has(p.id)));
    if (selectedProductId && idSet.has(selectedProductId)) {
      setSelectedProductId(null);
      setProductsSubTab('catalog');
      setActiveTab('products_hub');
    }
  };

  const handleApplyBulkEdit = (payload: {
    categoryId?: string;
    stockDelta?: number;
    setStock?: number;
    currencyIndexed?: boolean;
    unitLabel?: string;
  }) => {
    if (!currentPermissions.canEditProducts) return;
    const idSet = new Set(bulkIds);
    const nowIso = new Date().toISOString();
    setProducts((prev) =>
      prev.map((p) => {
        if (!idSet.has(p.id)) return p;
        let nextStock = p.stock;
        if (payload.setStock !== undefined) nextStock = payload.setStock;
        else if (payload.stockDelta !== undefined) nextStock = p.stock + payload.stockDelta;
        return {
          ...p,
          categoryId: payload.categoryId ?? p.categoryId,
          stock: nextStock,
          currencyIndexed: payload.currencyIndexed ?? p.currencyIndexed,
          unitLabel: payload.unitLabel ?? p.unitLabel,
          updatedAt: nowIso,
        };
      }),
    );
    setBulkModalOpen(false);
  };

  const handleApplyPercentage = (payload: {
    percent: number;
    roundPrices: boolean;
    onlyZeroExcluded: boolean;
  }) => {
    if (!currentPermissions.canEditProducts) return;
    const idSet = new Set(bulkIds);
    const nowIso = new Date().toISOString();
    const jalaliToday = formatJalaliDateOnly(nowIso);
    const newLogs: PriceChangeRecord[] = [];

    setProducts((prev) =>
      prev.map((p) => {
        if (!idSet.has(p.id)) return p;
        if (payload.onlyZeroExcluded && p.priceRials <= 0) return p;
        const raw = p.priceRials * (1 + payload.percent / 100);
        const newPrice = payload.roundPrices
          ? roundToCleanPriceRials(raw)
          : Math.max(0, Math.round(raw));
        if (newPrice === p.priceRials) return p;

        newLogs.push({
          id: `log-${Date.now()}-${p.id}`,
          productId: p.id,
          productCode: p.code,
          productName: p.name,
          oldPriceRials: p.priceRials,
          newPriceRials: newPrice,
          changePercent: p.priceRials > 0 ? ((newPrice - p.priceRials) / p.priceRials) * 100 : 0,
          reason: 'percentage_adjust',
          reasonLabel: `تغییر درصدی گروهی (${payload.percent > 0 ? '+' : ''}${formatPersianNumber(payload.percent, 1)}٪)`,
          appliedRateRials: currentUsdRials,
          createdAt: nowIso,
          createdAtJalali: jalaliToday,
        });

        return {
          ...p,
          priceRials: newPrice,
          usdEquivalent:
            currentUsdRials > 0 ? Number((newPrice / currentUsdRials).toFixed(4)) : 0,
          usdtEquivalent:
            currentUsdtRials > 0 ? Number((newPrice / currentUsdtRials).toFixed(4)) : 0,
          updatedAt: nowIso,
        };
      }),
    );

    appendPriceLogs(newLogs);
    setBulkModalOpen(false);
  };

  const handleSaveDiscountCode = (payload: Omit<DiscountCode, 'id' | 'usageCount' | 'createdAt'>) => {
    const newCode: DiscountCode = {
      ...payload,
      id: `dc-${Date.now()}`,
      usageCount: 0,
      createdAt: new Date().toISOString(),
    };
    setDiscountCodes((prev) => [newCode, ...prev]);
  };

  const handleToggleDiscountCode = (id: string) => {
    setDiscountCodes((prev) =>
      prev.map((d) => (d.id === id ? { ...d, active: !d.active } : d)),
    );
  };

  const handleDeleteDiscountCode = (id: string) => {
    setDiscountCodes((prev) => prev.filter((d) => d.id !== id));
  };

  const handleSaveOccasion = (payload: Omit<IranianOccasion, 'id'>) => {
    const newOcc: IranianOccasion = {
      ...payload,
      id: `occ-${Date.now()}`,
    };
    setOccasions((prev) => [...prev, newOcc]);
  };

  const handleDismissOccasion = (id: string, year: number) => {
    setOccasions((prev) =>
      prev.map((o) => (o.id === id ? { ...o, dismissedForYear: year } : o)),
    );
  };

  const handleDeleteOccasion = (id: string) => {
    setOccasions((prev) => prev.filter((o) => o.id !== id));
  };

  const handleApplyProductDiscounts = (payload: {
    productIds: string[];
    discountPercent: number;
    discountLabel: string;
    isSpecialOffer: boolean;
  }) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (!payload.productIds.includes(p.id)) return p;
        return {
          ...p,
          discountPercent: payload.discountPercent > 0 ? payload.discountPercent : undefined,
          discountLabel: payload.discountPercent > 0 ? payload.discountLabel : undefined,
          isSpecialOffer: payload.isSpecialOffer,
          updatedAt: new Date().toISOString(),
        };
      }),
    );
  };

  const handleToggleBestSellerPin = (productId: string, pinned: boolean) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, isBestSellerPinned: pinned } : p)),
    );
  };

  const handleSaveAbandonedCart = (cartItems: CartItem[], mobile: string, name?: string) => {
    if (!mobile || cartItems.length === 0) return;
    const totalRials = cartItems.reduce((s, ci) => s + ci.quantity * ci.unitPriceRials, 0);
    const nowIso = new Date().toISOString();
    setAbandonedCarts((prev) => {
      const existingIdx = prev.findIndex(
        (c) => c.customerPhone === mobile && c.status === 'abandoned',
      );
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx] = {
          ...updated[existingIdx],
          customerName: name || updated[existingIdx].customerName,
          items: cartItems,
          totalRials,
          updatedAt: nowIso,
        };
        return updated;
      }
      return [
        {
          id: `cart-${Date.now()}`,
          customerName: name,
          customerPhone: mobile,
          items: cartItems,
          totalRials,
          updatedAt: nowIso,
          status: 'abandoned',
        },
        ...prev,
      ];
    });
  };

  const handleUpdateInvoiceStatus = (
    invoiceId: string,
    status: InvoiceStatus,
    paidAmountRials?: number,
  ) => {
    setInvoices((prev) =>
      prev.map((inv) => {
        if (inv.id !== invoiceId) return inv;
        const paid = paidAmountRials !== undefined ? paidAmountRials : inv.paidAmountRials;
        return {
          ...inv,
          status: status,
          paidAmountRials: paid,
        };
      }),
    );
  };

  const handleConvertToInvoice = (cart: AbandonedCart) => {
    const customer = customers.find((c) => c.phone === cart.customerPhone) || {
      id: `cust-${Date.now()}`,
      name: cart.customerName || 'مشتری کیوسک',
      phone: cart.customerPhone,
      type: 'retail' as const,
      balanceRials: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (!customers.some((c) => c.id === customer.id)) {
      setCustomers((prev) => [customer, ...prev]);
    }

    const items: InvoiceItem[] = cart.items.map((ci) => {
      const prod = products.find((p) => p.id === ci.productId);
      return {
        productId: ci.productId,
        productCode: prod?.code || 'P-000',
        productName: prod?.name || 'کالا',
        unitLabel: prod?.unitLabel || 'عدد',
        quantity: ci.quantity,
        unitPriceRials: ci.unitPriceRials,
        lineTotalRials: ci.quantity * ci.unitPriceRials,
      };
    });

    const subtotalRials = cart.totalRials;
    const taxRials = Math.round(subtotalRials * 0.1);
    const totalRials = subtotalRials + taxRials;

    const nowIso = new Date().toISOString();
    const newInvoice: SalesInvoice = {
      id: `inv-${Date.now()}`,
      invoiceNumber: `INV-${Math.floor(100000 + Math.random() * 900000)}`,
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      items,
      subtotalRials,
      discountRials: 0,
      shippingRials: 0,
      taxRials,
      totalRials,
      paidAmountRials: 0,
      paymentMethod: 'card_transfer',
      status: 'unpaid',
      origin: 'kiosk',
      createdAt: nowIso,
      createdAtJalali: formatJalaliDateOnly(nowIso),
    };

    setInvoices((prev) => [newInvoice, ...prev]);
    setAbandonedCarts((prev) =>
      prev.map((ac) => (ac.id === cart.id ? { ...ac, status: 'converted' } : ac)),
    );
  };

  const handleDeleteAbandonedCart = (id: string) => {
    setAbandonedCarts((prev) => prev.filter((c) => c.id !== id));
  };

  const handleFetchBasalam = async () => {
    const res = await fetch('/api/basalam/products');
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'خطا در ارتباط با باسلام');
    }
    return data;
  };

  const handleApplyBasalamSync = (payload: {
    selectedNewIds: number[];
    selectedUpdateIds: number[];
    syncPrice: boolean;
    syncStock: boolean;
    syncDescription: boolean;
    remoteProducts: BasalamSyncProduct[];
  }) => {
    if (!currentPermissions.canSyncBasalam) return;
    const nowIso = new Date().toISOString();
    const jalaliToday = formatJalaliDateOnly(nowIso);
    const newIdSet = new Set(payload.selectedNewIds);
    const updateIdSet = new Set(payload.selectedUpdateIds);
    const remoteById = new Map(payload.remoteProducts.map((r) => [r.basalamId, r]));
    const logs: PriceChangeRecord[] = [];

    setProducts((prev) => {
      const updatedList = prev.map((p) => {
        if (!p.basalamId || !updateIdSet.has(p.basalamId)) return p;
        const remote = remoteById.get(p.basalamId);
        if (!remote) return p;

        const nextPrice =
          payload.syncPrice && remote.priceRials > 0 ? remote.priceRials : p.priceRials;
        if (nextPrice !== p.priceRials) {
          logs.push({
            id: `log-bs-${Date.now()}-${p.id}`,
            productId: p.id,
            productCode: p.code,
            productName: p.name,
            oldPriceRials: p.priceRials,
            newPriceRials: nextPrice,
            changePercent:
              p.priceRials > 0 ? ((nextPrice - p.priceRials) / p.priceRials) * 100 : 0,
            reason: 'basalam_sync',
            reasonLabel: 'همگام‌سازی قیمت از باسلام',
            appliedRateRials: currentUsdRials,
            createdAt: nowIso,
            createdAtJalali: jalaliToday,
          });
        }

        return {
          ...p,
          priceRials: nextPrice,
          stock: payload.syncStock ? remote.stock : p.stock,
          description:
            payload.syncDescription && remote.description
              ? remote.description
              : p.description,
          basalamPriceRials: remote.priceRials,
          basalamStock: remote.stock,
          basalamDescription: remote.description,
          photoUrl: remote.photo || p.photoUrl,
          lastSyncedAt: nowIso,
          updatedAt: nowIso,
        };
      });

      const existingBasalamIds = new Set(
        updatedList.filter((x) => x.basalamId).map((x) => x.basalamId!),
      );
      const additions: Product[] = [];
      for (const rp of payload.remoteProducts) {
        if (!newIdSet.has(rp.basalamId) || existingBasalamIds.has(rp.basalamId)) continue;
        const newProd: Product = {
          id: `bs-${rp.basalamId}`,
          code: `BS-${rp.basalamId}`,
          name: rp.name,
          categoryId: inferCategoryFromBasalam(rp.name, rp.categoryTitle),
          stock: rp.stock,
          priceRials: rp.priceRials,
          base24AzarPriceRials: rp.priceRials,
          usdEquivalent:
            currentUsdRials > 0 ? Number((rp.priceRials / currentUsdRials).toFixed(4)) : 0,
          usdtEquivalent:
            currentUsdtRials > 0 ? Number((rp.priceRials / currentUsdtRials).toFixed(4)) : 0,
          currencyIndexed: rp.priceRials > 0,
          description: rp.description || rp.name,
          unitLabel: 'عدد / بسته',
          source: 'basalam',
          basalamId: rp.basalamId,
          basalamUrl: rp.basalamUrl,
          basalamPriceRials: rp.priceRials,
          basalamStock: rp.stock,
          basalamCategory: rp.categoryTitle,
          basalamDescription: rp.description,
          photoUrl: rp.photo,
          lastSyncedAt: nowIso,
          updatedAt: nowIso,
        };
        additions.push(newProd);
        logs.push({
          id: `log-bs-new-${Date.now()}-${rp.basalamId}`,
          productId: newProd.id,
          productCode: newProd.code,
          productName: newProd.name,
          oldPriceRials: 0,
          newPriceRials: newProd.priceRials,
          changePercent: 0,
          reason: 'basalam_sync',
          reasonLabel: 'ورود محصول جدید از باسلام',
          appliedRateRials: currentUsdRials,
          createdAt: nowIso,
          createdAtJalali: jalaliToday,
        });
      }

      return [...additions, ...updatedList];
    });

    appendPriceLogs(logs);
    setSettings((s) => ({ ...s, lastBasalamSyncAt: nowIso }));
  };

  const handleRefreshLiveRates = async () => {
    const res = await fetch('/api/rates/live');
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'خطا در دریافت نرخ ارز لحظه‌ای');
    }
    if (Array.isArray(data.history) && data.history.length > 0) {
      setUsdHistory((prev) => {
        const byDate = new Map(prev.map((item) => [item.dateJalali, item]));
        for (const h of data.history as ExchangeRateSnapshot[]) {
          byDate.set(h.dateJalali, h);
        }
        const latestHist = data.history[data.history.length - 1];
        byDate.set(latestHist.dateJalali, {
          ...latestHist,
          usdRials: data.usdRials || latestHist.usdRials,
          usdtRials: data.usdtRials || latestHist.usdtRials,
          source: `${data.usdSource || 'TGJU'} + ${data.usdtSource || 'Nobitex'}`,
        });
        return Array.from(byDate.values());
      });
    }
    return data;
  };

  const handleRefreshUsdInflation = async () => {
    const res = await fetch('/api/rates/usd-inflation');
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'خطا در استعلام نرخ تورم جهانی دلار');
    }
    const wbNote = data.worldBank
      ? `بانک جهانی (${data.worldBank.year}): ${data.worldBank.pct.toFixed(2)}٪`
      : undefined;
    setSettings((prev) => ({
      ...prev,
      annualUsdInflationPct: data.annualUsdInflationPct,
      usdInflationAutoSync: true,
      usdInflationSource: data.sourceNameFa || 'صندوق بین‌المللی پول (IMF)',
      usdInflationLastSyncedAt: data.fetchedAt || new Date().toISOString(),
      usdInflationReferenceYear: data.referenceYear,
      usdInflationWorldBankNote: wbNote,
    }));
    return data;
  };

  const handleSetManualRates = (usdRials: number, usdtRials: number, note: string) => {
    if (!currentPermissions.canManageCurrencyRates) return;
    const nowIso = new Date().toISOString();
    const jalaliToday = formatJalaliDateOnly(nowIso);
    const snap: ExchangeRateSnapshot = {
      id: `rate-manual-${Date.now()}`,
      dateJalali: jalaliToday,
      dateIso: nowIso.slice(0, 10),
      usdRials,
      usdtRials,
      source: 'ثبت دستی مدیر',
      note,
    };
    setUsdHistory((prev) => {
      const filtered = prev.filter((item) => item.dateJalali !== jalaliToday);
      return [...filtered, snap];
    });
  };

  const handleApproveInflationProposal = (payload: {
    basis: 'usd' | 'usdt';
    targetRateRials: number;
    includeGlobalUsdInflation?: boolean;
    appliedGlobalUsdPct?: number;
    updates: { productId: string; newPriceRials: number }[];
  }) => {
    if (!currentPermissions.canManageCurrencyRates) return;
    const nowIso = new Date().toISOString();
    const jalaliToday = formatJalaliDateOnly(nowIso);
    const updateMap = new Map(payload.updates.map((u) => [u.productId, u.newPriceRials]));
    const logs: PriceChangeRecord[] = [];
    const globalNote =
      payload.includeGlobalUsdInflation && payload.appliedGlobalUsdPct
        ? ` + ${payload.appliedGlobalUsdPct.toFixed(2)}٪ تورم جهانی دلار`
        : '';

    setProducts((prev) =>
      prev.map((p) => {
        const nextPrice = updateMap.get(p.id);
        if (nextPrice === undefined || nextPrice === p.priceRials) return p;

        logs.push({
          id: `log-fx-${Date.now()}-${p.id}`,
          productId: p.id,
          productCode: p.code,
          productName: p.name,
          oldPriceRials: p.priceRials,
          newPriceRials: nextPrice,
          changePercent:
            p.priceRials > 0 ? ((nextPrice - p.priceRials) / p.priceRials) * 100 : 0,
          reason: payload.basis === 'usd' ? 'usd_rate_approved' : 'usdt_rate_approved',
          reasonLabel:
            payload.basis === 'usd'
              ? `تعدیل تاییدشده دلار ۲۴ آذر${globalNote}`
              : `تعدیل تاییدشده تتر ۲۴ آذر${globalNote}`,
          appliedRateRials: payload.targetRateRials,
          createdAt: nowIso,
          createdAtJalali: jalaliToday,
        });

        return {
          ...p,
          priceRials: nextPrice,
          usdEquivalent:
            currentUsdRials > 0 ? Number((nextPrice / currentUsdRials).toFixed(4)) : 0,
          usdtEquivalent:
            currentUsdtRials > 0 ? Number((nextPrice / currentUsdtRials).toFixed(4)) : 0,
          updatedAt: nowIso,
        };
      }),
    );

    appendPriceLogs(logs);
    setSettings((s) => ({
      ...s,
      lastAppliedUsdRials: payload.basis === 'usd' ? payload.targetRateRials : s.lastAppliedUsdRials,
      lastAppliedUsdtRials:
        payload.basis === 'usdt' ? payload.targetRateRials : s.lastAppliedUsdtRials,
    }));
  };

  const handleUpdate24AzarBaseline = (usdRials: number, usdtRials: number) => {
    if (!currentPermissions.canManageCurrencyRates) return;
    setSettings((s) => ({
      ...s,
      baseline24AzarUsdRials: usdRials,
      baseline24AzarUsdtRials: usdtRials,
    }));
    setUsdHistory((prev) =>
      prev.map((snap) =>
        snap.dateJalali === '1405/09/24'
          ? {
              ...snap,
              usdRials,
              usdtRials,
              note: 'مبنای ۲۴ آذر ۱۴۰۵ (تنظیم‌شده توسط کاربر)',
            }
          : snap,
      ),
    );
    setProducts((prev) =>
      prev.map((p) => {
        const anchor = p.base24AzarPriceRials > 0 ? p.base24AzarPriceRials : p.priceRials;
        return {
          ...p,
          usdEquivalent: usdRials > 0 ? Number((anchor / usdRials).toFixed(4)) : 0,
          usdtEquivalent: usdtRials > 0 ? Number((anchor / usdtRials).toFixed(4)) : 0,
        };
      }),
    );
  };

  const handleSaveCategory = (cat: ProductCategory) => {
    if (!currentPermissions.canManageCategories) return;
    setCategories((prev) => {
      const exists = prev.some((c) => c.id === cat.id);
      if (exists) return prev.map((c) => (c.id === cat.id ? cat : c));
      return [...prev, cat];
    });
  };

  const handleDeleteCategory = (catId: string) => {
    if (!currentPermissions.canManageCategories) return;
    setCategories((prev) => prev.filter((c) => c.id !== catId));
  };

  // CRM & Store & Accounting handlers
  const handleSaveCustomer = (cust: Customer) => {
    if (!currentPermissions.canManageCrm) return;
    setCustomers((prev) => {
      const exists = prev.some((c) => c.id === cust.id);
      if (exists) return prev.map((c) => (c.id === cust.id ? cust : c));
      return [cust, ...prev];
    });
  };

  const handleQuickAddCustomer = (data: {
    name: string;
    phone: string;
    city?: string;
    type: CustomerType;
  }): Customer => {
    const nowIso = new Date().toISOString();
    const created: Customer = {
      id: `cust-${Date.now()}`,
      name: data.name,
      phone: data.phone,
      city: data.city,
      type: data.type,
      balanceRials: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setCustomers((prev) => [created, ...prev]);
    return created;
  };

  const handleAddInteraction = (data: Omit<CrmInteraction, 'id' | 'createdAt'>) => {
    if (!currentPermissions.canManageCrm) return;
    const entry: CrmInteraction = {
      ...data,
      id: `crm-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setCrmInteractions((prev) => [entry, ...prev]);
  };

  const handleToggleInteractionStatus = (id: string) => {
    if (!currentPermissions.canManageCrm) return;
    setCrmInteractions((prev) =>
      prev.map((x) =>
        x.id === id ? { ...x, status: x.status === 'done' ? 'open' : 'done' } : x,
      ),
    );
  };

  const handleCreateInvoice = (payload: {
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
  }): SalesInvoice => {
    const nowIso = new Date().toISOString();
    const jalaliToday = formatJalaliDateOnly(nowIso);
    const customer = customers.find((c) => c.id === payload.customerId) || customers[0];

    const subtotalRials = payload.items.reduce((sum, it) => sum + it.lineTotalRials, 0);
    const totalRials = Math.max(
      0,
      subtotalRials - payload.discountRials + payload.shippingRials + payload.taxRials,
    );
    const paidAmountRials = Math.min(totalRials, Math.max(0, payload.paidAmountRials));
    const debtDelta = Math.max(0, totalRials - paidAmountRials);

    const status =
      paidAmountRials >= totalRials
        ? 'paid'
        : paidAmountRials > 0
          ? 'partial'
          : 'unpaid';

    const invoice: SalesInvoice = {
      id: `inv-${Date.now()}`,
      invoiceNumber: `KD-${String(invoices.length + 1001)}`,
      customerId: customer?.id || 'cust-walkin',
      customerName: customer?.name || 'مشتری حضوری',
      customerPhone: customer?.phone || '—',
      items: payload.items,
      subtotalRials,
      discountRials: payload.discountRials,
      shippingRials: payload.shippingRials,
      taxRials: payload.taxRials,
      totalRials,
      paidAmountRials,
      paymentMethod: payload.paymentMethod,
      paymentRef: payload.paymentRef,
      cardLast4: payload.cardLast4,
      status,
      origin: 'staff_pos',
      issuedByName: session.displayName,
      issuedByRole: session.role,
      notes: payload.notes,
      createdAt: nowIso,
      createdAtJalali: jalaliToday,
    };

    setInvoices((prev) => [invoice, ...prev]);

    const qtyByProduct = new Map(payload.items.map((it) => [it.productId, it.quantity]));
    setProducts((prev) =>
      prev.map((p) => {
        const soldQty = qtyByProduct.get(p.id);
        if (!soldQty) return p;
        return { ...p, stock: p.stock - soldQty, updatedAt: nowIso };
      }),
    );

    if (debtDelta > 0 && customer) {
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === customer.id
            ? { ...c, balanceRials: c.balanceRials + debtDelta, updatedAt: nowIso }
            : c,
        ),
      );
    }

    if (paidAmountRials > 0) {
      const accEntry: AccountingEntry = {
        id: `acc-${Date.now()}`,
        type: 'income',
        category: 'sales_revenue',
        categoryLabel: 'فروش کالا و خدمات',
        title: `فروش فاکتور ${invoice.invoiceNumber}`,
        amountRials: paidAmountRials,
        paymentMethod: payload.paymentMethod,
        referenceInvoiceId: invoice.id,
        customerId: customer?.id,
        customerName: customer?.name,
        recordedByName: session.displayName,
        createdAt: nowIso,
        createdAtJalali: jalaliToday,
      };
      setAccountingEntries((prev) => [accEntry, ...prev]);
    }

    setCart([]);
    return invoice;
  };

  const handleCreateKioskInvoice = (payload: {
    customerName: string;
    customerMobile: string;
    items: InvoiceItem[];
    paymentMethod: PaymentMethod;
    paymentRef?: string;
    cardLast4?: string;
    notes?: string;
  }): SalesInvoice => {
    const nowIso = new Date().toISOString();
    const jalaliToday = formatJalaliDateOnly(nowIso);
    const customer = ensureCustomerByMobile(payload.customerMobile, payload.customerName);
    const subtotalRials = payload.items.reduce((sum, it) => sum + it.lineTotalRials, 0);
    const isInstantPaid =
      payload.paymentMethod === 'online_gateway' ||
      (payload.paymentMethod === 'card_transfer' && Boolean(payload.paymentRef));

    const invoice: SalesInvoice = {
      id: `inv-kiosk-${Date.now()}`,
      invoiceNumber: `KD-K${String(invoices.length + 1001)}`,
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      items: payload.items,
      subtotalRials,
      discountRials: 0,
      shippingRials: 0,
      taxRials: 0,
      totalRials: subtotalRials,
      paidAmountRials: isInstantPaid ? subtotalRials : 0,
      paymentMethod: payload.paymentMethod,
      paymentRef: payload.paymentRef,
      cardLast4: payload.cardLast4,
      status: isInstantPaid ? 'paid' : 'awaiting_counter',
      origin: 'kiosk',
      issuedByName: 'کیوسک مشتریان',
      issuedByRole: 'customer',
      notes: payload.notes,
      createdAt: nowIso,
      createdAtJalali: jalaliToday,
    };

    setInvoices((prev) => [invoice, ...prev]);
    setSession((prev) => ({
      ...prev,
      displayName: customer.name,
      customerId: customer.id,
      customerMobile: customer.phone,
    }));

    const qtyByProduct = new Map(payload.items.map((it) => [it.productId, it.quantity]));
    setProducts((prev) =>
      prev.map((p) => {
        const soldQty = qtyByProduct.get(p.id);
        if (!soldQty) return p;
        return { ...p, stock: p.stock - soldQty, updatedAt: nowIso };
      }),
    );

    if (isInstantPaid) {
      const accEntry: AccountingEntry = {
        id: `acc-kiosk-${Date.now()}`,
        type: 'income',
        category: 'sales_revenue',
        categoryLabel: 'فروش کیوسک فروشگاه',
        title: `فاکتور الکترونیکی کیوسک ${invoice.invoiceNumber}`,
        amountRials: subtotalRials,
        paymentMethod: payload.paymentMethod,
        referenceInvoiceId: invoice.id,
        customerId: customer.id,
        customerName: customer.name,
        recordedByName: 'کیوسک خودکار',
        createdAt: nowIso,
        createdAtJalali: jalaliToday,
      };
      setAccountingEntries((prev) => [accEntry, ...prev]);
    }

    setKioskCart([]);
    return invoice;
  };

  const handleCreateAppointment = (payload: {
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
  }): ServiceAppointment => {
    const nowIso = new Date().toISOString();
    const jalaliToday = formatJalaliDateOnly(nowIso);
    const customer = ensureCustomerByMobile(payload.customerMobile, payload.customerName);

    const created: ServiceAppointment = {
      id: `apt-${Date.now()}`,
      appointmentCode: `KD-S${String(appointments.length + 101)}`,
      serviceType: payload.serviceType,
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      preferredDateJalali: payload.preferredDateJalali,
      timeSlot: payload.timeSlot,
      visitLocation: payload.visitLocation,
      plantName: payload.plantName,
      potSizeOrCount: payload.potSizeOrCount,
      symptomsOrNotes: payload.symptomsOrNotes,
      estimatedFeeRials: payload.estimatedFeeRials,
      status: 'pending',
      createdAt: nowIso,
      createdAtJalali: jalaliToday,
    };

    setAppointments((prev) => [created, ...prev]);
    setSession((prev) => ({
      ...prev,
      displayName: customer.name,
      customerId: customer.id,
      customerMobile: customer.phone,
    }));
    return created;
  };

  const handleUpdateAppointmentStatus = (
    appointmentId: string,
    status: ServiceAppointmentStatus,
  ) => {
    if (!currentPermissions.canOperatePos && !currentPermissions.canManageCrm) return;
    setAppointments((prev) =>
      prev.map((a) => (a.id === appointmentId ? { ...a, status } : a)),
    );
  };

  const handleSettleKioskInvoice = (invoiceId: string, method: PaymentMethod) => {
    if (!currentPermissions.canOperatePos && !currentPermissions.canManageAccounting) return;
    const target = invoices.find((inv) => inv.id === invoiceId);
    if (!target || target.status === 'paid') return;

    const nowIso = new Date().toISOString();
    const jalaliToday = formatJalaliDateOnly(nowIso);

    setInvoices((prev) =>
      prev.map((inv) =>
        inv.id === invoiceId
          ? {
              ...inv,
              paidAmountRials: inv.totalRials,
              paymentMethod: method,
              status: 'paid',
            }
          : inv,
      ),
    );

    const accEntry: AccountingEntry = {
      id: `acc-settle-kiosk-${Date.now()}`,
      type: 'income',
      category: 'sales_revenue',
      categoryLabel: 'تسویه فاکتور کیوسک در صندوق',
      title: `تسویه فاکتور ${target.invoiceNumber}`,
      amountRials: target.totalRials,
      paymentMethod: method,
      referenceInvoiceId: target.id,
      customerId: target.customerId,
      customerName: target.customerName,
      recordedByName: session.displayName,
      createdAt: nowIso,
      createdAtJalali: jalaliToday,
    };
    setAccountingEntries((prev) => [accEntry, ...prev]);
  };

  const handleAddAccountingEntry = (payload: {
    type: AccountingEntryType;
    category: AccountingCategory;
    categoryLabel: string;
    title: string;
    amountRials: number;
    paymentMethod: PaymentMethod;
    customerId?: string;
    notes?: string;
  }) => {
    if (!currentPermissions.canManageAccounting) return;
    const nowIso = new Date().toISOString();
    const jalaliToday = formatJalaliDateOnly(nowIso);
    const entry: AccountingEntry = {
      id: `acc-${Date.now()}`,
      ...payload,
      recordedByName: session.displayName,
      createdAt: nowIso,
      createdAtJalali: jalaliToday,
    };
    setAccountingEntries((prev) => [entry, ...prev]);
  };

  const handleSettleCustomerDebt = (
    customerId: string,
    amountRials: number,
    method: PaymentMethod,
  ) => {
    if (!currentPermissions.canManageAccounting) return;
    const nowIso = new Date().toISOString();
    const jalaliToday = formatJalaliDateOnly(nowIso);
    const customer = customers.find((c) => c.id === customerId);
    if (!customer || amountRials <= 0) return;

    setCustomers((prev) =>
      prev.map((c) =>
        c.id === customerId
          ? { ...c, balanceRials: Math.max(0, c.balanceRials - amountRials), updatedAt: nowIso }
          : c,
      ),
    );

    setInvoices((prev) =>
      prev.map((inv) =>
        inv.customerId === customerId && inv.status !== 'paid'
          ? { ...inv, paidAmountRials: inv.totalRials, status: 'paid' }
          : inv,
      ),
    );

    const entry: AccountingEntry = {
      id: `acc-settle-${Date.now()}`,
      type: 'receivable_payment',
      category: 'receivable_settlement',
      categoryLabel: 'وصول مطالبات مشتریان',
      title: `تسویه بدهی ${customer.name}`,
      amountRials,
      paymentMethod: method,
      customerId: customer.id,
      customerName: customer.name,
      recordedByName: session.displayName,
      createdAt: nowIso,
      createdAtJalali: jalaliToday,
    };
    setAccountingEntries((prev) => [entry, ...prev]);
  };

  const handleAddCheque = (
    payload: Omit<ChequeRecord, 'id' | 'createdAt' | 'createdAtJalali'>,
  ) => {
    if (!currentPermissions.canManageAccounting) return;
    const nowIso = new Date().toISOString();
    const jalaliToday = formatJalaliDateOnly(nowIso);
    const cheque: ChequeRecord = {
      ...payload,
      id: `chq-${Date.now()}`,
      createdAt: nowIso,
      createdAtJalali: jalaliToday,
    };
    setCheques((prev) => [cheque, ...prev]);
  };

  const handleUpdateChequeStatus = (chequeId: string, status: ChequeStatus) => {
    if (!currentPermissions.canManageAccounting) return;
    const target = cheques.find((c) => c.id === chequeId);
    if (!target || target.status === status) return;

    const nowIso = new Date().toISOString();
    const jalaliToday = formatJalaliDateOnly(nowIso);

    setCheques((prev) => prev.map((c) => (c.id === chequeId ? { ...c, status } : c)));

    if (status === 'cleared') {
      const isReceived = target.direction === 'received';
      const entry: AccountingEntry = {
        id: `acc-chq-${Date.now()}`,
        type: isReceived ? 'income' : 'expense',
        category: isReceived ? 'receivable_settlement' : 'inventory_purchase',
        categoryLabel: isReceived ? 'وصول چک صیادی دریافتی' : 'پاس شدن چک صیادی پرداختی',
        title: `وصول چک صیادی ${target.sayadiId.slice(-6)} (${target.partyName})`,
        amountRials: target.amountRials,
        paymentMethod: 'credit_check',
        customerId: target.customerId,
        customerName: target.partyName,
        recordedByName: session.displayName,
        createdAt: nowIso,
        createdAtJalali: jalaliToday,
      };
      setAccountingEntries((prev) => [entry, ...prev]);

      if (isReceived && target.customerId) {
        setCustomers((prev) =>
          prev.map((c) =>
            c.id === target.customerId
              ? {
                  ...c,
                  balanceRials: Math.max(0, c.balanceRials - target.amountRials),
                  updatedAt: nowIso,
                }
              : c,
          ),
        );
      }
    }
  };

  const handleAddPurchase = (
    payload: Omit<SupplierPurchase, 'id' | 'createdAt' | 'createdAtJalali'>,
  ) => {
    if (!currentPermissions.canManageAccounting) return;
    const nowIso = new Date().toISOString();
    const jalaliToday = formatJalaliDateOnly(nowIso);
    const purchase: SupplierPurchase = {
      ...payload,
      id: `pur-${Date.now()}`,
      createdAt: nowIso,
      createdAtJalali: jalaliToday,
    };
    setPurchases((prev) => [purchase, ...prev]);

    if (payload.paidRials > 0) {
      const entry: AccountingEntry = {
        id: `acc-pur-${Date.now()}`,
        type: 'expense',
        category: 'inventory_purchase',
        categoryLabel: 'خرید کالا از تامین‌کننده',
        title: `خرید فاکتور ${payload.invoiceNumber} از ${payload.supplierName}`,
        amountRials: payload.paidRials,
        paymentMethod: payload.paymentMethod,
        recordedByName: session.displayName,
        createdAt: nowIso,
        createdAtJalali: jalaliToday,
      };
      setAccountingEntries((prev) => [entry, ...prev]);
    }
  };

  const handleSettlePurchase = (purchaseId: string, method: PaymentMethod) => {
    if (!currentPermissions.canManageAccounting) return;
    const target = purchases.find((p) => p.id === purchaseId);
    if (!target) return;
    const remaining = Math.max(0, target.totalRials - target.paidRials);
    if (remaining <= 0) return;

    const nowIso = new Date().toISOString();
    const jalaliToday = formatJalaliDateOnly(nowIso);

    setPurchases((prev) =>
      prev.map((p) => (p.id === purchaseId ? { ...p, paidRials: p.totalRials } : p)),
    );

    const entry: AccountingEntry = {
      id: `acc-pur-settle-${Date.now()}`,
      type: 'expense',
      category: 'inventory_purchase',
      categoryLabel: 'تسویه بدهی تامین‌کننده',
      title: `تسویه باقیمانده خرید ${target.invoiceNumber} (${target.supplierName})`,
      amountRials: remaining,
      paymentMethod: method,
      recordedByName: session.displayName,
      createdAt: nowIso,
      createdAtJalali: jalaliToday,
    };
    setAccountingEntries((prev) => [entry, ...prev]);
  };

  const handleUpdateBankSettings = (payload: {
    companyCardNumber: string;
    companyCardOwner: string;
    companyBankName: string;
    companySheba: string;
  }) => {
    if (!currentPermissions.canManageAccounting) return;
    setSettings((prev) => ({
      ...prev,
      ...payload,
    }));
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      products,
      categories,
      usdHistory,
      priceHistory,
      customers,
      crmInteractions,
      invoices,
      appointments,
      accountingEntries,
      cheques,
      purchases,
      settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `khakdaneh-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed.products)) setProducts(parsed.products);
        if (Array.isArray(parsed.categories)) setCategories(parsed.categories);
        if (Array.isArray(parsed.usdHistory)) setUsdHistory(parsed.usdHistory);
        if (Array.isArray(parsed.priceHistory)) setPriceHistory(parsed.priceHistory);
        if (Array.isArray(parsed.customers)) setCustomers(parsed.customers);
        if (Array.isArray(parsed.crmInteractions)) setCrmInteractions(parsed.crmInteractions);
        if (Array.isArray(parsed.invoices)) setInvoices(parsed.invoices);
        if (Array.isArray(parsed.appointments)) setAppointments(parsed.appointments);
        if (Array.isArray(parsed.accountingEntries)) setAccountingEntries(parsed.accountingEntries);
        if (Array.isArray(parsed.cheques)) setCheques(parsed.cheques);
        if (Array.isArray(parsed.purchases)) setPurchases(parsed.purchases);
        if (parsed.settings) setSettings(parsed.settings);
      } catch (err) {
        console.error('Invalid backup file:', err);
      }
    };
    reader.readAsText(file);
  };

  const handleResetDefaults = () => {
    const fresh = resetToDefaultCatalog();
    setProducts(fresh.products);
    setCategories(fresh.categories);
    setUsdHistory(fresh.usdHistory);
    setPriceHistory(fresh.priceHistory);
    setCustomers(fresh.customers);
    setCrmInteractions(fresh.crmInteractions);
    setInvoices(fresh.invoices);
    setAppointments(fresh.appointments);
    setAccountingEntries(fresh.accountingEntries);
    setCheques(fresh.cheques);
    setPurchases(fresh.purchases);
    setStaffUsers(fresh.staffUsers);
    setSettings(fresh.settings);
    setCart([]);
    setKioskCart([]);
  };

  const selectedBulkProducts = useMemo(() => {
    const idSet = new Set(bulkIds);
    return products.filter((p) => idSet.has(p.id));
  }, [products, bulkIds]);

  const activeProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) || null,
    [products, selectedProductId],
  );

  // 1. Default Public Customer Kiosk View (no login upfront; deferred info on invoice/booking; top-corner Staff Login)
  if (session.mode === 'kiosk' || session.role === 'customer') {
    return (
      <>
        <KioskStoreView
          products={products}
          categories={categories}
          customers={customers}
          invoices={invoices}
          appointments={appointments}
          cart={kioskCart}
          currencyUnit={settings.currencyUnit}
          companyCardNumber={settings.companyCardNumber}
          companyCardOwner={settings.companyCardOwner}
          companyBankName={settings.companyBankName}
          activeCustomerMobile={session.customerMobile || ''}
          activeCustomerName={
            session.customerMobile ? session.displayName : ''
          }
          onChangeCurrencyUnit={(unit: CurrencyDisplayUnit) =>
            setSettings((s) => ({ ...s, currencyUnit: unit }))
          }
          onUpdateCart={setKioskCart}
          discountCodes={discountCodes}
          onCreateKioskInvoice={handleCreateKioskInvoice}
          onCreateAppointment={handleCreateAppointment}
          onSaveAbandonedCart={handleSaveAbandonedCart}
          onOpenStaffLogin={() => setStaffLoginOpen(true)}
        />

        <StaffLoginModal
          isOpen={staffLoginOpen}
          staffUsers={staffUsers}
          onClose={() => setStaffLoginOpen(false)}
          onLoginStaff={handleLoginStaff}
        />
      </>
    );
  }

  // 2. Staff & Management Workspace Shell
  const awaitingCounterCount = invoices.filter((i) => i.status === 'awaiting_counter').length;
  const breadcrumbTitle =
    effectiveTab === 'product_detail' && activeProduct
      ? activeProduct.name
      : TAB_TITLES[effectiveTab];

  // Allowed sub-tabs inside consolidated hubs
  const allowedProductSubTabs: {
    id: 'catalog' | 'categories' | 'basalam' | 'campaigns';
    label: string;
  }[] = [
    ...(currentPermissions.canViewProducts
      ? [{ id: 'catalog' as const, label: 'محصولات و موجودی انبار' }]
      : []),
    ...(currentPermissions.canManageCategories
      ? [{ id: 'categories' as const, label: 'دسته‌بندی رنگی' }]
      : []),
    ...(currentPermissions.canSyncBasalam
      ? [{ id: 'basalam' as const, label: 'همگام‌سازی باسلام' }]
      : []),
    ...(currentPermissions.canEditProducts
      ? [{ id: 'campaigns' as const, label: 'کمپین‌ها و مناسبت‌های تخفیف' }]
      : []),
  ];
  const effectiveProductsSubTab = allowedProductSubTabs.some((t) => t.id === productsSubTab)
    ? productsSubTab
    : allowedProductSubTabs[0]?.id || 'catalog';

  const allowedFinanceSubTabs: { id: 'accounting' | 'currency' | 'history'; label: string }[] = [
    ...(currentPermissions.canViewAccounting
      ? [{ id: 'accounting' as const, label: 'حسابداری و دفتر روزنامه' }]
      : []),
    ...(currentPermissions.canViewCurrencyRates
      ? [{ id: 'currency' as const, label: 'نرخ دلار/تتر و تورم' }]
      : []),
    ...(currentPermissions.canViewHistory
      ? [{ id: 'history' as const, label: 'تاریخچه قیمت و ارز' }]
      : []),
  ];
  const effectiveFinanceSubTab = allowedFinanceSubTabs.some((t) => t.id === financeSubTab)
    ? financeSubTab
    : allowedFinanceSubTabs[0]?.id || 'accounting';

  const pendingAppointmentsCount = appointments.filter((a) => a.status === 'pending').length;

  const contextualAction: ContextualHeaderAction | null = (() => {
    switch (effectiveTab) {
      case 'dashboard':
        if (currentPermissions.canViewReports) {
          return {
            label: 'مشاهده گزارش‌های استاندارد',
            icon: 'report',
            onClick: () => setActiveTab('reports'),
          };
        }
        if (currentPermissions.canOperatePos) {
          return {
            label: 'صندوق فروش کارمندان',
            icon: 'store',
            onClick: () => setActiveTab('store'),
          };
        }
        return null;
      case 'store':
        return currentPermissions.canManageAppointments
          ? {
              label: 'تقویم نوبت‌ها',
              icon: 'plus',
              onClick: () => setActiveTab('appointments'),
            }
          : null;
      case 'appointments':
        return currentPermissions.canManageAppointments
          ? {
              label: 'ثبت نوبت جدید',
              icon: 'plus',
              onClick: () => setAppointmentAddSignal((n) => n + 1),
            }
          : null;
      case 'crm':
        return currentPermissions.canManageCrm
          ? {
              label: 'تعریف مشتری جدید',
              icon: 'plus',
              onClick: () => setCrmAddSignal((n) => n + 1),
            }
          : null;
      case 'products_hub':
        if (effectiveProductsSubTab === 'catalog') {
          return currentPermissions.canEditProducts
            ? {
                label: 'افزودن محصول',
                icon: 'plus',
                onClick: () => {
                  setEditingProduct(null);
                  setEditModalOpen(true);
                },
              }
            : null;
        }
        if (effectiveProductsSubTab === 'categories') {
          return currentPermissions.canManageCategories
            ? {
                label: 'دسته‌بندی جدید',
                icon: 'plus',
                onClick: () => setCategoryAddSignal((n) => n + 1),
              }
            : null;
        }
        if (effectiveProductsSubTab === 'basalam') {
          return currentPermissions.canSyncBasalam
            ? {
                label: 'همگام‌سازی از باسلام',
                icon: 'refresh',
                onClick: () => setBasalamSyncSignal((n) => n + 1),
              }
            : null;
        }
        return null;
      case 'product_detail':
        return currentPermissions.canEditProducts
          ? {
              label: 'افزودن محصول جدید',
              icon: 'plus',
              onClick: () => {
                setEditingProduct(null);
                setEditModalOpen(true);
              },
            }
          : null;
      case 'finance_hub':
        if (effectiveFinanceSubTab === 'accounting') {
          return currentPermissions.canManageAccounting
            ? {
                label: 'ثبت سند جدید',
                icon: 'plus',
                onClick: () => setAccountingAddSignal((n) => n + 1),
              }
            : null;
        }
        if (effectiveFinanceSubTab === 'currency') {
          return currentPermissions.canViewCurrencyRates
            ? {
                label: 'بروزرسانی نرخ ارز',
                icon: 'refresh',
                onClick: () => setCurrencyRefreshSignal((n) => n + 1),
              }
            : null;
        }
        return {
          label: 'پشتیبان‌گیری JSON',
          icon: 'report',
          onClick: handleExportBackup,
        };
      case 'reports':
        return {
          label: 'چاپ گزارش فعلی',
          icon: 'print',
          onClick: () => setReportsPrintSignal((n) => n + 1),
        };
      case 'access_control':
        return currentPermissions.canManageAccess
          ? {
              label: 'افزودن کاربر پرسنلی',
              icon: 'plus',
              onClick: () => setAccessAddSignal((n) => n + 1),
            }
          : null;
      default:
        return null;
    }
  })();

  return (
    <TopNav
      activeTab={effectiveTab}
      role={session.role}
      displayName={session.displayName}
      cartCount={cart.reduce((s, c) => s + c.quantity, 0)}
      awaitingCounterCount={awaitingCounterCount}
      pendingAppointmentsCount={pendingAppointmentsCount}
      currencyUnit={settings.currencyUnit}
      onChangeCurrencyUnit={(unit: CurrencyDisplayUnit) =>
        setSettings((s) => ({ ...s, currencyUnit: unit }))
      }
      breadcrumbTitle={breadcrumbTitle}
      contextualAction={contextualAction}
      onSelectTab={setActiveTab}
      onOpenStore={() => setActiveTab('store')}
      onOpenKiosk={handleSwitchToKiosk}
      onSignOut={() => setStaffLoginOpen(true)}
    >
      {effectiveTab === 'dashboard' && (
        <DashboardView
          role={session.role}
          displayName={session.displayName}
          products={products}
          customers={customers}
          invoices={invoices}
          appointments={appointments}
          accountingEntries={accountingEntries}
          currencyUnit={settings.currencyUnit}
          currentUsdRials={currentUsdRials}
          currentUsdtRials={currentUsdtRials}
          baseline24AzarUsdRials={settings.baseline24AzarUsdRials}
          onNavigateTab={setActiveTab}
          onOpenProductsSubTab={(sub) => {
            setProductsSubTab(sub);
            setActiveTab('products_hub');
          }}
          onOpenFinanceSubTab={(sub) => {
            setFinanceSubTab(sub);
            setActiveTab('finance_hub');
          }}
          onSelectProduct={handleOpenProductDetail}
          onOpenKioskPreview={handleSwitchToKiosk}
        />
      )}

      {effectiveTab === 'products_hub' && allowedProductSubTabs.length > 0 && (
        <div className="space-y-5">
          {allowedProductSubTabs.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5">
              {allowedProductSubTabs.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setProductsSubTab(sub.id)}
                  className={`cursor-pointer whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                    effectiveProductsSubTab === sub.id
                      ? 'bg-[#111C17] text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          )}

          {effectiveProductsSubTab === 'catalog' && currentPermissions.canViewProducts && (
            <CatalogView
              products={products}
              categories={categories}
              selectedCategory={selectedCategoryFilter}
              onSelectCategory={setSelectedCategoryFilter}
              currencyUnit={settings.currencyUnit}
              onChangeCurrencyUnit={(unit: CurrencyDisplayUnit) =>
                setSettings((s) => ({ ...s, currencyUnit: unit }))
              }
              currentUsdRials={currentUsdRials}
              currentUsdtRials={currentUsdtRials}
              baseline24AzarUsdRials={settings.baseline24AzarUsdRials}
              baseline24AzarUsdtRials={settings.baseline24AzarUsdtRials}
              onSelectProduct={handleOpenProductDetail}
              onAddToCart={handleAddToCart}
              onEditProduct={(product) => {
                setEditingProduct(product);
                setEditModalOpen(true);
              }}
              onDeleteProducts={handleDeleteProducts}
              onOpenBulkModal={(ids, mode) => {
                setBulkIds(ids);
                setBulkMode(mode);
                setBulkModalOpen(true);
              }}
              onQuickPriceSave={(productId, newRials) => {
                const target = products.find((p) => p.id === productId);
                if (!target) return;
                handleSaveProduct({
                  id: target.id,
                  code: target.code,
                  name: target.name,
                  categoryId: target.categoryId,
                  stock: target.stock,
                  priceRials: newRials,
                  unitLabel: target.unitLabel,
                  description: target.description,
                  currencyIndexed: target.currencyIndexed,
                });
              }}
              canEdit={currentPermissions.canEditProducts}
              canOperatePos={currentPermissions.canOperatePos}
            />
          )}

          {effectiveProductsSubTab === 'categories' && currentPermissions.canManageCategories && (
            <CategoriesView
              categories={categories}
              products={products}
              currencyUnit={settings.currencyUnit}
              openCreateSignal={categoryAddSignal}
              onSaveCategory={handleSaveCategory}
              onDeleteCategory={handleDeleteCategory}
              onSelectProduct={handleOpenProductDetail}
              onOpenCategoryInCatalog={handleOpenCategory}
              onAddToCart={handleAddToCart}
            />
          )}

          {effectiveProductsSubTab === 'basalam' && currentPermissions.canSyncBasalam && (
            <BasalamSyncView
              products={products}
              categories={categories}
              currencyUnit={settings.currencyUnit}
              lastSyncedAt={settings.lastBasalamSyncAt}
              refreshSignal={basalamSyncSignal}
              onFetchBasalam={handleFetchBasalam}
              onApplySync={handleApplyBasalamSync}
            />
          )}

          {effectiveProductsSubTab === 'campaigns' && currentPermissions.canEditProducts && (
            <CampaignsOccasionsPanel
              products={products}
              categories={categories}
              invoices={invoices}
              discountCodes={discountCodes}
              occasions={occasions}
              currencyUnit={settings.currencyUnit}
              onSaveDiscountCode={handleSaveDiscountCode}
              onToggleDiscountCode={handleToggleDiscountCode}
              onDeleteDiscountCode={handleDeleteDiscountCode}
              onSaveOccasion={handleSaveOccasion}
              onDismissOccasion={handleDismissOccasion}
              onDeleteOccasion={handleDeleteOccasion}
              onApplyProductDiscounts={handleApplyProductDiscounts}
              onToggleBestSellerPin={handleToggleBestSellerPin}
            />
          )}
        </div>
      )}

      {effectiveTab === 'product_detail' && activeProduct && currentPermissions.canViewProducts && (
        <ProductDetailView
          product={activeProduct}
          allProducts={products}
          categories={categories}
          priceHistory={priceHistory}
          currencyUnit={settings.currencyUnit}
          currentUsdRials={currentUsdRials}
          currentUsdtRials={currentUsdtRials}
          baseline24AzarUsdRials={settings.baseline24AzarUsdRials}
          baseline24AzarUsdtRials={settings.baseline24AzarUsdtRials}
          appliedUsdInflationPct={settings.annualUsdInflationPct ?? 3.6}
          onBack={() => {
            setProductsSubTab('catalog');
            setActiveTab('products_hub');
          }}
          onOpenCategory={handleOpenCategory}
          onSelectProduct={handleOpenProductDetail}
          onEditProduct={(product) => {
            setEditingProduct(product);
            setEditModalOpen(true);
          }}
          onAddToCart={handleAddToCart}
          canEdit={currentPermissions.canEditProducts}
          canOperatePos={currentPermissions.canOperatePos}
        />
      )}

      {effectiveTab === 'store' && currentPermissions.canOperatePos && (
        <StoreView
          products={products}
          categories={categories}
          customers={customers}
          invoices={invoices}
          appointments={appointments}
          cart={cart}
          preselectedCustomerId={storeCustomerId}
          currencyUnit={settings.currencyUnit}
          companyCardNumber={settings.companyCardNumber}
          companyCardOwner={settings.companyCardOwner}
          companyBankName={settings.companyBankName}
          onUpdateCart={setCart}
          onSelectProduct={handleOpenProductDetail}
          onQuickAddCustomer={handleQuickAddCustomer}
          onCreateInvoice={handleCreateInvoice}
          onSettleKioskInvoice={handleSettleKioskInvoice}
          onOpenAppointments={() => setActiveTab('appointments')}
          onOpenKiosk={handleSwitchToKiosk}
        />
      )}

      {effectiveTab === 'appointments' && currentPermissions.canManageAppointments && (
        <AppointmentsView
          appointments={appointments}
          customers={customers}
          currencyUnit={settings.currencyUnit}
          openCreateSignal={appointmentAddSignal}
          onCreateAppointment={handleCreateAppointment}
          onUpdateAppointmentStatus={handleUpdateAppointmentStatus}
        />
      )}

      {effectiveTab === 'crm' && currentPermissions.canViewCrm && (
        <CrmView
          customers={customers}
          interactions={crmInteractions}
          invoices={invoices}
          appointments={appointments}
          currencyUnit={settings.currencyUnit}
          openCreateSignal={crmAddSignal}
          onSaveCustomer={handleSaveCustomer}
          onAddInteraction={handleAddInteraction}
          onToggleInteractionStatus={handleToggleInteractionStatus}
          onUpdateAppointmentStatus={handleUpdateAppointmentStatus}
          onStartOrderForCustomer={(custId) => {
            setStoreCustomerId(custId);
            setActiveTab('store');
          }}
          canManageCrm={currentPermissions.canManageCrm}
          canOperatePos={currentPermissions.canOperatePos}
        />
      )}

      {effectiveTab === 'finance_hub' && allowedFinanceSubTabs.length > 0 && (
        <div className="space-y-5">
          {allowedFinanceSubTabs.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5">
              {allowedFinanceSubTabs.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setFinanceSubTab(sub.id)}
                  className={`cursor-pointer whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                    effectiveFinanceSubTab === sub.id
                      ? 'bg-[#111C17] text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          )}

          {effectiveFinanceSubTab === 'accounting' && currentPermissions.canViewAccounting && (
            <AccountingView
              entries={accountingEntries}
              customers={customers}
              invoices={invoices}
              cheques={cheques}
              purchases={purchases}
              currencyUnit={settings.currencyUnit}
              companyCardNumber={settings.companyCardNumber}
              companyCardOwner={settings.companyCardOwner}
              companyBankName={settings.companyBankName}
              companySheba={settings.companySheba}
              openAddSignal={accountingAddSignal}
              onAddEntry={handleAddAccountingEntry}
              onSettleCustomerDebt={handleSettleCustomerDebt}
              onAddCheque={handleAddCheque}
              onUpdateChequeStatus={handleUpdateChequeStatus}
              onAddPurchase={handleAddPurchase}
              onSettlePurchase={handleSettlePurchase}
              onUpdateBankSettings={handleUpdateBankSettings}
            />
          )}

          {effectiveFinanceSubTab === 'currency' && currentPermissions.canViewCurrencyRates && (
            <CurrencyInflationView
              products={products}
              categories={categories}
              usdHistory={usdHistory}
              currencyUnit={settings.currencyUnit}
              currentUsdRials={currentUsdRials}
              currentUsdtRials={currentUsdtRials}
              baseline24AzarUsdRials={settings.baseline24AzarUsdRials}
              baseline24AzarUsdtRials={settings.baseline24AzarUsdtRials}
              activeRateBasis={settings.activeRateBasis}
              annualUsdInflationPct={settings.annualUsdInflationPct ?? 3.6}
              usdInflationHorizon={settings.usdInflationHorizon ?? 'annual'}
              usdInflationAutoSync={settings.usdInflationAutoSync !== false}
              usdInflationSource={settings.usdInflationSource}
              usdInflationLastSyncedAt={settings.usdInflationLastSyncedAt}
              usdInflationWorldBankNote={settings.usdInflationWorldBankNote}
              refreshSignal={currencyRefreshSignal}
              onChangeRateBasis={(basis) =>
                setSettings((s) => ({ ...s, activeRateBasis: basis }))
              }
              onChangeUsdInflationSettings={(annualPct, horizon, isManualOverride) =>
                setSettings((s) => ({
                  ...s,
                  annualUsdInflationPct: annualPct,
                  usdInflationHorizon: horizon,
                  ...(isManualOverride
                    ? {
                        usdInflationAutoSync: false,
                        usdInflationSource: 'تنظیم دستی مدیر',
                      }
                    : {}),
                }))
              }
              onRefreshUsdInflation={handleRefreshUsdInflation}
              onUpdate24AzarBaseline={handleUpdate24AzarBaseline}
              onRefreshLiveRates={handleRefreshLiveRates}
              onSetManualRates={handleSetManualRates}
              onApproveInflationProposal={handleApproveInflationProposal}
            />
          )}

          {effectiveFinanceSubTab === 'history' && currentPermissions.canViewHistory && (
            <HistoryView
              usdHistory={usdHistory}
              priceHistory={priceHistory}
              currencyUnit={settings.currencyUnit}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              onResetDefaults={handleResetDefaults}
            />
          )}
        </div>
      )}

      {effectiveTab === 'reports' && currentPermissions.canViewReports && (
        <ReportsView
          products={products}
          categories={categories}
          customers={customers}
          invoices={invoices}
          appointments={appointments}
          accountingEntries={accountingEntries}
          cheques={cheques}
          purchases={purchases}
          abandonedCarts={abandonedCarts}
          currencyUnit={settings.currencyUnit}
          currentUsdRials={currentUsdRials}
          printSignal={reportsPrintSignal}
          onUpdateInvoiceStatus={handleUpdateInvoiceStatus}
          onConvertToInvoice={handleConvertToInvoice}
          onDeleteAbandonedCart={handleDeleteAbandonedCart}
          onApplySpecialOffer={(productId, discountPercent, label) =>
            handleApplyProductDiscounts({
              productIds: [productId],
              discountPercent,
              discountLabel: label,
              isSpecialOffer: true,
            })
          }
          onNavigateToCrmCustomer={(customerId) => {
            setStoreCustomerId(customerId);
            setActiveTab('crm');
          }}
        />
      )}

      {effectiveTab === 'access_control' && currentPermissions.canManageAccess && (
        <AccessControlView
          staffUsers={staffUsers}
          currentUserId={session.staffUserId}
          openAddSignal={accessAddSignal}
          onSaveStaffUser={handleSaveStaffUser}
        />
      )}

      <StaffLoginModal
        isOpen={staffLoginOpen}
        staffUsers={staffUsers}
        onClose={() => setStaffLoginOpen(false)}
        onLoginStaff={handleLoginStaff}
      />

      {currentPermissions.canEditProducts && (
        <>
          <ProductEditModal
            isOpen={editModalOpen}
            product={editingProduct}
            categories={categories}
            currencyUnit={settings.currencyUnit}
            currentUsdRials={currentUsdRials}
            currentUsdtRials={currentUsdtRials}
            onClose={() => {
              setEditModalOpen(false);
              setEditingProduct(null);
            }}
            onSave={handleSaveProduct}
          />

          <BulkActionModal
            isOpen={bulkModalOpen}
            initialMode={bulkMode}
            selectedProducts={selectedBulkProducts}
            categories={categories}
            currencyUnit={settings.currencyUnit}
            onClose={() => setBulkModalOpen(false)}
            onApplyBulkEdit={handleApplyBulkEdit}
            onApplyPercentage={handleApplyPercentage}
          />
        </>
      )}
    </TopNav>
  );
}
