# CLI Workflows (`frihet`)

The `frihet` CLI wraps `@frihet/sdk` for interactive terminal workflows and non-interactive automation.

## Authentication & environment variables

| Variable | Purpose |
|---|---|
| `FRIHET_API_KEY` | API key (`fri_...`) from `https://app.frihet.io/settings/api` |
| `FRIHET_API_URL` | Optional custom API base URL (defaults to `https://api.frihet.io/v1`) |

For interactive human setup (saves to `~/.frihet/config.json` with mode `0600`):

```bash
frihet login
# or non-interactively with an explicit flag:
frihet login --key "fri_your_api_key_here"
```

For scripts, CI, and AI agents, set `FRIHET_API_KEY` directly and append `--json`:

```bash
export FRIHET_API_KEY="fri_your_api_key_here"
npx -y frihet status --json
```

---

## Business health & global search

```bash
# Quick business health check (context + current month summary)
frihet status
frihet status --month 2026-12 --json

# Global search across invoices, expenses, vendors, clients, and products
frihet search "Acme"
frihet search "Acme" --types invoices,clients --limit 25 --offset 0 --json
```

---

## Invoices

```bash
# List and filter invoices
frihet invoices list
frihet invoices list --status overdue --limit 20 --json
frihet invoices list --from 2026-01-01 --to 2026-12-31 -q "Acme" --json

# Retrieve one invoice
frihet invoices get <id> --json

# Create a draft invoice (repeatable --item "description,qty,price")
frihet invoices create \
  --client "Acme Corp" \
  --item "Consulting,10,150" \
  --item "Setup fee,1,300" \
  --tax 21 \
  --due 2026-12-31 \
  --notes "Net 30"

# Update a draft invoice
frihet invoices update <id> --notes "PO #4821" --tax 21

# Download PDF
frihet invoices pdf <id> --output ./invoice.pdf

# Human-confirmed actions: send email or mark paid
frihet invoices send <id> --to billing@acme.com --message "Attached is your invoice."
frihet invoices paid <id> --date 2026-12-10

# Delete a draft invoice
frihet invoices delete <id>
```

---

## Expenses

```bash
# List and search expenses
frihet expenses list --limit 20 --json
frihet expenses list --from 2026-12-01 --to 2026-12-31 -q "hosting" --json

# Retrieve an expense
frihet expenses get <id> --json

# Create an expense
frihet expenses create \
  --desc "Cloud infrastructure" \
  --amount 249.00 \
  --category software \
  --vendor "Cloud Provider" \
  --date 2026-12-01 \
  --tax 52.29

# Update or delete an expense
frihet expenses update <id> --tax-type IVA --deductible true
frihet expenses delete <id>
```

---

## Clients, quotes, products & vendors

```bash
# Clients and CRM subcommands
frihet clients list --limit 20 --json
frihet clients create --name "Acme Corp" --email billing@acme.com --tax-id B12345678 --zone peninsula
frihet clients contacts list --client <clientId> --json
frihet clients contacts create --client <clientId> --name "Jane Doe" --email jane@acme.com --role CFO --primary
frihet clients activities list --client <clientId> --json
frihet clients activities create --client <clientId> --type call --title "Q4 renewal call"
frihet clients notes list --client <clientId> --json
frihet clients notes create --client <clientId> --content "Prefers monthly billing"

# Quotes
frihet quotes list --status sent --json
frihet quotes get <id> --json
frihet quotes create --client "Acme Corp" --item "Implementation,1,2400" --tax 21 --valid-until 2026-12-31
frihet quotes pdf <id> --output ./quote.pdf
frihet quotes send <id> --to billing@acme.com

# Products & vendors
frihet products list --json
frihet products create --name "Retainer" --price 1500 --sku RET-01 --tax 21
frihet vendors list --json
frihet vendors create --name "Cloud Provider" --email billing@provider.com --tax-id US123456
```

---

## Webhooks

> **API requirement:** `POST /v1/webhooks` requires a `name` field. Always pass `--name` when creating a webhook via CLI.

```bash
# List webhooks
frihet webhooks list --limit 20 --json

# Create a webhook (--events accepts space-separated event names)
frihet webhooks create \
  --name "ERP Billing Sync" \
  --url "https://example.com/webhooks/frihet" \
  --events invoice.created invoice.paid

# Inspect, update, or delete
frihet webhooks get <id> --json
frihet webhooks update <id> --status paused
frihet webhooks delete <id>
```

---

## Banking & fiscal inspection (read-only)

```bash
# Inspect bank accounts and imported/API bank transactions
frihet banking accounts --active --limit 20 --json
frihet banking transactions --account <accountId> --reconciled false --limit 50 --offset 0 --json

# Check stored fiscal compliance status (read-only)
frihet fiscal verifactu-status <invoiceId> --json
frihet fiscal face-status <invoiceId> --json
frihet fiscal ticketbai-status <invoiceId> --json
```

---

## Error handling & exit codes

- Every CLI failure prints an `Error ...` line to `stderr` and exits with code `1`.
- Missing credentials (`FRIHET_API_KEY` unset and `~/.frihet/config.json` absent) also print a single-line JSON object to `stderr` with `error.code === "FRIHET_API_KEY_MISSING"` and `error.obtainAt === "https://app.frihet.io/settings/api"`.
- Passing `--json` outputs the raw API `Page<T>` or resource JSON to `stdout` for reliable piping with `jq`.
