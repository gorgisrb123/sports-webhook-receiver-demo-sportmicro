---
title: "How to Build a Sports Webhook Receiver Demo with Sportmicro"
description: "Learn how to build a small TypeScript and Express integration with a documented sports-data endpoint, a generic webhook receiver, and deterministic offline tests."
tags: typescript, api, opensource
published: false
---

# How to Build a Sports Webhook Receiver Demo with Sportmicro

Sports API examples often begin with one request and one success response. That is useful for learning an endpoint, but it leaves some practical questions unanswered: what if upstream data is unavailable, how do we prevent invalid parameters from triggering a request, and how can the test suite run without credentials?

This walkthrough builds those boundaries into a compact TypeScript and Express demo. The example uses Sportmicro's documented football `GET /matches` resource and a separate, generic JSON intake route. It does **not** pretend that the provider has documented a particular webhook event format or subscription mechanism.

## Start with the actual API contract

Before writing a client, check the endpoint reference. The [Sportmicro football OpenAPI documentation](https://docs.sportmicro.com/openapi/football.json) lists `GET /matches`, its pagination parameters, and filters such as `season_id` and `tournament_id`. Shared pagination notes set the maximum and default page size at 50. The supplied OpenAPI reference does not declare a security scheme.

That last detail matters. A sample should not invent a bearer token header just because an environment variable happens to be named `API_KEY`. Keep credentials out of browser code, and only send them using an authentication mechanism that your account documentation actually specifies. This demo leaves `SPORTMICRO_API_KEY` unused rather than asserting unsupported authentication behavior.

## Put transport configuration in one place

The API client should know the upstream base URL and timeout. The rest of the Express app can then depend on a client interface, not on global request logic.

```ts
export function createSportmicroClient(
  baseURL = process.env.SPORTMICRO_BASE_URL ?? 'https://football.sportmicro.com'
): AxiosInstance {
  return axios.create({
    baseURL,
    timeout: 10_000,
    headers: { Accept: 'application/json' }
  });
}
```

A factory is useful here for two reasons: the production app gets a configured default client, while tests can provide a fake transport at the boundary. There is no need for tests to contact a live data provider.

## Validate inputs before making network calls

The route accepts only documented query parameters. Resource identifiers are transformed to the documented `eq.` filter syntax; pagination and language values pass through. One small but valuable guard is checking the provider's page-size ceiling before the request:

```ts
if (query.limit && (!/^\d+$/.test(query.limit) || Number(query.limit) > 50)) {
  res.status(400).json({ error: 'limit must be an integer from 0 to 50.' });
  return;
}
```

This is not a replacement for full input validation in a larger service. It does mean a plainly invalid request fails locally instead of spending a network request and returning an avoidable upstream error.

The app makes the provider call with the requested documented resource:

```ts
const response = await client.get('/matches', { params: query });
res.status(200).json(response.data);
```

The API reference describes the response as an array of objects without defining the object fields in the supplied material. For that reason, this proxy preserves the JSON response instead of making assumptions about team-name, score, or timestamp properties.

## Model upstream failure explicitly

A provider request can fail because of connectivity, availability, or an account-level issue. Returning an error page or a successful empty array would obscure what happened. This server responds with a gateway status and a simple actionable message:

```ts
catch {
  res.status(502).json({
    error: 'Sportmicro could not provide match data. Try again later or check API availability.'
  });
}
```

A successful empty array remains a successful empty array. That distinction lets a caller render “no matches returned” separately from “the upstream request failed.”

## Keep webhook intake honest and small

A generic receiver route can be useful as a starting point for application wiring:

```ts
app.post('/webhooks/ingest', (req, res) => {
  if (!req.is('application/json') || req.body === undefined) {
    res.status(415).json({ error: 'Send a JSON request body.' });
    return;
  }
  res.status(202).json({ accepted: true });
});
```

An acknowledgement is not a production webhook implementation. This example does not authenticate a sender, verify signatures, store a delivery, or deduplicate retries. Those behaviors depend on the real sender contract and should be implemented before exposing a receiver publicly. Treating them as absent is safer than fabricating event fields or pretending that a particular provider webhook exists.

## Test outcomes without live data

Inject a tiny fake into the route tests:

```ts
const get = jest.fn();
const client = { get } as unknown as AxiosInstance;
const app = createApp(client);
```

Then make the success and failure behavior deterministic:

```ts
get.mockResolvedValue({ data: [{ id: 42 }] });
const success = await request(app).get('/api/matches?season_id=2025&limit=10');
expect(success.status).toBe(200);
expect(get).toHaveBeenCalledWith('/matches', {
  params: { limit: '10', season_id: 'eq.2025' }
});

get.mockRejectedValue(new Error('network unavailable'));
const failed = await request(app).get('/api/matches');
expect(failed.status).toBe(502);
```

The tests also cover the page-size guard and the generic webhook acknowledgment. These cases exercise behavior at the boundary without pretending the test data came from a live match. That makes the test suite safe to run in CI without secrets or external services.

## Run the demo

Install and compile with Node.js 18 or newer:

```sh
npm install
cp .env.example .env
npm run build
npm start
```

The server defaults to port `3000`. `SPORTMICRO_BASE_URL` can be set for a compatible host, and `PORT` changes the local listener. Try `GET http://localhost:3000/api/matches?limit=10&lang=en` or send a JSON body to `POST /webhooks/ingest`. `npm test` runs the offline Jest suite.

## The important boundary

This project is a small server-side integration demonstration, not a multi-sport dashboard or a complete webhook delivery platform. Its useful lesson is the boundary: use documented resources and parameters, centralize transport setup, preserve upstream data when fields are unspecified, distinguish empty results from failures, and test through an injected transport.

For current products, endpoints, and account setup, visit [Sportmicro](https://sportmicro.com) and consult the [football API documentation](https://docs.sportmicro.com/openapi/football.json). Extend the sample only when the relevant API contract is available, and keep authentication, retries, storage, and delivery guarantees explicit rather than implied.
