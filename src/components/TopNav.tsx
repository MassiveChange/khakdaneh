import {
  Calculator,
  Calendar,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  Package,
  Plus,
  Printer,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Store,
  Users,
} from 'lucide-react';
import React from 'react';
import { ActiveTab, CurrencyDisplayUnit, UserRole } from '../types';
import { ROLE_PERMISSIONS } from '../utils/auth';
import { formatPersianNumber } from '../utils/formatters';

export interface ContextualHeaderAction {
  label: string;
  icon?: 'plus' | 'report' | 'refresh' | 'print' | 'store';
  onClick: () => void;
}

interface SidebarLayoutProps {
  activeTab: ActiveTab;
  role: UserRole;
  displayName: string;
  cartCount: number;
  awaitingCounterCount: number;
  pendingAppointmentsCount?: number;
  currencyUnit?: CurrencyDisplayUnit;
  onChangeCurrencyUnit?: (unit: CurrencyDisplayUnit) => void;
  breadcrumbTitle: string;
  contextualAction?: ContextualHeaderAction | null;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenStore: () => void;
  onOpenKiosk: () => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

const NAV_GROUPS: {
  title: string;
  items: { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    title: 'میز کار و گزارش',
    items: [
      { id: 'dashboard', label: 'میز کار و گزارش کلی', icon: LayoutDashboard },
      { id: 'reports', label: 'گزارش‌های استاندارد', icon: FileBarChart2 },
    ],
  },
  {
    title: 'فروش، نوبت‌دهی و مشتریان',
    items: [
      { id: 'store', label: 'فروشگاه و صندوق کارمندان', icon: ShoppingBag },
      { id: 'appointments', label: 'تقویم نوبت‌ها و معاینه', icon: Calendar },
      { id: 'crm', label: 'مشتریان و CRM', icon: Users },
    ],
  },
  {
    title: 'کالا و امور مالی',
    items: [
      { id: 'products_hub', label: 'محصولات، دسته‌بندی و باسلام', icon: Package },
      { id: 'finance_hub', label: 'حسابداری ۱۴۰۵، دلار و تاریخچه', icon: Calculator },
    ],
  },
  {
    title: 'مدیریت سیستم',
    items: [{ id: 'access_control', label: 'کاربران و سطوح دسترسی', icon: ShieldCheck }],
  },
];

function ActionIcon({ icon }: { icon?: ContextualHeaderAction['icon'] }) {
  switch (icon) {
    case 'report':
      return <FileBarChart2 className="h-4 w-4" />;
    case 'refresh':
      return <RefreshCw className="h-4 w-4" />;
    case 'print':
      return <Printer className="h-4 w-4" />;
    case 'store':
      return <ShoppingBag className="h-4 w-4" />;
    case 'plus':
    default:
      return <Plus className="h-4 w-4" />;
  }
}

export function TopNav({
  activeTab,
  role,
  displayName,
  cartCount,
  awaitingCounterCount,
  pendingAppointmentsCount = 0,
  currencyUnit = 'toman',
  onChangeCurrencyUnit,
  breadcrumbTitle,
  contextualAction,
  onSelectTab,
  onOpenStore,
  onOpenKiosk,
  onSignOut,
  children,
}: SidebarLayoutProps) {
  const perms = ROLE_PERMISSIONS[role];
  const allowedSet = new Set(perms.allowedTabs);

  const visibleGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((it) => allowedSet.has(it.id)),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="min-h-screen bg-[#F6F7F5] text-slate-900 lg:flex">
      {/* Deep Botanical Slate RTL Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 flex-col bg-[#111C17] text-slate-200 lg:flex">
        <div className="border-b border-white/10 px-5 py-4">
          <a
            href="#dashboard"
            onClick={(e) => {
              e.preventDefault();
              onSelectTab(perms.defaultTab);
            }}
            className="block whitespace-nowrap text-lg font-bold tracking-tight text-white"
          >
            شرکت خاک دانه
          </a>
          <div className="mt-1 text-[11px] text-emerald-300/90">
            {perms.label} · {displayName}
          </div>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          {visibleGroups.map((group) => (
            <div key={group.title}>
              <div className="mb-2 px-3 text-[11px] font-semibold text-slate-400">
                {group.title}
              </div>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    activeTab === item.id ||
                    (activeTab === 'product_detail' && item.id === 'products_hub');
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectTab(item.id)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-emerald-700 text-white'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 whitespace-nowrap">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {item.id === 'store' && (cartCount > 0 || awaitingCounterCount > 0) && (
                        <span className="tabular-nums text-[11px] font-bold text-emerald-300">
                          {formatPersianNumber(cartCount > 0 ? cartCount : awaitingCounterCount)}
                        </span>
                      )}
                      {item.id === 'appointments' && pendingAppointmentsCount > 0 && (
                        <span className="tabular-nums text-[11px] font-bold text-amber-300">
                          {formatPersianNumber(pendingAppointmentsCount)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="space-y-2 border-t border-white/10 p-3">
          <button
            type="button"
            onClick={onOpenKiosk}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-white/10"
          >
            <Store className="h-3.5 w-3.5 text-emerald-300" />
            <span>نمای کیوسک مشتریان</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>خروج / تغییر حساب کاربری</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Contextual Top Bar */}
        <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-6 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className="shrink-0 whitespace-nowrap text-base font-bold text-slate-900 lg:hidden">
                خاک دانه
              </span>
              <span className="truncate text-sm font-semibold text-slate-800">
                {breadcrumbTitle}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {onChangeCurrencyUnit && (
                <div className="hidden items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] sm:flex">
                  <button
                    type="button"
                    onClick={() => onChangeCurrencyUnit('toman')}
                    className={`cursor-pointer rounded-md px-2.5 py-1 font-medium ${
                      currencyUnit === 'toman'
                        ? 'bg-[#111C17] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    تومان
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeCurrencyUnit('rial')}
                    className={`cursor-pointer rounded-md px-2.5 py-1 font-medium ${
                      currencyUnit === 'rial'
                        ? 'bg-[#111C17] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    ریال
                  </button>
                </div>
              )}

              {perms.canOperatePos && cartCount > 0 && activeTab !== 'store' && (
                <button
                  type="button"
                  onClick={onOpenStore}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-700 bg-white px-3 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-50"
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  <span>سبد فروش ({formatPersianNumber(cartCount)})</span>
                </button>
              )}

              {contextualAction ? (
                <button
                  type="button"
                  onClick={contextualAction.onClick}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-800"
                >
                  <ActionIcon icon={contextualAction.icon} />
                  <span>{contextualAction.label}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 lg:hidden"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>خروج</span>
                </button>
              )}
            </div>
          </div>

          {/* Mobile horizontal nav */}
          <div className="flex items-center gap-2 overflow-x-auto border-t border-slate-100 px-4 py-2 lg:hidden">
            {visibleGroups
              .flatMap((g) => g.items)
              .map((item) => {
                const isActive =
                  activeTab === item.id ||
                  (activeTab === 'product_detail' && item.id === 'products_hub');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium ${
                      isActive
                        ? 'bg-emerald-700 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            <button
              type="button"
              onClick={onOpenKiosk}
              className="shrink-0 whitespace-nowrap rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              کیوسک مشتریان
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="shrink-0 whitespace-nowrap rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-red-700"
            >
              تغییر حساب
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
