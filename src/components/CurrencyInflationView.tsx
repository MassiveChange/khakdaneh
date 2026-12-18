import { AlertTriangle, Check, RefreshCw, ShieldAlert, TrendingDown } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import {
  CurrencyDisplayUnit,
  ExchangeRateSnapshot,
  Product,
  ProductCategory,
} from '../types';
import { roundToCleanPriceRials } from '../utils/catalogBuilder';
import {
  formatJalaliDateTime,
  formatPersianNumber,
  formatPriceDisplay,
  formatUsdDisplay,
  formatUsdtDisplay,
  toEnglishDigits,
} from '../utils/formatters';

interface CurrencyInflationViewProps {
  products: Product[];
  categories: ProductCategory[];
  usdHistory: ExchangeRateSnapshot[];
  currencyUnit: CurrencyDisplayUnit;
  currentUsdRials: number;
  currentUsdtRials: number;
  baseline24AzarUsdRials: number;
  baseline24AzarUsdtRials: number;
  activeRateBasis: 'usd' | 'usdt';
  annualUsdInflationPct: number;
  usdInflationHorizon: 'prorated' | 'quarterly' | 'semiannual' | 'annual';
  usdInflationAutoSync?: boolean;
  usdInflationSource?: string;
  usdInflationLastSyncedAt?: string;
  usdInflationWorldBankNote?: string;
  onChangeRateBasis: (basis: 'usd' | 'usdt') => void;
  onChangeUsdInflationSettings: (
    annualPct: number,
    horizon: 'prorated' | 'quarterly' | 'semiannual' | 'annual',
    isManualOverride?: boolean,
  ) => void;
  onRefreshUsdInflation: () => Promise<{
    annualUsdInflationPct: number;
    referenceYear: number;
    sourceNameFa: string;
    fetchedAt: string;
    imf?: { year: number; pct: number } | null;
    worldBank?: { year: number; pct: number } | null;
  }>;
  onUpdate24AzarBaseline: (usdRials: number, usdtRials: number) => void;
  onRefreshLiveRates: () => Promise<{
    usdRials: number;
    usdtRials: number;
    usdSource: string;
    usdtSource: string;
    fetchedAt: string;
    history: ExchangeRateSnapshot[];
  }>;
  onSetManualRates: (usdRials: number, usdtRials: number, note: string) => void;
  onApproveInflationProposal: (payload: {
    basis: 'usd' | 'usdt';
    targetRateRials: number;
    includeGlobalUsdInflation: boolean;
    appliedGlobalUsdPct: number;
    updates: { productId: string; newPriceRials: number }[];
  }) => void;
  refreshSignal?: number;
}

const HORIZON_LABELS: Record<'prorated' | 'quarterly' | 'semiannual' | 'annual', string> = {
  prorated: 'روزشمار دقیق از ۲۴ آذر',
  quarterly: 'فصلی (۳ ماهه)',
  semiannual: '۶ ماهه',
  annual: 'سالانه کامل (۱۲ ماهه)',
};

export function CurrencyInflationView({
  products,
  categories,
  usdHistory,
  currencyUnit,
  currentUsdRials,
  currentUsdtRials,
  baseline24AzarUsdRials,
  baseline24AzarUsdtRials,
  activeRateBasis,
  annualUsdInflationPct,
  usdInflationHorizon,
  usdInflationAutoSync = true,
  usdInflationSource,
  usdInflationLastSyncedAt,
  usdInflationWorldBankNote,
  onChangeRateBasis,
  onChangeUsdInflationSettings,
  onRefreshUsdInflation,
  onUpdate24AzarBaseline,
  onRefreshLiveRates,
  onSetManualRates,
  onApproveInflationProposal,
  refreshSignal = 0,
}: CurrencyInflationViewProps) {
  const [loading, setLoading] = useState(false);
  const [loadingUsdInf, setLoadingUsdInf] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [manualUsdInput, setManualUsdInput] = useState('');
  const [manualUsdtInput, setManualUsdtInput] = useState('');
  const [editingBaseline, setEditingBaseline] = useState(false);
  const [baseUsdInput, setBaseUsdInput] = useState('');
  const [baseUsdtInput, setBaseUsdtInput] = useState('');
  const [annualUsdInfInput, setAnnualUsdInfInput] = useState(String(annualUsdInflationPct));
  const [roundPrices, setRoundPrices] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [proposalMode, setProposalMode] = useState<'dual_shield' | 'fx_only'>('dual_shield');
  const [lossScope, setLossScope] = useState<'inventory' | 'catalog_unit'>('inventory');
  const [hoveredChartIdx, setHoveredChartIdx] = useState<number | null>(null);
  const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set());
  const [dismissedProposal, setDismissedProposal] = useState(false);

  useEffect(() => {
    setAnnualUsdInfInput(String(annualUsdInflationPct));
  }, [annualUsdInflationPct]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  // Strict 24 Azar 1405 anchor for both USD & Tether
  const targetRateRials =
    activeRateBasis === 'usd' ? currentUsdRials : currentUsdtRials;
  const baseline24AzarRateRials =
    activeRateBasis === 'usd' ? baseline24AzarUsdRials : baseline24AzarUsdtRials;

  const rateRatioFrom24Azar =
    baseline24AzarRateRials > 0 ? targetRateRials / baseline24AzarRateRials : 1;
  const rateChangeFrom24AzarPercent = (rateRatioFrom24Azar - 1) * 100;

  // Global USD purchasing power erosion (US CPI / USD inflation)
  const elapsedDaysFrom24Azar = useMemo(() => {
    const baseMs = new Date('2026-12-15T00:00:00Z').getTime();
    const diff = Math.round((Date.now() - baseMs) / 86400000);
    return Math.max(1, diff);
  }, []);

  const proratedUsdInflationPct = useMemo(() => {
    const r = Math.max(0, annualUsdInflationPct) / 100;
    return (Math.pow(1 + r, elapsedDaysFrom24Azar / 365) - 1) * 100;
  }, [annualUsdInflationPct, elapsedDaysFrom24Azar]);

  const appliedUsdInflationPct = useMemo(() => {
    const r = Math.max(0, annualUsdInflationPct) / 100;
    switch (usdInflationHorizon) {
      case 'prorated':
        return proratedUsdInflationPct;
      case 'quarterly':
        return (Math.pow(1 + r, 0.25) - 1) * 100;
      case 'semiannual':
        return (Math.pow(1 + r, 0.5) - 1) * 100;
      case 'annual':
      default:
        return Math.max(0, annualUsdInflationPct);
    }
  }, [annualUsdInflationPct, usdInflationHorizon, proratedUsdInflationPct]);

  const dualMultiplier = rateRatioFrom24Azar * (1 + appliedUsdInflationPct / 100);
  const dualTotalGrowthPercent = (dualMultiplier - 1) * 100;

  // USD Loss Analysis Data (Historical + Stress Test Scenarios if prices are NOT updated)
  const lossAnalysis = useMemo(() => {
    let base24AzarTotalRials = 0;
    let currentPricesTotalRials = 0;

    for (const p of products) {
      const anchorPrice = p.base24AzarPriceRials > 0 ? p.base24AzarPriceRials : p.priceRials;
      if (anchorPrice <= 0 && p.priceRials <= 0) continue;
      const weight = lossScope === 'inventory' ? Math.max(0, p.stock) : 1;
      if (weight <= 0) continue;
      base24AzarTotalRials += anchorPrice * weight;
      currentPricesTotalRials += Math.max(0, p.priceRials) * weight;
    }

    const base24AzarUsd =
      baseline24AzarRateRials > 0 ? base24AzarTotalRials / baseline24AzarRateRials : 0;
    const realTargetUsdWithUsdInflation =
      base24AzarUsd * (1 + appliedUsdInflationPct / 100);
    const currentUsdIfNotUpdated =
      targetRateRials > 0 ? currentPricesTotalRials / targetRateRials : 0;

    const fxLossUsdNow = Math.max(0, base24AzarUsd - currentUsdIfNotUpdated);
    const totalPurchasingLossUsdNow = Math.max(
      0,
      realTargetUsdWithUsdInflation - currentUsdIfNotUpdated,
    );
    const totalLossPercent =
      realTargetUsdWithUsdInflation > 0
        ? (totalPurchasingLossUsdNow / realTargetUsdWithUsdInflation) * 100
        : 0;

    const sortedHistory = [...usdHistory]
      .sort((a, b) => a.dateJalali.localeCompare(b.dateJalali))
      .filter((s) => s.dateJalali >= '1405/09/24');

    const basePoints = (sortedHistory.length > 0 ? sortedHistory : usdHistory).map((s) => {
      const rate = activeRateBasis === 'usd' ? s.usdRials : s.usdtRials;
      const currentUsd = rate > 0 ? currentPricesTotalRials / rate : 0;
      const frozen24Usd = rate > 0 ? base24AzarTotalRials / rate : 0;
      const lossUsd = realTargetUsdWithUsdInflation - currentUsd;
      return {
        id: s.id,
        label: s.dateJalali,
        isProjection: false,
        rateRials: rate,
        targetRealUsd: realTargetUsdWithUsdInflation,
        baseNominalUsd: base24AzarUsd,
        currentUsd,
        frozen24Usd,
        lossUsd,
        lossRialsEquivalent: lossUsd * rate,
      };
    });

    const shockSteps = [
      { pct: 10, label: 'سناریو +۱۰٪ ارز' },
      { pct: 25, label: 'سناریو +۲۵٪ ارز' },
      { pct: 50, label: 'سناریو +۵۰٪ ارز' },
    ];

    const projectionPoints = shockSteps.map((st) => {
      const rate = Math.round(targetRateRials * (1 + st.pct / 100));
      const currentUsd = rate > 0 ? currentPricesTotalRials / rate : 0;
      const frozen24Usd = rate > 0 ? base24AzarTotalRials / rate : 0;
      const lossUsd = realTargetUsdWithUsdInflation - currentUsd;
      return {
        id: `proj-${st.pct}`,
        label: st.label,
        isProjection: true,
        rateRials: rate,
        targetRealUsd: realTargetUsdWithUsdInflation,
        baseNominalUsd: base24AzarUsd,
        currentUsd,
        frozen24Usd,
        lossUsd,
        lossRialsEquivalent: lossUsd * rate,
      };
    });

    const points = [...basePoints, ...projectionPoints];

    return {
      base24AzarTotalRials,
      currentPricesTotalRials,
      base24AzarUsd,
      realTargetUsdWithUsdInflation,
      currentUsdIfNotUpdated,
      fxLossUsdNow,
      totalPurchasingLossUsdNow,
      totalLossPercent,
      points,
      projection25LossUsd: projectionPoints[1]?.lossUsd || 0,
    };
  }, [
    products,
    lossScope,
    baseline24AzarRateRials,
    targetRateRials,
    appliedUsdInflationPct,
    usdHistory,
    activeRateBasis,
  ]);

  // SVG Chart Geometry for USD Loss Analysis
  const lossChartGeom = useMemo(() => {
    const width = 860;
    const height = 270;
    const padLeft = 64;
    const padRight = 28;
    const padTop = 26;
    const padBottom = 42;
    const pts = lossAnalysis.points;

    if (pts.length === 0) {
      return {
        width,
        height,
        padLeft,
        padRight,
        padTop,
        padBottom,
        targetPath: '',
        currentPath: '',
        areaPath: '',
        nodes: [],
        yTicks: [],
        splitX: null as number | null,
      };
    }

    const allVals = pts.flatMap((p) => [p.targetRealUsd, p.currentUsd, p.baseNominalUsd]);
    const minVal = Math.max(0, Math.min(...allVals) * 0.92);
    const maxVal = Math.max(...allVals, 1) * 1.05;
    const span = Math.max(1, maxVal - minVal);
    const innerW = width - padLeft - padRight;
    const innerH = height - padTop - padBottom;

    const nodes = pts.map((pt, idx) => {
      const x = pts.length === 1 ? padLeft + innerW / 2 : padLeft + (idx / (pts.length - 1)) * innerW;
      const yTarget = padTop + innerH - ((pt.targetRealUsd - minVal) / span) * innerH;
      const yCurrent = padTop + innerH - ((pt.currentUsd - minVal) / span) * innerH;
      const yNominal = padTop + innerH - ((pt.baseNominalUsd - minVal) / span) * innerH;
      return { x, yTarget, yCurrent, yNominal, pt };
    });

    const targetPath = nodes
      .map((n, i) => `${i === 0 ? 'M' : 'L'} ${n.x.toFixed(1)} ${n.yTarget.toFixed(1)}`)
      .join(' ');
    const currentPath = nodes
      .map((n, i) => `${i === 0 ? 'M' : 'L'} ${n.x.toFixed(1)} ${n.yCurrent.toFixed(1)}`)
      .join(' ');

    const forwardNodes = [...nodes].reverse();
    const areaPath =
      nodes.length > 1
        ? [
            ...nodes.map((n, i) => `${i === 0 ? 'M' : 'L'} ${n.x.toFixed(1)} ${n.yTarget.toFixed(1)}`),
            ...forwardNodes.map((n) => `L ${n.x.toFixed(1)} ${n.yCurrent.toFixed(1)}`),
            'Z',
          ].join(' ')
        : '';

    const firstProjIdx = nodes.findIndex((n) => n.pt.isProjection);
    const splitX =
      firstProjIdx > 0
        ? (nodes[firstProjIdx - 1].x + nodes[firstProjIdx].x) / 2
        : null;

    const yTicks = [0, 0.33, 0.66, 1].map((t) => {
      const val = minVal + span * (1 - t);
      const y = padTop + innerH * t;
      return { y, val };
    });

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      targetPath,
      currentPath,
      areaPath,
      nodes,
      yTicks,
      splitX,
    };
  }, [lossAnalysis.points]);

  // Proposal rows: compute BOTH FX-only price AND Dual-Shield (FX + Global USD inflation) price
  const proposalRows = useMemo(() => {
    return products
      .filter((p) => {
        if (!p.currencyIndexed) return false;
        const anchorPrice = p.base24AzarPriceRials > 0 ? p.base24AzarPriceRials : p.priceRials;
        if (anchorPrice <= 0) return false;
        if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
        return true;
      })
      .map((p) => {
        const anchorPrice = p.base24AzarPriceRials > 0 ? p.base24AzarPriceRials : p.priceRials;
        const fxAt24Azar =
          baseline24AzarRateRials > 0 ? anchorPrice / baseline24AzarRateRials : 0;

        const rawFxOnly = fxAt24Azar * targetRateRials;
        const fxOnlyPriceRials = roundPrices
          ? roundToCleanPriceRials(rawFxOnly)
          : Math.round(rawFxOnly);

        const rawDual = fxAt24Azar * targetRateRials * (1 + appliedUsdInflationPct / 100);
        const dualShieldPriceRials = roundPrices
          ? roundToCleanPriceRials(rawDual)
          : Math.round(rawDual);

        const proposedPriceRials =
          proposalMode === 'dual_shield' ? dualShieldPriceRials : fxOnlyPriceRials;

        const diffFromCurrentRials = proposedPriceRials - p.priceRials;
        const diffFrom24AzarPercent =
          anchorPrice > 0 ? ((proposedPriceRials - anchorPrice) / anchorPrice) * 100 : 0;
        const proposedUsdEq = targetRateRials > 0 ? proposedPriceRials / targetRateRials : 0;

        return {
          product: p,
          anchor24AzarPriceRials: anchorPrice,
          fxAt24Azar,
          fxOnlyPriceRials,
          dualShieldPriceRials,
          proposedPriceRials,
          proposedUsdEq,
          diffFromCurrentRials,
          diffFrom24AzarPercent,
        };
      })
      .filter((row) => Math.abs(row.diffFromCurrentRials) > 0);
  }, [
    products,
    categoryFilter,
    baseline24AzarRateRials,
    targetRateRials,
    appliedUsdInflationPct,
    roundPrices,
    proposalMode,
  ]);

  const selectedRows = useMemo(
    () => proposalRows.filter((r) => !excludedIds.has(r.product.id)),
    [proposalRows, excludedIds],
  );

  const handleRefresh = async () => {
    setLoading(true);
    setError('');
    setStatusMessage('');
    setDismissedProposal(false);
    try {
      const [fxResult, infResult] = await Promise.allSettled([
        onRefreshLiveRates(),
        onRefreshUsdInflation(),
      ]);
      if (fxResult.status === 'rejected') {
        throw fxResult.reason;
      }
      const res = fxResult.value;
      const infNote =
        infResult.status === 'fulfilled'
          ? ` | تورم سالانه دلار: ${infResult.value.annualUsdInflationPct.toFixed(2)}٪ (${infResult.value.sourceNameFa})`
          : '';
      setStatusMessage(
        `نرخ لحظه‌ای دریافت شد (${formatJalaliDateTime(res.fetchedAt)}) — منابع: ${res.usdSource} / ${res.usdtSource}${infNote}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت نرخ ارز لحظه‌ای');
    } finally {
      setLoading(false);
    }
  };

  const handleQueryUsdInflation = async () => {
    setLoadingUsdInf(true);
    setError('');
    setDismissedProposal(false);
    try {
      const res = await onRefreshUsdInflation();
      setAnnualUsdInfInput(String(res.annualUsdInflationPct));
      setStatusMessage(
        `نرخ تورم سالانه دلار از مرجع معتبر (${res.sourceNameFa}) استعلام و روی ${res.annualUsdInflationPct.toFixed(2)}٪ تنظیم شد.`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'خطا در استعلام خودکار نرخ تورم جهانی دلار از مراجع بین‌المللی',
      );
    } finally {
      setLoadingUsdInf(false);
    }
  };

  useEffect(() => {
    if (refreshSignal > 0) {
      void handleRefresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshSignal]);

  const handleApplyManual = (e: React.FormEvent) => {
    e.preventDefault();
    const usdRaw = Number(toEnglishDigits(manualUsdInput).replace(/[,،\s]/g, ''));
    const usdtRaw = Number(toEnglishDigits(manualUsdtInput).replace(/[,،\s]/g, ''));
    const usdRials =
      usdRaw > 0 ? (currencyUnit === 'toman' ? usdRaw * 10 : usdRaw) : currentUsdRials;
    const usdtRials =
      usdtRaw > 0 ? (currencyUnit === 'toman' ? usdtRaw * 10 : usdtRaw) : currentUsdtRials;
    onSetManualRates(usdRials, usdtRials, 'ثبت دستی نرخ ارز برای بررسی پیشنهاد تعدیل');
    setDismissedProposal(false);
    setManualUsdInput('');
    setManualUsdtInput('');
    setStatusMessage('نرخ لحظه‌ای جدید ثبت شد. نمودار زیان دلاری و پیشنهاد سپر دوگانه بروزرسانی شدند.');
  };

  const openBaselineEdit = () => {
    setBaseUsdInput(
      String(
        currencyUnit === 'toman'
          ? Math.round(baseline24AzarUsdRials / 10)
          : baseline24AzarUsdRials,
      ),
    );
    setBaseUsdtInput(
      String(
        currencyUnit === 'toman'
          ? Math.round(baseline24AzarUsdtRials / 10)
          : baseline24AzarUsdtRials,
      ),
    );
    setEditingBaseline(true);
  };

  const handleSaveBaseline = (e: React.FormEvent) => {
    e.preventDefault();
    const uRaw = Number(toEnglishDigits(baseUsdInput).replace(/[,،\s]/g, ''));
    const tRaw = Number(toEnglishDigits(baseUsdtInput).replace(/[,،\s]/g, ''));
    const nextUsd =
      uRaw > 0 ? (currencyUnit === 'toman' ? uRaw * 10 : uRaw) : baseline24AzarUsdRials;
    const nextUsdt =
      tRaw > 0 ? (currencyUnit === 'toman' ? tRaw * 10 : tRaw) : baseline24AzarUsdtRials;
    onUpdate24AzarBaseline(nextUsd, nextUsdt);
    setEditingBaseline(false);
    setDismissedProposal(false);
    setStatusMessage('نرخ مبنای ۲۴ آذر ۱۴۰۵ بروزرسانی شد و محاسبات ارزی کالاها بر همان اساس تنظیم گردید.');
  };

  const handleApplyGlobalUsdInflation = (
    pctOverride?: number,
    horizonOverride?: 'prorated' | 'quarterly' | 'semiannual' | 'annual',
  ) => {
    const isPctChange = pctOverride !== undefined || toEnglishDigits(annualUsdInfInput).trim() !== String(annualUsdInflationPct);
    const parsed =
      pctOverride !== undefined
        ? pctOverride
        : Number(toEnglishDigits(annualUsdInfInput).replace(/[,،\s]/g, ''));
    const safePct = Number.isFinite(parsed)
      ? Math.max(0, Math.min(30, parsed))
      : annualUsdInflationPct;
    const nextHorizon = horizonOverride || usdInflationHorizon;
    setAnnualUsdInfInput(String(safePct));
    onChangeUsdInflationSettings(safePct, nextHorizon, isPctChange && horizonOverride === undefined);
    setDismissedProposal(false);
  };

  const handleApprove = () => {
    if (selectedRows.length === 0) return;
    onApproveInflationProposal({
      basis: activeRateBasis,
      targetRateRials,
      includeGlobalUsdInflation: proposalMode === 'dual_shield',
      appliedGlobalUsdPct: proposalMode === 'dual_shield' ? appliedUsdInflationPct : 0,
      updates: selectedRows.map((r) => ({
        productId: r.product.id,
        newPriceRials: r.proposedPriceRials,
      })),
    });
    setStatusMessage(
      proposalMode === 'dual_shield'
        ? `پیشنهاد سپر دوگانه (تورم ریال + ${appliedUsdInflationPct.toFixed(2)}٪ تورم جهانی دلار) روی ${formatPersianNumber(selectedRows.length)} کالا اعمال و در تاریخچه ثبت شد.`
        : `پیشنهاد هم‌ترازی با نرخ ${activeRateBasis === 'usd' ? 'دلار' : 'تتر'} روی ${formatPersianNumber(selectedRows.length)} کالا با تایید شما اعمال شد.`,
    );
    setExcludedIds(new Set());
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            سپر دوگانه تورم (ریال + تورم جهانی دلار) و تحلیل زیان ارزی
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            تمام قیمت‌های ۲۴ آذر ۱۴۰۵ بر مبنای ریال ثبت شده و با نمای پیش‌فرض{' '}
            {currencyUnit === 'toman' ? 'تومان' : 'ریال'} نمایش داده می‌شوند؛ پیشنهاد تعدیل هم‌زمان افت ریال و کاهش قدرت خرید جهانی دلار را پوشش می‌دهد.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openBaselineEdit}
            className="cursor-pointer whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            تنظیم نرخ مبنای ۲۴ آذر
          </button>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="inline-flex cursor-pointer items-center gap-2 self-start whitespace-nowrap rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'در حال دریافت نرخ لحظه‌ای...' : 'دریافت نرخ لحظه‌ای دلار و تتر'}</span>
          </button>
        </div>
      </div>

      {editingBaseline && (
        <form
          onSubmit={handleSaveBaseline}
          className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4"
        >
          <div className="mb-3 text-xs font-bold text-slate-900">
            ویرایش نرخ دلار و تتر در روز ۲۴ آذر ۱۴۰۵ ({currencyUnit === 'toman' ? 'تومان' : 'ریال'})
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-slate-600">دلار ۲۴ آذر ۱۴۰۵</label>
              <input
                type="text"
                dir="ltr"
                value={baseUsdInput}
                onChange={(e) => setBaseUsdInput(e.target.value)}
                className="tabular-nums w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-left text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600">تتر ۲۴ آذر ۱۴۰۵</label>
              <input
                type="text"
                dir="ltr"
                value={baseUsdtInput}
                onChange={(e) => setBaseUsdtInput(e.target.value)}
                className="tabular-nums w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-left text-xs text-slate-900"
              />
            </div>
            <div className="flex items-end gap-2">
              <button
                type="submit"
                className="cursor-pointer rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
              >
                ذخیره مبنای ۲۴ آذر
              </button>
              <button
                type="button"
                onClick={() => setEditingBaseline(false)}
                className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
              >
                انصراف
              </button>
            </div>
          </div>
        </form>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {statusMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <Check className="h-4 w-4 shrink-0 text-emerald-700" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Rate Comparison, Basis Switcher & Global USD Inflation Calculator */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div
          className={`rounded-xl border bg-white p-5 ${
            activeRateBasis === 'usd' ? 'border-emerald-600' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">نرخ دلار آزاد (USD)</span>
            <button
              type="button"
              onClick={() => onChangeRateBasis('usd')}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium ${
                activeRateBasis === 'usd'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {activeRateBasis === 'usd' ? 'مبنای فعال پیشنهاد' : 'انتخاب به عنوان مبنا'}
            </button>
          </div>
          <div className="tabular-nums mt-3 text-2xl font-bold text-slate-900">
            {formatPriceDisplay(currentUsdRials, currencyUnit)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span>مبنای ۲۴ آذر ۱۴۰۵:</span>
            <span className="tabular-nums font-medium text-slate-700">
              {formatPriceDisplay(baseline24AzarUsdRials, currencyUnit)}
            </span>
          </div>
          <form onSubmit={handleApplyManual} className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
            <input
              type="text"
              dir="ltr"
              value={manualUsdInput}
              onChange={(e) => setManualUsdInput(e.target.value)}
              placeholder={`تست دلار (${currencyUnit === 'toman' ? 'تومان' : 'ریال'})`}
              className="tabular-nums w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-left text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
            >
              اعمال تست
            </button>
          </form>
        </div>

        <div
          className={`rounded-xl border bg-white p-5 ${
            activeRateBasis === 'usdt' ? 'border-emerald-600' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">نرخ لحظه‌ای تتر (USDT)</span>
            <button
              type="button"
              onClick={() => onChangeRateBasis('usdt')}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium ${
                activeRateBasis === 'usdt'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {activeRateBasis === 'usdt' ? 'مبنای فعال پیشنهاد' : 'انتخاب به عنوان مبنا'}
            </button>
          </div>
          <div className="tabular-nums mt-3 text-2xl font-bold text-slate-900">
            {formatPriceDisplay(currentUsdtRials, currencyUnit)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span>مبنای ۲۴ آذر ۱۴۰۵:</span>
            <span className="tabular-nums font-medium text-slate-700">
              {formatPriceDisplay(baseline24AzarUsdtRials, currencyUnit)}
            </span>
          </div>
          <form onSubmit={handleApplyManual} className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
            <input
              type="text"
              dir="ltr"
              value={manualUsdtInput}
              onChange={(e) => setManualUsdtInput(e.target.value)}
              placeholder={`تست تتر (${currencyUnit === 'toman' ? 'تومان' : 'ریال'})`}
              className="tabular-nums w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-left text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
            >
              اعمال تست
            </button>
          </form>
        </div>

        {/* Global USD Inflation Calculator Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800">
              محاسبه تورم جهانی دلار (افت ارزش دلار)
            </span>
            <button
              type="button"
              onClick={handleQueryUsdInflation}
              disabled={loadingUsdInf}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-emerald-700 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
            >
              <RefreshCw className={`h-3 w-3 ${loadingUsdInf ? 'animate-spin' : ''}`} />
              <span>{loadingUsdInf ? 'در حال استعلام...' : 'استعلام آنلاین IMF / بانک جهانی'}</span>
            </button>
          </div>

          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span>
              {usdInflationAutoSync ? 'استعلام خودکار فعال' : 'مقدار دستی'} —{' '}
              <span className="font-medium text-slate-700">
                {usdInflationSource || 'صندوق بین‌المللی پول (IMF)'}
              </span>
            </span>
            <span dir="ltr" className="tabular-nums text-xs font-bold text-amber-700">
              +{appliedUsdInflationPct.toFixed(2)}%
            </span>
          </div>

          {(usdInflationLastSyncedAt || usdInflationWorldBankNote) && (
            <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-500">
              {usdInflationWorldBankNote && <span>{usdInflationWorldBankNote}</span>}
              {usdInflationLastSyncedAt && (
                <span>بروزرسانی: {formatJalaliDateTime(usdInflationLastSyncedAt)}</span>
              )}
            </div>
          )}

          <div className="mt-3 grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] text-slate-500">
                تورم سالانه دلار (٪)
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  dir="ltr"
                  value={annualUsdInfInput}
                  onChange={(e) => setAnnualUsdInfInput(e.target.value)}
                  onBlur={() => handleApplyGlobalUsdInflation()}
                  className="tabular-nums w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-left text-xs font-semibold text-slate-900"
                />
                <button
                  type="button"
                  onClick={() => handleApplyGlobalUsdInflation()}
                  className="shrink-0 cursor-pointer rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-white"
                >
                  ثبت
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-slate-500">بازه پوشش تورم دلار</label>
              <select
                value={usdInflationHorizon}
                onChange={(e) =>
                  handleApplyGlobalUsdInflation(
                    undefined,
                    e.target.value as 'prorated' | 'quarterly' | 'semiannual' | 'annual',
                  )
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800"
              >
                {(Object.keys(HORIZON_LABELS) as Array<'prorated' | 'quarterly' | 'semiannual' | 'annual'>).map(
                  (key) => (
                    <option key={key} value={key}>
                      {HORIZON_LABELS[key]}
                    </option>
                  ),
                )}
              </select>
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {[2.5, 3.6, 5, 7].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleApplyGlobalUsdInflation(preset)}
                className={`cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                  Math.abs(annualUsdInflationPct - preset) < 0.05
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {formatPersianNumber(preset, 1)}٪ سالانه
              </button>
            ))}
          </div>

          <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
            <div className="flex items-center justify-between">
              <span>روزشمار واقعی از ۲۴ آذر ({formatPersianNumber(elapsedDaysFrom24Azar)} روز):</span>
              <span dir="ltr" className="tabular-nums font-semibold text-slate-800">
                +{proratedUsdInflationPct.toFixed(3)}%
              </span>
            </div>
            <div className="flex items-center justify-between font-bold text-emerald-800">
              <span>رشد مرکب سپر دوگانه (ریال + دلار):</span>
              <span dir="ltr" className="tabular-nums">
                {dualTotalGrowthPercent >= 0 ? '+' : ''}
                {dualTotalGrowthPercent.toFixed(2)}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* USD LOSS ANALYSIS CHART SECTION */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-3">
            <TrendingDown className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                نمودار تحلیل زیان دلاری در صورت عدم بروزرسانی قیمت‌ها
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                مقایسه قدرت خرید واقعی هدف (با احتساب تورم ریال و تورم جهانی دلار) در برابر ارزش دلاری واقعی در صورت ثابت ماندن قیمت‌های فعلی
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs">
            <button
              type="button"
              onClick={() => setLossScope('inventory')}
              className={`cursor-pointer rounded-md px-3 py-1.5 font-medium ${
                lossScope === 'inventory'
                  ? 'bg-[#111C17] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              کل ارزش موجودی انبار
            </button>
            <button
              type="button"
              onClick={() => setLossScope('catalog_unit')}
              className={`cursor-pointer rounded-md px-3 py-1.5 font-medium ${
                lossScope === 'catalog_unit'
                  ? 'bg-[#111C17] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              سبد ۱ واحدی همه کالاها
            </button>
          </div>
        </div>

        {/* 3 Loss KPI Cards */}
        <div className="my-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <div className="text-xs text-slate-500">ارزش هدف واقعی (مبنای ۲۴ آذر + تورم دلار)</div>
            <div dir="ltr" className="tabular-nums mt-1 text-right text-lg font-bold text-emerald-800">
              {formatUsdDisplay(lossAnalysis.realTargetUsdWithUsdInflation)}
            </div>
            <div className="tabular-nums mt-0.5 text-[11px] text-slate-500">
              پایه ۲۴ آذر بدون تورم دلار: {formatUsdDisplay(lossAnalysis.base24AzarUsd)}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <div className="text-xs text-slate-500">ارزش دلاری فعلی اگر قیمت بروز نشود</div>
            <div dir="ltr" className="tabular-nums mt-1 text-right text-lg font-bold text-slate-900">
              {formatUsdDisplay(lossAnalysis.currentUsdIfNotUpdated)}
            </div>
            <div className="tabular-nums mt-0.5 text-[11px] text-slate-500">
              جمع ریالی/تومانی فعلی: {formatPriceDisplay(lossAnalysis.currentPricesTotalRials, currencyUnit)}
            </div>
          </div>

          <div className="rounded-lg border border-red-200 bg-red-50/60 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-red-800">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>ضرر دلاری خالص در وضعیت فعلی</span>
            </div>
            <div dir="ltr" className="tabular-nums mt-1 text-right text-lg font-bold text-red-700">
              {lossAnalysis.totalPurchasingLossUsdNow > 0
                ? `-${formatUsdDisplay(lossAnalysis.totalPurchasingLossUsdNow)}`
                : '$0.00'}
            </div>
            <div className="tabular-nums mt-0.5 text-[11px] text-red-700">
              در سناریو +۲۵٪ ارز:{' '}
              <span dir="ltr" className="font-bold">
                -{formatUsdDisplay(Math.max(0, lossAnalysis.projection25LossUsd))}
              </span>{' '}
              ({formatPersianNumber(lossAnalysis.totalLossPercent, 2)}٪ افت قدرت خرید)
            </div>
          </div>
        </div>

        {/* Interactive SVG Chart */}
        <div className="overflow-x-auto">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-1.5 text-slate-700">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-700" />
                <span>قدرت خرید هدف دلاری (با سپر تورم جهانی دلار)</span>
              </span>
              <span className="flex items-center gap-1.5 text-slate-700">
                <span className="h-2.5 w-2.5 rounded-xs bg-red-600" />
                <span>ارزش دلاری واقعی در صورت عدم بروزرسانی قیمت</span>
              </span>
              <span className="flex items-center gap-1.5 text-slate-700">
                <span className="h-2.5 w-2.5 rounded-xs bg-red-200 border border-red-300" />
                <span>ناحیه ضرر دلاری انباشته</span>
              </span>
            </div>
            <span className="text-[11px] text-slate-500">
              برای مشاهده رقم دقیق ضرر دلاری روی هر نقطه اشاره کنید
            </span>
          </div>

          <svg
            viewBox={`0 0 ${lossChartGeom.width} ${lossChartGeom.height}`}
            className="h-64 w-full min-w-[640px]"
          >
            {/* Horizontal grid & Y labels */}
            {lossChartGeom.yTicks.map((tick, i) => (
              <g key={i}>
                <line
                  x1={lossChartGeom.padLeft}
                  x2={lossChartGeom.width - lossChartGeom.padRight}
                  y1={tick.y}
                  y2={tick.y}
                  stroke="#E2E8F0"
                  strokeDasharray="3 3"
                />
                <text
                  x={lossChartGeom.padLeft - 8}
                  y={tick.y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="#64748B"
                >
                  ${Math.round(tick.val).toLocaleString('en-US')}
                </text>
              </g>
            ))}

            {/* Divider between recorded history & shock projections */}
            {lossChartGeom.splitX !== null && (
              <g>
                <line
                  x1={lossChartGeom.splitX}
                  x2={lossChartGeom.splitX}
                  y1={lossChartGeom.padTop}
                  y2={lossChartGeom.height - lossChartGeom.padBottom}
                  stroke="#94A3B8"
                  strokeDasharray="4 4"
                />
                <text
                  x={lossChartGeom.splitX + 8}
                  y={lossChartGeom.padTop + 12}
                  fontSize="10"
                  fill="#64748B"
                >
                  پیش‌بینی جهش نرخ ارز ←
                </text>
              </g>
            )}

            {/* Shaded USD Loss Area */}
            {lossChartGeom.areaPath && (
              <path d={lossChartGeom.areaPath} fill="#FECACA" fillOpacity="0.45" />
            )}

            {/* Target Real USD Line */}
            {lossChartGeom.targetPath && (
              <path
                d={lossChartGeom.targetPath}
                fill="none"
                stroke="#047857"
                strokeWidth="2.5"
                strokeDasharray="6 3"
              />
            )}

            {/* Un-updated Current Prices USD Line */}
            {lossChartGeom.currentPath && (
              <path
                d={lossChartGeom.currentPath}
                fill="none"
                stroke="#DC2626"
                strokeWidth="2.7"
              />
            )}

            {/* Data Points & X Labels */}
            {lossChartGeom.nodes.map((n, idx) => {
              const showLabel =
                lossChartGeom.nodes.length <= 10 ||
                idx % 2 === 0 ||
                idx === lossChartGeom.nodes.length - 1;
              return (
                <g
                  key={n.pt.id}
                  onMouseEnter={() => setHoveredChartIdx(idx)}
                  onMouseLeave={() => setHoveredChartIdx(null)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={n.x}
                    cy={n.yTarget}
                    r={hoveredChartIdx === idx ? 5 : 3}
                    fill="#047857"
                  />
                  <circle
                    cx={n.x}
                    cy={n.yCurrent}
                    r={hoveredChartIdx === idx ? 6 : 3.8}
                    fill="#DC2626"
                  />
                  {showLabel && (
                    <text
                      x={n.x}
                      y={lossChartGeom.height - 14}
                      textAnchor="middle"
                      fontSize="10"
                      fill={n.pt.isProjection ? '#B91C1C' : '#475569'}
                    >
                      {n.pt.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {hoveredChartIdx !== null && lossChartGeom.nodes[hoveredChartIdx] && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
              <span className="font-bold text-slate-900">
                {lossChartGeom.nodes[hoveredChartIdx].pt.label} (نرخ ارز:{' '}
                {formatPriceDisplay(lossChartGeom.nodes[hoveredChartIdx].pt.rateRials, currencyUnit)})
              </span>
              <span className="tabular-nums text-emerald-800">
                ارزش هدف واقعی:{' '}
                <span dir="ltr" className="font-semibold">
                  {formatUsdDisplay(lossChartGeom.nodes[hoveredChartIdx].pt.targetRealUsd)}
                </span>
              </span>
              <span className="tabular-nums text-slate-800">
                ارزش با قیمت ثابت:{' '}
                <span dir="ltr" className="font-semibold">
                  {formatUsdDisplay(lossChartGeom.nodes[hoveredChartIdx].pt.currentUsd)}
                </span>
              </span>
              <span className="tabular-nums font-bold text-red-700">
                ضرر دلاری:{' '}
                <span dir="ltr">
                  {lossChartGeom.nodes[hoveredChartIdx].pt.lossUsd > 0
                    ? `-${formatUsdDisplay(lossChartGeom.nodes[hoveredChartIdx].pt.lossUsd)}`
                    : '$0.00'}
                </span>{' '}
                ({formatPriceDisplay(Math.max(0, lossChartGeom.nodes[hoveredChartIdx].pt.lossRialsEquivalent), currencyUnit)})
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Inflation Adjustment Proposal Section (Dual-Shield vs FX-Only) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                پیشنهاد هوشمند قیمت‌گذاری (مبنای ۲۴ آذر ۱۴۰۵)
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                رشد نرخ {activeRateBasis === 'usd' ? 'دلار' : 'تتر'} از ۲۴ آذر:{' '}
                <span
                  dir="ltr"
                  className="tabular-nums font-bold text-emerald-700"
                >
                  {rateChangeFrom24AzarPercent > 0 ? '+' : ''}
                  {rateChangeFrom24AzarPercent.toFixed(2)}%
                </span>{' '}
                · تورم جهانی دلار ({HORIZON_LABELS[usdInflationHorizon]}):{' '}
                <span dir="ltr" className="tabular-nums font-bold text-amber-700">
                  +{appliedUsdInflationPct.toFixed(2)}%
                </span>{' '}
                · رشد سپر دوگانه:{' '}
                <span dir="ltr" className="tabular-nums font-bold text-slate-900">
                  {dualTotalGrowthPercent > 0 ? '+' : ''}
                  {dualTotalGrowthPercent.toFixed(2)}%
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700"
            >
              <option value="all">همه دسته‌بندی‌ها</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={roundPrices}
                onChange={(e) => setRoundPrices(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-700"
              />
              <span>رند کردن قیمت پیشنهادی</span>
            </label>
          </div>
        </div>

        {/* Two-Mode Selector */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              setProposalMode('dual_shield');
              setDismissedProposal(false);
            }}
            className={`cursor-pointer rounded-xl border p-3.5 text-right transition-colors ${
              proposalMode === 'dual_shield'
                ? 'border-emerald-700 bg-emerald-50/70'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">
                پیشنهاد سپر دوگانه (۱. تورم ریال + ۲. تورم جهانی دلار)
              </span>
              <span dir="ltr" className="tabular-nums text-xs font-bold text-emerald-800">
                {dualTotalGrowthPercent > 0 ? '+' : ''}
                {dualTotalGrowthPercent.toFixed(2)}%
              </span>
            </div>
            <div className="mt-1 text-[11px] text-slate-600">
              جلوگیری هم‌زمان از افت ریال و کاهش قدرت خرید جهانی دلار ({HORIZON_LABELS[usdInflationHorizon]})
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setProposalMode('fx_only');
              setDismissedProposal(false);
            }}
            className={`cursor-pointer rounded-xl border p-3.5 text-right transition-colors ${
              proposalMode === 'fx_only'
                ? 'border-emerald-700 bg-emerald-50/70'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">
                پیشنهاد هم‌ترازی با نرخ ارز (فقط تورم ریال)
              </span>
              <span dir="ltr" className="tabular-nums text-xs font-bold text-slate-700">
                {rateChangeFrom24AzarPercent > 0 ? '+' : ''}
                {rateChangeFrom24AzarPercent.toFixed(2)}%
              </span>
            </div>
            <div className="mt-1 text-[11px] text-slate-600">
              فقط حفظ معادل دلاری اسمی روز ۲۴ آذر ۱۴۰۵ بدون لحاظ کردن تورم جهانی دلار
            </div>
          </button>
        </div>

        {dismissedProposal || proposalRows.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            {dismissedProposal
              ? 'پیشنهاد تعدیل فعلی توسط شما نادیده گرفته شد. با تغییر نرخ ارز یا تغییر نرخ تورم دلار، پیشنهاد جدید نمایش داده می‌شود.'
              : 'قیمت تمام کالاها در این حالت با معیار انتخاب‌شده هم‌تراز است.'}
          </div>
        ) : (
          <>
            <div className="my-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3">
              <div className="text-xs font-medium text-amber-950">
                {formatPersianNumber(selectedRows.length)} کالا برای اعمال{' '}
                {proposalMode === 'dual_shield'
                  ? `سپر دوگانه (ریال + ${appliedUsdInflationPct.toFixed(2)}٪ تورم جهانی دلار)`
                  : `هم‌ترازی با نرخ ${activeRateBasis === 'usd' ? 'دلار' : 'تتر'} ۲۴ آذر`}{' '}
                آماده تایید شماست.
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDismissedProposal(true)}
                  className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  رد پیشنهاد
                </button>
                <button
                  type="button"
                  onClick={handleApprove}
                  disabled={selectedRows.length === 0}
                  className="cursor-pointer rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  اجازه و اعمال روی {formatPersianNumber(selectedRows.length)} کالا
                </button>
              </div>
            </div>

            <div className="max-h-[440px] overflow-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[920px] border-collapse text-right text-xs">
                <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="w-10 px-3 py-2.5 text-center">انتخاب</th>
                    <th className="px-3 py-2.5">نام کالا</th>
                    <th className="px-3 py-2.5">قیمت ۲۴ آذر</th>
                    <th className="px-3 py-2.5">معادل ۲۴ آذر</th>
                    <th className="px-3 py-2.5">قیمت فعلی</th>
                    <th className="px-3 py-2.5">پیشنهاد تورم ریال</th>
                    <th className="px-3 py-2.5 text-emerald-800">سپر دوگانه (ریال + تورم دلار)</th>
                    <th className="px-3 py-2.5">تغییر کل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {proposalRows.slice(0, 120).map(
                    ({
                      product,
                      anchor24AzarPriceRials,
                      fxAt24Azar,
                      fxOnlyPriceRials,
                      dualShieldPriceRials,
                      diffFrom24AzarPercent,
                    }) => {
                      const checked = !excludedIds.has(product.id);
                      const cat = categoryMap.get(product.categoryId);
                      const fxEq =
                        activeRateBasis === 'usd'
                          ? formatUsdDisplay(fxAt24Azar)
                          : formatUsdtDisplay(fxAt24Azar);

                      return (
                        <tr key={product.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                setExcludedIds((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(product.id)) next.delete(product.id);
                                  else next.add(product.id);
                                  return next;
                                });
                              }}
                              className="h-4 w-4 cursor-pointer rounded border-slate-300 text-emerald-700"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-xs"
                                style={{ backgroundColor: cat?.hex || '#64748B' }}
                              />
                              <span className="font-medium text-slate-900">{product.name}</span>
                            </div>
                          </td>
                          <td className="tabular-nums px-3 py-2 text-slate-500">
                            {formatPriceDisplay(anchor24AzarPriceRials, currencyUnit)}
                          </td>
                          <td dir="ltr" className="tabular-nums px-3 py-2 text-right font-medium text-slate-700">
                            {fxEq}
                          </td>
                          <td className="tabular-nums px-3 py-2 text-slate-600">
                            {formatPriceDisplay(product.priceRials, currencyUnit)}
                          </td>
                          <td
                            className={`tabular-nums px-3 py-2 ${
                              proposalMode === 'fx_only'
                                ? 'font-bold text-emerald-800'
                                : 'text-slate-600'
                            }`}
                          >
                            {formatPriceDisplay(fxOnlyPriceRials, currencyUnit)}
                          </td>
                          <td
                            className={`tabular-nums px-3 py-2 ${
                              proposalMode === 'dual_shield'
                                ? 'font-bold text-emerald-800'
                                : 'font-medium text-slate-700'
                            }`}
                          >
                            {formatPriceDisplay(dualShieldPriceRials, currencyUnit)}
                          </td>
                          <td dir="ltr" className="tabular-nums px-3 py-2 text-right font-medium text-slate-700">
                            {diffFrom24AzarPercent > 0 ? '+' : ''}
                            {diffFrom24AzarPercent.toFixed(2)}%
                          </td>
                        </tr>
                      );
                    },
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
