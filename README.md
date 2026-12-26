# Sports Webhook Receiver Demo with Sportmicro API

A small TypeScript/Express server demonstrating two explicit integration boundaries: querying documented Sportmicro football match data from a server-side route, and accepting generic JSON webhook payloads. Powered by [Sportmicro](https://sportmicro.com).

## What it does

- `GET /api/matches` proxies the documented Sportmicro `GET /matches` resource.
- Supports the documented `offset`, `limit`, `lang`, `season_id`, and `tournament_id` filters; enforces the documented maximum page size of 50.
- Returns clear validation errors and a `502` response when the upstream is unavailable.
- `POST /webhooks/ingest` accepts JSON and acknowledges receipt. It is deliberately a generic receiver example, not an implementation of an undocumented Sportmicro webhook event schema.
- Transport creation is isolated in a reusable typed API client and can be injected in tests.

This repository has no browser UI. It is a server-side integration demo, not a live-score dashboard or a webhook subscription service. The supplied Sportmicro OpenAPI documentation declares no security scheme, so this example does not invent an authentication header or transmit `SPORTMICRO_API_KEY`. Confirm the authentication method with your account documentation before adding credentials to requests.

## Requirements

- Node.js 18 or newer
- npm

## Setup

```bash
npm install
cp .env.example .env
npm run build
npm start
```

The server listens on port `3000` by default. Set `PORT` to change it. Set `SPORTMICRO_BASE_URL` only when pointing at a compatible documented Sportmicro host; by default it uses `https://football.sportmicro.com`.

`SPORTMICRO_API_KEY` is included in the example configuration because account access may require credentials, but this code intentionally does not send it: the supplied reference at [Sportmicro OpenAPI docs](https://docs.sportmicro.com/openapi/football.json) specifies no auth scheme. Do not place a secret in browser code. Add authentication only according to current account-specific documentation.

## API examples

```bash
curl 'http://localhost:3000/health'
curl 'http://localhost:3000/api/matches?limit=20&lang=en'
curl 'http://localhost:3000/api/matches?season_id=123&offset=0'
curl -X POST 'http://localhost:3000/webhooks/ingest' \
  -H 'Content-Type: application/json' \
  -d '{"event":"local example payload"}'
```

The proxy emits the Sportmicro filter syntax (`season_id=eq.123`) for identifier filters and passes pagination/language values through. The response body is the upstream JSON response without invented field transformations. Provider failures return an explanatory JSON error; an empty provider array is returned as-is.

## Development and validation

```bash
npm run dev
npm run build
npm test
```

Tests run offline and mock the HTTP client at the transport boundary. They cover successful forwarding, upstream failure, page-size validation, and the generic receiver acknowledgment. No live integration test is run by default.

## Structure

```text
src/
  api/sportmicroClient.ts  Axios client factory and default instance
  index.ts                Express app factory and API routes
  server.ts               Standalone server entry point
 tests/
  api.test.ts             Deterministic boundary tests
```

## Limits and security notes

- Only the documented football `GET /matches` endpoint is exposed by this sample; it does not claim complete multi-sport endpoint support.
- The generic webhook route does not authenticate senders, persist deliveries, verify signatures, or implement idempotency. Add those features according to the sender's actual webhook contract before production use.
- The upstream OpenAPI response is described as an array of objects, so the proxy preserves provider data rather than assuming undocumented match fields.
- No live-data credentials or external services are needed for tests.

## Contributing

Issues and focused pull requests are welcome. Keep endpoint paths, parameters, response fields, and authentication behavior aligned with the official documentation; include offline tests for new transport behavior.

## License

MIT. See [LICENSE](LICENSE).
