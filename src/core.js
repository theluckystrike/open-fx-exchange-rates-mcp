export const REPO = 'open-fx-exchange-rates-mcp';
export const BASE_URL = 'https://open.er-api.com/v6/latest';
export const BUNDLE_URL = `https://mcp.zovo.one/buy/bundle?src=worker.${REPO}`;
export const CHECK_URL = 'https://www.mcpstamp.com/check/';
export const SERVICES_URL = 'https://www.mcpstamp.com/services/#audit';
export const FREE_SERVERS_URL = 'https://www.mcpstamp.com/free-servers/';

export class InputError extends Error {
  constructor(msg) {
    super(msg);
    this.name = 'InputError';
  }
}

function normalizeIso(code, label = 'currency') {
  const c = String(code || '').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(c)) {
    throw new InputError(`Invalid ISO 4217 ${label} code "${code}". Use a 3-letter code such as USD, EUR, GBP, or JPY.`);
  }
  return c;
}

async function fetchBaseFeed(fetchText, base) {
  const raw = await fetchText(`${BASE_URL}/${encodeURIComponent(base)}`, { cacheTtl: 1800 });
  const data = JSON.parse(raw);
  if (data.result && data.result !== 'success') {
    throw new InputError(`ExchangeRate-API returned error "${data['error-type'] || data.result}" for base "${base}".`);
  }
  return data;
}

export async function getFxLatestRates(fetchText, { base = 'USD', targets } = {}) {
  const b = normalizeIso(base, 'base currency');
  const data = await fetchBaseFeed(fetchText, b);
  const allRates = data.rates || {};
  const defaultTargets = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'CNY', 'INR', 'SGD', 'MXN', 'BRL'];
  const requested = Array.isArray(targets) && targets.length > 0
    ? targets.map((t) => normalizeIso(t, 'target currency'))
    : defaultTargets;

  const rates = {};
  for (const code of requested) {
    if (allRates[code] !== undefined) {
      rates[code] = Number(allRates[code]);
    }
  }

  return {
    summary: `FX spot rates for 1 ${b}: returned ${Object.keys(rates).length} rate(s) out of ${Object.keys(allRates).length} currencies (updated ${data.time_last_update_utc || 'recently'}).`,
    base: b,
    time_last_update_utc: data.time_last_update_utc || null,
    time_next_update_utc: data.time_next_update_utc || null,
    total_currencies: Object.keys(allRates).length,
    rates,
  };
}

export async function convertFxCurrency(fetchText, { amount, from, to }) {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) {
    throw new InputError(`Invalid amount "${amount}". Provide a positive number.`);
  }
  const src = normalizeIso(from, 'source currency');
  const dst = normalizeIso(to, 'target currency');
  const data = await fetchBaseFeed(fetchText, src);
  const rate = data.rates?.[dst];
  if (rate === undefined) {
    throw new InputError(`Target currency "${dst}" not found in FX feed for "${src}".`);
  }
  const converted = Number((num * Number(rate)).toFixed(6));
  const inverse_rate = Number(rate) > 0 ? Number((1 / Number(rate)).toFixed(6)) : null;

  return {
    summary: `${num} ${src} = ${converted} ${dst} (1 ${src} = ${rate} ${dst}).`,
    amount: num,
    from: src,
    to: dst,
    rate: Number(rate),
    inverse_rate,
    converted,
    time_last_update_utc: data.time_last_update_utc || null,
  };
}

export async function getFxCrossRateMatrix(fetchText, { currencies }) {
  if (!Array.isArray(currencies) || currencies.length < 2 || currencies.length > 8) {
    throw new InputError('Provide an array of 2 to 8 ISO 4217 currency codes (e.g. ["USD", "EUR", "GBP", "JPY"]).');
  }
  const codes = [...new Set(currencies.map((c) => normalizeIso(c, 'currency')))];
  if (codes.length < 2) {
    throw new InputError('Provide at least 2 distinct currency codes.');
  }
  const data = await fetchBaseFeed(fetchText, 'USD');
  const usdRates = data.rates || {};
  for (const c of codes) {
    if (usdRates[c] === undefined) {
      throw new InputError(`Currency "${c}" is not available in the FX feed.`);
    }
  }
  const matrix = {};
  for (const row of codes) {
    matrix[row] = {};
    for (const col of codes) {
      matrix[row][col] = Number((Number(usdRates[col]) / Number(usdRates[row])).toFixed(6));
    }
  }

  return {
    summary: `Built ${codes.length}x${codes.length} FX cross-rate matrix for ${codes.join(', ')}.`,
    currencies: codes,
    time_last_update_utc: data.time_last_update_utc || null,
    matrix,
  };
}

export async function listFxSupportedCurrencies(fetchText, { base = 'USD', prefix = '', limit = 50 } = {}) {
  const b = normalizeIso(base, 'base currency');
  const data = await fetchBaseFeed(fetchText, b);
  const allRates = data.rates || {};
  const p = String(prefix || '').trim().toUpperCase();
  const capped = Math.min(200, Math.max(1, Number(limit) || 50));

  const entries = Object.entries(allRates)
    .filter(([code]) => (!p ? true : code.startsWith(p)))
    .map(([code, rate]) => ({ code, rate_per_base: Number(rate) }));

  const sliced = entries.slice(0, capped);
  return {
    summary: `Supported FX currencies (${b} base): returned ${sliced.length} of ${entries.length} matching ISO 4217 codes.`,
    base: b,
    total_matching: entries.length,
    count: sliced.length,
    time_last_update_utc: data.time_last_update_utc || null,
    currencies: sliced,
  };
}

export async function compareFxQuoteCurrencies(fetchText, { amount = 1000, from = 'USD', targets }) {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) {
    throw new InputError(`Invalid amount "${amount}". Provide a positive number.`);
  }
  if (!Array.isArray(targets) || targets.length < 2 || targets.length > 10) {
    throw new InputError('Provide an array of 2 to 10 target ISO 4217 currency codes.');
  }
  const src = normalizeIso(from, 'source currency');
  const dsts = targets.map((t) => normalizeIso(t, 'target currency'));
  const data = await fetchBaseFeed(fetchText, src);
  const rates = data.rates || {};

  const quotes = dsts.map((code) => {
    const r = rates[code];
    if (r === undefined) {
      throw new InputError(`Target currency "${code}" not found in FX feed for "${src}".`);
    }
    const rate = Number(r);
    return {
      currency: code,
      rate,
      inverse_rate: rate > 0 ? Number((1 / rate).toFixed(6)) : null,
      converted_amount: Number((num * rate).toFixed(4)),
    };
  });

  return {
    summary: `Converted ${num} ${src} across ${quotes.length} target currencies: ${quotes.map((q) => `${q.converted_amount} ${q.currency}`).join(', ')}.`,
    amount: num,
    from: src,
    time_last_update_utc: data.time_last_update_utc || null,
    quotes,
  };
}
