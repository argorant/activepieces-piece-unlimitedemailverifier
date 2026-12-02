import { Property } from '@activepieces/pieces-framework';

export const pieceProps = {
  jobId: () =>
    Property.ShortText({
      displayName: 'Job ID',
      description: 'The ID returned by Verify List, e.g. `6f1c2b8e-3d4a-4f5b-9c7d-1e2f3a4b5c6d`.',
      required: true,
    }),
  statusFilter: () =>
    Property.StaticMultiSelectDropdown({
      displayName: 'Only Return These Statuses',
      description: 'Leave empty to return every row. Pick Valid to pass on only the addresses that can receive mail.',
      required: false,
      options: {
        options: [
          { label: 'Valid', value: 'valid' },
          { label: 'Invalid', value: 'invalid' },
          { label: 'Risky', value: 'risky' },
          { label: 'Unknown', value: 'unknown' },
        ],
      },
    }),
};
