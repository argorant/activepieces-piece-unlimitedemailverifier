import { PieceAuth } from '@activepieces/pieces-framework';
import { ApiError, apiKeyOf, api } from './common/client';

export const pieceAuth = PieceAuth.SecretText({
  displayName: 'API Key',
  required: true,
  description:
    'Create a key in Unlimited Email Verifier under [API keys](https://app.unlimitedemailverifier.com/api-keys). Keys start with `uev_`. Every plan is unlimited; plans differ only in speed.',
  validate: async ({ auth }) => {
    const apiKey = apiKeyOf(auth);
    if (apiKey === '') {
      return { valid: false, error: 'Enter your Unlimited Email Verifier API key.' };
    }
    try {
      await api.request({ apiKey, method: 'GET', path: '/account' });
      return { valid: true };
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        return { valid: false, error: 'This API key is wrong or was revoked. Copy the full key from Unlimited Email Verifier under API keys.' };
      }
      return { valid: false, error: `Could not reach Unlimited Email Verifier to check the key. ${error instanceof Error ? error.message : String(error)}` };
    }
  },
});
