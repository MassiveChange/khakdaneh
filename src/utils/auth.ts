import { ActiveTab, StaffUser, UserRole } from '../types';
import { toEnglishDigits } from './formatters';

export interface RolePermissions {
  role: UserRole;
  label: string;
  shortLabel: string;
  description: string;
  defaultTab: ActiveTab;
  allowedTabs: ActiveTab[];
  canViewProducts: boolean;
  canEditProducts: boolean;
  canManageCategories: boolean;
  canSyncBasalam: boolean;
  canOperatePos: boolean;
  canManageAppointments: boolean;
  canViewCrm: boolean;
  canManageCrm: boolean;
  canViewAccounting: boolean;
  canManageAccounting: boolean;
  canViewCurrencyRates: boolean;
  canManageCurrencyRates: boolean;
  canViewHistory: boolean;
  canViewReports: boolean;
  canManageAccess: boolean;
}

export const ROLE_PERMISSIONS: Record<UserRole, RolePermissions> = {
  general_manager: {
    role: 'general_manager',
    label: 'مدیر کل',
    shortLabel: 'مدیر کل',
    description: 'دسترسی کامل به تمامی بخش‌ها، تقویم نوبت‌ها، گزارش‌های استاندارد، تایید قیمت‌گذاری ارزی و مدیریت پرسنل',
    defaultTab: 'dashboard',
    allowedTabs: [
      'dashboard',
      'reports',
      'store',
      'appointments',
      'crm',
      'products_hub',
      'product_detail',
      'finance_hub',
      'access_control',
    ],
    canViewProducts: true,
    canEditProducts: true,
    canManageCategories: true,
    canSyncBasalam: true,
    canOperatePos: true,
    canManageAppointments: true,
    canViewCrm: true,
    canManageCrm: true,
    canViewAccounting: true,
    canManageAccounting: true,
    canViewCurrencyRates: true,
    canManageCurrencyRates: true,
    canViewHistory: true,
    canViewReports: true,
    canManageAccess: true,
  },
  store_manager: {
    role: 'store_manager',
    label: 'مدیر فروشگاه',
    shortLabel: 'مدیر فروشگاه',
    description: 'مدیریت محصولات، موجودی انبار، تقویم نوبت‌ها، گزارش‌های فروش و انبار، صندوق فروش و CRM مشتریان',
    defaultTab: 'dashboard',
    allowedTabs: [
      'dashboard',
      'reports',
      'store',
      'appointments',
      'crm',
      'products_hub',
      'product_detail',
      'finance_hub',
    ],
    canViewProducts: true,
    canEditProducts: true,
    canManageCategories: true,
    canSyncBasalam: true,
    canOperatePos: true,
    canManageAppointments: true,
    canViewCrm: true,
    canManageCrm: true,
    canViewAccounting: false,
    canManageAccounting: false,
    canViewCurrencyRates: false,
    canManageCurrencyRates: false,
    canViewHistory: true,
    canViewReports: true,
    canManageAccess: false,
  },
  finance_manager: {
    role: 'finance_manager',
    label: 'مدیر مالی',
    shortLabel: 'مدیر مالی',
    description: 'مدیریت کامل حسابداری ۱۴۰۵، چک‌های صیادی، گزارش‌های استاندارد، تایید نرخ دلار/تتر و وصول مطالبات',
    defaultTab: 'dashboard',
    allowedTabs: [
      'dashboard',
      'reports',
      'finance_hub',
      'crm',
      'products_hub',
      'product_detail',
    ],
    canViewProducts: true,
    canEditProducts: false,
    canManageCategories: false,
    canSyncBasalam: false,
    canOperatePos: false,
    canManageAppointments: false,
    canViewCrm: true,
    canManageCrm: false,
    canViewAccounting: true,
    canManageAccounting: true,
    canViewCurrencyRates: true,
    canManageCurrencyRates: true,
    canViewHistory: true,
    canViewReports: true,
    canManageAccess: false,
  },
  sales_staff: {
    role: 'sales_staff',
    label: 'کارمند فروش',
    shortLabel: 'کارمند فروش',
    description: 'ثبت فروش و صدور فاکتور در صندوق کارمندان، مدیریت تقویم نوبت‌های گیاه و پیگیری مشتریان',
    defaultTab: 'store',
    allowedTabs: ['dashboard', 'store', 'appointments', 'crm', 'products_hub', 'product_detail'],
    canViewProducts: true,
    canEditProducts: false,
    canManageCategories: false,
    canSyncBasalam: false,
    canOperatePos: true,
    canManageAppointments: true,
    canViewCrm: true,
    canManageCrm: true,
    canViewAccounting: false,
    canManageAccounting: false,
    canViewCurrencyRates: false,
    canManageCurrencyRates: false,
    canViewHistory: false,
    canViewReports: false,
    canManageAccess: false,
  },
  accounting_staff: {
    role: 'accounting_staff',
    label: 'کارمند حسابداری',
    shortLabel: 'کارمند حسابداری',
    description: 'ثبت اسناد درآمد و هزینه، چک‌های صیادی، فاکتور خرید تامین‌کنندگان و مشاهده گزارش‌های مالی',
    defaultTab: 'finance_hub',
    allowedTabs: ['dashboard', 'reports', 'finance_hub', 'crm'],
    canViewProducts: false,
    canEditProducts: false,
    canManageCategories: false,
    canSyncBasalam: false,
    canOperatePos: false,
    canManageAppointments: false,
    canViewCrm: true,
    canManageCrm: false,
    canViewAccounting: true,
    canManageAccounting: true,
    canViewCurrencyRates: false,
    canManageCurrencyRates: false,
    canViewHistory: true,
    canViewReports: true,
    canManageAccess: false,
  },
  customer: {
    role: 'customer',
    label: 'مشتری فروشگاه',
    shortLabel: 'مشتری',
    description: 'مشاهده محصولات، دسته‌بندی رنگی، قیمت‌ها، نوبت‌دهی تعویض گلدان و صدور فاکتور الکترونیکی',
    defaultTab: 'store',
    allowedTabs: ['store', 'products_hub', 'product_detail'],
    canViewProducts: true,
    canEditProducts: false,
    canManageCategories: false,
    canSyncBasalam: false,
    canOperatePos: false,
    canManageAppointments: false,
    canViewCrm: false,
    canManageCrm: false,
    canViewAccounting: false,
    canManageAccounting: false,
    canViewCurrencyRates: false,
    canManageCurrencyRates: false,
    canViewHistory: false,
    canViewReports: false,
    canManageAccess: false,
  },
};

export const STAFF_ROLES: Exclude<UserRole, 'customer'>[] = [
  'general_manager',
  'store_manager',
  'finance_manager',
  'sales_staff',
  'accounting_staff',
];

export async function hashPin(pin: string, salt: string): Promise<string> {
  const cleanPin = toEnglishDigits(pin).trim();
  const input = `${salt}:${cleanPin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic digest if Web Crypto is unavailable in insecure context
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fb-${(h >>> 0).toString(16)}`;
}

export async function verifyStaffPin(pin: string, user: StaffUser): Promise<boolean> {
  const cleanPin = toEnglishDigits(pin).trim();
  if (!cleanPin) return false;
  if (!user.pinHash) {
    return cleanPin === '1234';
  }
  const candidate = await hashPin(cleanPin, user.pinSalt);
  return candidate === user.pinHash;
}

export async function createDefaultStaffUsers(): Promise<StaffUser[]> {
  const now = new Date().toISOString();
  const seeds: {
    id: string;
    fullName: string;
    username: string;
    role: Exclude<UserRole, 'customer'>;
    pinSalt: string;
  }[] = [
    {
      id: 'staff-gm',
      fullName: 'مدیر کل مجموعه خاک دانه',
      username: 'gm',
      role: 'general_manager',
      pinSalt: 'kd-salt-gm-01',
    },
    {
      id: 'staff-sm',
      fullName: 'مدیر فروشگاه و انبار',
      username: 'store_mgr',
      role: 'store_manager',
      pinSalt: 'kd-salt-sm-02',
    },
    {
      id: 'staff-fm',
      fullName: 'مدیر امور مالی',
      username: 'finance_mgr',
      role: 'finance_manager',
      pinSalt: 'kd-salt-fm-03',
    },
    {
      id: 'staff-sales',
      fullName: 'کارشناس فروش صندوق',
      username: 'sales_1',
      role: 'sales_staff',
      pinSalt: 'kd-salt-sl-04',
    },
    {
      id: 'staff-acc',
      fullName: 'حسابدار دفتر روزنامه',
      username: 'acc_1',
      role: 'accounting_staff',
      pinSalt: 'kd-salt-ac-05',
    },
  ];

  return Promise.all(
    seeds.map(async (s) => ({
      ...s,
      pinHash: await hashPin('1234', s.pinSalt),
      active: true,
      createdAt: now,
    })),
  );
}

export function normalizeIranianMobile(raw: string): string {
  const digits = toEnglishDigits(raw).replace(/[^\d+]/g, '');
  if (digits.startsWith('+989') && digits.length === 13) {
    return '0' + digits.slice(3);
  }
  if (digits.startsWith('989') && digits.length === 12) {
    return '0' + digits.slice(2);
  }
  if (digits.startsWith('9') && digits.length === 10) {
    return '0' + digits;
  }
  return digits;
}

export function isValidIranianMobile(raw: string): boolean {
  const normalized = normalizeIranianMobile(raw);
  return /^09\d{9}$/.test(normalized);
}
