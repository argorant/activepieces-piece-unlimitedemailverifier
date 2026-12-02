# Unlimited Email Verifier for Activepieces

Verify email addresses inside your Activepieces flows with [Unlimited Email Verifier](https://unlimitedemailverifier.com). **Every plan is unlimited; plans differ only in speed.** Check every signup, every lead and every list as often as you like.

Each address comes back `valid`, `invalid`, `risky` or `unknown`, with a one-word reason (`accepted`, `catch_all`, `role_account`, `disposable`, `mailbox_not_found` and more), a plain explanation and the flags `disposable`, `role`, `free` and `catch_all`.

## Install

Activepieces lets you add community pieces published on npm.

1. In Activepieces open **Settings**, then **My Pieces** (on a platform, **Platform Admin**, then **Pieces**).
2. Click **Install Piece**, choose npm and enter the package name `@argorant/piece-unlimitedemailverifier`.
3. Add the Unlimited Email Verifier step to a flow and create a connection with your API key.

Create the key in Unlimited Email Verifier under [API keys](https://app.unlimitedemailverifier.com/api-keys). It starts with `uev_`.

## Actions

| Action | What it does |
| --- | --- |
| Verify Email | Checks one address and returns status, reason, a plain explanation and the flags. |
| Verify List | Sends up to 200,000 addresses as one list. Optionally waits until the list is done and returns up to 10,000 rows, filtered by status if you like. Duplicates and rows that are not an address are skipped. |
| Get Job | Progress and counts of a list (queued, running, waiting, done or failed). |
| Get Job Results | One page of 1,000 rows, or up to 10,000 rows at once, with an optional status filter. Continue with `next_after`. |
| Get Account | Your plan and its speed per minute. |
| Custom API Call | Any other call to the Unlimited Email Verifier API with your key already set. |

All actions also work as tools for Activepieces AI agents.

For a handful of addresses, use Verify Email. For dozens or more, use Verify List. A list moves at the full speed of your plan and needs one call instead of one per address.

## Output

Verify Email returns one row like this:

```json
{
  "email": "maya.chen@amazon.com",
  "status": "valid",
  "sub_status": "accepted",
  "reason": "accepted",
  "explanation": "The mailbox exists and accepts mail.",
  "is_valid": true,
  "disposable": false,
  "role": false,
  "free": false,
  "catch_all": false
}
```

Verify List returns the job (`id`, `status`, `is_done`, `total`, `processed`, `valid`, `invalid`, `risky`, `unknown`, `skipped`) plus `results`, `results_count`, `has_more_results` and `next_after`.

| status | Meaning | Typical next step |
| --- | --- | --- |
| `valid` | The mailbox exists and accepts mail. | Send. |
| `risky` | Catch-all domains, shared team addresses and answers that are not certain. | Send with care or tag for a softer touch. |
| `invalid` | The address cannot receive mail. | Remove it. |
| `unknown` | No clear answer this time. | Check it again later. |

## Quick start

1. Trigger **New Form Submission**, a webhook, HubSpot or Typeform.
2. Step **Unlimited Email Verifier, Verify Email** with the email from the trigger, for example `maya.chen@amazon.com`.
3. Step **Router**. When `status` is `valid`, add the lead to the sequence. When `sub_status` is `catch_all` or `role_account`, tag it for a softer touch. Anything else stops.

## Use cases

- **Verify new leads before the sequence.** Every new HubSpot contact or form fill gets checked first, and only valid leads enter the sequence.
- **Clean a Google Sheet every night.** A schedule reads the new rows, runs Verify List and writes status and reason back. Every plan is unlimited, so re-runs never add to the bill.
- **Gate your Clay or Apollo export.** Send the export as one list, wait for the job and pass on only the rows where `status` is `valid`.
- **Stop fake signups at the door.** A signup webhook calls Verify Email, and disposable or dead addresses get flagged before the welcome mail.
- **Re-check your whole CRM on a schedule.** Old contacts go stale, so run the full list again whenever you like.

## Errors and limits

When Unlimited Email Verifier answers busy (429 with `Retry-After`, or 502, 503 or 504), the piece waits and tries again by itself, up to five times. Other errors stop the step with a message that says what to do, for a wrong key, no active plan or too many lists in progress. Up to five lists can be in progress at once, and a list holds up to 200,000 addresses.

## Develop

This repo holds the piece in the layout of the Activepieces monorepo. To build it, copy the folder into an Activepieces checkout as `packages/pieces/community/unlimitedemailverifier`, then run these commands.

```bash
bun install
npx turbo run build lint --filter=@argorant/piece-unlimitedemailverifier
cd packages/pieces/community/unlimitedemailverifier && npx vitest run
npm run build-piece unlimitedemailverifier
```

`npm run build-piece` packs only the bundle, so run `node scripts/pack.mjs` in the piece folder next. It copies README.md and LICENSE into `dist` and packs the tarball that goes to npm, from `dist`.

The tests use a mocked `fetch`, block every network connection and make no outside calls. `scripts/live-check.mjs` runs each action once against the live API when `UNLIMITED_EMAIL_VERIFIER_API_KEY` is set and skips otherwise.

## Links

- [Unlimited Email Verifier](https://unlimitedemailverifier.com)
- [API docs](https://unlimitedemailverifier.com/docs)
- [Support](https://unlimitedemailverifier.com/support)

License MIT.
