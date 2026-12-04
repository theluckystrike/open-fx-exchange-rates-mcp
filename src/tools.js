import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  InputError,
  REPO,
  compareFxQuoteCurrencies,
  convertFxCurrency,
  getFxCrossRateMatrix,
  getFxLatestRates,
  listFxSupportedCurrencies,
} from './core.js';

export const VERSION = '1.0.1';

export const META = {
  alias: 'open-fx-exchange-rates',
  metaDescription:
    'Zero-key global FX spot rates across 160+ ISO 4217 currencies with conversion, cross-rate matrix, and multi-quote comparison over MCP.',
  intro:
    'Zero-key global foreign exchange spot rates across 160+ ISO 4217 currencies with conversion and cross-rate matrix tools.',
};

export const TOOL_INFO = [
  {
    name: 'get_fx_latest_rates',
    blurb: 'Fetch live global FX spot rates for any base ISO 4217 currency with optional target currency filtering.',
  },
  {
    name: 'convert_fx_currency',
    blurb: 'Convert a monetary amount between any two supported ISO 4217 currencies with direct and inverse rates.',
  },
  {
    name: 'get_fx_cross_rate_matrix',
    blurb: 'Build a live cross-rate matrix across 2 to 8 ISO 4217 currencies such as USD, EUR, GBP, JPY, and CHF.',
  },
  {
    name: 'list_fx_supported_currencies',
    blurb: 'List all 160+ supported ISO 4217 currency codes with optional prefix filter and latest rate against a base currency.',
  },
  {
    name: 'compare_fx_quote_currencies',
    blurb: 'Translate a single base amount across 2 to 10 target currencies side by side with inverse rates.',
  },
];

const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };

function ok(data) {
  return {
    content: [{ type: 'text', text: `${data.summary}\n\n${JSON.stringify(data, null, 2)}` }],
    structuredContent: data,
  };
}

function fail(e) {
  const msg = e instanceof Error ? e.message : String(e);
  return {
    isError: true,
    content: [{ type: 'text', text: `${e instanceof InputError ? 'Error' : 'Upstream FX API error'}: ${msg}` }],
  };
}

const wrap = (fn) => async (a) => {
  try {
    return ok(await fn(a));
  } catch (e) {
    return fail(e);
  }
};

export function createServer(fetchText) {
  const server = new McpServer({ name: REPO, version: VERSION });

  server.registerTool(
    'get_fx_latest_rates',
    {
      title: 'Get live global FX spot rates',
      description:
        'Fetch live foreign exchange spot rates for a base ISO 4217 currency against major or custom target currencies.',
      inputSchema: {
        base: z.string().length(3).optional().describe('3-letter ISO 4217 base currency code (default "USD").'),
        targets: z
          .array(z.string().length(3))
          .max(30)
          .optional()
          .describe('Optional list of target currency codes (e.g. ["EUR", "GBP", "JPY", "CHF"]).'),
      },
      annotations: { title: 'Get live global FX spot rates', ...RO },
    },
    wrap((a) => getFxLatestRates(fetchText, a))
  );

  server.registerTool(
    'convert_fx_currency',
    {
      title: 'Convert currency via live FX rates',
      description:
        'Convert a numeric monetary amount between any two of 160+ supported ISO 4217 currencies using live FX spot rates.',
      inputSchema: {
        amount: z.number().positive().describe('Positive monetary amount to convert.'),
        from: z.string().length(3).describe('3-letter source ISO 4217 currency code (e.g. "USD").'),
        to: z.string().length(3).describe('3-letter target ISO 4217 currency code (e.g. "EUR").'),
      },
      annotations: { title: 'Convert currency via live FX rates', ...RO },
    },
    wrap((a) => convertFxCurrency(fetchText, a))
  );

  server.registerTool(
    'get_fx_cross_rate_matrix',
    {
      title: 'Build FX cross-rate matrix',
      description:
        'Compute a live pairwise FX cross-rate matrix across 2 to 8 ISO 4217 currencies for multi-currency treasury and pricing desks.',
      inputSchema: {
        currencies: z
          .array(z.string().length(3))
          .min(2)
          .max(8)
          .describe('Array of 2 to 8 ISO 4217 currency codes (e.g. ["USD", "EUR", "GBP", "JPY"]).'),
      },
      annotations: { title: 'Build FX cross-rate matrix', ...RO },
    },
    wrap((a) => getFxCrossRateMatrix(fetchText, a))
  );

  server.registerTool(
    'list_fx_supported_currencies',
    {
      title: 'List supported FX currency codes',
      description:
        'List all 160+ ISO 4217 currency codes supported by the open FX feed with optional prefix filtering and latest rates.',
      inputSchema: {
        base: z.string().length(3).optional().describe('Base currency for rate reference (default "USD").'),
        prefix: z.string().optional().describe('Optional 1-3 letter currency code prefix filter (e.g. "EU", "US").'),
        limit: z.number().int().min(1).max(200).optional().describe('Maximum currencies to return (default 50, max 200).'),
      },
      annotations: { title: 'List supported FX currency codes', ...RO },
    },
    wrap((a) => listFxSupportedCurrencies(fetchText, a))
  );

  server.registerTool(
    'compare_fx_quote_currencies',
    {
      title: 'Compare FX amount across target currencies',
      description:
        'Convert a single base amount across 2 to 10 target ISO 4217 currencies side by side with direct and inverse FX rates.',
      inputSchema: {
        amount: z.number().positive().optional().describe('Base amount to convert (default 1000).'),
        from: z.string().length(3).optional().describe('Source ISO 4217 currency code (default "USD").'),
        targets: z
          .array(z.string().length(3))
          .min(2)
          .max(10)
          .describe('Array of 2 to 10 target ISO 4217 currency codes (e.g. ["EUR", "GBP", "CAD", "AUD"]).'),
      },
      annotations: { title: 'Compare FX amount across target currencies', ...RO },
    },
    wrap((a) => compareFxQuoteCurrencies(fetchText, a))
  );

  return server;
}
