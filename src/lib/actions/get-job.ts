import { createAction } from '@activepieces/pieces-framework';
import { pieceAuth } from '../auth';
import { apiKeyOf, requireText } from '../common/client';
import { pieceProps } from '../common/props';
import { requests } from '../common/requests';

export const getJobAction = createAction({
  auth: pieceAuth,
  name: 'get_job',
  classification: 'READ',
  audience: 'both',
  aiMetadata: {
    description:
      'Returns the verification job with this id, with status (queued, running, waiting, done, failed), total, processed, counts per status (valid, invalid, risky, unknown) and skipped rows. Use after Verify List until is_done is true, then call Get Job Results.',
    idempotent: true,
  },
  displayName: 'Get Job',
  description: 'Get the progress and counts of a list started with Verify List. Status is queued, running, waiting, done or failed.',
  props: {
    job_id: pieceProps.jobId(),
  },
  async run(context) {
    return requests.getJob({
      apiKey: apiKeyOf(context.auth),
      jobId: requireText({ value: context.propsValue.job_id, label: 'Job ID' }),
    });
  },
});
