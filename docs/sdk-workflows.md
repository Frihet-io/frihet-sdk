# SDK Workflows (`@frihet/sdk`)

All examples below use exported symbols from `@frihet/sdk`.

## Client configuration & per-request options

```typescript
import Frihet, { type RequestOptions } from '@frihet/sdk';

const frihet = new Frihet({
  apiKey: process.env.FRIHET_API_KEY!,
  baseUrl: 'https://api.frihet.io/v1', // default
  timeout: 30_000,                       // default in ms
});

const opts: RequestOptions = {
  timeout: 60_000,
  idempotencyKey: '550e8400-e29b-41d4-a716-446655440000', // <= 64 chars
};
```

Every authenticated request sends `X-API-Key: <apiKey>`.

---

## Invoices (`frihet.invoices`)

```typescript
import Frihet, { type CreateInvoiceParams } from '@frihet/sdk';

const frihet = new Frihet({ apiKey: process.env.FRIHET_API_KEY! });

// List with filters
const overdue = await frihet.invoices.list({
  status: 'overdue',
  from: '2026-01-01',
  to: '2026-12-31',
  limit: 25,
});

// Search by text
const matches = await frihet.invoices.search('Acme', { limit: 10 });

// Retrieve a single invoice
const invoice = await frihet.invoices.retrieve('inv_123');

// Create a draft invoice (status defaults to 'draft')
const payload: CreateInvoiceParams = {
  clientName: 'Acme Corp',
  clientTaxId: 'B12345678',
  clientLocation: 'peninsula', // 'peninsula' | 'canarias' | 'ceuta_melilla' | 'eu' | 'world'
  items: [
    { description: 'Platform engineering', quantity: 20, unitPrice: 120 },
  ],
  taxRate: 21,
  dueDate: '2026-12-31',
};
const created = await frihet.invoices.create(payload, {
  idempotencyKey: '550e8400-e29b-41d4-a716-446655440001',
});

// Update draft notes or due date
await frihet.invoices.update(created.id, { notes: 'PO #4821' });

// Download PDF bytes
const pdfBuffer: ArrayBuffer = await frihet.invoices.pdf(created.id);

// Batch create (preserves data, summary, and meta)
const batch = await frihet.invoices.createBatch([payload]);
console.log(batch.summary); // { total, succeeded, failed }
```

### Human-confirmed invoice actions & compliance

Only run these after explicit user confirmation:

```typescript
// Email the invoice to the client
await frihet.invoices.send(created.id, {
  recipientEmail: 'billing@acme.com',
  locale: 'en',
});

// Record payment
await frihet.invoices.markPaid(created.id, '2026-12-10');

// Create a credit note (factura rectificativa) against a non-draft, non-cancelled invoice
await frihet.invoices.creditNote(created.id, {
  reason: 'discount',
});

// Apply EU Late Payment Directive fee
await frihet.invoices.lateFee(created.id);
```

Read-only fiscal and e-invoice helpers:

```typescript
// VeriFactu tracking status (read-only)
const vf = await frihet.fiscal.verifactuStatus(created.id);

// Stored e-invoice XML / Factur-X PDF bytes (read-only)
const xml = await frihet.invoices.xml(created.id);

// FACe & TicketBAI stored status (read-only)
const face = await frihet.invoices.faceStatus(created.id);
const tbai = await frihet.invoices.ticketBaiStatus(created.id);
```

> **Fiscal scope:** Frihet supports VeriFactu for AEAT-subject Spanish taxpayers, does not submit AEAT VeriFactu records for the Canary Islands (`canarias` / IGIC) fiscal zone, and does not submit invoices to TicketBAI / BATUZ.

---

## Expenses (`frihet.expenses`)

```typescript
// Create an expense
const expense = await frihet.expenses.create({
  description: 'Cloud hosting (December)',
  amount: 249.0,
  category: 'software',
  vendor: 'Cloud Provider Inc.',
  date: '2026-12-01',
  tax: 52.29,
  taxType: 'IVA', // 'IVA' | 'IGIC' | 'IPSI' | 'Exento'
  taxDeductible: true,
});

// List and search expenses
const recent = await frihet.expenses.list({ from: '2026-12-01', limit: 20 });
const cloudExpenses = await frihet.expenses.search('Cloud', { limit: 10 });

// Attach an uploaded file reference
const upload = await frihet.expenses.createAttachmentUpload({
  fileName: 'receipt-dec.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 42_100,
});
await frihet.expenses.addAttachment(expense.id, {
  fileReferenceId: upload.fileReferenceId,
});

// Mark an expense as billable to a client (and unmark if needed)
await frihet.expenses.markBillable(expense.id, { clientId: 'cli_123', markup: 10 });
await frihet.expenses.unmarkBillable(expense.id);
```

---

## Webhooks & HMAC-SHA256 verification

> **Important:** `name` is **required** when creating a webhook (`POST /v1/webhooks` rejects requests without `name` with HTTP 400).

```typescript
import Frihet, {
  Webhooks,
  webhookSignatureVerify,
  type WebhookEventName,
} from '@frihet/sdk';

const frihet = new Frihet({ apiKey: process.env.FRIHET_API_KEY! });

const events: WebhookEventName[] = ['invoice.created', 'invoice.paid'];

const webhook = await frihet.webhooks.create({
  name: 'Billing ERP Sync',
  url: 'https://example.com/webhooks/frihet',
  events: ['invoice.created', 'invoice.paid'],
});

// List webhooks
const webhooks = await frihet.webhooks.list({ limit: 20 });
```

### Verifying `X-Frihet-Signature`

Always pass the **raw request body** (never re-serialize parsed JSON) to verification:

**Option A — Synchronous Node helper (`webhookSignatureVerify`):**

Supports `timestamp=<unix>, signature=<hex64>`, `sha256=<hex64>`, and bare 64-char hex, with replay protection (default `300` seconds) and constant-time `timingSafeEqual`:

```typescript
import { webhookSignatureVerify } from '@frihet/sdk';

// In an HTTP handler where `rawBody` is the exact utf-8 payload string
const isValid = webhookSignatureVerify({
  payload: rawBody,
  signature: req.headers['x-frihet-signature'] as string,
  secret: process.env.FRIHET_WEBHOOK_SECRET!,
  maxAgeSeconds: 300,
});

if (!isValid) {
  return res.status(401).send('Invalid webhook signature');
}
```

**Option B — Cross-runtime async helper (`Webhooks.verifySignature`):**

```typescript
import { Webhooks } from '@frihet/sdk';

const isValid = await Webhooks.verifySignature(
  rawBody,
  req.headers['x-frihet-signature'] as string,
  process.env.FRIHET_WEBHOOK_SECRET!,
);
```

---

## Pagination

Every `list()` and `search()` method returns `Page<T>`:

```typescript
export interface Page<T> {
  data: T[];
  total: number;
  limit: number;
  offset: number;
  hasMore?: boolean;
  nextCursor?: string;
}
```

### Cursor-based loop (recommended when `nextCursor` is returned)

```typescript
import type { Invoice } from '@frihet/sdk';

async function fetchAllInvoices(frihet: Frihet): Promise<Invoice[]> {
  const all: Invoice[] = [];
  let cursor: string | undefined;

  do {
    const page = await frihet.invoices.list({ limit: 50, cursor });
    all.push(...page.data);
    cursor = page.hasMore ? page.nextCursor : undefined;
  } while (cursor);

  return all;
}
```

### Offset-based loop & field projection

```typescript
let offset = 0;
const limit = 50;

while (true) {
  const page = await frihet.expenses.list({
    limit,
    offset,
    fields: 'id,description,amount,date',
  });
  for (const item of page.data) {
    console.log(item.id, item.amount);
  }
  offset += page.data.length;
  if (offset >= page.total || page.data.length === 0) break;
}
```

---

## Idempotency, retries & error recovery

### Built-in retry & idempotency behavior

- **Automatic `Idempotency-Key`**: When calling `POST` without an explicit `idempotencyKey`, the SDK generates one cryptographically strong UUIDv4 via `crypto.randomUUID()` / `node:crypto` and reuses that exact key across every retry of the logical request.
- **Retry rules (`MAX_RETRIES = 3`)**:
  - `429 Too Many Requests`: Retried for all HTTP methods (Frihet rate-limits before handler dispatch). Uses the integer `Retry-After` header when `<= 60` seconds; if `Retry-After > 60` seconds, the SDK does not sleep and immediately throws `RateLimitError` (`err.retryAfter`).
  - `500`, `502`, `503`, `504` and network errors: Retried with exponential backoff (`1s`, `2s`, `4s`) **only** for `GET` and idempotency-protected `POST`. Never retried for `PATCH` or `DELETE`.
- **Do not add your own retry loop** around SDK calls.

### Typed error handling & 409 reconciliation

```typescript
import Frihet, {
  APIError,
  AuthenticationError,
  CapabilityUnavailableError,
  ConflictError,
  NotFoundError,
  RateLimitError,
  TeamSeatLimitError,
  TimeoutError,
  ValidationError,
} from '@frihet/sdk';

const frihet = new Frihet({ apiKey: process.env.FRIHET_API_KEY! });
const idempotencyKey = '550e8400-e29b-41d4-a716-446655440099';

try {
  const inv = await frihet.invoices.create(
    {
      clientName: 'Acme Corp',
      items: [{ description: 'Audit', quantity: 1, unitPrice: 500 }],
    },
    { idempotencyKey },
  );
  console.log(inv.id);
} catch (err) {
  if (err instanceof AuthenticationError) {
    // 401 — verify FRIHET_API_KEY at https://app.frihet.io/settings/api
  } else if (err instanceof ValidationError) {
    // 400 / 422 — inspect err.details
    console.error('Invalid payload:', err.details);
  } else if (err instanceof NotFoundError) {
    // 404 — resource ID does not exist
  } else if (err instanceof RateLimitError) {
    // 429 — retries exhausted or Retry-After > 60s
    console.error(`Rate limited; retry after ${err.retryAfter ?? 'unknown'}s`);
  } else if (err instanceof TeamSeatLimitError) {
    // 409 — workspace seat cap reached
  } else if (err instanceof ConflictError) {
    // 409 — e.g. IDEMPOTENCY_REQUEST_IN_PROGRESS or IDEMPOTENCY_KEY_REUSED.
    // Reconcile by reading back server state; NEVER blindly retry with a fresh key.
    const existing = await frihet.invoices.list({ q: 'Acme Corp', limit: 5 });
    console.log('Reconciled invoices:', existing.data, 'requestId:', err.requestId);
  } else if (err instanceof CapabilityUnavailableError) {
    // Local pre-flight guard: backend does not serve this route (no HTTP call sent)
    console.error(err.capability, err.reason);
  } else if (err instanceof TimeoutError) {
    // Request exceeded timeout or caller AbortSignal aborted
  } else if (err instanceof APIError) {
    console.error(`API error ${err.status} (${err.code}) [${err.requestId}]: ${err.message}`);
  } else {
    throw err;
  }
}
```

### Critical 409 rule: `IDEMPOTENCY_REQUEST_IN_PROGRESS`

If a `POST` request fails with `409 Conflict` (`IDEMPOTENCY_REQUEST_IN_PROGRESS`), the original request is either still executing or its response could not be recorded. **Do not retry with a new `Idempotency-Key`** — a fresh key can create a duplicate fiscal document. Instead, query the collection (`list()` / `search()`) or `retrieve()` the resource to determine its actual state.

---

## Other SDK resources & helpers

| Surface | Purpose |
|---|---|
| `frihet.clients` | Clients CRUD plus CRM `contacts`, `activities`, and `notes` |
| `frihet.vendors` | Vendor CRUD and search |
| `frihet.products` | Product catalog CRUD and search |
| `frihet.quotes` | Quote CRUD, search, `pdf()`, and `send()` |
| `frihet.intelligence` | `context()`, `summary()`, `monthly()`, `quarterly()` |
| `frihet.banking` | Bank accounts, transactions, `categorizeTransaction()`, `matchTransaction()`, `transactionSuggestions()`, and rules (statement import / API reconciliation; no live PSD2 bank feeds) |
| `frihet.deposits` | Customer deposits (`list`, `retrieve`, `create`, `update`, `del`, `apply`, `refund`) |
| `frihet.team` | Team members (`list`, `invite`, `updateRole`, `remove`) |
| `frihet.gestoria` | Accountant consolidated aging (`aging`) |
| `frihet.search` | Workspace-wide global search (`frihet.search.global(query, params)`) |
| `frihet.pos` / `frihet.kitchen` | POS terminals/sales/sessions and Kitchen KDS stations/menu/tickets |
| `frihet.stay` / `frihet.channels` | Hospitality resources (runtime-truth guarded via `CapabilityUnavailableError`) |
| Standalone helpers | `createLeaveRequest`, `approveLeave`, `rejectLeave`, `listBankRules`, `createBankRule`, `bankRuleSimulate`, `periodCloseStatus`, `webhookSignatureVerify` |
