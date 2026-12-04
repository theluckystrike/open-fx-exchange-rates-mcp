import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  InputError,
  compareFxQuoteCurrencies,
  convertFxCurrency,
  getFxCrossRateMatrix,
  getFxLatestRates,
  listFxSupportedCurrencies,
} from '../src/core.js';

const MOCK_FX = {
  result: 'success',
  time_last_update_utc: 'Fri, 04 Dec 2026 00:02:32 +0000',
  time_next_update_utc: 'Sat, 05 Dec 2026 00:02:32 +0000',
  base_code: 'USD',
  rates: {
    USD: 1,
    EUR: 0.92,
    GBP: 0.79,
    JPY: 150.5,
    CHF: 0.88,
  },
};

const mockFetch = async () => JSON.stringify(MOCK_FX);

describe('open-fx-exchange-rates-mcp core', () => {
  it('fetches latest FX rates and converts currency', async () => {
    const latest = await getFxLatestRates(mockFetch, { base: 'USD', targets: ['EUR', 'GBP'] });
    assert.equal(latest.rates.EUR, 0.92);
    const conv = await convertFxCurrency(mockFetch, { amount: 100, from: 'USD', to: 'EUR' });
    assert.equal(conv.converted, 92);
  });

  it('builds cross-rate matrix and compares quote currencies', async () => {
    const matrix = await getFxCrossRateMatrix(mockFetch, { currencies: ['USD', 'EUR', 'GBP'] });
    assert.equal(matrix.matrix.USD.EUR, 0.92);
    assert.equal(matrix.matrix.EUR.EUR, 1);
    const cmp = await compareFxQuoteCurrencies(mockFetch, { amount: 1000, from: 'USD', targets: ['EUR', 'JPY'] });
    assert.equal(cmp.quotes.length, 2);
    assert.equal(cmp.quotes[1].converted_amount, 150500);
  });

  it('lists supported currencies and validates inputs', async () => {
    const list = await listFxSupportedCurrencies(mockFetch, { base: 'USD', prefix: 'EU' });
    assert.equal(list.count, 1);
    assert.equal(list.currencies[0].code, 'EUR');
    await assert.rejects(() => convertFxCurrency(mockFetch, { amount: 0, from: 'USD', to: 'EUR' }), InputError);
    await assert.rejects(() => getFxLatestRates(mockFetch, { base: 'INVALID' }), InputError);
  });
});
