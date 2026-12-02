// One real run of every action against the live API, through the built piece and a minimal action context.
// Needs UNLIMITED_EMAIL_VERIFIER_API_KEY; skips without it. Never prints the key.
import { createRequire } from 'node:module';

const key = process.env.UNLIMITED_EMAIL_VERIFIER_API_KEY;
if (!key) {
  console.log('UNLIMITED_EMAIL_VERIFIER_API_KEY is not set, skipping the live check.');
  process.exit(0);
}
const bundle = process.argv[2] ?? './dist/src/index.js';
const require = createRequire(import.meta.url);
const { unlimitedEmailVerifier: piece } = require(new URL(bundle, `file://${process.cwd()}/`).pathname);
const actions = piece.actions();
const ctx = (propsValue) => ({ auth: { type: 'SECRET_TEXT', secret_text: key }, propsValue, files: {} });
const show = (label, value) => console.log(label, JSON.stringify(value));

show('auth', await piece.auth.validate({ auth: key, server: {} }));
show('get_account', await actions.get_account.run(ctx({})));
show('verify_email', await actions.verify_email.run(ctx({ email: 'jeff@amazon.com' })));
const list = await actions.verify_list.run(
  ctx({ emails: ['jeff@amazon.com', 'info@microsoft.com', 'not-a-real-person-zz91@google.com'], name: 'Activepieces live check', wait_for_results: true, max_wait_seconds: 300 }),
);
show('verify_list', list);
if (!list.is_done) throw new Error(`list not done in the live check, job ${list.id}`);
show('get_job', await actions.get_job.run(ctx({ job_id: list.id })));
show('get_job_results', await actions.get_job_results.run(ctx({ job_id: list.id })));
