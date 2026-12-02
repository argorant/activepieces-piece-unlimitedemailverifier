import { afterEach, describe, expect, test, vi } from 'vitest';
import { HttpMethod } from '@activepieces/pieces-common';
import { unlimitedEmailVerifier } from '../src/index';
import { pieceAuth } from '../src/lib/auth';
import { verifyEmailAction } from '../src/lib/actions/verify-email';
import { verifyListAction } from '../src/lib/actions/verify-list';
import { getJobAction } from '../src/lib/actions/get-job';
import { getJobResultsAction } from '../src/lib/actions/get-job-results';
import { getAccountAction } from '../src/lib/actions/get-account';
import { customApiCallAction } from '../src/lib/actions/custom-api-call';
import { api, retryDelayMs } from '../src/lib/common/client';
import { API_BASE, API_KEY, JOB_ID, TEST_SERVER, actionContext, replies, stubFetch } from './helpers';

const RESULT_VALID = {
  email: 'maya.chen@amazon.com',
  status: 'valid',
  sub_status: 'accepted',
  reason: 'accepted',
  disposable: false,
  role: false,
  free: false,
  catch_all: false,
};

const RESULT_INVALID = {
  email: 'j.ortiz@salesforce.com',
  status: 'invalid',
  sub_status: 'mailbox_not_found',
  reason: 'rejected',
  disposable: false,
  role: false,
  free: false,
  catch_all: false,
};

const RESULT_ROLE = {
  email: 'info@shopify.com',
  status: 'risky',
  sub_status: 'role_account',
  reason: 'risky',
  disposable: false,
  role: true,
  free: false,
  catch_all: null,
};

function job(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: JOB_ID,
    name: 'Webinar signups',
    source: 'api',
    status: 'queued',
    waiting_reason: null,
    total: 3,
    processed: 0,
    counts: { valid: 0, invalid: 0, risky: 0, unknown: 0 },
    created_at: '2026-12-01T20:00:00.000Z',
    finished_at: null,
    ...overrides,
  };
}

function skipWaits(): number[] {
  const waits: number[] = [];
  vi.spyOn(api, 'sleep').mockImplementation(async (ms: number) => {
    waits.push(ms);
  });
  return waits;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('piece', () => {
  test('lists the five actions and the custom API call', () => {
    expect(Object.keys(unlimitedEmailVerifier.actions()).sort()).toEqual(
      ['custom_api_call', 'get_account', 'get_job', 'get_job_results', 'verify_email', 'verify_list'].sort(),
    );
  });

  test('shows the brand name and the real logo', () => {
    expect(unlimitedEmailVerifier.displayName).toBe('Unlimited Email Verifier');
    expect(unlimitedEmailVerifier.logoUrl).toBe('https://unlimitedemailverifier.com/icon.svg');
  });

  test('the network guard is on when fetch is not stubbed', async () => {
    await expect(fetch('https://app.unlimitedemailverifier.com/api/v1/account')).rejects.toThrow('must not open network connections');
  });
});

describe('auth', () => {
  test('a working key is valid and is sent as a bearer token to /account', async () => {
    const seen = stubFetch(() => ({ body: { plan: 'lite', limits: { per_minute: 25 } } }));
    await expect(pieceAuth.validate?.({ auth: ` ${API_KEY} `, server: TEST_SERVER })).resolves.toEqual({ valid: true });
    expect(seen[0].method).toBe('GET');
    expect(seen[0].url).toBe(`${API_BASE}/account`);
    expect(seen[0].headers.get('authorization')).toBe(`Bearer ${API_KEY}`);
  });

  test('a 401 is reported as a wrong key', async () => {
    stubFetch(() => ({ status: 401, body: { error: { code: 'unauthorized', message: 'Send a valid API key' } } }));
    const result = await pieceAuth.validate?.({ auth: 'uev_bad', server: TEST_SERVER });
    expect(result).toMatchObject({ valid: false, error: expect.stringContaining('wrong or was revoked') });
  });

  test('an empty key is refused without a request', async () => {
    const seen = stubFetch(() => ({ body: {} }));
    const result = await pieceAuth.validate?.({ auth: '  ', server: TEST_SERVER });
    expect(result?.valid).toBe(false);
    expect(seen).toHaveLength(0);
  });
});

describe('verify email', () => {
  test('posts the address and returns the result with an explanation', async () => {
    const seen = stubFetch(() => ({ body: RESULT_VALID }));
    const output = await verifyEmailAction.run(actionContext({ email: ' maya.chen@amazon.com ' }));
    expect(seen[0].method).toBe('POST');
    expect(seen[0].url).toBe(`${API_BASE}/verify`);
    expect(seen[0].body).toEqual({ email: 'maya.chen@amazon.com' });
    expect(seen[0].headers.get('content-type')).toBe('application/json');
    expect(output).toMatchObject({ email: 'maya.chen@amazon.com', status: 'valid', sub_status: 'accepted', is_valid: true, role: false });
    expect(output).toHaveProperty('explanation', 'The mailbox exists and accepts mail.');
  });

  test('retries a 429 rate limit after Retry-After, then succeeds', async () => {
    const waits = skipWaits();
    const seen = stubFetch(
      replies([
        { status: 429, body: { error: { code: 'rate_limited', message: 'Slow down' } }, headers: { 'retry-after': '3' } },
        { body: RESULT_ROLE },
      ]),
    );
    const output = await verifyEmailAction.run(actionContext({ email: 'info@shopify.com' }));
    expect(seen).toHaveLength(2);
    expect(waits).toEqual([3000]);
    expect(output).toMatchObject({ status: 'risky', sub_status: 'role_account', role: true, catch_all: null });
  });

  test('a busy 503 without Retry-After backs off 1, 2, 4, 8, 16 seconds, then fails readably', async () => {
    const waits = skipWaits();
    const seen = stubFetch(() => ({ status: 503, body: { error: { code: 'busy', message: 'Try again in 30 seconds.' } } }));
    await expect(verifyEmailAction.run(actionContext({ email: 'maya.chen@amazon.com' }))).rejects.toThrow('is busy right now');
    expect(seen).toHaveLength(6);
    expect(waits).toEqual([1000, 2000, 4000, 8000, 16000]);
  });

  test('Retry-After is capped at 60 seconds', () => {
    expect(retryDelayMs(new Headers({ 'retry-after': '600' }), 0)).toBe(60_000);
    expect(retryDelayMs(new Headers(), 9)).toBe(60_000);
  });

  test('does not retry other 4xx errors and surfaces the API message', async () => {
    const seen = stubFetch(() => ({ status: 400, body: { error: { code: 'invalid_email', message: 'That is not a valid email address.' } } }));
    await expect(verifyEmailAction.run(actionContext({ email: 'nope' }))).rejects.toThrow('That is not a valid email address.');
    expect(seen).toHaveLength(1);
  });

  test('a 402 keeps the API message and says every plan is unlimited', async () => {
    const seen = stubFetch(() => ({ status: 402, body: { error: { code: 'payment_required', message: 'Choose a plan to keep verifying.' } } }));
    const run = verifyEmailAction.run(actionContext({ email: 'sam.lee@stripe.com' }));
    await expect(run).rejects.toThrow(/Choose a plan to keep verifying\. Every plan is unlimited/);
    expect(seen).toHaveLength(1);
  });

  test('a 401 tells where to create a new key', async () => {
    stubFetch(() => ({ status: 401, body: { error: { code: 'unauthorized', message: 'x' } } }));
    await expect(verifyEmailAction.run(actionContext({ email: 'maya.chen@amazon.com' }))).rejects.toThrow('https://app.unlimitedemailverifier.com/api-keys');
  });

  test('an empty address is refused before calling the API', async () => {
    const seen = stubFetch(() => ({ body: {} }));
    await expect(verifyEmailAction.run(actionContext({ email: '  ' }))).rejects.toThrow('Email is required.');
    expect(seen).toHaveLength(0);
  });
});

describe('verify list', () => {
  test('starts a job, waits until done and returns filtered results', async () => {
    skipWaits();
    const seen = stubFetch(
      replies([
        { status: 202, body: { ...job(), skipped: 1 } },
        { body: job({ status: 'running', processed: 2 }) },
        { body: job({ status: 'done', processed: 3, counts: { valid: 1, invalid: 1, risky: 1, unknown: 0 }, finished_at: '2026-12-01T20:00:04.000Z' }) },
        { body: { results: [RESULT_VALID, RESULT_INVALID, RESULT_ROLE], next_after: null } },
      ]),
    );
    const output = await verifyListAction.run(
      actionContext({
        emails: ['maya.chen@amazon.com', 'j.ortiz@salesforce.com, info@shopify.com', 'maya.chen@amazon.com'],
        name: 'Webinar signups',
        wait_for_results: true,
        max_wait_seconds: 60,
        statuses: ['valid'],
      }),
    );
    expect(seen.map((r) => `${r.method} ${r.path}`)).toEqual([
      'POST /api/v1/verify/bulk',
      `GET /api/v1/jobs/${JOB_ID}`,
      `GET /api/v1/jobs/${JOB_ID}`,
      `GET /api/v1/jobs/${JOB_ID}/results`,
    ]);
    expect(seen[0].body).toEqual({
      emails: ['maya.chen@amazon.com', 'j.ortiz@salesforce.com', 'info@shopify.com', 'maya.chen@amazon.com'],
      name: 'Webinar signups',
    });
    expect(seen[3].query.get('format')).toBe('json');
    expect(seen[3].query.has('after')).toBe(false);
    expect(output).toMatchObject({ id: JOB_ID, is_done: true, valid: 1, invalid: 1, risky: 1, skipped: 1, results_count: 1, has_more_results: false });
    expect(output).toMatchObject({ results: [{ email: 'maya.chen@amazon.com', is_valid: true }] });
  });

  test('without waiting it only starts the job', async () => {
    const seen = stubFetch(() => ({ status: 202, body: { ...job(), skipped: 0 } }));
    const output = await verifyListAction.run(actionContext({ emails: ['priya.n@hubspot.com'], wait_for_results: false }));
    expect(seen).toHaveLength(1);
    expect(seen[0].body).toEqual({ emails: ['priya.n@hubspot.com'] });
    expect(output).toMatchObject({ id: JOB_ID, status: 'queued', is_done: false, results: [] });
  });

  test('returns the job as it is when Max Wait is over', async () => {
    let clock = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => clock);
    vi.spyOn(api, 'sleep').mockImplementation(async (ms: number) => {
      clock += ms;
    });
    stubFetch(replies([{ status: 202, body: { ...job(), skipped: 0 } }, { body: job({ status: 'running', processed: 1 }) }]));
    const output = await verifyListAction.run(actionContext({ emails: ['maya.chen@amazon.com'], max_wait_seconds: 5 }));
    expect(output).toMatchObject({ id: JOB_ID, status: 'running', is_done: false, results: [], results_count: 0 });
  });

  test('a job waiting for a plan stops with the reason and the job ID', async () => {
    skipWaits();
    stubFetch(
      replies([
        { status: 202, body: { ...job(), skipped: 0 } },
        { body: job({ status: 'waiting', waiting_reason: 'Free checks used up. Choose a plan to finish this list.' }) },
      ]),
    );
    const run = verifyListAction.run(actionContext({ emails: ['maya.chen@amazon.com'] }));
    await expect(run).rejects.toThrow(new RegExp(`waiting for a plan \\(job ${JOB_ID}\\)\\. Free checks used up`));
  });

  test('a failed job stops with the job ID', async () => {
    skipWaits();
    stubFetch(replies([{ status: 202, body: { ...job(), skipped: 0 } }, { body: job({ status: 'failed' }) }]));
    await expect(verifyListAction.run(actionContext({ emails: ['maya.chen@amazon.com'] }))).rejects.toThrow(`could not be finished (job ${JOB_ID})`);
  });

  test('refuses an empty list before calling the API', async () => {
    const seen = stubFetch(() => ({ body: {} }));
    await expect(verifyListAction.run(actionContext({ emails: [' ', ''] }))).rejects.toThrow('at least one email');
    expect(seen).toHaveLength(0);
  });

  test('refuses more than 200,000 addresses before calling the API', async () => {
    const seen = stubFetch(() => ({ body: {} }));
    const emails = Array.from({ length: 200_000 + 1 }, (_, i) => `p${i}@amazon.com`);
    await expect(verifyListAction.run(actionContext({ emails }))).rejects.toThrow('up to 200,000');
    expect(seen).toHaveLength(0);
  });

  test('too_many_jobs is not retried', async () => {
    const seen = stubFetch(() => ({ status: 429, body: { error: { code: 'too_many_jobs', message: 'You already have 5 lists in progress.' } } }));
    await expect(verifyListAction.run(actionContext({ emails: ['sam.lee@stripe.com'] }))).rejects.toThrow('5 lists in progress');
    expect(seen).toHaveLength(1);
  });
});

describe('get job and results', () => {
  test('get job returns flat counts and the CSV URL', async () => {
    stubFetch(() => ({ body: { ...job({ status: 'done', processed: 3, counts: { valid: 2, invalid: 1, risky: 0, unknown: 0 } }), results_url: 'x' } }));
    const output = await getJobAction.run(actionContext({ job_id: JOB_ID }));
    expect(output).toMatchObject({ id: JOB_ID, is_done: true, valid: 2, invalid: 1, results_csv_url: `${API_BASE}/jobs/${JOB_ID}/results` });
  });

  test('single page passes after and returns next_after', async () => {
    const seen = stubFetch(() => ({ body: { results: [RESULT_VALID], next_after: 2000 } }));
    const output = await getJobResultsAction.run(actionContext({ job_id: JOB_ID, after: 1000 }));
    expect(seen).toHaveLength(1);
    expect(seen[0].query.get('after')).toBe('1000');
    expect(output).toMatchObject({ count: 1, next_after: 2000, has_more: true });
  });

  test('several pages follow next_after to the end', async () => {
    const seen = stubFetch(
      replies([
        { body: { results: [RESULT_VALID], next_after: 1000 } },
        { body: { results: [RESULT_INVALID, RESULT_ROLE], next_after: null } },
      ]),
    );
    const output = await getJobResultsAction.run(actionContext({ job_id: JOB_ID, all_pages: true, statuses: ['invalid', 'risky'] }));
    expect(seen.map((r) => r.query.get('after'))).toEqual([null, '1000']);
    expect(output).toMatchObject({ count: 2, rows_read: 3, next_after: null, has_more: false });
  });

  test('a 404 job fails with the API message', async () => {
    stubFetch(() => ({ status: 404, body: { error: { code: 'not_found', message: 'No job with this id.' } } }));
    await expect(getJobAction.run(actionContext({ job_id: 'missing' }))).rejects.toThrow('No job with this id.');
  });
});

describe('account and custom API call', () => {
  test('get account returns the account object', async () => {
    const account = { plan: 'lite', limits: { per_minute: 50 }, usage: { today: 10, this_minute: 1 }, free_checks_left: 0 };
    const seen = stubFetch(() => ({ body: account }));
    await expect(getAccountAction.run(actionContext({}))).resolves.toEqual(account);
    expect(seen[0].url).toBe(`${API_BASE}/account`);
  });

  test('custom API call sends the bearer key to the API base URL', async () => {
    const seen = stubFetch(() => ({ body: { plan: 'lite' } }));
    await customApiCallAction.run(
      actionContext({ method: HttpMethod.GET, url: { url: `${API_BASE}/account` }, headers: {}, queryParams: {}, failsafe: false }),
    );
    expect(seen[0].url).toBe(`${API_BASE}/account`);
    expect(seen[0].headers.get('authorization')).toBe(`Bearer ${API_KEY}`);
  });
});
