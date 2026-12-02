import { createAction, Property } from '@activepieces/pieces-framework';
import { pieceAuth } from '../auth';
import { MAX_JOB_ROWS, api, apiKeyOf } from '../common/client';
import { pieceProps } from '../common/props';
import { MAX_INLINE_PAGES, clampWait, requests } from '../common/requests';
import { jobRow } from '../common/rows';

export function splitEmails(value: unknown): string[] {
  const parts = Array.isArray(value)
    ? value.flatMap((item) => String(item ?? '').split(/[\s,;]+/))
    : String(value ?? '').split(/[\s,;]+/);
  return parts.map((part) => part.trim()).filter((part) => part !== '');
}

export const verifyListAction = createAction({
  auth: pieceAuth,
  name: 'verify_list',
  classification: 'WRITE',
  audience: 'both',
  aiMetadata: {
    description:
      'Starts one verification job for many addresses (up to 200,000). By default waits up to Max Wait seconds and, when the job is done, returns the job counts plus up to 10,000 result rows, optionally filtered by status. If the job is not done by then it returns the job with is_done false; call Get Job and then Get Job Results with the returned id.',
    idempotent: false,
  },
  displayName: 'Verify List',
  description:
    'Send many addresses as one list. Optionally waits until the list is done and returns the results. Duplicates and rows that are not an address are skipped.',
  props: {
    emails: Property.Array({
      displayName: 'Emails',
      description: 'One address per item, or map a list from an earlier step. Text with commas or line breaks is split too. Up to 200,000 per list.',
      required: true,
    }),
    name: Property.ShortText({
      displayName: 'List Name',
      description: 'Optional name to find the list again in Unlimited Email Verifier, e.g. Webinar signups',
      required: false,
    }),
    wait_for_results: Property.Checkbox({
      displayName: 'Wait for Results',
      description: 'Wait until the list is done and return the results in this step. Turn off to only start the list and use Get Job later.',
      required: false,
      defaultValue: true,
    }),
    max_wait_seconds: Property.Number({
      displayName: 'Max Wait (seconds)',
      description: 'How long to wait before returning the job as it is. Between 5 and 600.',
      required: false,
      defaultValue: 120,
    }),
    statuses: pieceProps.statusFilter(),
  },
  async run(context) {
    const apiKey = apiKeyOf(context.auth);
    const emails = splitEmails(context.propsValue.emails);
    if (emails.length === 0) {
      throw new Error('Add at least one email address.');
    }
    if (emails.length > MAX_JOB_ROWS) {
      throw new Error(`The list has ${emails.length.toLocaleString('en-US')} addresses. One list takes up to 200,000, so split it into smaller lists.`);
    }
    const name = (context.propsValue.name ?? '').trim();
    const body = name === '' ? { emails } : { emails, name };
    const started = jobRow(await api.request({ apiKey, method: 'POST', path: '/verify/bulk', body }));
    if (context.propsValue.wait_for_results === false) {
      return { ...started, results: [], results_count: 0, has_more_results: false, next_after: null };
    }
    const job = await requests.waitForJob({ apiKey, job: started, maxWaitSeconds: clampWait(context.propsValue.max_wait_seconds) });
    if (!job.is_done) {
      return { ...job, results: [], results_count: 0, has_more_results: false, next_after: null };
    }
    const collected = await requests.collectResults({
      apiKey,
      jobId: job.id,
      maxPages: MAX_INLINE_PAGES,
      statuses: context.propsValue.statuses ?? [],
    });
    return {
      ...job,
      results: collected.results,
      results_count: collected.count,
      has_more_results: collected.has_more,
      next_after: collected.next_after,
    };
  },
});
