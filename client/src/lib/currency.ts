import { useState, useEffect } from "react";

// Currency conversion utility for displaying prices in multiple currencies
// Storage remains in USD — conversion is display-only
// Exchange rates are fetched live from open.er-api.com (ExchangeRate-API free tier)
// No API key required — updated daily — supports all currencies including Arabic ones

const FALLBACK_RATES: Record<string, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  SAR: 3.75,
  AED: 3.67,
  EGP: 49.5,
  KWD: 0.31,
  QAR: 3.64,
  BHD: 0.38,
  OMR: 0.38,
  JOD: 0.71,
};

const CURRENCY_META: Record<string, { symbol: string }> = {
  USD: { symbol: "$" },
  EUR: { symbol: "€" },
  GBP: { symbol: "£" },
  SAR: { symbol: "ر.س" },
  AED: { symbol: "د.إ" },
  EGP: { symbol: "ج.م" },
  KWD: { symbol: "د.ك" },
  QAR: { symbol: "ر.ق" },
  BHD: { symbol: "د.ب" },
  OMR: { symbol: "ر.ع" },
  JOD: { symbol: "د.أ" },
};

const CACHE_KEY = "live_exchange_rates";
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

interface RateCache {
  rates: Record<string, number>;
  fetchedAt: number;
}

let _ratesPromise: Promise<Record<string, number>> | null = null;

function getCached(): Record<string, number> | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const cache: RateCache = JSON.parse(raw);
    if (Date.now() - cache.fetchedAt < CACHE_TTL_MS) {
      return cache.rates;
    }
  } catch {
    // ignore
  }
  return null;
}

function setCache(rates: Record<string, number>): void {
  try {
    const cache: RateCache = { rates, fetchedAt: Date.now() };
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore
  }
}

/**
 * Fetch live USD-based rates from open.er-api.com (ExchangeRate-API free tier).
 * Supports all currencies including SAR, AED, EGP, KWD, QAR, BHD, OMR, JOD.
 * Returns cached result if fresh (TTL: 1 hour), otherwise fetches from network.
 * Falls back to hardcoded FALLBACK_RATES on any error.
 */
export async function fetchLiveRates(): Promise<Record<string, number>> {
  const cached = getCached();
  if (cached) return cached;

  // Deduplicate concurrent requests
  if (_ratesPromise) return _ratesPromise;

  _ratesPromise = fetch("https://open.er-api.com/v6/latest/USD")
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then((data) => {
      if (data.result !== "success" || !data.rates) {
        throw new Error("Invalid response from exchange rate API");
      }
      // Pick only the currencies we care about, keyed by code
      const supportedCodes = Object.keys(CURRENCY_META);
      const rates: Record<string, number> = { USD: 1 };
      for (const code of supportedCodes) {
        if (data.rates[code] != null) {
          rates[code] = data.rates[code];
        }
      }
      setCache(rates);
      return rates;
    })
    .catch(() => FALLBACK_RATES)
    .finally(() => {
      _ratesPromise = null;
    });

  return _ratesPromise;
}

export interface CurrencyConfig {
  code: string;
  symbol: string;
  rate: number;
}

export function getAvailableCurrencies(
  liveRates?: Record<string, number>
): CurrencyConfig[] {
  const rates = liveRates || FALLBACK_RATES;
  return Object.entries(CURRENCY_META).map(([code, meta]) => ({
    code,
    symbol: meta.symbol,
    rate: rates[code] ?? FALLBACK_RATES[code] ?? 1,
  }));
}

export function convertAmount(
  amountUSD: number,
  targetCurrency: string,
  customRates?: Record<string, number>
): number {
  const rates = customRates || FALLBACK_RATES;
  const rate = rates[targetCurrency] ?? 1;
  return amountUSD * rate;
}

export function formatCurrency(
  amountUSD: number,
  currency: string = "USD",
  customRates?: Record<string, number>
): string {
  const meta = CURRENCY_META[currency] || CURRENCY_META["USD"];
  const converted = convertAmount(amountUSD, currency, customRates);
  const decimals = ["KWD", "BHD", "OMR", "JOD"].includes(currency) ? 3 : 2;
  return `${meta.symbol}${converted.toFixed(decimals)}`;
}

/**
 * React hook — returns [currency, setCurrency, liveRates, ratesLoading]
 * Automatically fetches live rates on mount and caches them for 1 hour.
 */
export function useCurrencyPreference(): [
  string,
  (currency: string) => void,
  Record<string, number>,
  boolean,
] {
  const stored = localStorage.getItem("preferred_currency");
  const [currency, setCurrency] = useState<string>(stored || "USD");
  const [liveRates, setLiveRates] = useState<Record<string, number>>(
    getCached() || FALLBACK_RATES
  );
  const [loading, setLoading] = useState<boolean>(!getCached());

  useEffect(() => {
    let cancelled = false;
    fetchLiveRates().then((rates) => {
      if (!cancelled) {
        setLiveRates(rates);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const updateCurrency = (newCurrency: string) => {
    setCurrency(newCurrency);
    localStorage.setItem("preferred_currency", newCurrency);
  };

  return [currency, updateCurrency, liveRates, loading];
}
