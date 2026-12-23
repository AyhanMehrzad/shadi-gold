---
name: arzdigital-api
description: Integrate and call the ArzDigital Data API (https://api.arzdigital.com/v1) for live and historical prices of gold (18K/24K/22K/21K/14K, melted mithqal, global ounce), Iranian gold coins (Emami, Bahar Azadi full/half/quarter, gerami), silver, fiat currencies (USD, EUR, AED, TRY, etc.), crypto, and Iranian gold platforms. Use whenever building price tickers, gold shop calculators, live pricing backends, caching proxies, historical charts, or debugging ArzDigital API keys, credits, rate limits, or error codes.
---

# ArzDigital Data API

Backend integration guide for the ArzDigital API (`https://api.arzdigital.com`), tailored for **Shadi Gold**.

## Credentials & Security (Critical)

- **Never hardcode the API key** in source code, frontend bundles, markdown docs, or commits (this repository is public on GitHub).
- Load the key exclusively from environment variables stored in the gitignored `.env` file:
  - `ARZDIGITAL_API_BASE_URL=https://api.arzdigital.com`
  - `ARZDIGITAL_API_KEY=<key>`
- Template lives in `.env.example` with a placeholder value.
- **Server-side only:** The API sends **no CORS headers** and keys in browser code are publicly copyable. Always call it from a backend proxy/cron/worker and serve cached JSON to the frontend/PWA.
- **Header-only auth:** Always send `X-API-Key: <key>`. The API does **not** accept keys in URL query strings.
- **IP allowlist note:** Error `1003` (`403 Forbidden`) with `"This API key is not allowed from this IP address."` means the key's IP allowlist in the ArzDigital Console does not include the caller's outbound IP (e.g., local machine vs. production server or VPN). Update the allowlist in `https://console.arzdigital.com/keys/` or call from the allowed server.

## Core Conventions

- **Base URL:** `https://api.arzdigital.com`
- **Optional Header:** `Accept-Language: fa-IR` for Persian `display_name` (falls back to `en-US`).
- **Units:**
  - `price`: USD
  - `price_irt`: Iranian **Toman** (multiply by `10` for Rial/IRR)
  - On `/v1/assets/{slug}/chart` and `/v1/assets/{slug}/ath-atl`: each point has `price_usd` and `irt_rate` (*whole Toman per 1 USD*). Compute the point's Toman price as `price_usd * irt_rate`.
- **Freshness:** Market prices update every few minutes; always surface or check `updated_at` (ISO 8601 UTC) in cached payloads.
- **Error check order:** Check the HTTP status code **first**. On success, `status` is `"success"`; on error, `status` is an object: `{"status":{"error_code":1005,"error_message":"..."}}`.

## Priority Endpoints for Shadi Gold

| Method & Path | Cost (Credits) | Purpose |
| :--- | :--- | :--- |
| `GET /v1/prices?slugs=...` | **1 flat** (up to 100 slugs) | **Best for live ticker & calculator.** Batch gold, coins, silver, USD, and FX in a single call. |
| `GET /v1/key/info` | **0 (free)** | Check plan, balance, reset time, and per-minute rate limit. Works even at 0 balance or expired plan (still counts toward RPM limit). |
| `GET /v1/assets` | `ceil(rows / 100)` | Search/filter assets (`search`, `type=commodity\|fiat\|coin\|index\|all`, `limit=1..1000`, `offset`, `sort`). |
| `GET /v1/assets/{slug}` | **1 flat** | Full metadata + all period metrics (`1h`, `24h`, `7d`, `30d`, `3m`, `1y`, `ytd`, `all`) in USD & IRT. Reserved slugs (`advance`, `mapped`, `mapped-lite`, `top-50`, `top-100`, `top-200`, `top-500`) return `1009`. |
| `GET /v1/assets/{slug}/chart` | `ceil(points / 100)` | Historical price chart. Pass **either** `range` (`1d`, `7d`, `1m`, `3m`, `6m`, `1y`, `all`) **or** `from` + `to` + `interval` (`5m`, `30m`, `2h`, `6h`, `12h`, `1d`, `2d`, `3d`, `7d`, `30d`, `60d`), max 1,000 points. Never combine both forms. |
| `GET /v1/assets/{slug}/price-changes` | **1 flat** | Period % changes in USD (`priceChangePercent*`) and IRT (`priceChangePercentIrt*`). |
| `GET /v1/assets/{slug}/ath-atl` | **1 flat** | Highs/lows per range (`1d`, `1y`, `all`, etc.) in USD and IRT. |
| `GET /v1/gold-platforms` | `ceil(rows / 100)` | List Iranian gold trading platforms (fees, custody, min redemption mg, supported assets). |
| `GET /v1/gold-platforms/{slug}` | **1 flat** | Single gold platform details (e.g., `igolden`). |
| `GET /v1/gold-platforms/{slug}/assets` | `ceil(rows / 100)` | Assets and buy/sell fee terms offered by a gold platform. |

Other groups available on the same API (28 endpoints total): Rankings (`/v1/rankings` / top assets), Exchanges (`country=IR`), Trading pairs, Networks, Tags, Wallets, and Global market stats (`/v1/global/...`). See `https://console.arzdigital.com/en/docs/` for full specs.

## Verified Gold, Coin, Silver & FX Slugs

See [references/slugs.md](references/slugs.md) for the complete verified slug table. Most-used batch for Shadi Gold:

```text
gold-gerami-18,gold-gerami-24,melted-gold-mithqal,gold-ounce,emami-gold,azadi-gold-full,azadi-gold-half,azadi-gold-quarter,gerami-gold,silver-ounce,united-states-dollar,euro,united-arab-emirates-dirham
```

**Single-call cost:** 13 slugs in one `/v1/prices` request = **1 credit total** (not 13!).

## Credits, Rate Limits & Response Headers

Every response includes:

- `X-Credits-Charged`: Credits spent (`0` on every non-200 response or empty list).
- `X-Credits-Remaining`: Remaining account balance (can briefly go negative on concurrent calls hitting zero).
- `X-RateLimit-Limit`: Requests per minute allowed for this key.
- `X-RateLimit-Remaining`: Requests left in the current window.
- `X-RateLimit-Reset`: Unix timestamp (seconds) when room opens again.

Credit formula:

```text
credits = max(min_credits, ceil(items / 100)) * multiplier   // multiplier is currently 1
```

Note on `/v1/prices`: unknown slugs are silently omitted from `data`, and the call still costs `1` credit even if none of the slugs exist.

## Error Codes (All Free — 0 Credits)

| Code | HTTP | Name | Action |
| :--- | :--- | :--- | :--- |
| `1001` | `400` | `bad_request` | Fix missing/invalid parameters (e.g., combining `range` with `from`/`to`/`interval`). |
| `1002` | `401` | `invalid_key` | Ensure `X-API-Key` header is present and valid. |
| `1003` | `403` | `key_disabled` | Key was revoked/disabled **or** caller IP is not in the key's allowlist. |
| `1004` | `402` | `plan_expired` | Subscription + 3-day grace period ended; renew plan. |
| `1005` | `402` | `out_of_credits` | Out of credits or insufficient for max call cost; reduce limit/range or top up. |
| `1006` | `429` | `rate_limited` | Respect `Retry-After` / `X-RateLimit-Reset` with backoff. |
| `1007` | `403` | `history_depth_exceeded` | Requested chart window is older than the plan allows (never silently truncated). |
| `1008` | `502/503/504` | `upstream_error` | Transient upstream failure; retry with short backoff and serve stale cache. |
| `1009` | `404` | `not_found` | Slug/name does not exist (or reserved slug). |

## Recommended Backend Caching Pattern (Shadi Gold)

Because market prices refresh every few minutes and plans enforce RPM + credit quotas:

1. **Batch all shop assets** into a single `GET /v1/prices?slugs=...` call with `Accept-Language: fa-IR`.
2. **Cache server-side** (e.g., 2–5 minutes TTL in Redis, SQLite, or JSON file cache) — one upstream call serves all concurrent visitors.
   - At 3-minute polling = ~480 calls/day (fits comfortably in paid plans); at 5-minute polling = ~288 calls/day (**even fits the 300/day free plan!**).
3. **Stale-while-revalidate / graceful fallback:** On `1006`, `1008`, or network timeout, serve the last cached payload along with its original `updated_at` timestamp so the shop UI never breaks and visibly indicates freshness.
4. **Never pass `?api_key=`** and never trigger upstream refreshes directly from unthrottled client requests.

### Quick Node.js Example

```js
const BASE_URL = process.env.ARZDIGITAL_API_BASE_URL || 'https://api.arzdigital.com';
const API_KEY = process.env.ARZDIGITAL_API_KEY;

export async function fetchShopPrices(slugs) {
  if (!API_KEY) throw new Error('Missing ARZDIGITAL_API_KEY');
  const url = `${BASE_URL}/v1/prices?slugs=${encodeURIComponent(slugs.join(','))}`;
  const res = await fetch(url, {
    headers: {
      'X-API-Key': API_KEY,
      'Accept-Language': 'fa-IR',
    },
    signal: AbortSignal.timeout(10_000),
  });
  const body = await res.json();
  if (!res.ok || body.status !== 'success') {
    const err = body?.status;
    throw new Error(`ArzDigital API ${res.status} (${err?.error_code}): ${err?.error_message}`);
  }
  return {
    data: body.data,
    creditsRemaining: Number(res.headers.get('X-Credits-Remaining')),
    rateRemaining: Number(res.headers.get('X-RateLimit-Remaining')),
  };
}
```

### Quick PHP Example (XAMPP / Apache)

```php
<?php
$baseUrl = $_ENV['ARZDIGITAL_API_BASE_URL'] ?? 'https://api.arzdigital.com';
$apiKey  = $_ENV['ARZDIGITAL_API_KEY'] ?? '';

$slugs = 'gold-gerami-18,melted-gold-mithqal,emami-gold,azadi-gold-half,azadi-gold-quarter,gerami-gold,united-states-dollar';
$ch = curl_init("{$baseUrl}/v1/prices?slugs=" . rawurlencode($slugs));
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 10,
    CURLOPT_HTTPHEADER => [
        "X-API-Key: {$apiKey}",
        "Accept-Language: fa-IR",
    ],
]);
$raw = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);
$json = json_decode($raw, true);
if ($httpCode !== 200 || ($json['status'] ?? null) !== 'success') {
    // Handle error and fall back to cached file
}
```

## Optional MCP Server

ArzDigital also exposes an MCP server for AI agents at `POST https://api.arzdigital.com/mcp` using `Authorization: Bearer <ARZDIGITAL_API_KEY>`. Tool calls share the same credits and rate limits as REST calls.
