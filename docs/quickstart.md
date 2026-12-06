# Quickstart

Official TypeScript SDK (`@frihet/sdk`) and CLI (`frihet`) for the [Frihet REST API](https://api.frihet.io/v1). Supports Node.js >= 18 with dual ESM/CJS output and zero runtime dependencies in the SDK.

## 1. Create an API key

Create an API key in Frihet at **`https://app.frihet.io/settings/api`** (keys start with `fri_`).

Export it in your environment:

```bash
export FRIHET_API_KEY="fri_your_api_key_here"
```

> **Note:** `/settings/security` is a different screen and does not issue API keys. Always use `https://app.frihet.io/settings/api`.

## 2. Install and run with the TypeScript SDK

```bash
npm install @frihet/sdk
```

Initialize the `Frihet` client (all requests send `X-API-Key: <apiKey>` against `https://api.frihet.io/v1` by default):

```typescript
import Frihet from '@frihet/sdk';

const frihet = new Frihet({
  apiKey: process.env.FRIHET_API_KEY!,
  // Optional overrides:
  // baseUrl: 'https://api.frihet.io/v1',
  // timeout: 30_000,
});

// 1. Orient: read business fiscal zone, series, and plan context
const context = await frihet.intelligence.context();
console.log(context.business, context.defaults);

// 2. Read existing invoices
const page = await frihet.invoices.list({ limit: 10 });
console.log(`Loaded ${page.data.length} of ${page.total} invoices`);

// 3. Create an invoice draft (omitting `status` defaults to 'draft')
const draft = await frihet.invoices.create({
  clientName: 'Acme Corp',
  items: [{ description: 'Advisory retainer', quantity: 10, unitPrice: 150 }],
  taxRate: 21,
  dueDate: '2026-12-31',
});

console.log('Draft created:', draft.id, draft.status, draft.total);
```

### Agent safety rule: draft, show, stop

`POST /v1/invoices` and `POST /v1/quotes` default to `status: 'draft'` when `status` is omitted. A draft has no fiscal number and no VeriFactu hash, and nothing is emailed or filed.

Present the draft ID and totals to the user and wait for explicit confirmation before calling side-effecting operations such as:

- `frihet.invoices.send(...)` / `frihet.quotes.send(...)`
- `frihet.invoices.markPaid(...)`
- `frihet.invoices.submitFace(...)` / `frihet.invoices.submitTicketBai(...)`
- `frihet.deposits.apply(...)` / `frihet.deposits.refund(...)`
- `frihet.banking.matchTransaction(...)`
- `frihet.webhooks.create(...)` / `frihet.webhooks.update(...)` / `frihet.webhooks.del(...)`

## 3. Install and run with the CLI

Run immediately without writing a config file:

```bash
export FRIHET_API_KEY="fri_your_api_key_here"
npx -y frihet status --json
```

Or install globally:

```bash
npm install -g frihet
frihet status --json
frihet invoices list --status overdue --json
```

For unattended scripts and AI agents, never call interactive `frihet login`. Rely on `FRIHET_API_KEY` and `--json`. When no credential is available, `frihet` exits with code `1` and writes a JSON recovery object to `stderr`:

```json
{
  "error": {
    "code": "FRIHET_API_KEY_MISSING",
    "message": "No API key found",
    "obtainAt": "https://app.frihet.io/settings/api",
    "recovery": [
      { "action": "set_env", "env": { "FRIHET_API_KEY": "fri_<key>" }, "interactive": false },
      { "action": "run_command", "command": "frihet login", "interactive": true }
    ],
    "exitCode": 1
  }
}
```

## Next steps

- [SDK Workflows](./sdk-workflows.md) — invoices, expenses, webhooks, HMAC verification, cursor/offset pagination, idempotency, and error recovery
- [CLI Workflows](./cli-workflows.md) — terminal commands, `--json` output, filtering, and shell error handling
