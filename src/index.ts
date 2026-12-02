import { createPiece, PieceCategory } from '@activepieces/pieces-framework';
import { pieceAuth } from './lib/auth';
import { verifyEmailAction } from './lib/actions/verify-email';
import { verifyListAction } from './lib/actions/verify-list';
import { getJobAction } from './lib/actions/get-job';
import { getJobResultsAction } from './lib/actions/get-job-results';
import { getAccountAction } from './lib/actions/get-account';
import { customApiCallAction } from './lib/actions/custom-api-call';

export const unlimitedEmailVerifier = createPiece({
  displayName: 'Unlimited Email Verifier',
  description: 'Verify one email or a whole list. Every plan is unlimited; plans differ only in speed.',
  auth: pieceAuth,
  minimumSupportedRelease: '0.36.1',
  logoUrl: 'https://unlimitedemailverifier.com/icon.svg',
  authors: ['Unlimited'],
  categories: [PieceCategory.MARKETING, PieceCategory.SALES_AND_CRM],
  actions: [verifyEmailAction, verifyListAction, getJobAction, getJobResultsAction, getAccountAction, customApiCallAction],
  triggers: [],
});
