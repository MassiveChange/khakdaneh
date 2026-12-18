import basalamSeedRaw from '../data/basalamSeed.json';
import { INITIAL_USD_HISTORY } from '../data/exchangeRateSeed';
import {
  AccountingEntry,
  AbandonedCart,
  AppSession,
  BasalamSyncProduct,
  ChequeRecord,
  CrmInteraction,
  Customer,
  DiscountCode,
  ExchangeRateSnapshot,
  IranianOccasion,
  PriceChangeRecord,
  Product,
  ProductCategory,
  SalesInvoice,
  ServiceAppointment,
  StaffUser,
  SupplierPurchase,
} from '../types';
import { buildInitialCatalog } from './catalogBuilder';
import { DEFAULT_IRANIAN_OCCASIONS } from './iranianOccasions';

const basalamPhotoById = new Map<number, string>(
  (basalamSeedRaw as BasalamSyncProduct[]).map((b) => [b.basalamId, b.photo]),
);

const STORAGE_KEYS = {
  PRODUCTS: 'khakdaneh_products_v1',
  CATEGORIES: 'khakdaneh_categories_v1',
  USD_HISTORY: 'khakdaneh_usd_history_v1',
  PRICE_HISTORY: 'khakdaneh_price_history_v1',
  CUSTOMERS: 'khakdaneh_customers_v1',
  CRM_INTERACTIONS: 'khakdaneh_crm_interactions_v1',
  INVOICES: 'khakdaneh_invoices_v1',
  APPOINTMENTS: 'khakdaneh_appointments_v1',
  ACCOUNTING: 'khakdaneh_accounting_v1',
  CHEQUES: 'khakdaneh_cheques_v1',
  PURCHASES: 'khakdaneh_purchases_v1',
  DISCOUNT_CODES: 'khakdaneh_discount_codes_v1',
  OCCASIONS: 'khakdaneh_occasions_v1',
  STAFF_USERS: 'khakdaneh_staff_users_v1',
  SESSION: 'khakdaneh_active_session_v1',
  SETTINGS: 'khakdaneh_settings_v1',
  ABANDONED_CARTS: 'khakdaneh_abandoned_carts_v1',
};

export interface AppSettings {
  currencyUnit: 'toman' | 'rial';
  activeRateBasis: 'usd' | 'usdt';
  baseline24AzarUsdRials: number;
  baseline24AzarUsdtRials: number;
  lastAppliedUsdRials: number;
  lastAppliedUsdtRials: number;
  annualUsdInflationPct: number;
  usdInflationHorizon: 'prorated' | 'quarterly' | 'semiannual' | 'annual';
  usdInflationAutoSync?: boolean;
  usdInflationSource?: string;
  usdInflationLastSyncedAt?: string;
  usdInflationReferenceYear?: number;
  usdInflationWorldBankNote?: string;
  lastBasalamSyncAt?: string;
  companyCardNumber: string;
  companyCardOwner: string;
  companyBankName: string;
  companySheba: string;
}

export interface PersistedState {
  products: Product[];
  categories: ProductCategory[];
  usdHistory: ExchangeRateSnapshot[];
  priceHistory: PriceChangeRecord[];
  customers: Customer[];
  crmInteractions: CrmInteraction[];
  invoices: SalesInvoice[];
  appointments: ServiceAppointment[];
  accountingEntries: AccountingEntry[];
  cheques: ChequeRecord[];
  purchases: SupplierPurchase[];
  discountCodes: DiscountCode[];
  occasions: IranianOccasion[];
  abandonedCarts: AbandonedCart[];
  staffUsers: StaffUser[];
  session: AppSession;
  settings: AppSettings;
}

const DEFAULT_SETTINGS: AppSettings = {
  currencyUnit: 'toman',
  activeRateBasis: 'usd',
  baseline24AzarUsdRials: 2855000,
  baseline24AzarUsdtRials: 2904310,
  lastAppliedUsdRials: 2855000,
  lastAppliedUsdtRials: 2904310,
  annualUsdInflationPct: 3.6,
  usdInflationHorizon: 'annual',
  usdInflationAutoSync: true,
  usdInflationSource: 'صندوق بین‌المللی پول (IMF)',
  companyCardNumber: '6037-9975-9001-4482',
  companyCardOwner: 'شرکت خاک دانه',
  companyBankName: 'بانک ملی ایران',
  companySheba: 'IR450170000000100342567008',
};

const DEFAULT_SESSION: AppSession = {
  mode: 'kiosk',
  role: 'customer',
  displayName: 'مشتری فروشگاه',
};

const DEFAULT_WALK_IN_CUSTOMER: Customer = {
  id: 'cust-walkin',
  name: 'مشتری حضوری فروشگاه',
  phone: '—',
  city: 'شیراز',
  type: 'retail',
  notes: 'حساب پیش‌فرض خریدهای حضوری بدون ثبت پرونده اختصاصی',
  balanceRials: 0,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const SYNC_SEED_STAFF_FALLBACK: StaffUser[] = [
  {
    id: 'staff-gm',
    fullName: 'مدیر کل مجموعه خاک دانه',
    username: 'gm',
    role: 'general_manager',
    pinSalt: 'kd-salt-gm-01',
    pinHash: '',
    active: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'staff-sm',
    fullName: 'مدیر فروشگاه و انبار',
    username: 'store_mgr',
    role: 'store_manager',
    pinSalt: 'kd-salt-sm-02',
    pinHash: '',
    active: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'staff-fm',
    fullName: 'مدیر امور مالی',
    username: 'finance_mgr',
    role: 'finance_manager',
    pinSalt: 'kd-salt-fm-03',
    pinHash: '',
    active: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'staff-sales',
    fullName: 'کارشناس فروش صندوق',
    username: 'sales_1',
    role: 'sales_staff',
    pinSalt: 'kd-salt-sl-04',
    pinHash: '',
    active: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'staff-acc',
    fullName: 'حسابدار دفتر روزنامه',
    username: 'acc_1',
    role: 'accounting_staff',
    pinSalt: 'kd-salt-ac-05',
    pinHash: '',
    active: true,
    createdAt: new Date().toISOString(),
  },
];

function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function loadPersistedState(): PersistedState {
  const savedProducts = safeParse<Product[]>(localStorage.getItem(STORAGE_KEYS.PRODUCTS));
  const savedCategories = safeParse<ProductCategory[]>(
    localStorage.getItem(STORAGE_KEYS.CATEGORIES),
  );
  const savedUsdHistory = safeParse<ExchangeRateSnapshot[]>(
    localStorage.getItem(STORAGE_KEYS.USD_HISTORY),
  );
  const savedPriceHistory = safeParse<PriceChangeRecord[]>(
    localStorage.getItem(STORAGE_KEYS.PRICE_HISTORY),
  );
  const savedCustomers = safeParse<Customer[]>(localStorage.getItem(STORAGE_KEYS.CUSTOMERS));
  const savedCrm = safeParse<CrmInteraction[]>(
    localStorage.getItem(STORAGE_KEYS.CRM_INTERACTIONS),
  );
  const savedInvoices = safeParse<SalesInvoice[]>(localStorage.getItem(STORAGE_KEYS.INVOICES));
  const savedAppointments = safeParse<ServiceAppointment[]>(
    localStorage.getItem(STORAGE_KEYS.APPOINTMENTS),
  );
  const savedAccounting = safeParse<AccountingEntry[]>(
    localStorage.getItem(STORAGE_KEYS.ACCOUNTING),
  );
  const savedCheques = safeParse<ChequeRecord[]>(localStorage.getItem(STORAGE_KEYS.CHEQUES));
  const savedPurchases = safeParse<SupplierPurchase[]>(
    localStorage.getItem(STORAGE_KEYS.PURCHASES),
  );
  const savedDiscountCodes = safeParse<DiscountCode[]>(
    localStorage.getItem(STORAGE_KEYS.DISCOUNT_CODES),
  );
  const savedOccasions = safeParse<IranianOccasion[]>(
    localStorage.getItem(STORAGE_KEYS.OCCASIONS),
  );
  const savedAbandonedCarts = safeParse<AbandonedCart[]>(
    localStorage.getItem(STORAGE_KEYS.ABANDONED_CARTS),
  );
  const savedStaff = safeParse<StaffUser[]>(localStorage.getItem(STORAGE_KEYS.STAFF_USERS));
  const savedSession = safeParse<AppSession>(localStorage.getItem(STORAGE_KEYS.SESSION));
  const savedSettings = safeParse<AppSettings>(localStorage.getItem(STORAGE_KEYS.SETTINGS));

  if (savedProducts && savedProducts.length > 0 && savedCategories && savedCategories.length > 0) {
    const hydratedProducts = savedProducts.map((p) => {
      let next = p;
      if (next.basalamId && !next.photoUrl) {
        next = { ...next, photoUrl: basalamPhotoById.get(next.basalamId) || next.photoUrl };
      }
      if (
        next.id === 'pdf-105-1-1-4-5' &&
        next.base24AzarPriceRials === 130000 &&
        next.priceRials === 130000
      ) {
        next = { ...next, base24AzarPriceRials: 13000, priceRials: 13000 };
      }
      return next;
    });
    const normalizedSession: AppSession =
      savedSession && savedSession.mode === 'staff'
        ? savedSession
        : savedSession && savedSession.mode === 'kiosk'
          ? savedSession
          : DEFAULT_SESSION;
    return {
      products: hydratedProducts,
      categories: savedCategories,
      usdHistory:
        savedUsdHistory && savedUsdHistory.length > 0 ? savedUsdHistory : INITIAL_USD_HISTORY,
      priceHistory: savedPriceHistory || [],
      customers:
        savedCustomers && savedCustomers.length > 0 ? savedCustomers : [DEFAULT_WALK_IN_CUSTOMER],
      crmInteractions: savedCrm || [],
      invoices: savedInvoices || [],
      appointments: savedAppointments || [],
      accountingEntries: savedAccounting || [],
      cheques: savedCheques || [],
      purchases: savedPurchases || [],
      discountCodes: savedDiscountCodes || [],
      occasions:
        savedOccasions && savedOccasions.length > 0 ? savedOccasions : DEFAULT_IRANIAN_OCCASIONS,
      abandonedCarts: savedAbandonedCarts || [],
      staffUsers:
        savedStaff && savedStaff.length > 0 ? savedStaff : SYNC_SEED_STAFF_FALLBACK,
      session: normalizedSession,
      settings: { ...DEFAULT_SETTINGS, ...(savedSettings || {}) },
    };
  }

  const initial = buildInitialCatalog();
  const state: PersistedState = {
    products: initial.products,
    categories: initial.categories,
    usdHistory: INITIAL_USD_HISTORY,
    priceHistory: initial.priceHistory,
    customers: [DEFAULT_WALK_IN_CUSTOMER],
    crmInteractions: [],
    invoices: [],
    appointments: [],
    accountingEntries: [],
    cheques: [],
    purchases: [],
    discountCodes: [],
    occasions: DEFAULT_IRANIAN_OCCASIONS,
    abandonedCarts: [],
    staffUsers: SYNC_SEED_STAFF_FALLBACK,
    session: DEFAULT_SESSION,
    settings: DEFAULT_SETTINGS,
  };
  savePersistedState(state);
  return state;
}

export function savePersistedState(state: Partial<PersistedState>): void {
  try {
    if (state.products) {
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(state.products));
    }
    if (state.categories) {
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(state.categories));
    }
    if (state.usdHistory) {
      localStorage.setItem(STORAGE_KEYS.USD_HISTORY, JSON.stringify(state.usdHistory));
    }
    if (state.priceHistory) {
      localStorage.setItem(
        STORAGE_KEYS.PRICE_HISTORY,
        JSON.stringify(state.priceHistory.slice(0, 1500)),
      );
    }
    if (state.customers) {
      localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(state.customers));
    }
    if (state.crmInteractions) {
      localStorage.setItem(
        STORAGE_KEYS.CRM_INTERACTIONS,
        JSON.stringify(state.crmInteractions.slice(0, 1000)),
      );
    }
    if (state.invoices) {
      localStorage.setItem(STORAGE_KEYS.INVOICES, JSON.stringify(state.invoices));
    }
    if (state.appointments) {
      localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(state.appointments));
    }
    if (state.accountingEntries) {
      localStorage.setItem(STORAGE_KEYS.ACCOUNTING, JSON.stringify(state.accountingEntries));
    }
    if (state.cheques) {
      localStorage.setItem(STORAGE_KEYS.CHEQUES, JSON.stringify(state.cheques));
    }
    if (state.purchases) {
      localStorage.setItem(STORAGE_KEYS.PURCHASES, JSON.stringify(state.purchases));
    }
    if (state.discountCodes) {
      localStorage.setItem(STORAGE_KEYS.DISCOUNT_CODES, JSON.stringify(state.discountCodes));
    }
    if (state.occasions) {
      localStorage.setItem(STORAGE_KEYS.OCCASIONS, JSON.stringify(state.occasions));
    }
    if (state.abandonedCarts) {
      localStorage.setItem(STORAGE_KEYS.ABANDONED_CARTS, JSON.stringify(state.abandonedCarts));
    }
    if (state.staffUsers) {
      localStorage.setItem(STORAGE_KEYS.STAFF_USERS, JSON.stringify(state.staffUsers));
    }
    if (state.session) {
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(state.session));
    }
    if (state.settings) {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(state.settings));
    }
  } catch (err) {
    console.error('Failed saving state to localStorage:', err);
  }
}

export function resetToDefaultCatalog(): PersistedState {
  Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
  return loadPersistedState();
}
