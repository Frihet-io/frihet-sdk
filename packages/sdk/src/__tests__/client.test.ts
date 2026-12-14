import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Frihet } from '../index.js';
import { HttpClient } from '../client.js';
import {
  FrihetError,
  APIError,
  AuthenticationError,
  ConflictError,
  NotFoundError,
  ValidationError,
  RateLimitError,
  TeamSeatLimitError,
  TimeoutError,
} from '../error.js';
import { Invoices } from '../resources/invoices.js';
import { Expenses } from '../resources/expenses.js';
import { Clients } from '../resources/clients.js';
import { Products } from '../resources/products.js';
import { Quotes } from '../resources/quotes.js';
import { Vendors } from '../resources/vendors.js';
import { Webhooks } from '../resources/webhooks.js';
import { Intelligence } from '../resources/intelligence.js';

// --- HttpClient constructor ---

describe('HttpClient', () => {
  it('throws if apiKey is missing', () => {
    expect(() => new HttpClient({ apiKey: '' })).toThrow('apiKey is required');
  });

  it('throws if apiKey is undefined-ish', () => {
    // @ts-expect-error intentionally passing bad input
    expect(() => new HttpClient({})).toThrow('apiKey is required');
  });

  it('sets default base URL when none provided', () => {
    const c = new HttpClient({ apiKey: 'fri_test_123' });
    expect(c.baseUrl).toBe('https://api.frihet.io/v1');
  });

  it('uses custom base URL and strips trailing slashes', () => {
    const c = new HttpClient({ apiKey: 'fri_test_123', baseUrl: 'http://localhost:3000/v1///' });
    expect(c.baseUrl).toBe('http://localhost:3000/v1');
  });

  it('uses default timeout of 30 000 ms', () => {
    const c = new HttpClient({ apiKey: 'fri_test_123' });
    expect(c.timeout).toBe(30_000);
  });

  it('accepts custom timeout', () => {
    const c = new HttpClient({ apiKey: 'fri_test_123', timeout: 5_000 });
    expect(c.timeout).toBe(5_000);
  });

  it('accepts apiKey without throwing', () => {
    // apiKey is private — we only verify construction succeeds
    const c = new HttpClient({ apiKey: 'fri_test_123' });
    expect(c).toBeInstanceOf(HttpClient);
  });
});

// --- Frihet (main client) resource accessors ---

describe('Frihet', () => {
  const frihet = new Frihet({ apiKey: 'fri_test_123' });

  it('has invoices accessor', () => {
    expect(frihet.invoices).toBeInstanceOf(Invoices);
  });

  it('has expenses accessor', () => {
    expect(frihet.expenses).toBeInstanceOf(Expenses);
  });

  it('has clients accessor', () => {
    expect(frihet.clients).toBeInstanceOf(Clients);
  });

  it('has products accessor', () => {
    expect(frihet.products).toBeInstanceOf(Products);
  });

  it('has quotes accessor', () => {
    expect(frihet.quotes).toBeInstanceOf(Quotes);
  });

  it('has vendors accessor', () => {
    expect(frihet.vendors).toBeInstanceOf(Vendors);
  });

  it('has webhooks accessor', () => {
    expect(frihet.webhooks).toBeInstanceOf(Webhooks);
  });

  it('has intelligence accessor', () => {
    expect(frihet.intelligence).toBeInstanceOf(Intelligence);
  });

  it('throws if apiKey is missing', () => {
    // @ts-expect-error intentional
    expect(() => new Frihet({})).toThrow('apiKey is required');
  });
});

// --- Error classes ---

describe('Error classes', () => {
  describe('FrihetError', () => {
    it('is an instance of Error', () => {
      const err = new FrihetError('boom');
      expect(err).toBeInstanceOf(Error);
      expect(err).toBeInstanceOf(FrihetError);
      expect(err.name).toBe('FrihetError');
      expect(err.message).toBe('boom');
    });
  });

  describe('APIError', () => {
    it('captures status, code, and requestId', () => {
      const err = new APIError(500, 'server_error', 'something broke', 'req_123');
      expect(err).toBeInstanceOf(FrihetError);
      expect(err).toBeInstanceOf(APIError);
      expect(err.name).toBe('APIError');
      expect(err.status).toBe(500);
      expect(err.code).toBe('server_error');
      expect(err.message).toBe('something broke');
      expect(err.requestId).toBe('req_123');
    });

    it('requestId is optional', () => {
      const err = new APIError(500, 'server_error', 'oops');
      expect(err.requestId).toBeUndefined();
    });
  });

  describe('AuthenticationError', () => {
    it('defaults to 401 with correct message', () => {
      const err = new AuthenticationError();
      expect(err).toBeInstanceOf(APIError);
      expect(err.name).toBe('AuthenticationError');
      expect(err.status).toBe(401);
      expect(err.code).toBe('authentication_error');
      expect(err.message).toBe('Invalid or missing API key');
    });

    it('accepts custom message', () => {
      const err = new AuthenticationError('Token expired');
      expect(err.message).toBe('Token expired');
    });
  });

  describe('NotFoundError', () => {
    it('defaults to 404', () => {
      const err = new NotFoundError();
      expect(err).toBeInstanceOf(APIError);
      expect(err.name).toBe('NotFoundError');
      expect(err.status).toBe(404);
      expect(err.code).toBe('not_found');
      expect(err.message).toBe('Resource not found');
    });

    it('accepts custom message', () => {
      const err = new NotFoundError('Invoice not found');
      expect(err.message).toBe('Invoice not found');
    });
  });

  describe('ValidationError', () => {
    it('captures details array', () => {
      const details = [{ field: 'clientName', message: 'required' }];
      const err = new ValidationError('Validation failed', details);
      expect(err).toBeInstanceOf(APIError);
      expect(err.name).toBe('ValidationError');
      expect(err.status).toBe(400);
      expect(err.code).toBe('validation_error');
      expect(err.details).toEqual(details);
    });

    it('details is optional', () => {
      const err = new ValidationError('bad input');
      expect(err.details).toBeUndefined();
    });
  });

  describe('RateLimitError', () => {
    it('defaults to 429 with retryAfter', () => {
      const err = new RateLimitError(60);
      expect(err).toBeInstanceOf(APIError);
      expect(err.name).toBe('RateLimitError');
      expect(err.status).toBe(429);
      expect(err.retryAfter).toBe(60);
    });

    it('retryAfter is optional', () => {
      const err = new RateLimitError();
      expect(err.retryAfter).toBeUndefined();
    });
  });

  describe('TimeoutError', () => {
    it('includes timeout value in message', () => {
      const err = new TimeoutError(5000);
      expect(err).toBeInstanceOf(FrihetError);
      expect(err.name).toBe('TimeoutError');
      expect(err.message).toBe('Request timed out after 5000ms');
    });

    it('is NOT an APIError (no HTTP response)', () => {
      const err = new TimeoutError(1000);
      expect(err).not.toBeInstanceOf(APIError);
    });
  });
});

// --- HttpClient error envelope & pagination ---

describe('HttpClient error handling and pagination envelopes', () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    mockFetch.mockReset();
    vi.stubGlobal('fetch', mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function mockJsonResponse(status: number, body: unknown, headers: Record<string, string> = {}) {
    return {
      ok: status >= 200 && status < 300,
      status,
      statusText: `HTTP ${status}`,
      headers: new Headers(headers),
      json: () => Promise.resolve(body),
      arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
    };
  }

  it('preserves { error, meta.requestId } on 401 AuthenticationError', async () => {
    const client = new HttpClient({ apiKey: 'fri_test_123', baseUrl: 'https://test.api.frihet.io/v1' });
    mockFetch.mockResolvedValueOnce(
      mockJsonResponse(401, { error: 'API key required', meta: { requestId: 'req_auth_1' } }),
    );

    const err = await client.get('/invoices').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AuthenticationError);
    expect(err).toMatchObject({
      status: 401,
      code: 'authentication_error',
      message: 'API key required',
      requestId: 'req_auth_1',
    });
  });

  it('prefers X-Request-Id header while keeping body.error message on 401', async () => {
    const client = new HttpClient({ apiKey: 'fri_test_123', baseUrl: 'https://test.api.frihet.io/v1' });
    mockFetch.mockResolvedValueOnce(
      mockJsonResponse(
        401,
        { error: 'Invalid or expired API key', meta: { requestId: 'req_body' } },
        { 'X-Request-Id': 'req_hdr_401' },
      ),
    );

    const err = await client.get('/invoices').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AuthenticationError);
    expect(err).toMatchObject({
      status: 401,
      message: 'Invalid or expired API key',
      requestId: 'req_hdr_401',
    });
  });

  it('preserves { error: FORBIDDEN, detail, meta.requestId } on 403 APIError', async () => {
    const client = new HttpClient({ apiKey: 'fri_test_123', baseUrl: 'https://test.api.frihet.io/v1' });
    mockFetch.mockResolvedValueOnce(
      mockJsonResponse(403, {
        error: 'FORBIDDEN',
        detail: 'API key requires einvoice:write scope',
        meta: { requestId: 'req_forb_1' },
      }),
    );

    const err = await client.post('/invoices/inv_1/face/submit', {}).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(APIError);
    expect(err).toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
      message: 'API key requires einvoice:write scope',
      requestId: 'req_forb_1',
    });
  });

  it('preserves { error, meta.requestId } on 404 NotFoundError', async () => {
    const client = new HttpClient({ apiKey: 'fri_test_123', baseUrl: 'https://test.api.frihet.io/v1' });
    mockFetch.mockResolvedValueOnce(
      mockJsonResponse(404, { error: 'Invoice not found', meta: { requestId: 'req_404' } }),
    );

    const err = await client.get('/invoices/missing').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(NotFoundError);
    expect(err).toMatchObject({
      status: 404,
      code: 'not_found',
      message: 'Invoice not found',
      requestId: 'req_404',
    });
  });

  it('forwards detail, details, status, and requestId on 400 and 422 ValidationError', async () => {
    const client = new HttpClient({ apiKey: 'fri_test_123', baseUrl: 'https://test.api.frihet.io/v1' });
    const details = [{ path: ['taxRate'], message: 'Too large' }];
    mockFetch.mockResolvedValueOnce(
      mockJsonResponse(400, { error: 'Validation error', details, meta: { requestId: 'req_400' } }),
    );

    const err400 = await client.post('/invoices', {}).catch((e: unknown) => e);
    expect(err400).toBeInstanceOf(ValidationError);
    expect(err400).toMatchObject({
      status: 400,
      message: 'Validation error',
      details,
      requestId: 'req_400',
    });

    mockFetch.mockResolvedValueOnce(
      mockJsonResponse(
        422,
        { error: 'TICKETBAI_INVALID', detail: 'Certificate expired' },
        { 'X-Request-Id': 'req_422' },
      ),
    );

    const err422 = await client.post('/invoices/inv_1/ticketbai/submit', {}).catch((e: unknown) => e);
    expect(err422).toBeInstanceOf(ValidationError);
    expect(err422).toMatchObject({
      status: 422,
      message: 'Certificate expired',
      requestId: 'req_422',
    });
  });

  it('forwards detail and meta.requestId on 409 ConflictError and TeamSeatLimitError', async () => {
    const client = new HttpClient({ apiKey: 'fri_test_123', baseUrl: 'https://test.api.frihet.io/v1' });
    mockFetch.mockResolvedValueOnce(
      mockJsonResponse(409, {
        error: 'SEAT_LIMIT',
        detail: 'Team limit reached for starter plan',
        meta: { requestId: 'req_409_seat' },
      }),
    );

    const seatErr = await client.post('/team/invite', {}).catch((e: unknown) => e);
    expect(seatErr).toBeInstanceOf(TeamSeatLimitError);
    expect(seatErr).toMatchObject({
      status: 409,
      message: 'Team limit reached for starter plan',
      requestId: 'req_409_seat',
    });

    mockFetch.mockResolvedValueOnce(
      mockJsonResponse(409, {
        error: 'IDEMPOTENCY_CONFLICT',
        detail: 'Key bound to another payload',
        meta: { requestId: 'req_409_conflict' },
      }),
    );

    const conflictErr = await client.post('/invoices', {}).catch((e: unknown) => e);
    expect(conflictErr).toBeInstanceOf(ConflictError);
    expect(conflictErr).toMatchObject({
      status: 409,
      message: 'Key bound to another payload',
      requestId: 'req_409_conflict',
    });
  });

  it('preserves nested { error: { message, code } } and detail on default status errors without [object Object]', async () => {
    const client = new HttpClient({ apiKey: 'fri_test_123', baseUrl: 'https://test.api.frihet.io/v1' });
    mockFetch.mockResolvedValueOnce(
      mockJsonResponse(412, {
        error: { message: 'Precondition failed for fiscal submission', code: 'PRECONDITION_FAILED' },
        meta: { requestId: 'req_412' },
      }),
    );

    const err = await client.post('/fiscal/submit', {}).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(APIError);
    expect(err).toMatchObject({
      status: 412,
      code: 'PRECONDITION_FAILED',
      message: 'Precondition failed for fiscal submission',
      requestId: 'req_412',
    });
  });

  it('defaults limit and offset when GET /webhooks omits them in the paginated envelope', async () => {
    const frihet = new Frihet({ apiKey: 'fri_test_123', baseUrl: 'https://test.api.frihet.io/v1' });
    const webhooks = [
      { id: 'wh_1', name: 'ERP Sync', url: 'https://hooks.example.com/1', events: ['invoice.created'] },
      { id: 'wh_2', name: 'Slack', url: 'https://hooks.example.com/2', events: ['invoice.paid'] },
    ];
    mockFetch.mockResolvedValueOnce(
      mockJsonResponse(200, {
        data: webhooks,
        total: 2,
        meta: { requestId: 'req_wh_list', timestamp: '2026-12-14T21:00:00.000Z' },
      }),
    );

    const page = await frihet.webhooks.list();
    expect(page).toEqual({
      data: webhooks,
      total: 2,
      limit: 2,
      offset: 0,
    });
    expect(typeof page.limit).toBe('number');
    expect(typeof page.offset).toBe('number');

    mockFetch.mockResolvedValueOnce(
      mockJsonResponse(200, {
        data: [],
        total: 0,
        meta: { requestId: 'req_wh_empty' },
      }),
    );

    const emptyPage = await frihet.webhooks.list();
    expect(emptyPage).toEqual({
      data: [],
      total: 0,
      limit: 0,
      offset: 0,
    });
  });
});
