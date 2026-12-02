import { createAction, Property } from '@activepieces/pieces-framework';
import { pieceAuth } from '../auth';
import { api, apiKeyOf, requireText } from '../common/client';
import { resultRow } from '../common/rows';

export const verifyEmailAction = createAction({
  auth: pieceAuth,
  name: 'verify_email',
  classification: 'READ',
  audience: 'both',
  aiMetadata: {
    description:
      'Checks one email address and returns status (valid, invalid, risky, unknown), sub_status (a one-word reason such as accepted, catch_all, role_account, disposable, mailbox_not_found), a plain explanation, is_valid, and the flags disposable, role, free and catch_all. Use for one address at a time; for many addresses use Verify List.',
    idempotent: true,
  },
  displayName: 'Verify Email',
  description: 'Check one email address. Returns valid, invalid, risky or unknown with a one-word reason.',
  props: {
    email: Property.ShortText({
      displayName: 'Email',
      description: 'The address to check, e.g. maya.chen@amazon.com',
      required: true,
    }),
  },
  async run(context) {
    const email = requireText({ value: context.propsValue.email, label: 'Email' });
    const data = await api.request({ apiKey: apiKeyOf(context.auth), method: 'POST', path: '/verify', body: { email } });
    return resultRow(data);
  },
});
