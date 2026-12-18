import express from 'express';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_REMOTE_HOSTS = new Set([
  'search.basalam.com',
  'core.basalam.com',
  'apiv2.nobitex.ir',
  'api.wallex.ir',
  'api.tgju.org',
  'www.imf.org',
  'api.worldbank.org',
]);

function curlJson<T = any>(targetUrl: string, timeoutSec = 20): Promise<T> {
  const parsed = new URL(targetUrl);
  if (parsed.protocol !== 'https:' || !ALLOWED_REMOTE_HOSTS.has(parsed.hostname)) {
    return Promise.reject(new Error('Host not allowed'));
  }

  return new Promise((resolve, reject) => {
    execFile(
      'curl',
      [
        '-sL',
        '--compressed',
        '--max-time',
        String(timeoutSec),
        '-A',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        targetUrl,
      ],
      { maxBuffer: 25 * 1024 * 1024 },
      (err, stdout) => {
        if (err) return reject(err);
        try {
          resolve(JSON.parse(stdout) as T);
        } catch (parseErr) {
          reject(new Error(`Invalid JSON from ${parsed.hostname}`));
        }
      },
    );
  });
}

function parseNumeric(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val !== 'string') return 0;
  const cleaned = val
    .replace(/<[^>]*>/g, '')
    .replace(/[,،\s]/g, '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

async function fetchLiveBasalamProducts() {
  const allSearch: any[] = [];
  for (let from = 0; from < 250; from += 48) {
    const res = await curlJson<any>(
      `https://search.basalam.com/ai-engine/api/v2.0/product/search?f.vendorIdentifier=khakdaneh&size=48&from=${from}`,
      25,
    );
    if (!res?.products || !Array.isArray(res.products) || res.products.length === 0) break;
    allSearch.push(...res.products);
    if (allSearch.length >= (res.meta?.count || 0)) break;
  }

  if (allSearch.length === 0) {
    throw new Error('Basalam returned empty product list');
  }

  const detailed = new Array(allSearch.length);
  const concurrency = 10;
  let index = 0;

  async function worker() {
    while (index < allSearch.length) {
      const i = index++;
      const sp = allSearch[i];
      let detail: any = null;
      try {
        detail = await curlJson<any>(`https://core.basalam.com/v3/products/${Number(sp.id)}`, 15);
      } catch {
        detail = null;
      }

      detailed[i] = {
        basalamId: Number(sp.id),
        name: String(detail?.title || sp.name || ''),
        priceRials: Number(detail?.price ?? sp.price ?? 0),
        primaryPriceRials: Number(detail?.primary_price ?? sp.primaryPrice ?? sp.price ?? 0),
        stock: Number(detail?.inventory ?? sp.stock ?? 0),
        isAvailable: Boolean(detail?.is_available ?? sp.IsAvailable ?? true),
        description: String(detail?.description || detail?.summary || ''),
        categoryTitle: String(detail?.category?.title || sp.categoryTitle || ''),
        weightGrams: Number(detail?.net_weight || sp.weight || 0),
        photo: String(detail?.photo?.md || sp.photo?.MEDIUM || sp.photo?.SMALL || ''),
        basalamUrl: `https://basalam.com/khakdaneh/product/${Number(sp.id)}`,
        updatedAt: String(detail?.updated_at || sp.indexedAt || new Date().toISOString()),
      };
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker));
  return detailed;
}

async function fetchLiveRates() {
  const results = await Promise.allSettled([
    curlJson<any>('https://apiv2.nobitex.ir/v3/orderbook/USDTIRT', 10),
    curlJson<any>('https://api.wallex.ir/v1/markets', 10),
    curlJson<any>('https://api.tgju.org/v1/market/indicator/summary-table-data/price_dollar_rl?length=30', 10),
    curlJson<any>('https://api.tgju.org/v1/market/indicator/summary-table-data/crypto-tether-irr?length=30', 10),
  ]);

  let usdtRials = 0;
  let usdtSource = '';

  if (results[0].status === 'fulfilled' && results[0].value?.status === 'ok') {
    const p = parseNumeric(results[0].value.lastTradePrice);
    if (p > 100000) {
      usdtRials = p;
      usdtSource = 'Nobitex';
    }
  }

  if (results[1].status === 'fulfilled') {
    const wallexLast = parseNumeric(results[1].value?.result?.symbols?.USDTTMN?.stats?.lastPrice);
    if (wallexLast > 10000) {
      const wallexRials = wallexLast * 10;
      if (usdtRials === 0) {
        usdtRials = wallexRials;
        usdtSource = 'Wallex';
      } else {
        usdtRials = Math.round((usdtRials + wallexRials) / 2);
        usdtSource = 'Nobitex + Wallex';
      }
    }
  }

  const tgjuUsdRows: any[] =
    results[2].status === 'fulfilled' && Array.isArray(results[2].value?.data)
      ? results[2].value.data
      : [];

  const tgjuUsdtRows: any[] =
    results[3].status === 'fulfilled' && Array.isArray(results[3].value?.data)
      ? results[3].value.data
      : [];

  const usdtByDate = new Map<string, number>();
  for (const row of tgjuUsdtRows) {
    if (Array.isArray(row) && row.length >= 8) {
      const col6 = String(row[6] || '').trim();
      const col7 = String(row[7] || '').trim();
      const jalali = /^1[34]\d{2}\//.test(col7) ? col7 : /^1[34]\d{2}\//.test(col6) ? col6 : col7;
      const closeVal = parseNumeric(row[3]) || parseNumeric(row[0]);
      if (jalali && closeVal > 0) usdtByDate.set(jalali, closeVal);
    }
  }

  const history = tgjuUsdRows
    .filter((row) => Array.isArray(row) && row.length >= 8)
    .map((row) => {
      const openRials = parseNumeric(row[0]);
      const lowRials = parseNumeric(row[1]);
      const highRials = parseNumeric(row[2]);
      const closeRials = parseNumeric(row[3]) || openRials;
      const col6 = String(row[6] || '').trim();
      const col7 = String(row[7] || '').trim();
      const isCol7Jalali = /^1[34]\d{2}\//.test(col7);
      const isCol6Jalali = /^1[34]\d{2}\//.test(col6);
      const dateJalali = isCol7Jalali ? col7 : isCol6Jalali ? col6 : col7;
      const dateIso = (isCol7Jalali ? col6 : isCol6Jalali ? col7 : col6).replace(/\//g, '-');
      return {
        id: `rate-${dateJalali.replace(/\//g, '-')}`,
        dateJalali,
        dateIso,
        usdRials: closeRials,
        usdOpenRials: openRials,
        usdLowRials: lowRials,
        usdHighRials: highRials,
        usdtRials: usdtByDate.get(dateJalali) || Math.round(closeRials * 1.018),
        source: 'TGJU',
      };
    })
    .reverse();

  let usdRials = history.length > 0 ? history[history.length - 1].usdRials : 2869400;
  if (usdtRials === 0) {
    usdtRials = history.length > 0 ? history[history.length - 1].usdtRials : 2939500;
    usdtSource = 'TGJU';
  }

  return {
    usdRials,
    usdtRials,
    usdSource: history.length > 0 ? 'TGJU' : 'Fallback',
    usdtSource: usdtSource || 'Fallback',
    fetchedAt: new Date().toISOString(),
    history,
  };
}

async function fetchLiveUsdInflation() {
  const currentYear = new Date().getUTCFullYear();
  const results = await Promise.allSettled([
    curlJson<any>('https://www.imf.org/external/datamapper/api/v1/PCPIPCH/USA', 12),
    curlJson<any>(
      'https://api.worldbank.org/v2/country/USA/indicator/FP.CPI.TOTL.ZG?format=json&per_page=8',
      12,
    ),
  ]);

  let imfYear: number | null = null;
  let imfPct: number | null = null;

  if (results[0].status === 'fulfilled') {
    const usaMap = results[0].value?.values?.PCPIPCH?.USA;
    if (usaMap && typeof usaMap === 'object') {
      const targetKey = String(currentYear);
      if (typeof usaMap[targetKey] === 'number' && Number.isFinite(usaMap[targetKey])) {
        imfYear = currentYear;
        imfPct = usaMap[targetKey];
      } else {
        const numericYears = Object.keys(usaMap)
          .map((y) => Number(y))
          .filter((y) => Number.isFinite(y) && y <= currentYear && typeof usaMap[String(y)] === 'number')
          .sort((a, b) => b - a);
        if (numericYears.length > 0) {
          imfYear = numericYears[0];
          imfPct = Number(usaMap[String(numericYears[0])]);
        }
      }
    }
  }

  let wbYear: number | null = null;
  let wbPct: number | null = null;

  if (results[1].status === 'fulfilled' && Array.isArray(results[1].value?.[1])) {
    const rows = results[1].value[1] as Array<{ date?: string; value?: number | null }>;
    const validRow = rows.find(
      (r) => r && typeof r.value === 'number' && Number.isFinite(r.value) && r.date,
    );
    if (validRow && typeof validRow.value === 'number') {
      wbYear = Number(validRow.date);
      wbPct = Number(validRow.value);
    }
  }

  if (imfPct === null && wbPct === null) {
    throw new Error('امکان استعلام تورم جهانی دلار از مراجع بین‌المللی در این لحظه برقرار نشد');
  }

  const primaryPct = imfPct !== null ? imfPct : (wbPct as number);
  const referenceYear = imfYear !== null ? imfYear : (wbYear as number);
  const sourcesFa: string[] = [];
  if (imfPct !== null) sourcesFa.push(`صندوق بین‌المللی پول (IMF ${imfYear})`);
  if (wbPct !== null) sourcesFa.push(`بانک جهانی (World Bank ${wbYear})`);

  return {
    annualUsdInflationPct: Number(primaryPct.toFixed(2)),
    referenceYear,
    imf:
      imfPct !== null && imfYear !== null
        ? { year: imfYear, pct: Number(imfPct.toFixed(2)) }
        : null,
    worldBank:
      wbPct !== null && wbYear !== null
        ? { year: wbYear, pct: Number(wbPct.toFixed(2)) }
        : null,
    sourceNameFa: sourcesFa.join(' + '),
    sourceUrl: 'https://www.imf.org/external/datamapper/PCPIPCH/USA',
    fetchedAt: new Date().toISOString(),
  };
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'khakdaneh-manager', timestamp: new Date().toISOString() });
  });

  app.get('/api/basalam/products', async (_req, res) => {
    try {
      const products = await fetchLiveBasalamProducts();
      const seedPath = path.resolve(__dirname, 'src/data/basalamSeed.json');
      try {
        fs.writeFileSync(seedPath, JSON.stringify(products, null, 2), 'utf8');
      } catch {
        // Ignore read-only filesystem errors in production
      }
      res.json({
        ok: true,
        source: 'live',
        vendor: 'khakdaneh',
        count: products.length,
        syncedAt: new Date().toISOString(),
        products,
      });
    } catch (error) {
      const seedPath = path.resolve(__dirname, 'src/data/basalamSeed.json');
      if (fs.existsSync(seedPath)) {
        const cached = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
        res.json({
          ok: true,
          source: 'cached',
          vendor: 'khakdaneh',
          count: cached.length,
          syncedAt: new Date().toISOString(),
          warning: error instanceof Error ? error.message : 'Live Basalam fetch unavailable',
          products: cached,
        });
        return;
      }
      res.status(502).json({
        ok: false,
        error: error instanceof Error ? error.message : 'Failed to fetch Basalam products',
      });
    }
  });

  app.get('/api/rates/live', async (_req, res) => {
    try {
      const rates = await fetchLiveRates();
      res.json({ ok: true, ...rates });
    } catch (error) {
      res.status(502).json({
        ok: false,
        error: error instanceof Error ? error.message : 'Failed to fetch live rates',
      });
    }
  });

  app.get('/api/rates/usd-inflation', async (_req, res) => {
    try {
      const inflation = await fetchLiveUsdInflation();
      res.json({ ok: true, ...inflation });
    } catch (error) {
      res.status(502).json({
        ok: false,
        error:
          error instanceof Error ? error.message : 'Failed to fetch official US inflation rate',
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Khakdaneh Management Server listening on http://localhost:${PORT}`);
  });
}

startServer();
