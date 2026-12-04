# open-fx-exchange-rates-mcp

Zero-key global foreign exchange spot rates over Model Context Protocol (MCP). Finance teams, SaaS billing pipelines, international payroll operators, and travel tools can query live FX rates across 160+ ISO 4217 currencies, convert amounts, and build cross-rate matrices without an API key or account. It connects right away.

## Hosted endpoint

Point any Streamable HTTP MCP client at the free hosted Cloudflare Worker endpoint.

```text
https://open-fx-exchange-rates-mcp.lipmichal.workers.dev/mcp
```

## Available tools

| Tool | Purpose |
| --- | --- |
| `get_fx_latest_rates` | Fetch live FX spot rates for any base ISO 4217 currency with optional target currency filtering |
| `convert_fx_currency` | Convert a monetary amount between any two supported ISO 4217 currencies with direct and inverse rates |
| `get_fx_cross_rate_matrix` | Build a live pairwise cross-rate matrix across 2 to 8 ISO 4217 currencies |
| `list_fx_supported_currencies` | List all 160+ supported ISO 4217 currency codes with optional prefix filter and latest rates |
| `compare_fx_quote_currencies` | Translate a single base amount across 2 to 10 target currencies side by side with inverse rates |

## Client configuration

Add the remote URL to Claude Desktop, Cursor, or VS Code MCP settings.

```json
{
  "mcpServers": {
    "open-fx-exchange-rates": {
      "url": "https://open-fx-exchange-rates-mcp.lipmichal.workers.dev/mcp"
    }
  }
}
```

## Run locally over stdio

You can also run the server locally on Node 20 or newer over stdio.

```bash
npm install
npm start
```

## Compliance and reliability

Every upstream request queries `open.er-api.com/v6/latest/` with a polite `User-Agent` header and automatic retry on transient network or 5xx errors. Cloudflare edge caching applies only to HTTP 2xx responses, so upstream faults don't linger in cache. All five tools declare read-only, non-destructive, idempotent, open-world annotations, and the Worker negotiates newer MCP protocol versions down to the SDK version cleanly.

## More MCP servers and readiness check

This server belongs to the public MCP directory maintained by MCPStamp and Zovo.

- [Free live-data MCP directory](https://www.mcpstamp.com/free-servers/) with hosted keyless endpoints and client setup guides.
- [Free MCP readiness checker](https://www.mcpstamp.com/check/) to score any MCP server for Claude, ChatGPT, and registry submission.
- [MCP Readiness Audit ($490)](https://www.mcpstamp.com/services/#audit) for teams shipping a production server who want a hands-on security, schema, and store review.
- [Zovo Pro MCP Bundle ($39 one-time)](https://mcp.zovo.one/buy/bundle?src=gh.open-fx-exchange-rates-mcp) with hosted commercial servers and priority endpoints.
