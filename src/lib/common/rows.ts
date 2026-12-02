import { BASE_URL, isRecord, numberOr, textOrNull } from './client';

export function resultRow(raw: unknown): ResultRow {
  const row = isRecord(raw) ? raw : {};
  const subStatus = textOrNull(row['sub_status']);
  return {
    email: String(row['email'] ?? ''),
    status: String(row['status'] ?? 'unknown'),
    sub_status: subStatus,
    reason: textOrNull(row['reason']),
    explanation: subStatus !== null && subStatus in SUB_STATUS_TEXT ? SUB_STATUS_TEXT[subStatus] : null,
    is_valid: row['status'] === 'valid',
    disposable: flag(row['disposable']),
    role: flag(row['role']),
    free: flag(row['free']),
    catch_all: flag(row['catch_all']),
  };
}

export function jobRow(raw: unknown): JobRow {
  const job = isRecord(raw) ? raw : {};
  const counts = isRecord(job['counts']) ? job['counts'] : {};
  const id = String(job['id'] ?? '');
  return {
    id,
    name: textOrNull(job['name']),
    status: String(job['status'] ?? ''),
    waiting_reason: textOrNull(job['waiting_reason']),
    is_done: job['status'] === 'done',
    total: numberOr(job['total']),
    processed: numberOr(job['processed']),
    valid: numberOr(counts['valid']),
    invalid: numberOr(counts['invalid']),
    risky: numberOr(counts['risky']),
    unknown: numberOr(counts['unknown']),
    skipped: typeof job['skipped'] === 'number' ? job['skipped'] : null,
    created_at: textOrNull(job['created_at']),
    finished_at: textOrNull(job['finished_at']),
    results_csv_url: id === '' ? null : `${BASE_URL}/jobs/${encodeURIComponent(id)}/results`,
  };
}

export const STATUSES = ['valid', 'invalid', 'risky', 'unknown'];

const SUB_STATUS_TEXT: Record<string, string> = {
  accepted: 'The mailbox exists and accepts mail.',
  role_account: 'A shared team address such as info@ or sales@.',
  catch_all: 'The domain accepts every address, so this mailbox cannot be confirmed.',
  disposable: 'A throwaway address from a disposable mail service.',
  mailbox_not_found: 'This mailbox does not exist.',
  no_mail_server: 'The domain cannot receive mail.',
  mailbox_full: 'The mailbox is full and cannot take new mail right now.',
  possible_trap: 'The address looks like a trap for bulk senders.',
  unconfirmed: 'The mailbox may exist but the answer is not certain.',
  greylisted: 'The receiving side asked to try again later.',
  timeout: 'No clear answer this time. Try again later.',
  antispam_system: 'The domain does not allow checks.',
  no_answer: 'No clear answer for this address.',
  bad_syntax: 'This is not a valid email address.',
};

function flag(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

export type ResultRow = {
  email: string;
  status: string;
  sub_status: string | null;
  reason: string | null;
  explanation: string | null;
  is_valid: boolean;
  disposable: boolean | null;
  role: boolean | null;
  free: boolean | null;
  catch_all: boolean | null;
};

export type JobRow = {
  id: string;
  name: string | null;
  status: string;
  waiting_reason: string | null;
  is_done: boolean;
  total: number;
  processed: number;
  valid: number;
  invalid: number;
  risky: number;
  unknown: number;
  skipped: number | null;
  created_at: string | null;
  finished_at: string | null;
  results_csv_url: string | null;
};
