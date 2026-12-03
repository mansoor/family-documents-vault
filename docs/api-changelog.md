# API changelog

The API lives under `/api/v1`. It is a hard contract: one official app must work
against self-hosted servers that are months or years behind.

**The rules**

1. Changes are additive by default. New fields, endpoints and enum values ship
   without a version bump; clients ignore what they do not recognise.
2. Nothing is removed without a deprecation window of **four minor server
   releases**, announced here and surfaced in the `deprecations` list of
   `GET /api/v1/capabilities`.
3. New enum values are additive. Treat an unrecognised `status` or `visibility`
   as an opaque string.
4. The client declares its minimum server version; the server declares its
   minimum client version. Either side refusing says so in plain words.

## 0.8.0

The release on `main` after 0.4.5: there was no 0.6.0 and no 0.7.0. Their
candidates (0.6.0-rc.1, 0.7.0-rc.1 and 0.7.0-rc.2) never went to `main`, and
all of them is in 0.8.0, so a client moving from 0.4.5 reads the
[0.7.0](#070) and [0.6.0](#060) summaries below as well as this one. This is
what changed for API clients since 0.7.0-rc.2 (the 0.8.0-dev tags); each
item is given in full under "After 0.7.0" in [Unreleased](#unreleased).
Everything here is **additive** unless it says **breaking**: nothing a 0.4.x,
0.6.0-rc.1 or 0.7.0 client calls is gone, and a call made as before is
answered as before but where "Changed answers" says. `min_client_version`
stays `0.0.1`. The phone app still needs a vault of 0.4.10 or later, and its
0.3.x needs 0.7.0 or later for Send to my Inbox (`features.batches`); the
uploader for computers, 0.1.0, needs 0.8.0 (`features.device_uploads`).

- **New `features`**, each absent from older vaults: `batch_versions` and
  `folder_suggestions` (`true` from 0.8.0); `device_uploads` (`true`);
  `watch_folder` (`true` only while the worker has a scanner folder set up
  and ready). **Changed:** `email_ingest`, reserved and `false` since 1.0,
  is `true` only while the worker has a mailbox set up and has checked it
  lately. A client asks for what each names only when it is `true`.
- **New routes:**
  - `GET /api/v1/batches/counts` — `{ waiting }`, the caller's own uploads
    waiting (whoever adds documents).
  - `GET /api/v1/reminders/people` and `POST
/api/v1/reminders/people/{id}/dismiss` — an owner's reminders that
    somebody of the family has turned 13 (`kind: "turned_13"`); `403` to
    anybody else.
  - The scanner folder (`watch_folder`): `GET` and `PUT
/api/v1/watch-folder` (owners); `GET /api/v1/watch-folder/notices` and
    `POST /api/v1/watch-folder/notices/{id}/dismiss` (the caller's own; an
    email's notes come here too, with `source`).
  - Email in (`email_ingest`): `GET` and `PUT /api/v1/mail-in` (owners);
    `GET /api/v1/mail-in/me`, `POST /api/v1/mail-in/me/code`,
    `/email-code` and `/confirm` (whoever adds documents).
  - Computers (`device_uploads`): `POST` and `DELETE
/api/v1/device-pairings` (whoever adds documents; the step-up first);
    `POST /api/v1/devices/pair` (no sign-in); `GET /api/v1/devices/me` and
    `POST /api/v1/device-uploads`, which take `Authorization: Device
<id>.<key>` and nothing else; `GET /api/v1/paired-devices` and `DELETE
/api/v1/paired-devices/{id}`.
- **New fields:**
  - on a batch item: `renewals` (`[{ document_id, title, by }]`, documents
    the uploader may change that it probably renews), `folder` (the folders
    it came from, its uploader's alone), and `sender_unverified: true` for
    one from an email whose sender the mailbox's provider did not vouch for;
    a proposal's `from` may be `folder`, and it may carry `folder: true`;
    `proposals.tags`; item tags `renewal` and `clash_folder`;
  - in a request: `relative_path` before the file on `POST
/api/v1/batches/{id}/items` (send it only with `folder_suggestions`: an
    older vault refuses it, `422`), and `into_document_id` on `POST
…/items/{itemId}/accept`, which adds the item as that document's new
    version and answers `undo_until`;
  - two built-in kinds in `GET /api/v1/document-types`:
    `credit_card_statement` and `school_report`.
- **Changed answers:**
  - an invitation for somebody under 13 by their date of birth is `422
too_young`, and a role their age does not allow (from 13 to 17 `teen`
    alone, from 18 any but `teen`) `422 role_not_for_age`; accepting one is
    refused the same way once a changed date of birth says so. An
    invitation run out or locked no longer stands in the way of a new one;
  - `PATCH /api/v1/members/{id}` changing the date of birth of a child under
    13 with no sign-in is `403 child_birthday_owners` to anybody but an
    owner;
  - an item with a near match is `check`, never `ready`: Accept all Ready
    skips it (`not_ready`); `…/accept-ready/undo` also takes back an item
    added as a new version, until `undo_until`;
  - a will, a vehicle logbook, an employment contract or a title deed with
    no expiry is `valid`, not `needs_info`; `GET /document-types` still says
    `core.expires.required: true` of them, as before;
  - what a batch item's pages propose is better at card statements, joint
    papers and initials (no new field or cue);
  - any route but the two device routes answers a request carrying
    `Authorization: Device …` `401 device_key_not_accepted`; the two device
    routes refuse a bearer (`401 unauthenticated`);
  - signing somebody out everywhere, an owner's reset with `stop_now`, a
    password changed or reset, and a restore each end that person's paired
    computers (a restore, everybody's); their keys then answer `401
device_revoked`;
  - an upload whose stream ended early is `400 upload_incomplete`, and keeps
    nothing, on `POST /batches/{id}/items` too.
- **Breaking, only for a client written against a 0.8.0 development tag**
  (none was on `main`, and none of this was in 0.7.0): a notice's
  `file_name` on `GET /api/v1/watch-folder/notices` is **nullable** (an
  email's notice names no file) since 0.8.0-dev.5; an email's notice
  `reason` is `skipped` for attachments not added, no longer `too_large`;
  `POST /api/v1/mail-in/me/code` is `409 mail_in_no_sender_check` unless the
  mailbox checks senders, and answers a `mailto`. (Additive since
  0.8.0-dev.7: `POST /api/v1/devices/pair` also takes the code with its
  three address-check characters, `KX7P-3M9Q-R4T`, and still the eight
  alone.)
- **`@fdv/client`** gains `batchCounts`, `personReminders`,
  `dismissPersonReminder`, the scanner folder's, email in's and the
  computers' calls (`watchFolder`, `mailIn`, `createDevicePairing`,
  `pairDevice`, `deviceUpload`, `listDevices`, `revokeDevice` and the
  rest), and `addBatchItem(…, { relativePath })`. **Changed:**
  `token({ wait: 'join' })` is answered at once (`offline`, `tooMany`) as
  soon as the renewal it joined starts waiting out a 429.
- **Nothing deprecated** since 0.7.0: the token-in-path routes are still
  removed in 0.9.0, as below.

## 0.7.0

The Phase 6 release candidate (0.7.0-rc.1 and rc.2), which never went to
`main`: everything in it is in [0.8.0](#080), the first release on `main`
since 0.4.5. The candidate before it, 0.6.0-rc.1, never went to `main`
either, and all of it is in 0.7.0, so a client moving from 0.4.5 reads the
[0.6.0](#060) summary below as well as this one.
This is what changed for API clients since 0.6.0-rc.1 (the 0.7.0-dev tags,
Phase 6); each item is given in full under "After 0.6.0 (Phase 6)" in
[Unreleased](#unreleased). Everything here is **additive** unless it says
otherwise: nothing a 0.4.x or 0.6.0-rc.1 client calls is gone or answers
differently when it is called as before. `min_client_version` stays `0.0.1`;
the phone app still needs a vault of 0.4.10 or later, and its 0.3.0 needs
0.7.0 for what it adds (`features.batches`).

- **New `features`**, each `true` from 0.7.0: `document_table`, `batches`,
  `batch_proposals`, `batch_review` and `batch_learning`. A client asks for
  what they name only when they are there.
- **Added: the Documents table** (`document_table`). `GET /api/v1/documents`
  with a column sort (`sort=title|kind|person|issued|expires|status|
visibility|collections|location`, `direction=asc|desc`) takes
  `member_id=none`, `collection_id=<id>|none` and `location=<text>`, and
  answers each page with `total` and each document with `collections`; its
  `next_cursor` is signed and holds its sort. A sort or filter by location
  is `422` for a viewer or a guest. Without a column sort the answer is as
  it was, and the new parameters are refused (`422`) rather than ignored.
- **Added: many documents at once** (`batches`), for whoever may add
  documents (a viewer or a guest is `403`): `POST`/`GET /api/v1/batches`;
  `GET`, `PATCH`, `DELETE /api/v1/batches/{id}`; `POST …/items` (one file a
  request, an optional `Idempotency-Key`), `DELETE …/items/{itemId}`,
  `POST …/items/{itemId}/accept` and `GET …/items/{itemId}/pages/{n}`. A
  batch and its items are their uploader's alone: anybody else, an owner
  included, is `404`, and nothing says they exist until an item is
  accepted. New errors on these routes: `409 batch_ended`,
  `422 batch_full`, `409 already_decided`, `409 upload_in_progress`.
- **Added: what the vault reads and suggests** (`batch_proposals`): each
  item's `reading`, `read_failure`, `level`, `tags`, `proposals` and
  `clashes`, for its uploader. An accept still takes only what it is sent
  and the batch's defaults.
- **Added: the review queue** (`batch_review`): `POST
/api/v1/batches/{id}/accept-ready` and `…/accept-ready/undo` (5 minutes),
  and `GET /api/v1/batches?with=levels`.
- **Added: learning from corrections** (`batch_learning`):
  `GET` and `DELETE /api/v1/batches/learned`, the caller's own; a
  proposal's `from` may be `learned`, and an item's tags `clash_learned`.
- **Added fields**, absent from older vaults: `actor_member_id` and `kind`
  on each line of `GET /api/v1/audit`; `expires` and `tags` on each hit of
  `GET /api/v1/search` and `GET /api/v1/search/sealed`.
- **Changed answers** (an error that was a `500`, or a race, now answered
  plainly; a client that handled any error already handles these):
  - a write naming a row that went while it waited (a document taken back
    by an Undo as somebody put it in a collection, say) is
    `409 gone_meanwhile`, never a `500`; nothing was changed;
  - `POST /api/v1/documents/{id}/share` holds the document until the link
    is made, so one removed meanwhile is `404`, as are a page, a download
    or a phone's copy asked for meanwhile;
  - `DELETE /api/v1/vaults/{id}` of a place that still keeps files is
    `409 vault_has_files`;
  - a share link's session request (`GET /api/v1/shared/items`,
    `…/content`, `…/pages/{n}`) that found its session just as the link
    ended is `404 link_not_valid`, as every request under way then is,
    not `401 share_session_ended`; one that comes after is still `401`.
- **`@fdv/client`'s session** waits out a short `Retry-After` when a
  token renewal is answered `429`, at most twice, and reports `tooMany`.
  `token({ wait: 'join' })` joins a renewal under way but is answered at
  once, `tooMany`, when that renewal begins such a wait.
- **Nothing deprecated** since 0.6.0-rc.1: the token-in-path routes are
  still removed in 0.9.0, as below.

## 0.6.0

The Phase 5 release candidate (0.6.0-rc.1), which never went to `main`:
everything in it is in [0.7.0](#070), and so in [0.8.0](#080), the first
release on `main` since 0.4.5 (0.5.x were development tags). This is the summary for client authors; each item is given in full
under "After 0.5.0 (Phase 5)" in [Unreleased](#unreleased). Nothing a 0.4.x
client calls is gone: `min_client_version` stays `0.0.1`, and the phone app
needs a vault of 0.4.10 or later.

- **New `features`**, each `true` from the release that shipped it:
  `custom_types`, `collections`, `reminder_dates`, `member_photos`,
  `share_options`, `collection_shares`, `share_second_factor`,
  `share_email_code` (only with the operator's mail server, `FDV_SMTP_URL`),
  `remove_for_good`, `member_edit`, `upload_requests`, `member_identity`,
  `member_admin`, `sign_out_everywhere`, `access_restrictions`, `guests` and
  `detail_suggestions`. New `limits`: `share_max_days`, `guest_max_days`.
- **Two callers without a sign-in.** A share link is looked at and opened
  with its token in a body (`POST /api/v1/shared/preview`, `/code`,
  `/unlock`); what it gives is fetched inside a session cookie scoped to
  `/api/v1/shared` (`GET /api/v1/shared/items`, `/items/{id}/content`,
  `/items/{id}/pages/{n}`). Somebody sending documents to a request does the
  same under `/api/v1/drop`. Neither cookie opens anything else, and a link
  made since 0.5.14 opens nothing on the old token-in-path routes.
- **New for the family:** kinds of document and their fields; collections,
  and links to them; reminders from any date a kind shows; a person's
  details, photo and identity record (sealed, masked, revealed with a
  passkey or a code); notes; removing a document for good; requests to send
  documents, and looking at what came in before it is filed; suggestions
  from a document's pages.
- **New for owners**, each with two-step sign-in or a passkey, asked again
  with one of those and never the password (`403 totp_required_for_owner`,
  `403 step_up_required`): the view of somebody's sign-in, locking it,
  starting a password reset, signing somebody out everywhere, limiting what
  a viewer sees, a guest's sign-in, who reads identity details, writing
  another person's identity details, and whether Only me documents can be
  shared outside the family.
- **New:** making a document Only me asks what becomes of the person's own
  links to it (`409 links_choice_needed`, `own_links`), and a household
  rule decides whether Only me documents go outside the family at all
  (`/api/v1/household/sharing`).
- **Changed for viewers** (a guest is a viewer, `kind: "guest"` on `/me`):
  no birthdays, household answers or household suggestions (5.3); a limited
  viewer is given only their grant (5.33); `physical_location` is `null`
  (5.41), and no status ever says a document needs it; no suggestions from
  pages (5.37).
- **Changed:** a restore pauses every link, every request to send
  documents and every sign-in but the owners', until an owner turns each
  back on (`GET /api/v1/after-restore`).
- **Changed (breaking, only for a client written against a 0.5.12–0.5.17
  development tag):** lists are collections, `/api/v1/collections`, with no
  alias (5.17b). 0.4.5 had neither.
- **Deprecated, removed in 0.9.0:** the token-in-path routes of share links,
  password resets and invitations; see
  [Deprecations in effect](#deprecations-in-effect).

## Unreleased

- **Categories in sight: `features.category_sort`** (0.9.0-dev.106; `true`, absent from older vaults). **Additive**; `min_client_version` is unchanged.
  - **`GET /api/v1/documents?sort=category`**: a new column sort (`DOCUMENT_SORTS`), by the category's name as `CATEGORY_LABELS` says it, lower case ("bills & utilities" before "identity"); one the vault does not know by its key; none last either way, ties by id, a page at a time with `cursor` like every column sort. An older vault refuses it (`422 validation_failed`).
  - **Several categories, unchanged and now used by the web's Documents table:** `category` takes several, each given once (`category=identity&category=legal`, since `features.multi_filters`) or comma-separated (`category=identity,legal`, since `features.document_filters`), any of them; one is the filter as it always was, so a cabinet folder's saved `category` (one string, comma-separated when merged) and every existing link read as before. The same on `GET /api/v1/search`.
  - **`@fdv/shared`**: `CATEGORY_ICONS` (a category's key → an icon name in Lucide: `identity` `id-card`, `legal` `scale`, `property` `house`, `financial` `landmark`, `tax` `receipt`, `insurance` `shield`, `medical` `stethoscope`, `education` `graduation-cap`, `bills` `zap`, `work` `briefcase`, `pets` `paw-print`, `other` `folder`), `categoryIcon(category)` (null for none or an unknown one), `CATEGORY_KEYS`, and `kindsByCategory(kinds)` / `kindsGrouped(kinds)` for a picker of kinds under their categories' headings in `CATEGORY_LABELS` order. `DocumentSort` gains `category`. The fake vault sorts by it too.

- **A renewal under way: `features.renewal_under_way`** (0.9.0-dev.105; `true`, absent from older vaults). **Additive**, with one new `status` value; `min_client_version` is unchanged.
  - **New status value `renewing`** (label `Renewing`) on every `DocumentView`, list, search hit, the Documents table and its `status` filter (`status=renewing`), and on what a connected app reads: a paper whose renewal is under way says it instead of `expired`, `expiring_soon` or `active` while it has an Expires date (it still says `needs_info` with none, and `no_longer_needed` and `superseded` come first). As rule 3 says, a client that doesn't know it shows its `label`; never treat an unknown status as an error.
  - **`DocumentView.renewal_under_way`**: `{ expected_on, at, by_name }` while one is under way — the day the new one is expected (YYYY-MM-DD, the household's calendar), when it was marked and by whom — else `null`. Absent from older vaults.
  - **`POST /api/v1/documents/{id}/renewal-under-way`** `{ expected_on?, still_waiting? }` → `DocumentView` (and its `ETag`), for whoever may change the document (`document.edit`; a teen only their own; `403 forbidden` otherwise). Only a paper of a kind that expires, with an Expires date — never a bill (whose Due date reminds), a Will (whose date says when to review it) or a note — and not in the Trash: `422 validation_failed`, `detail: 'expires'`; `409 no_longer_needed` for one marked no longer needed. `expected_on` is a day after today and no more than two years ahead (`422`, `detail: 'expected_on'`); left out, three months from today. `still_waiting: true` moves the day a month on from the one it was expected (or from today, once that has gone by): `409 renewal_not_under_way` when none is; sending both is `422`. Asked again, only the day moves; `at` and `by_name` stay. The same day again changes nothing.
  - **`DELETE /api/v1/documents/{id}/renewal-under-way`** → `DocumentView`: "Stop: renewal not under way". One not under way is answered as it is.
  - **While under way** its reminders made from its dates are held: resolved, never deleted, and listed nowhere and sent to nobody; none is made, and nothing reopens one (`409 renewal_under_way` for anything but Done on a held reminder, or on one made from its dates that was done with before it was marked; the database refuses it too, SQLSTATE `FDV06`, which the API answers as the same `409`). One reminder of its own is made for the expected day: `kind: 'manual'`, **`ReminderView.renewal: true`** (absent from older vaults; `false` otherwise), its `note` "Has the new passport arrived?" in the kind's own words. Its answers are the existing routes: Add the new one (a new version, then `POST …/renewal` with its dates), Still waiting (`still_waiting: true`, which moves it) and Not needed any more (`POST …/no-longer-needed`). It can't be deleted (`409 renewal_question`). It can be snoozed. **Done on it is Still waiting**: the question moves a month on and the paper stays Renewing, so an older client's Done never leaves a renewal with nothing to end it; the document's own day moves with it for whoever may change the document (a `document.renewal_expected_changed` line with `still_waiting`), and for anybody else only the question does. An older client shows it as a reminder somebody set.
  - **It ends by itself** when its Expires date moves later or is taken away (an edit, a new version's dates used with `POST …/renewal`, a batch's new version), when an edit makes it a kind with nothing to renew (a bill, a Will, a note), or as it is marked no longer needed; stopped by hand or ended, the held reminders come back as they were — the same rows, a snooze kept — checked against its date as it is now, at most one due, and the question is done with. An Undo of a new version's dates (`POST …/renewal/undo`, a batch's undo) never ends a renewal nor marks one again by its own dates: one those dates ended is put back, its reminders held again, marked by whoever undid them (a `document.renewal_under_way` line with `undone: true`); one they left under way stays as it was.
  - Activity lines: `document.renewal_under_way` (`expected_on`), `document.renewal_expected_changed` (`expected_on`, `still_waiting`), `document.renewal_ended` (`why`: `stopped`, `expires`, `kind` or `no_longer_needed`).
  - Export: each document's `renewal_under_way` (`since`, `expected_by`), a CSV column and a line on the printable page.
  - Migration 0135: `document.renewal_expected_on`, `renewal_marked_at`, `renewal_marked_by` (whoever may change the document marks it, as themselves, now, as the database holds); `reminder.renewal` and `reminder.held` (nothing writes a reminder made from its dates open while it is under way; at most one question open a document). Registered with the restore check.
  - `@fdv/client`: `markRenewalUnderWay(token, id, { expected_on?, still_waiting? })`, `stopRenewal(token, id)`. `@fdv/shared`: `RenewalUnderWayView`, `RENEWING_LABEL`, `StatusInput.renewal_expected`, `renewalOffered`, `renewalExpectedDefault`, `renewalLatest`, `renewalStillWaiting`, `renewalExpectedProblem`, `expectedByWords`, `renewalQuestion` and the labels. The fake vault does the same, and a contract scenario covers the routes.

- **Getting back in without the second step: `features.recovery_codes` and `features.security_questions`** (0.9.0-dev.104; `true`, absent from older vaults). `min_client_version` is unchanged; one change of behaviour, below.
  - **Changed: a code by text that can't be sent refuses the sign-in.** A password sign-in whose only second step is a code by text, when it can't be asked for or sent (the household's texts not set up and working, the month's all sent, the phone that sends them not taking it, the person's number not confirmed), is answered `409 text_code_unavailable` — "We couldn't send your code by text. Use a recovery code or your security questions, or ask an owner to send you a password reset." — and no session. Until now it opened a session with the password alone. The error carries `mfa_token`, the interim token the password earned, `recovery`, what may stand in (`recovery_code`, `security_questions`; empty when neither), and `methods: ['passkey']` when a passkey of theirs signs them in on its own. An older client shows the message. The activity line `auth.text_code_skipped` is gone; `auth.text_code_refused` (`at`: `sign_in` or `reset`, `why`) takes its place, and the owners' email says what to fix.
  - **Changed: a reset that asks for a code by text and can't send it** is refused the same way (`409 text_code_unavailable`, no `mfa_token`), unless `recovery_code` or `answers` is given on `POST /api/v1/password-resets/complete`. `ResetPreview` says `text_code_unavailable`, `recovery` and `security_questions` (the questions to answer, in order, when they may stand in). A link an owner or the operator made asks the same as the person's own, unless the owner sent it with **`lost_phone: true`** (`OwnerResetInput`, an owner power as every reset they start; `lost_phone` in the `member.reset_started` line) or the operator ran `reset-password <email> --lost-phone` (`resetCommand(email, true)`): then it asks for none, and spending it turns `reset_text` off, and `sign_in_text` too unless the account has an authenticator app. A recovery code or the answers are checked before the link is spent, and used only once it is claimed, in the same transaction.
  - **`MfaChallenge.recovery`**: what may stand in for the second step of this sign-in. **`POST /api/v1/auth/mfa/recovery-code`** `{ mfa_token, code, new_password }` → `Tokens`; `401 recovery_code_wrong`; `400 password_rules` for a new password the household's rules refuse, and `422 validation_failed` for the one they have. **`POST /api/v1/auth/mfa/questions`** `{ mfa_token }` → `{ questions }` (three, in order), only while the password proved is still theirs and the account is on and not locked or paused; `409 security_questions_not_offered`. **`POST /api/v1/auth/mfa/answers`** `{ mfa_token, answers, new_password }` (three answers, in order) → `Tokens`; `401 security_answers_wrong`, `429 security_questions_refused` for a day after five wrong. Each try is reserved first on the account's count of failed sign-ins (`429 sign_in_throttled`); a wrong one is `auth.sign_in_failed` with `step` `recovery_code` or `questions`. Either, right, in one transaction: the password replaced by `new_password` (the member key given a fresh wrap, as a reset gives it), every second step of the account taken away (the authenticator app, every passkey, `sign_in_text` and `reset_text`), the rest of its recovery codes too, every session ended (`revoked_reason` `recovered`; phones told), every computer that sends its scans stopped, and its exports ended. The session opened has `two_step_setup_required`, and `GET /me` says `two_step_reason: 'recovered'`. It may only set up a second step (the routes it always could, and `GET`/`PUT /auth/text-codes`) and make recovery codes; its `POST /api/v1/auth/recovery-codes` beside a second step lifts it. Until then any other sign-in that would open with the password alone is `409 recovery_unfinished` ("Finish setting up on the device where you recovered, or use Forgot password."), and so is making codes from another session; a password reset spent since lifts that, and the next sign-in finishes it instead. The person is emailed, and when they are an owner the other owners are; `auth.recovery_code_used` or `auth.security_questions_used` (`at`, `passkeys_removed`, `sessions_ended`).
  - **`GET /api/v1/auth/recovery-codes`** → `RecoveryCodesState` (`remaining`, `made_at`, `low` at two or fewer, `second_step`). **`POST /api/v1/auth/recovery-codes`** → `201 RecoveryCodesMade` (the ten `codes`, `xxxxx-xxxxx`, shown this once): `step_up_required` (`change_sign_in`) first; `409 recovery_codes_need_second_step` with no authenticator app, passkey or code by text. A new set replaces the old (`auth.recovery_codes_made`, `replaced`). Codes are typed in any case, with or without the dash. They are kept as HMAC-SHA256 under a key derived from the master key, compared in constant time; rotating or repairing the master key removes every one.
  - **`GET`, `PUT` and `DELETE /api/v1/auth/security-questions`** → `SecurityQuestionsState` (`set`, `questions`: `{ key, text }`, `set_at`, `offered`, `refused_until`), never an answer. `PUT` `{ questions: [{ key, text?, answer }] }`, three: each `key` one of `SECURITY_QUESTION_CHOICES` or `own` (with `text`, once), each a different question, each answer at least 4 letters or digits once accents (NFKD, combining marks dropped), case, spaces and punctuation are taken out (`normaliseSecurityAnswer`), and no two the same — `422 validation_failed` in plain words; `409 security_questions_off` while the household doesn't offer them. `PUT` and `DELETE` ask `step_up_required` (`change_sign_in`) first. Lines: `auth.security_questions_set` (`changed`), `auth.security_questions_removed`.
  - **`GET` and `PUT /api/v1/household/security-questions`** `{ on }` → `{ on, can_change }`: on unless an owner turns it off; `PUT` an owner's (`403 forbidden` to anybody else), an owner power (a passkey or a code). Off, questions people set are kept and never asked. `household.security_questions_changed`.
  - Migration 0134: `recovery_code` (HMACs) and `security_answer` (Argon2id hashes; the vault's alone to read and write, nobody signed in is given a row), `account.recovered_at` and `account.recovered_session` (the vault's alone to write), `password_reset.skip_text`, `household.security_questions`. Neither table is in an export. A restore deletes both.
  - `@fdv/client`: `signInRecoveryCode`, `signInQuestions`, `signInAnswers`, `recoveryCodes`, `makeRecoveryCodes`, `securityQuestions`, `setSecurityQuestions`, `removeSecurityQuestions`, `securityQuestionsRule`, `setSecurityQuestionsRule`; `completeReset(token, password, code?, standIn?)`; `signInRecoveryCode` and `signInAnswers` take the new password; `ApiRequestError.mfaToken`, `.recovery` and `.methods`; `OwnerResetInput.lost_phone`. `@fdv/shared`: `RecoveryCodesState`, `RecoveryCodesMade`, `RecoveryWay`, `SecurityQuestion`, `SecurityQuestionsState`, `SecurityQuestionsInput`, `SecurityQuestionsRule`, `SECURITY_QUESTION_CHOICES` and the limits, `normaliseRecoveryCode`, `normaliseSecurityAnswer`, `securityAnswerProblem`, `TEXT_CODE_UNAVAILABLE_MESSAGE`. The fake vault does the same, and a contract scenario covers the routes.

- **The tags used most recently: `features.recent_tags`** (0.9.0-dev.103; `true`, absent from older vaults). **Additive**; `min_client_version` is unchanged.
  - **`GET /api/v1/tags?sort=recent`** (anybody signed in; with `q` and `limit` as before): the same items, the tag put on a document most recently first — counted only over the documents the caller can see, out of the Trash, while they carry it (the list's own rule). A tag on somebody else's Only me document is never listed, and its use there never moves a tag up the caller's list; a tag deleted (`POST /api/v1/tags/delete`) or taken off everything the caller can see is gone from it. A tag renamed is used at the rename. Ties, and tags with no time, keep the list's own order (most used first, then by their words). `sort=count` is the order without `sort`; anything else is `422 validation_failed`. A tag field asks for `limit` = 5 plus the number of tags the document has, and leaves those out.
  - When a tag was put on a document is kept by the database itself, a row a document and tag (migration 0133, `document_tag_use`), however its tags were written; documents there before 0133 are given the time each last changed.
  - `@fdv/client`: `tags(token, q, { limit, sort })`. `@fdv/shared`: `TAG_SORTS`, `TagSort`, `RECENT_TAGS_OFFERED` (5), `recentTagOffers`. The fake vault (`@fdv/client/testing`) orders them the same way; a contract scenario covers it.

- **The documents somebody opened most recently: `features.recently_opened`** (0.9.0-dev.102; `true`, absent from older vaults). **Additive**; `min_client_version` is unchanged.
  - **`GET /api/v1/me/recently-opened?limit=`** (anybody signed in): `{ items }`, the documents the caller opened most recently, newest open first, each once, as every list gives them (`DocumentView`, an Only me document's notes and details sealed). `limit` is 1 to 50, 5 unless asked; anything else is `422 validation_failed`. Only documents the caller may open now are listed, by the rule every list keeps (Adults only, somebody else's Only me, a caregiver's grant, a restriction), out of the Trash and never a note: one that goes to the Trash or is kept from them drops out, and comes back if that changes. Nobody is given anybody else's list, an owner included; there is no way to ask for one.
  - **`POST /api/v1/me/recently-opened`** `{ document_id }` (anybody signed in): `204`, the person opened that document — its page, or beside a list. Send it only as they open a document, never for one fetched for a list, a search or a menu: reading a document (`GET /api/v1/documents/{id}`) remembers nothing. Opened again, it moves to the top. One in the Trash, or a note, is answered `204` and not remembered; one the caller may not open, or that is not there, is `404 not_found`; a `document_id` that is not an id is `422 validation_failed`. The vault keeps each person's newest 50; a document removed for good, or a person who leaves, takes theirs with it (migration 0132).
  - `@fdv/client`: `recentlyOpened(token, { limit })`, `openedDocument(token, documentId)`. `@fdv/shared`: `RecentlyOpened`, `RECENTLY_OPENED_DEFAULT` (5), `RECENTLY_OPENED_MAX` (50). The fake vault (`@fdv/client/testing`) keeps and lists them the same way; a contract scenario covers it.

- **A connected app's key as Basic is taken by the token route alone** (0.9.0-dev.101). **Breaking** for an app still sending its API key as `Authorization: Basic` on any `/api/v1/apps/*` route but `POST /api/v1/apps/token` — deprecated since 0.9.0-dev.72, and removed now, as a breaking change may be during the 0.9.0 development builds. `min_client_version` is unchanged.
  - **Every app route but `POST /api/v1/apps/token`** takes `Authorization: Bearer <access token>` alone. The key there, as Basic, is **`401 app_key_required`** ("Send the app’s access token (Authorization: Bearer), from POST /api/v1/apps/token with its API key as Basic."), refused before anything is looked up: a wrong secret there is not counted as a guess. Ask for a token at `POST /api/v1/apps/token` (unchanged, wrong secrets still counted there) and send it.
  - **Gone:** the `Deprecation: @1795046400` header, and the capability document's `deprecations` entry `{ "field": "Authorization: Basic on /api/v1/apps/* but POST /api/v1/apps/token", "removed_in": "0.9.0" }`. `features.connected_app_tokens` stays `true`.
  - **`@fdv/client` before 0.9.0-dev.72 can no longer call an app's routes**: its `createAppClient` sends the key as Basic on every request, which is now refused. An app on such a client must move to 0.9.0-dev.72 or later (which trades the key for a token itself).
  - `@fdv/client`: `createAppClient` always trades the key for a token; its fallback to Basic for a vault from before tokens, and `APP_TOKEN_REPROBE_MS`, are gone. `@fdv/shared`: `APP_BASIC_DEPRECATION` is gone. The fake vault (`@fdv/client/testing`) refuses the key as Basic off the token route as the vault does; the contract scenario says so.

- **What a connected app lists or is fed, on each document's own Activity: `app.listed`** (0.9.0-dev.101). **Additive**; `min_client_version` is unchanged.
  - A new activity line, **`app.listed`**, on a document (`object_type: "document"`), for each document a page of `GET /api/v1/apps/documents` (its `items`) or `GET /api/v1/apps/changes` (its `changed` lines; never an `unavailable` one, which says nothing of its document) hands an app: at most once an app a document a household day. Its `detail` is the app's, as `app.read`'s (`app_id`, `app`, and `as_itself` for an app acting as itself), and `day`, the household's day it was written for (YYYY-MM-DD); its actor is the app's account, as `app.read`'s; it is shown to the same people as that document's `app.read` lines. In words: "Ahmed via Acme Money listed “October bill”" ("Acme Money listed …" for an app acting as itself; a sensitive document is never named); one answer's lines are one line in the household's log, "… listed 12 documents", whose `document_id` is `null` (it opens no document) and whose Activity export row names no document. Its kind is `opened`, as a read's. The hourly `app.looked_up` line is unchanged.
  - **A listing never stops an Undo of filing.** Taking back a document or a version filed from a batch is still refused once somebody else has reached it — its details read by an app (`app.read`) among them, as before — but an `app.listed` line is not that (migration 0131). Nor is it a change to the document when a renewal's details are undone (`renewal_kept`).
  - A client that shows an unknown action's words as the server gives them needs no change. `@fdv/shared`: `describeEvent` and `describeEvents` say it, and fold one answer's lines.

- **Password rules: `features.password_rules`** (0.9.0-dev.98; `true`, absent from older vaults). **Additive, with one changed refusal**; `min_client_version` is unchanged.
  - **`GET /api/v1/household/password-rules`** (anybody signed in): `{ min_length, refuse_common, needs_upper, needs_lower, needs_number, needs_symbol, can_change }`. `min_length` is 10 to 64 (10 unless an owner chose more); `refuse_common` is `true` unless an owner turned it off; the four `needs_*` are `false` unless an owner turned them on. `can_change` is `true` for an owner.
  - **`PUT /api/v1/household/password-rules`** (owners only, `403 forbidden` otherwise) takes the six rules and answers as `GET` does. Rules looser than the saved ones in any way — a shorter length, `refuse_common` off, a `needs_*` off — ask the owner to confirm it's them first (`403 step_up_required`, action `weaken_password_rules`, any credential); stricter ones ask nothing. Each save is a line in the household's activity, `household.password_rules_changed`, for everybody who reads it. A rule already set is not applied to passwords already chosen.
  - **Where a sign-in password is set** — first setup (held to the default rules), changing your own, both reset forms (the emailed link's and the texted code's) and accepting an invitation — a password the rules refuse is **`400 password_rules`**, its `message` in words ("Use at least 12 characters, with a number.", "That password is too common: choose another.", "That password is your own email address or name: choose another.") and `detail` what it lacks, comma-separated (`length`, `upper`, `lower`, `number`, `symbol`, then `common` or `personal`). It is checked before a code's try is used or a link is spent. **Changed:** a password shorter than 10 characters was `422 validation_failed`; it is now `400 password_rules`. A client that shows an unknown code's `message` as it is needs no change.
  - **Common.** With `refuse_common`, the vault refuses a password in its own list of about 49,000 common passwords (inside the vault, never sent anywhere), as it is or with up to six digits and symbols taken off its ends ("Dragon2024!"), and one that is the person's own email address, the part before its `@`, their name or a word of it of three letters or more, with any digits and symbols at its ends. "A symbol" is anything that is neither a letter nor a number: a space between words counts.
  - **Previews.** `ResetPreview` and `InvitationPreview` add `password_rules`, the household's rules, for a form to say them before anything is typed.
  - `@fdv/client`: `passwordRules(token)`, `setPasswordRules(token, rules)`. `@fdv/shared`: `PasswordRules`, `PasswordRulesView`, `PASSWORD_RULES_DEFAULT`, `PASSWORD_RULES_KEYS`, `PASSWORD_RULES_CODE`, `PASSWORD_MIN_LENGTH` (10), `PASSWORD_MIN_LENGTH_CEILING` (64), `PASSWORD_MAX_LENGTH` (1024), `passwordLacks`, `passwordRulesWords`, `passwordLengthWords`, `passwordRefusalWords`, `passwordRulesOf`, `passwordRulesWeaker`, `passwordForms`, `passwordIsPersonal`, `isPasswordMinLength`, `passwordLength`. The fake vault (`@fdv/client/testing`) keeps the rules and refuses by them (from a short list of common passwords); a contract scenario covers it.

- **One cabinet structure** (0.9.0-dev.94). **Changed answers and a stricter `PUT`**; no capability, and `min_client_version` is unchanged. Every cabinet is drawn by the layout's `levels`.
  - **`PUT /api/v1/cabinet`** refuses what no drawing makes with `422 cabinet_levels` and a message in words, nothing saved, checked before anything else: a layout without `levels` (absent or `null`); a cabinet without `drawn`; with two levels, a cabinet whose `drawn.value` is not `null` (the one cabinet of two levels); with three or more, one whose `drawn.value` is not a value (`null` or empty); and two cabinets of the same `drawn.value`. A cabinet's own `drawn.levels` are still the levels below the cabinet: the cabinet level is always the layout's `levels[0]`, and own levels that hold it are `422 cabinet_levels`, as before. `arranged_by` is still taken beside `levels` and ignored.
  - **`GET /api/v1/cabinet`** answers a stored layout without `levels` as none (`layout: null`), with the row's `version`, for the first arrangement to be saved over; a stored cabinet without `drawn` is not in any answer, nor counted, listed, pinned into or a place for an original: `GET /api/v1/cabinet/counts`'s `pins` and a folder's pin caps count only pins in the folders of the cabinet as it reads, and a document's `original_place.folder_id` is `null` where its folder is not one of them (its `path` stays). `new_folders` is worked out from those folders too. `arranged_by` is `null`, as before.
  - **`POST /api/v1/cabinet/preview`** draws over the cabinets drawn by the levels alone: one without `drawn` in `layout`, or every one in a `layout` without `levels`, is let go, never kept beside the drawing.
  - **`GET /api/v1/cabinet/from-folders`** is unchanged, but the layout it draws has a cabinet without `drawn` ("My folders"), so `PUT` refuses it; the web no longer offers it.
  - An app that only reads My cabinet is unaffected; the phone app only reads it. Older clients' contract scenarios that save a layout without `levels` ("where the original is, as a folder of my cabinet" and "the folder a paper came from") are left out of their runs against this server (`CHANGED_ON_PURPOSE`), as writes only the web makes. `@fdv/shared`: `drawnCabinets` (a stored layout's cabinets, as read) and `structureProblem` (what `PUT` refuses first). The fake vault (`@fdv/client/testing`) does the same.

- **Filters of several choices: `features.multi_filters`** (0.9.0-dev.92; `true`, absent from older vaults). **Additive**; `min_client_version` is unchanged, and one value is every filter as it always was.
  - **One way for every filter: the field given once for each value** (`member_id=a&member_id=b`), any of them within a filter, all filters together. It holds for any value, a comma in a tag or a detail's label too. The filters whose values are keys — `member_id`, `type_key`, `category`, `status`, `visibility`, `sensitive`, `issuer`, and now `collection_id` — still take them comma-separated as well, as since V1 (0.9.0), and the two may be mixed; the filters of words — `tag` and now `tag_label` — are never split. At most 50 values a filter; each checked, a value that is not one refusing the whole ask (`422 validation_failed`, naming the filter).
  - **An empty value is left out, on every filter** (`tag=`, `member_id=` as before): `collection_id=`, `tag_label=`, `who=` and `kind=` alone are now no filter, where they were refused (`422`) before; `tag_label=&tag_label=locker` is `tag_label=locker`.
  - **`GET /api/v1/documents`**: several `collection_id` (with a column sort, as one: each a collection the caller may see, or `none` for in none of theirs; a collection they cannot see finds nothing) and several `tag_label` (on the list and the table). Every filter that took several comma-separated now also takes each given once. **`GET /api/v1/search`** the same for its filters.
  - **`GET /api/v1/audit/export`**: several `who` (members' ids, or `else`) and several `kind`, any of them, each given once or comma-separated; the line written in the log (`audit.exported`) keeps one as a string, as before, and several as a list.
  - **Never wider:** every value only narrows what the caller may read already, by the same rule as one value; nothing is counted per value. **A cabinet folder's question is unchanged:** each filter one string (`folderQuery` refuses a list), as every app reads it.
  - `@fdv/client`: `DocumentListParams`'s filters take a value or a list (`OneOrMany`), a list sent as the field once for each; `ActivityExportAsk.who` and `.kind` take a list too (`activityExportQuery`). `@fdv/shared`: `FILTER_VALUES_MAX` (50); `ActivityFilters.who` and `.kind` are lists, `activityLineKept` keeps a line any of them asks for. The fake vault (`@fdv/client/testing`) takes several of each the same way, and a contract scenario covers it.

- **Who issued it as a cabinet level: `features.cabinet_issuer`** (0.9.0-dev.91; `true`, absent from older vaults). **Additive, with one answer widened**; `min_client_version` is unchanged.
  - **The issuer key.** The vault keeps each document's issuer key beside `issued_by`, written with it on every create, edit, renewal, capture and filing (`storedIssuerKey` from `@fdv/shared`): `issuerKey` (case, accents, punctuation, the legal form and a leading "The" removed), or, where that leaves nothing ("Ltd", "—"), the text itself in lower case, commas gone and spaces tidied; at most 400 characters; none only where `issued_by` is empty. It is not in `DocumentView`. A document kept before this version has no key until its issuer is next saved, and is treated as no issuer given (`_none`, "No issuer given") everywhere until then; `issued_by` still finds it as written.
  - **Keys a reader may be told.** Every key the vault gives is one the reader can read a paper of: a group is known by its own key where they can read a paper of it, else by the key of it they have most papers of. Names and counts are from the papers they can read, by the rule every list keeps (somebody else's Only me, a caregiver's grant, Adults only).
  - **The household's "Same as" list.** `GET /api/v1/issuers/groups` (anybody signed in) gives `{ items, same_as, may_change }`: each issuer group the caller can read papers of — `{ key, name, count, members }`, `name` the group's own key's most used spelling where they can read it (else its most used key's), `members` its other keys they can read papers of, each `{ key, name, count }` — and, for an owner or adult (`may_change: true`), `same_as`: groups that look like one by their leading words ("barclays bank uk" and "barclays"), each `{ from, to }` (the smaller joining the bigger), never two said to be separate, at most 50; `[]` for anybody else. `POST /api/v1/issuers/same` `{ from, to }` says `from`'s issuer is the same as `to`'s: its whole group points at `to`'s own key, one level only, each key that moved remembering the one it followed; already one, nothing changes. `POST /api/v1/issuers/separate` `{ from, to }`: where they are one, the one of them said to be the same as the other's group leaves it, bringing back with it every key it brought, however many joins moved them since (separating HSBC, joined to Barclays with HSBC UK, brings HSBC UK back to HSBC; where A joined B, B joined C and C joined D, separating B brings A back with B, and separating C brings A and B back with C); where they are not, they are kept apart; either way never suggested as one again. Both answer the groups after, are for owners and adults (`403 forbidden` otherwise), refuse what is not an issuer key or the same key twice (`422 validation_failed`), and a key the caller can read no paper of (`404 not_found`). No document is changed. The database holds the list one level deep, one change at a time. Each join and each separation of a joined key is a line in the household's activity for owners and adults (`issuer.joined`, `issuer.separated`): its two issuers named to each reader by their own papers, and one they can read no paper of said as "an issuer you can't see", never named.
  - **The level.** `issuer` is a level (`CabinetLayout.levels`, a cabinet's own `drawn.levels`, a folder's `dividers.levels`). A drawn cabinet's, drawer's or folder's issuer is its group's key as the drawing reader knows it, named by the group's name; papers with no issuer go behind "No issuer given" (`_none`), last, whatever level Who issued it is — a paper with no topic or kind is still left out where Topic or Kind make a node. A drawing stops at 51 cabinets and 201 drawers in a cabinet as it stops at 1,001 folders, and is then described as too big. When issuers are said to be the same, `GET /api/v1/cabinet` first makes one of each drawn cabinet's folders, drawers or cabinets of the same group (the survivor keeps its `id`, name and place; a folder's pins move to it, at most 200 as a folder holds — its own first, then the most recently pinned — the rest let go as if unpinned; a paper's original kept in the merged folder is kept in the survivor; it is shown if either was; it takes the other's own `ranges` where it has none), saved as a new version, nothing arranged by hand touched; when they are separated, the papers that left the group are in no folder, and it grows them one, as it grows for a new paper.
  - **The folder question and the list.** `issuer` is a folder question and a `GET /api/v1/documents` filter: issuer keys, comma-separated, any of them, or `_none` for no issuer given. A key the reader can read a paper of finds its whole group; any other key finds only itself, so what is listed never says whether a key they cannot read is in the household's list. A value that is not a key is `422 validation_failed`. `issued_by`, on the list, the table and search, now also finds every document of its key's group, by the same rule; as written, whatever its case, as before. `GET /api/v1/issuers` counts one issuer by its key and the list, so a chip counts what its `issued_by` filter lists.
  - **Dividers.** A step by who issued it is keyed `issuer:<key>`, the group's key as the reader knows it (`issuer:` for none given, "No issuer given", last), named by the group's name, in name order; `GET /api/v1/cabinet/folders/{id}/documents?divider=` takes it. Only the groups shown are read to name them. An older app shows the flat list of leaves, as it shows any.
  - **`POST /api/v1/cabinet/preview`** adds `same_as`, as `GET /api/v1/issuers/groups` gives it, where `issuer` is among the levels asked (the default's or a cabinet's own); absent otherwise.
  - `@fdv/client`: `issuerGroups(token)`, `sameIssuer(token, { from, to })`, `separateIssuer(token, { from, to })`, and `DocumentListParams.issuer`. `@fdv/shared`: `storedIssuerKey`, `isIssuerKey`, `issuerGroupsOf`, `sameAsSuggestions`, `joinAliases`, `separateAliases`, `leavingKey`, `aliasMap`, `mergeSameIssuers`, `NO_ISSUER`, `NO_ISSUER_GIVEN`, `ISSUER_UNSEEN` and the types `AliasRow`, `IssuerGroups`, `IssuerGroup`, `IssuerName`, `IssuerSameAs`, `IssuerChange`; `LEVELS_COMING` is empty. The fake vault (`@fdv/client/testing`) keeps the list, draws, merges, divides and filters by it the same way; a contract scenario covers it.

- **Cabinet levels: `features.cabinet_levels`** (0.9.0-dev.90; `true`, absent from older vaults). **Additive, with two fields deprecated**; `min_client_version` is unchanged.
  - **The layout.** `CabinetLayout.levels`: the default levels, an ordered list of 2 to 5 distinct values of `topic`, `person`, `year` and `kind`, or `null` for a layout arranged by hand (never redrawn or grown). The first three make cabinets, drawers and folders (two: one cabinet, its drawers and folders); the rest are divider levels written on each drawn folder. `Cabinet.drawn` (optional): `{ value, levels? }`, the first level's value that made a drawn cabinet (a category, a member id, `household`, `none`, a year, a kind; `null` for the one cabinet of two levels), and its own 2 to 4 levels below it, never the default's first, only while the default has three or more. A cabinet without `drawn` was arranged by hand. `FolderDividers` is now `{ levels, ranges }`: up to two levels, each once, inside the folder (`[]`: none; absent dividers: `['year']`); a folder's own `ranges` take Year's place, or come first. `PUT /api/v1/cabinet` refuses wrong levels with `422 cabinet_levels`, wrong divider levels with `422 cabinet_divider_levels`.
  - **Older apps.** `CabinetLayout.arranged_by` is **deprecated** (removed in 0.13.0): every answer carries `arranged_by: null`, and what is sent is ignored, so an older app reads every layout as arranged by hand and its saves keep working (a layout sent without `levels` is saved arranged by hand). A layout saved before this version reads as arranged by hand (`levels: null`); a folder's dividers in the shape before (`years`) are left off as it is read.
  - **`POST /api/v1/cabinet/preview`** takes `{ levels, cabinet?, layout? }`: the default levels; for one cabinet's own arrangement `cabinet: { id, levels }` (`levels: null` for the default's again), over `layout` (the caller's arrangement being worked on; the one saved when absent). It draws over that arrangement: the same levels change nothing; levels 4 and 5 alone redraw nothing and rewrite a drawn folder's divider levels only where they are still the ones the old levels wrote (a folder's dividers set by hand stay); levels 2 and 3 redraw the cabinets that follow the default, keeping those with their own; the first level redraws every drawn cabinet, letting own arrangements go. A cabinet arranged by hand is always kept, where it was. Wherever the same folder (the same question) is drawn again it keeps its `id` (so its pins), `hidden` and `ranges`, and its `name` where it is drawn by the same level; a drawer and a cabinet likewise. `counts` covers the folders drawn afresh only. A drawing stops at 1,001 folders, one past what a cabinet may hold, however many groups there are: it is then described as too big. A `layout` sent past what a cabinet may hold (more than 50 cabinets, 1,000 folders, 1,500 parts or 512 KiB) is `422 cabinet_too_big`, drawn over not at all. A `cabinet.id` the layout no longer has is `422 cabinet_levels`, saying the cabinet isn't there any more. The answer adds `size`: `{ cabinets, drawers, folders, nodes, biggest_drawer, biggest_cabinet, over }`, `over` a `CabinetProblemCode` past the cabinet's limits, else `null`: a drawing too big is described, no longer refused (`PUT` still refuses it). Wrong levels, or a cabinet's own that are not below it or are over other default levels, are `422 cabinet_levels`. `arrange_by` is **deprecated** (removed in 0.13.0) and still taken for its levels: `person_category_year` is `['person','topic','year']`, `category_year_person` is `['topic','year','person']`, `person_kind` is `['person','kind']`.
  - **Growing.** `GET /api/v1/cabinet` grows a layout with `levels` as it grew one drawn by Arrange by: a paper no folder of a drawn cabinet holds (by its question or a pin) gets the folder its drawn cabinet's levels give it (its own, where it has them), the cabinet found by `drawn.value`, an empty one too. A cabinet arranged by hand is never touched, and what its folders hold does not stop the drawing growing beside it.
  - **Dividers by levels.** `GET /api/v1/cabinet/folders/{id}` counts a folder's dividers by its divider levels in one grouped count. Each divider is one leaf: `key` each step joined by `/` (`kind:bank_statement/year:2025`, `topic:financial`, `person:<id>`; a missing kind or topic is `kind:` and `topic:`, named "No kind yet" and "No topic yet", last), `kind` `group` (new: by a level other than Year, or by two steps), `name` the steps' names joined by " · " ("Bank statement · 2025") — the flat list an older app shows, as it shows any divider — and the new `path`: `[{ level, key, name }]`, one for each step (a range's in Year's place), for a newer app to group the leaves under their first step. Single-step year and range dividers keep their keys, kinds and names, with `path` added. A step with one value is passed over (the first for the whole folder, the second inside each of the first's); a folder's own ranges never are. At most 100 dividers are listed: past that, the smallest go behind "Everything else", `key: "rest"`. `GET /api/v1/cabinet/folders/{id}/documents?divider=` takes any of a folder's steps in its order (a step passed over may be left out), and `rest`; any other key is `404`. Its `divider` may be 400 characters. Counts and papers keep the reader's own rules, as every list does.
  - The fake vault (`@fdv/client/testing`) draws, redraws, grows and divides the same way, from `@fdv/shared` (`redrawCabinet`, `cabinetSize`, `shownDividers`, `dividerAsks`). `@fdv/client`'s `previewCabinet(token, ask)` takes the new body. `ARRANGE_BY`, `ArrangeBy` and `ARRANGE_BY_WORDS` stay exported from `@fdv/shared`, deprecated, until 0.13.0, for apps built against them. A contract scenario covers levels, a cabinet's own arrangement and a folder divided by kind and then year.
  - Arranging stays out of the household's activity.

- **A folder's dividers with one group are passed over** (0.9.0-dev.89). **Changed answers**; nothing added or removed, no capability, and `min_client_version` is unchanged. `GET /api/v1/cabinet/folders/{id}`: a folder divided by year (no `ranges` of its own, years not turned off) whose question keeps it to one calendar year — `dated_from` and `dated_to` (or `issued_from` and `issued_to`) both days of the same year, as every folder of a drawing by year is — has one divider, `{ key: "all", kind: "all" }`, holding everything, even with nothing behind it (`count` 0), as a folder with its dividers turned off has. So does a folder divided by year with exactly one group that has papers behind it (one year, or Other years alone), whatever it asks: a folder arranged by hand in a "2026" drawer, say. Two or more groups: their dividers, as before; none: no dividers, as before. A folder's own `ranges` are never passed over: each is listed, empty or not, as before. `count`s and `total` are as before. `GET /api/v1/cabinet/folders/{id}/documents?divider=all` now answers for every folder without `ranges` of its own (its papers, its pins left out), not only one with its dividers turned off; a folder with `ranges` still answers it `404`. The `year:YYYY` and `other` keys answer as before. Older clients already know `all` (how a folder with no dividers has been given since `features.cabinet_dividers`), so an older phone app shows such a folder as one list. Inside, the vault counts a folder's dividers with one grouped count instead of one count for each. The fake vault (`@fdv/client/testing`) does the same (`shownDividers` in `@fdv/shared`). Passing over a cabinet's only drawer, or a drawer's only folder, while browsing is the web's own: `GET /api/v1/cabinet` gives the whole layout, as before.

- **`features.notes_confirm`** (0.9.0-dev.88; `true`, absent from older vaults). **Additive.** It says what 0.9.0-dev.87 does without saying it: an Only me or an Essential note asks "Confirm it's you" (`403 step_up_required`) before its words are read or saved, is listed by its title and date alone (`confirm_to_read`), and a note's Essential and sensitive switches exist. Phone app 0.21.0 offers its note switches where it is `true`, and where `features.auto_lock` is (a vault of 0.9.0-dev.87). The fake vault (`@fdv/client/testing`) says it too. Nothing else changes, and `min_client_version` is unchanged. `apps/api/src/phone-apps.json` lists the phone app 0.21.0 (tag `v0.9.0-dev.87`); the minimum stays 0.18.0.

- **Notes that ask, and locking after a while away** (0.9.0-dev.87). Migrations 0127 (the search index without an Essential note's words) and 0128 (`household.auto_lock_minutes`, `account_household.auto_lock_minutes`, `session.in_browser`, `session.last_active_at`). `min_client_version` is unchanged.
  - **Changed answers (notes):** a note (`type_key: "note"`) that is Only me or Essential is read only once the session confirmed it's them within five minutes, as a document's file is. `GET /api/v1/documents/{id}` and `PATCH /api/v1/documents/{id}` of such a note (whatever the body: its answer gives the words; a change the caller may not make is refused as before, never asked first) now answer `403 step_up_required` first, with `action` `open_private_document` (Only me) or `open_essential` (Essential); confirm with `POST /api/v1/auth/step-up` and send it again. Sensitive alone asks nothing. A note the caller cannot see is a `404` as before.
  - **Changed answers (lists):** in every list of documents (`GET /documents`, the Documents table, a collection's documents, a purge's answer) such a note has `notes: null`, no `note_name`, and **new** `confirm_to_read` (`"open_private_document"` or `"open_essential"`); any other answer that gives the document (a restore, say) does the same unless the session confirmed it's them within five minutes. `POST /documents` and `PATCH /documents/{id}` always give the words back: the caller has just written them, or could read them before the change (a note made Essential just now). `GET /api/v1/notes`: such a note's `preview` is `""` (an Only me one's too, which was its first words for its owner), and `q` never matches its words, only its title; **new** on each item: `is_essential`, `sensitive`, `sensitive_effective` and `confirm_to_read` (null for a note that asks nothing). `GET /api/v1/search`: never found by its words (an Essential note's are no longer in the index; an Only me note's are no longer opened by `GET /search/sealed`, nor counted in `sealed_pending`), with no `snippet` and no `note_name`.
  - **`GET /api/v1/offline/essentials`:** **new** `notes`, `[{ document, private }]`: the Essential notes the phone may keep, by the rule its Essentials are kept by (Only me ones only with `include_private`), each with `document.notes` given, as the grant is what confirmed it's them. A complete set, as `items` is; `[]` with no grant.
  - **Unchanged:** a link to such a note (`POST /documents/{id}/share`, `POST /shares/{id}/resume`), a ZIP with one, and export everything ask as before; a link's recipient reads a shared note as before; connected apps never read notes.
  - **Phone apps of today (0.20.0 and before):** opening such a note (its page, and Edit, both read it without asking first) is answered `403 step_up_required`; the app says "Confirm it's you to carry on." with Try again, and can neither open nor edit the note until it is updated to ask, which its next version does. Nothing else changes for it, and `min_client_version` is not raised. Its list shows the note's title and date. The fake vault (`@fdv/client/testing`) now asks too (below), so a phone's tests catch it.
  - **New `features.auto_lock`** (`true`; absent from older vaults): a browser's session (signed in by the vault's own page, its refresh token in a cookie, with no `X-FDV-Installation`) that nobody has used for the time in effect is locked by the vault at its next request, as `POST /auth/lock` locks it (`423 session_locked`), with the activity line `session.locked_away` (`detail.minutes`, `object_type: "session"`; `null` where the page locked itself as the time had just been turned Off): "… was away for 15 minutes or more, so the vault locked itself in one browser". A phone's session and a connected app are never locked so.
  - **What counts as use:** any request but those sent with **new** `X-FDV-Background: 1` (asked by the page by itself), and `GET /api/v1/me`. **New route** `POST /api/v1/auth/still-here` → `204`: somebody is using the page. The web sends it at most about once a minute while there is input.
  - **`GET /api/v1/me`:** **new** `auto_lock_minutes`: the time in effect for this session, a browser's; `null` for a phone's, and where it is Off.
  - **`POST /api/v1/auth/lock`:** **new** optional body `{ "away": true }`: the page locked itself as its time ran out, and the line is `session.locked_away`.
  - **New routes:** `GET /api/v1/household/auto-lock` → `{ household, mine, in_effect, can_change }` for every role (minutes 5, 10, 15, 30 or 60; `household` null for Off, `mine` null for "as the household says"). `PUT /api/v1/household/auto-lock` `{ minutes }`, an owner's (`403` otherwise; the database holds it too). `PUT /api/v1/me/auto-lock` `{ minutes }`, anybody's own, no longer than the household's (`422 validation_failed`, `detail: "minutes"`). A change that keeps the vault unlocked longer (a longer time, or Off) asks **new** step-up action `change_auto_lock` ("to let the vault stay unlocked longer"), any credential. Activity: **new** `household.auto_lock_changed` (`detail.minutes`, `detail.was`; for whoever reads the log) and `session.auto_lock_changed` (for the owners and the person).
  - **Client:** **new** `autoLock`, `setHouseholdAutoLock`, `setMyAutoLock` and `stillHere`; `lock(token, { away })`; `Me.auto_lock_minutes`, `DocumentView.confirm_to_read`, the new `NoteSummary` fields and `OfflineSet.notes`. `@fdv/shared`: `AUTO_LOCK_MINUTES`, `autoLockInEffect`, `BACKGROUND_HEADER`, `noteConfirm`. The fake vault (`@fdv/client/testing`) keeps both times, lists such notes as the vault does, gives Essential notes to a granted phone, and asks to confirm it's them as the vault does: a session confirms as it signs in, by `stepUp` with the password, or by unlocking; **new** `forgetConfirmation()` ages every session's past five minutes, and `state.noteStepUps = false` turns the asking off.

- **Lock** (0.9.0-dev.86). Migration 0126 (`session.locked_at`). **Additive**: a session that never locks is answered as before, and no route changes for it.
  - **New `features.session_lock`** (`true`; absent from older vaults).
  - **New route** `POST /api/v1/auth/lock` → `204`: the caller's own session locked, now, as the vault keeps it. Locked already: the same `204`, nothing more written. Per session: the person's other sessions — their phone's among them — are not locked by it.
  - **New `423 session_locked`** while a session is locked, on every route that takes a session but these: `GET /api/v1/me` (now with `locked: true`, and `reset_notice`, `handover_since` and `restriction` null while locked), `GET /api/v1/auth/step-up`, `POST /api/v1/auth/step-up/text`, `POST /api/v1/auth/unlock`, `POST /api/v1/auth/lock` and `POST /api/v1/auth/logout`. Refused by default, whichever route — a route added later too. The routes that take no session are not asked: the capability document, `/healthz`, `/readyz`, `POST /api/v1/auth/refresh`, a passkey's challenge, a connected app's routes (its key or token) and a link's. The envelope: `{ "error": { "code": "session_locked", "message": "The vault is locked. Confirm it’s you to unlock it.", "retriable": false, "request_id": "…" } }`. It never ends the session: show a lock screen, keep the sign-in.
  - **A renewal keeps it locked**: `POST /auth/refresh` renews the same session, and the access token it gives is as locked as the last.
  - **New route** `POST /api/v1/auth/unlock` with one credential, as `POST /auth/step-up` takes it — `{ "password" }`, `{ "code" }`, `{ "passkey" }` (a passkey's challenge from `POST /auth/passkey/challenge`), or `{ "text_code" }` where one is offered — → `{ verified_at, expires_in }`: unlocked, and confirmed to be them for the next five minutes. Refused as a step-up is, and counted with its tries on the session: `401 invalid_credentials` (reason `code_used` for a code taken already), `429 sign_in_throttled` after five wrong, `422 validation_failed` with none. Not locked, it is only a step-up.
  - **`GET /api/v1/me`**: **new** `locked` (boolean; absent from older vaults).
  - **Activity:** **new** `session.locked` and `session.unlocked` (`detail.method`: `password`, `totp`, `passkey` or `text`), `object_type: "session"`, for whoever reads a sign-in's lines: "… locked the vault in one browser", "… unlocked the vault in one browser". Kind `sign_in`.
  - **Notifications:** a browser or phone whose session is locked is pushed nothing — digests, alerts, notices — until it is unlocked. `POST /api/v1/devices/{id}/test` to one: **new** `409 device_locked`.
  - **Phone apps** never lock, and so never see a `423`: a session is locked only by `POST /auth/lock` with its own token.
  - **Client:** **new** `lock(token)`, `unlock(token, body)` and `isSessionLocked(err)`; `Me.locked`. `@fdv/shared`: `SESSION_LOCKED_CODE`, `SESSION_LOCKED_MESSAGE`. The fake vault (`@fdv/client/testing`) locks and unlocks with the password.

- **The activity log as CSV** (0.9.0-dev.82). No migration. Everything is **additive**.
  - **New `features.activity_export`** (`true`; absent from older vaults).
  - **New route** `GET /api/v1/audit/export?who=&kind=&from=&to=&document=` → `text/csv; charset=utf-8`, `Content-Disposition: attachment; filename*=UTF-8''activity-vault-<yyyy-mm-dd>.csv` (the household's today), `Cache-Control: private, no-store`. Whoever reads the log (`audit.read`: owners, adults, teens); `403 forbidden` to a viewer or a guest. At most 10 a minute from one address (`429 rate_limited`). No `HEAD` (`404`): each download is a line in the log.
    - **Filters**, each left out for any, as the Activity page's address has them: `who` — a member's id, or `else` for anybody who is not one of the family the caller is given (`GET /members`); `kind` — an `ActivityKind` (`added`, `changed`, `opened`, `shared`, `people`, `sign_in`, `trash`, `vault`); `from` and `to` — days, `YYYY-MM-DD` from 1900 to 9999, on the household's calendar, inclusive, a line's day being its newest moment's (a sitting's last look), as the page has it; `document` — one document's lines, as `GET /documents/{id}/activity` gives them (`404 not_found` for a document the caller cannot see). Anything else, a day that is not one, or `from` after `to`, is `422 validation_failed`.
    - **The lines** are exactly those `GET /api/v1/audit` (or the document's activity) shows the caller, newest first, in the same `text`, a sitting's looks one line; never a line it does not. Streamed as they are read, the caller's session and role asked again before each batch of rows (a sign-out, a lock or a role changed part-way ends the file there, unfinished). One difference from the page: with `who` set to a person, two of their sittings parted only by somebody else's line are one line in the file.
    - **The file:** UTF-8 with a byte-order mark; RFC 4180 (CRLF, a cell with a comma, a quote or a line break quoted, quotes doubled); a cell beginning `=`, `+`, `-`, `@`, a tab or a carriage return gets a leading `'`. Columns `When` (the household's clock, as the page says it: `21 Nov 2026, 4:12pm`), `Time zone`, `When (UTC)` (ISO 8601), `Who` (the member's name as the caller is given it; empty when the line itself says who), `What happened`, `Kind` (the filter's label), `Document` (its title; `a sensitive document` for a Sensitive one; empty for a line about none), `Notable` (`Yes` or empty).
    - **At most `ACTIVITY_CSV_MAX_LINES` (50,000) lines**, and at most 250,000 of the log's rows read or a minute's reading: past either, the newest, and a last record of one field beginning `# Only the newest` says so — how many lines, or how far back the file goes (`activityCsvCapped(text)` in `@fdv/shared` reads the records, so a line's words never pass for it).
  - **Activity:** **new** `audit.exported`, written once a download as it ends; `detail`: `format` (`csv`), the filters asked (`who`, `kind`, `from`, `to`, each only when asked), `lines`, `capped`, `capped_by` (`lines`, `rows` or `time`, when capped), `finished` (false when the download was not taken to the end: left part-way, refused part-way, or failed). With `document`, `object_type: "document"` and its id — that document's line, for whoever may see it ("… downloaded the activity of “Passport” as a spreadsheet"); else no object, for whoever reads the log ("… downloaded the activity log as a spreadsheet"). A client that shows the server's `text` needs nothing new.
  - **Client:** `activityCsv(token, { who?, kind?, from?, to?, document? })` → the response, as `downloadZip` is. `@fdv/shared`: `ActivityExportAsk`, `activityExportQuery`, `ACTIVITY_CSV_COLUMNS`, `activityCsvHeader`, `activityCsvRow`, `activityCsvCappedRow`, `activityCsvCapped`, `csvRecords`, `activityCsvFileName`, `activityLineKept`, `ACTIVITY_ANYBODY_ELSE`. The fake vault (`@fdv/client/testing`) offers it, on UTC.

- **A used authenticator code has a reason** (0.9.0-dev.80). No migration. **Additive.** A code from an authenticator app refused because it was taken already now carries `error.reason` `"code_used"`: `POST /api/v1/auth/mfa` (`401 totp_invalid`), `POST /api/v1/auth/step-up` (`401 invalid_credentials`), and setting up or turning off two-step sign-in (`422 totp_invalid`). A wrong code has no `reason`, as before. Tell the person to wait for the next code; match on `reason`, never on `message`. `@fdv/shared`: `CODE_USED_REASON`; `@fdv/client`'s `ApiRequestError` already carries `reason`. `apps/api/src/phone-apps.json` lists the phone app 0.20.0 (tag `v0.9.0-dev.79`); the minimum stays 0.18.0.

- **A phone app too old for the vault is told to update** (0.9.0-dev.79). No migration. **Changed** for a phone app below the minimum; nothing else changes. Notes a phone app 0.13 to 0.17 was still sending stay on the phone, held for its person, rather than sent again by the updated app: nothing is lost.
  - **`min_client_version` is now `0.18.0`**: the oldest phone app this vault works with, by the app's own version (as its `User-Agent` says it). It is written in one place, `apps/api/src/phone-apps.json`, which lists every phone app released with the vault tag whose `@fdv/client` it carries.
  - **New `426 app_update_required`**, answered to a request whose `User-Agent` is `FamilyDocumentVault/x.y.z …` with `x.y.z` below `min_client_version`, on every `/api/` route — signing in included — but `GET` (and `HEAD`) `/api/v1/capabilities`, `POST /api/v1/auth/refresh` and `POST /api/v1/auth/logout`. The renewal is answered because every released client ends its session when a renewal is refused, and a phone signed out that way wipes what it keeps offline; signing out needs the access token a renewal gives. `/healthz`, `/readyz` and everything outside `/api/` are never checked. The one error envelope, with the minimum:
    `{ "error": { "code": "app_update_required", "message": "The app on this phone is too old for this vault. Update the app to keep using it.", "min_client_version": "0.18.0", "retriable": false, "request_id": "…" } }`. Not retriable; `message` is safe to show.
  - **Never refused by it:** a request with no `User-Agent`, a browser's, or any other that is not `FamilyDocumentVault/<version>` (one whose version cannot be read included, and `0.0.0`, what the phone says when it cannot read its own) — the web app and other clients are unaffected; and a connected app's key or access token, or a paired computer's key, whatever its `User-Agent` says.
  - **What a phone app does:** run `negotiate(caps, { clientVersion: <the app's version>, minServerVersion })` on **every** look at the capability document (start, resume, pull to refresh), not only on its Connect screen. `client_too_old`, `AppUpdateRequired` from any call, or a token result with `updateRequired`, blocks the app on one screen: the vault's words (or its own), the store link, and Sign out — the session kept and nothing it holds deleted. `server_too_old` blocks it as before, saying the vault must be upgraded. Keep sending `User-Agent: FamilyDocumentVault/<app version> (<OS>; <device>)` on every request.
  - **Client:** **new** `AppUpdateRequired` (an `ApiRequestError`, `status` 426, `code` `app_update_required`, `minClientVersion`) and `isAppUpdateRequired(err)`, thrown for a `426` whose envelope says `app_update_required`, from any call; a bare `426` (a proxy's) stays `ApiRequestError(426, 'http_error')`. It never ends a session: `SessionCore` answers a renewal refused so with `{ kind: 'offline', updateRequired: { minClientVersion } }`, the stored session kept. `@fdv/shared`: `APP_UPDATE_REQUIRED_CODE`, `APP_UPDATE_REQUIRED_MESSAGE`. `negotiate` is unchanged.
  - **Contributors:** each phone release adds its row to `apps/api/src/phone-apps.json`. CI runs the client contract with the client of every app at or above the minimum, each as at its tag (`pnpm test:older-client --all-supported`); a server change that breaks one fails until it is fixed, or the minimum is raised on purpose.

- **Security & health** (0.9.0-dev.78). Migration 0125. Everything is **additive**; owners only.
  - **New `features.security_health`** (`true`; absent from older vaults).
  - **New route** `GET /api/v1/household/health` → `SecurityHealthView`, an owner's (`403 forbidden` to anybody else); no passkey or code asked, as it changes nothing:
    `{ hosted, backup, offsite, restore_drill, audit_chain, failed_sign_ins, token_reuse }`.
    - `hosted`: the hosted edition, whose operator keeps the server: say to contact them, never to restore a backup or run a command.
    - `backup`: `{ state: "fine" | "late" | "failed" | "not_yet", last_at }` — late after `FDV_BACKUP_LATE_DAYS` (2) since the last backup, or since the vault was set up with none yet; `failed` when the last one did not finish after its retries; `not_yet` on a vault too new for one to be due.
    - `offsite`: `{ state: "fine" | "late" | "failed" | "off", last_at, problem }`, as Settings → Backups says it (`FDV_BACKUP_OFFSITE_LATE_DAYS`); null when no copy is set up.
    - `restore_drill`: `{ state: "fine" | "due" | "failed" | "never", last_at }` — due after 31 days. `never` and `due` are a note, not a problem.
    - `backup`, `offsite` and `restore_drill` are null on the hosted edition, and for every household but the one that set the vault up.
    - `audit_chain`: `{ state: "fine" | "broken" | "late" | "not_yet", last_at }` — the nightly check of the activity log; late after two days since the last check; `not_yet` (never checked) is no problem.
    - `failed_sign_ins`: `{ state: "fine" | "many", count }` — the last 24 hours' `auth.sign_in_failed`; many from 5.
    - `token_reuse`: `{ state: "fine" | "seen", count }` — sessions the vault ended in the last 24 hours because a refresh token was used twice.
    - `securityHealthLines(view, when)` in `@fdv/shared` says each in the web's words, with a `tone` (`fine`, `note` or `problem`) and where to fix it.
  - **Activity:** the worker's own lines `vault.backup_made` (`detail.bytes`), `vault.backup_failed` (after the backup's last try), `vault.restore_drilled` (`detail.ok`) — in the log of the household that set the vault up — and `vault.audit_checked` (`detail.ok`, `detail.broken_at`) in each household's, and `vault.owners_told` (`detail.about`: `backup` or `audit_chain`); `object_type: "household"`. Never in anybody's `GET /api/v1/audit`; in the chain and the export.
  - The owners are emailed (the alert job) once when the backups stop or the activity log fails its check, and not again until it clears.
  - **Client:** `securityHealth`. The fake vault (`@fdv/client/testing`) does not offer the feature.

- **Hygiene before launch** (0.9.0-dev.77). Migration 0124. **Additive**, but for the answers below marked **changed**.
  - **Changed answer:** `GET /readyz` when the database does not answer is `503 not_ready` with no `error.detail`; the reason is in the server's log.
  - **SMS Gate's local server** (`PUT /api/v1/sms/settings` with `mode: "local"`): an address that is loopback (by name or address), link-local or cloud metadata, `host.docker.internal` and the like, or one of the vault's own compose services by name (with or without a domain after it), is `422 sms_address_refused` (until now only the cloud relay and a server of your own could be), and so is a port other than 8080, 80, 443, 8000, 8443 or 8888 (`SMS_GATE_LOCAL_PORTS` in `@fdv/shared`; the operator's `FDV_SMS_GATE_ALLOWED_PORTS` changes it). **Changed:** for the local server, the words of a failed test or send (`words`, `last_error`, `503 sms_not_sent`) are one "couldn't reach SMS Gate on the phone" sentence whatever failed, a refused password included — but a port the vault doesn't reach is said as such, with the setting; the cloud relay, a server of your own and Twilio are unchanged. **Changed:** a local server saved before (or since the operator narrowed the ports) that is now refused shows `status: "failed"` with `last_error` saying why as `GET /api/v1/sms/settings` is read or a text meets it, and `GET /api/v1/sms/status` answers `ready: false` until a test passes.
  - **Activity:** **new** `app.link_made` (`object_type: "document"`; `detail.app_id`, `detail.app`, `detail.link`: `view` or `download`), a connected app making a link to one document — that document's line, for whoever may see it, as `app.read` is ("… via Acme Money made a link to view …"). A client that shows the server's `text` needs nothing new.
  - **The web app's CSP**, and the stricter one of the pages people outside the family open, allow stylesheets and fonts from the vault alone: `style-src 'self'; font-src 'self'`. The fonts are the vault's own.

- **An off-site copy of the backups** (0.9.0-dev.76). Migration 0123. Everything is **additive**; owners only.
  - **New `features.backup_offsite`** (`true` on a self-hosted vault; absent from older vaults and from the hosted edition).
  - **New routes**, each `403 forbidden` to anybody but an owner, before their body is read:
    - `GET /api/v1/backups/offsite` → `OffsiteView` `{ available, settings, covers: "database" }`; `settings` is null until saved, else `{ endpoint, region, bucket, prefix, path_style, access_key_id, secret_access_key: "set" | "not_set", retain_count, enabled, status: "untested" | "ok" | "failed", last_tested_at, test_problem, can_delete, last_attempt_at, last_copy_at, last_copy_object, last_copy_bytes, last_result: "ok" | "failed" | null, last_problem, late }`. Never the secret key.
    - `PUT /api/v1/backups/offsite` `{ endpoint?, region?, bucket, prefix?, path_style?, access_key_id, secret_access_key?, retain_count? }` → `OffsiteView`. `endpoint` is `scheme://host[:port]` and nothing more, or null for Amazon S3 (then `region` is needed); `prefix` folder names joined by `/`; `retain_count` 1 to 365 (30). `secret_access_key` left out keeps the one set, unless the address, bucket or access key changed (`422 offsite_secret_needed`). Any change that reaches the bucket sets `status` back to `untested` and turns the copy off. Anything else wrong is `422 validation_failed`.
    - `PUT /api/v1/backups/offsite/enabled` `{ enabled }` → `OffsiteView`; on is `409 offsite_untested` until a test of what is saved passed.
    - `POST /api/v1/backups/offsite/test` → `{ ok, problem, words, view }`: a small file written under the prefix, listed and deleted. `problem` is a word (`credentials_rejected`, `bucket_missing`, `permission_denied`, `unreachable`, `verification_failed`, `not_found`, `unknown`, `secret_unopened`), never the provider's own words. A failed test does not turn off a copy that is on. Five a minute.
    - `DELETE /api/v1/backups/offsite` → `OffsiteView` with `settings: null`. Copies already in the bucket stay.
    - `can_delete` is whether the key may delete there, as the last test found (`null` until one passed): `false` for a write-only key, with which the test still passes (`words` says so) and the vault removes no old copies. `late` counts `FDV_BACKUP_OFFSITE_LATE_DAYS` (2). Lowering `retain_count` while the copy is on emails the other owners. A restore turns the copy off and untested.
    - The three that change it take a passkey or a code (**new** step-up `change_backups`, one of `FACTOR_STEP_UPS`): `403 totp_required_for_owner` for an owner with neither, else `403 step_up_required`. On the hosted edition they answer `403 offsite_not_here`.
  - Activity: `backup.offsite_saved` (`detail.changed`, `retain_count`, `turned_off`), `backup.offsite_tested` (`ok`, `problem`), `backup.offsite_changed` (`enabled`) and `backup.offsite_removed`, for the owners — never the address, bucket or a key.
  - **Client:** `offsiteBackup`, `setOffsiteBackup`, `setOffsiteBackupEnabled`, `testOffsiteBackup` and `removeOffsiteBackup`. The fake vault (`@fdv/client/testing`) does not offer the feature.

- **Sessions and sign-in failures** (0.9.0-dev.75). Migration 0122. **Additive** for every client that sends nothing new, but for the answers below marked **changed**; nothing a phone app or the client package calls is different unless it opts in.
  - **The browser's refresh token as a cookie.** A request with **new** header `X-FDV-Refresh: cookie` (`REFRESH_COOKIE_HEADER`/`REFRESH_COOKIE_MODE` in `@fdv/shared`; the web app sends it with every request) is given tokens with `refresh_token: ""`, and the refresh token in an `HttpOnly; SameSite=Strict; Path=/api/v1/auth` cookie, `fdv_refresh`, `Max-Age` its `refresh_expires_in` — wherever tokens are given: setup, `POST /auth/password`, `/auth/mfa`, `/auth/passkey/verify`, `/auth/refresh` and an invitation's accept. The cookie is `Secure` when the request reached the vault over https (as a trusted proxy's `X-Forwarded-Proto` says), and not over plain http, where a browser would not keep it. `POST /api/v1/auth/refresh` with the header takes **`refresh_token` optional**: given, it is refreshed as ever and its successor goes in the cookie (how a browser moves a token it kept to the cookie); left out, the cookie is read, from the vault's own page only — `Sec-Fetch-Site` other than `same-origin`, or (with no `Sec-Fetch-Site`) an `Origin` naming another host, is **new** `403 cross_site_refused`; no cookie, `401 session_ended` with reason `expired`. Without the header no cookie is read or set, and **changed:** a missing or empty `refresh_token` is `401 session_ended` (reason `expired`), no longer `422` (one not a string is still `422`). `POST /api/v1/auth/logout` with the header clears the cookie, and with the header and the cookie but no `Authorization` ends the session the cookie names (`204` whether or not there was one; `403 cross_site_refused` from another site); with neither, `401` as before. **Client:** `refreshWithCookie()` and `logoutWithCookie()`, for a browser; `refresh(token)` and `logout(token)` unchanged.
  - **Failed sign-ins counted.** A wrong password at `POST /auth/password` and a wrong code at `POST /auth/mfa` (an authenticator's or a text's, counted across every `mfa_token`) count against the account; an address with no account is counted the same. After five, those answer **new** `429 sign_in_throttled` — even to the right password or code — for 60 seconds, then 300 after the next failure, then 900 after each one more, never longer; with `Retry-After` and **new** `error.retry_after` (seconds; now on every error that sends `Retry-After`, `rate_limited` included). The count starts again 24 hours after its first failure, when a try succeeds, or at a password reset. Every try is reserved before it is checked: with as many on their way as the count has left (one, once it has waited), another is `429 sign_in_throttled` with `retry_after: 1`. A passkey is never refused for it. `sign_in_throttled` is `retriable`; a client says to wait, or offers the passkey.
  - **Known devices.** A sign-in that opens a session (`POST /auth/password`, `/auth/mfa`, `/auth/passkey/verify`, setup, an invitation's accept) gives **new** `Tokens.device_proof` (opaque, at most 200 characters, good for 90 days; not on a refresh) — or, with `X-FDV-Refresh: cookie`, an `HttpOnly; SameSite=Strict; Path=/api/v1/auth` cookie `fdv_device` (Secure by the same rule as `fdv_refresh`) and none in the body. `POST /auth/password` takes **new** optional `device_proof`; a browser's cookie is read. With a valid proof for the account, the try — and the `/auth/mfa` tries after it, its interim token carrying the device — counts on that device's own count, and is never refused for the account-wide one. Without one, as before. **Client:** `signIn(email, password, deviceProof?)`; `SessionCore` keeps `Tokens.device_proof` through the optional `TokenStore.saveDeviceProof`/`loadDeviceProof` (signing out keeps it) and gives it back with `deviceProof()`.
  - **Per session.** A wrong password or code at `POST /auth/step-up`, and a wrong `current_password` at `POST /auth/password/change`, count on the session's own count, in the same steps (`429 sign_in_throttled`), and never make the account's sign-in wait.
  - **A TOTP code is taken once.** At `POST /auth/mfa`, `POST /auth/step-up`, `POST /auth/totp/confirm` and `POST /auth/totp/disable`, a code of a time step at or before the last one the account gave is refused as a wrong one is (`401 totp_invalid`, `401 invalid_credentials`, `422 totp_invalid`), saying "That code was used already…". **Changed** for a client that gave the same code twice within 90 seconds: wait for the next one.
  - **New route:** `POST /api/v1/auth/sessions/sign-out-others` `{}` → `{ ended }`: every session of the caller's but this one ends (their phones are told, as for any session ended). Takes a step-up, any credential: **new** `StepUpAction` `sign_out_others`. **Client:** `signOutOtherDevices(token)`.
  - **Changed answer:** `POST /api/v1/auth/password/forgot` answers after half a second, whatever the address, and sends the link (if any) beside it, no longer before answering.
  - **Changed answer:** an access token whose `sub` is not its session's account is `401 unauthenticated`. The vault never made one.
  - **Activity:** **new** `auth.sign_in_failed` (`detail.step`: `password`, `code` or `passkey`; `detail.at: "step_up"` when confirming it's them; `detail.paused_minutes` when signing in now waits; never what was typed nor the address), the person's and the owners', at most ten an account an hour; **new** `auth.signed_out_others` (`detail.sessions`), for everybody who reads the log, as `auth.session_revoked`.
  - **Alerts:** after five failures in an incident (it lasts until a day passes without one), the person is emailed (and pushed to in browsers; texted once, by **new** alert text kind `sign_in_tries`), once per incident; for an owner, the other owners are emailed too, once, never texted.
  - **The web app's CSP** gains `img-src 'self' data: blob:` and `form-action 'self'` beside `connect-src 'self'`.

- **Text messages through Twilio** (0.9.0-dev.71). Migration 0118. Owners only, as before; nothing else changes for a client that never reads or writes the settings.
  - **`PUT /api/v1/sms/settings`** also takes Twilio: `{ "provider": "twilio", "account_sid": "AC…", "auth_token": "…", "from": "+447700900123" | null, "messaging_service_sid": "MG…" | null, "country", "monthly_cap" }` — exactly one of `from` (E.164; spaces, dashes and brackets are dropped) and `messaging_service_sid`. `auth_token` left out keeps the one set, unless the Account SID changed or the household was on SMS Gate (`422 sms_password_needed`, as for SMS Gate's password). Anything else wrong is `422 validation_failed`. The SMS Gate body is unchanged, and may now say `"provider": "sms_gate"`; leaving `provider` out is still SMS Gate. Saving one provider clears the other's settings and secret. Any change of provider, account, sender or secret sets `status` back to `untested`; a new `country` or `monthly_cap` alone does not. Step-up as before (`change_sms`).
  - **`SmsSettings`** (`GET`, `PUT`, `DELETE /api/v1/sms/settings` and the test's `view`) gains `provider` (`sms_gate` or `twilio`) and `twilio` (`{ account_sid, auth_token: "set" | "not_set", from, messaging_service_sid }`, null for SMS Gate). **Changed:** `mode`, `base_url` and `username` are `null` while Twilio sends, and `password` is `not_set`. A client written before this release that reads them should treat a `twilio` provider as "set up elsewhere". An older vault sends neither field: read a missing `provider` as `sms_gate`.
  - **`POST /api/v1/sms/settings/test`** works the same for Twilio: it passes once Twilio says `sent` or `delivered` within 20 seconds, asked of the message's own resource. `words` names Twilio's error code in plain words (`Twilio error 30003: the phone was switched off or out of reach`), never Twilio's own message.
  - Texts not taken by Twilio answer `503 sms_not_sent` with the same kind of words, wherever a text is sent. A send Twilio may have taken — it answered 5xx, the connection broke, or no answer came — is never sent again: it is answered as sent (the vault cannot tell, and a second try could send it twice), kept as `pending` with no provider id, and counted. Send a test then says so and does not pass. Only a 429 to a send is tried again. Activity: `sms.settings_saved` for Twilio has `{ provider: "twilio", sender: "number" | "messaging_service", token_changed, account_changed, sender_changed, monthly_cap }` — never the token, SID or number.
  - **Client:** `setSmsSettings` takes either body (`SmsSettingsInput` is now `SmsGateSettingsInput | TwilioSettingsInput`); `SmsSettings.provider` and `twilio` are optional in the types, for older vaults. The fake vault (`@fdv/client/testing`) has no text-message settings, so nothing changes there.

- Connected apps: privacy follow-ups (0.9.0-dev.68).
  - **A view or download link now opens on a deliberate step. Changed
    behaviour for integrators — read this.** `GET /api/v1/app-links/{token}`
    (the `url` that `POST /api/v1/apps/documents/{id}/links` returns) **no
    longer opens the link**. It answers `200` with a small HTML page that
    consumes nothing, so a chat's, a mail scanner's or a browser's link
    preview fetching it — or a mail scanner rendering it in a browser of its
    own — no longer uses it up (a `HEAD` the same). **The browser shows an
    Open button; one click opens it**: a plain form, no script, sending
    **`POST /api/v1/app-links/{token}`** (the same address; an empty form
    body, `application/x-www-form-urlencoded`, or none). That POST is the
    open, with exactly the rules the GET had: within 2
    minutes of minting, once, a session of 10 minutes bound to the address it
    was opened from, `303` to `/a` (view) or `/api/v1/app-links/session/file`
    (download), and `303 /a#used` or `/a#ended` otherwise.
    - **What to do:** nothing, if your app sends its user's browser to `url`
      (a redirect or a link the user taps) — the user then taps **Open**
      once, on the vault's page. If your app or your tests **fetch
      `url` themselves** expecting the `303` and the cookie, they now get the
      page: send the browser there instead, or (in tests) `POST` the same
      address.
    - **The page:** `Cache-Control: no-store`,
      `Referrer-Policy: same-origin` (so its own POST carries a real
      `Origin`), `X-Robots-Tag: noindex, nofollow`,
      `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and a
      `Content-Security-Policy` of its own — `default-src 'none'` (no script
      at all), its one style by a nonce new on every answer,
      `form-action 'self'`, `base-uri 'none'`, `frame-ancestors 'none'`. It
      says "Open the document" and that the link works once. A token the vault could
      not have made is `303 /a#ended` at once; any other well-formed token
      gets the same page, whether it is good or not.
    - **The POST** is refused `403 forbidden` — and nothing is consumed — when
      `Sec-Fetch-Site` is `cross-site` or `same-site`, or when its `Origin`,
      else its `Referer`, names a host other than the vault's (the one it was
      asked at, or the one its links are made on). `Sec-Fetch-Site`
      `same-origin` or `none`, or none sent (an older browser), and no
      `Origin` or `Origin: null`, are not refused on their own: the token is
      the secret. Only this route reads a form body; every other route still
      refuses one.
    - **Proxies:** none changed. The public-only site's `apps-on.caddy` and
      the web container's nginx pass `/api/v1/app-links/*` whatever the
      method; the token is cut from both logs as before.
  - **`AppLinkSession`** (`GET /api/v1/app-links/session`) gains `opened_on`
    (`YYYY-MM-DD`, the day it was opened on the family's calendar): the `/a`
    page's watermark, "Opened through Acme Money · 19 November 2026", drawn
    over each page, never into the images. **Additive.**
  - **`ConnectedAppView.counts`** is now given to **every owner**, as the
    app's own totals (what waits and what was filed, whoever's Inbox it went
    to) — not only to the person it acts as, who still sees what came to
    their own Inbox. Counts alone: nothing of any send or document. Was
    `null` for an owner other than the app's person. **Additive** (a value
    where there was `null`).
  - **An app's move to the Trash is told.** `DELETE /api/v1/apps/documents/{id}`
    with the app set to `trash` now emails the document's person (when they
    sign in) and every owner — each only if the document's visibility lets
    them see it — "Acme Money moved a document to the Trash", naming the
    document only where the household's and their own neutral wording let it
    be, never a sensitive one and never to a viewer. At most 5 such emails an
    app a day: the next is one "Acme Money moved more documents to the
    Trash" to the owners, then none until the app's last day has fewer. No
    change to the API's answer.
  - **Client:** `appLinkSession()` and `AppClient.link()` documented for the
    new flow. **Fake vault** (`@fdv/client/testing`): the same — the GET page
    with its Open button and no script, the POST open, `403` from another site
    (`Sec-Fetch-Site` or `Origin`), `opened_on`, owners' counts; the
    contract scenario holds both vaults to it.

- **Security before launch** (0.9.0-dev.73). Migration 0120. **Breaking** for a client that signs an owner in with a password alone, and for first-run setup, as below.
  - **Two-step sign-in held to.** A session opened with a password by an owner with neither a TOTP authenticator nor a passkey — or by an adult with neither, where the household asks it of adults — may call only `GET /api/v1/me`, `POST /api/v1/auth/logout`, `GET`/`POST /api/v1/auth/step-up`, `POST /api/v1/auth/totp/enrol`, `POST /api/v1/auth/totp/confirm`, `GET /api/v1/auth/passkeys`, `POST /api/v1/auth/passkeys/challenge` and `POST /api/v1/auth/passkeys`. Every other route answers it **new** `403 two_step_setup_required` (a refresh still works, and says the same). Once a code or a passkey is set up, the same session goes on. A code by text does not count. **New fields:** `Tokens.two_step_setup_required: true` (from setup, sign-in, an invitation's accept and a refresh; absent otherwise) and `Me.two_step_setup_required` (boolean). A client shows only "set up two-step sign-in" (a passkey, or an authenticator app) and "sign out" while either says so.
  - **A factor must be presented, not only held.** For an owner (or an adult, where asked) with a TOTP authenticator or any passkey, a session counts only once it has presented one: a passkey sign-in, a password and a TOTP code, a passkey or TOTP code at `POST /api/v1/auth/step-up`, or setting one up. Any other session of theirs (one opened before, or a password alone) is held as above, `403 two_step_setup_required` with **new** `error.reason`: `enrol` (none set up) or `confirm` (one set up, not given by this session). **New field** `Me.two_step_reason` (`enrol`, `confirm` or `null`). **Changed answer:** `POST /api/v1/auth/password` for such a person whose factor is a passkey answers `MfaChallenge` with `methods` holding **new** `passkey` (`["passkey"]`, or `["totp", "passkey"]`): the second step is the passkey, as a passkey sign-in (`POST /api/v1/auth/passkey/challenge` with the email, then `POST /api/v1/auth/passkey/verify`); the `mfa_token` is not used for it. A code by text is not offered to them while they have a factor, and `POST /api/v1/auth/mfa/text` and `POST /api/v1/auth/mfa` with `method: "text"` answer them `409 sms_code_not_offered`.
  - **Changing how somebody signs in takes a factor once they have one.** `change_sign_in` (adding or removing a passkey or an authenticator app, codes by text) and `change_password` step-ups take a passkey or a TOTP code when the account has either; the refusal carries **new** `error.factor: true`, and a client offers no password field for it.
  - **New routes:** `GET /api/v1/household/two-step` → `{ adults, can_change }`, everybody signed in; `PUT /api/v1/household/two-step` `{ "adults": boolean }`, owners (`403 forbidden` to anybody else), an owner power (`403 totp_required_for_owner`, or `step_up_required` with `manage_sign_ins`). On for households made from 0.9.0-dev.73, off for those before. Activity: `household.two_step_changed` (`detail.adults`), for everybody who reads the log.
  - **`export_everything` joins `FACTOR_STEP_UPS`.** `POST /api/v1/exports` and `GET /api/v1/exports/{id}/content` take a passkey or a TOTP code within five minutes, never the password: somebody with neither is answered `403 totp_required_for_owner` (an owner) or `403 two_step_required` (anybody else). (`connect_app` already was.)
  - **Setup takes a code.** `POST /api/v1/setup` takes **new** `setup_token`: `FDV_SETUP_TOKEN`, or the code the API wrote to its log. Missing or wrong, **new** `403 setup_token_invalid` (after `422` for the rest of the body, and after `409 already_set_up`). No phone app sets a vault up; the web does.
  - **Uploads are what their bytes are.** A file whose type the vault cannot tell from its bytes is `415 unsupported_type` whatever `Content-Type` it was sent with (Word and Excel, sent as such, are still taken when they arrive as a zip). Before, a `Content-Type` such as `image/png` was believed for such a file. One sent as `application/pdf` with `%PDF-` within its first 1 KiB is a PDF.
  - **Passkeys need user verification.** Registration and authentication options carry `userVerification: "required"`; an answer without the UV flag is `400`/`401 passkey_rejected`, "That passkey did not ask for your PIN, fingerprint or face…". Every passkey is a factor, one made before this version included (asked for user verification as it is used). A passkey answer is now matched to the challenge it was signed over (its `clientDataJSON`), never "the newest", so challenges asked for by somebody else spoil no sign-in or step-up; one the vault never issued is `401 passkey_rejected`.

- **The cabinet holds every document** (0.9.0-dev.70). Everything is **additive**; no migration.
  - **Changed answer:** `GET /api/v1/cabinet` keeps a layout drawn by Arrange by (`arranged_by` not null) up to date as it is read: a paper the caller sees that no folder of it holds — shown or hidden, by its question or a pin — gets the folder `POST /cabinet/preview` would have drawn for it (into the cabinet and drawer already there for its topic, year or person, found by what any of their folders asks, merged ones too, else a new one, in the drawing's order), up to the cabinet's limits, saved as a new `version`; a name drawn never holds " › ". A layout with `arranged_by: null` is never changed; a paper with no topic (or, by kind, no kind), or past the limits, still has no folder and is counted in `unfiled`. The papers are looked over only when one the caller sees was added or changed since the layout was saved. A client holding an older `version` gets `409 conflict` on `PUT /cabinet`, as for any change made elsewhere.
  - **New fields** on `GET /api/v1/cabinet/counts`, with a saved layout only: `documents` (each document once, exactly the Documents table's unfiltered total: what the caller sees, out of the Trash, notes left out), `unfiled` (how many of them no shown folder holds) and `in_several` (how many more than one shown folder holds, by its question or a pin: why the folders' counts may add up to more than `documents`). Each folder's count and these come from one pass over the caller's papers.
  - **New route:** `GET /api/v1/cabinet/unfiled?cursor=&limit=` — the papers `unfiled` counts, newest first (`DocumentPage`, the table's own listing); whoever is signed in, their own cabinet. Ask only when the counts carry `unfiled`.

- **Sharing and Ask for documents alike** (0.9.0-dev.69). Everything is **additive**; migration 0117.
  - **New `features`**, absent from older vaults: `link_texts` (`true`) and `upload_request_pin` (`true`).
  - **New routes:** `POST /api/v1/shares/{id}/text` and `POST /api/v1/upload-requests/{id}/text`, body `{ "to": "<mobile number>" }` — the vault texts the link to whoever it is for, through the household's own text messages (Settings → Text messages), counted towards their monthly cap. The number must be a mobile one in the household's country: a landline, premium-rate, shared-cost, freephone, UAN or VoIP number, one the numbering plan does not know, or one abroad is refused (`422 phone_number_invalid`, "Only numbers in …"). The text says who it is from and when it stops working; never what it is to or asks for, its PIN, its password or a code. Answers `LinkTexted` (`{ sent_to, sent_at, sends_left }`, the number masked `•••• •••123`). Whoever made it alone (`404` for anybody else's); `410` ended, `409` paused or made before copies were kept, `409 sms_not_set_up` while texts are not set up and tested, `409 sms_cap_reached` (the month's texts, or links' and requests' own share of them: half the cap, so codes keep room), `422 phone_number_invalid`, `503 sms_not_sent`; within 15 minutes of making it, what making it asked, later `403 step_up_required` (`email_share`); at most 3 a link or request, and 20 a person — links and requests together — in a day (`429 text_link_limit`), counted apart from emails; a text SMS Gate did not take still counts. Written to the activity log as `share_link.texted` / `upload_request.texted`, the number masked, never the link; one not sent after all adds `share_link.text_not_sent` / `upload_request.text_not_sent` with `reason` (`not_set_up`, `cap_reached`, `not_sent`). Emailing or texting a link reads it again as it opens now: paused, ended, locked or used up meanwhile, `410`.
  - **New fields:** `Share.textable`, `texted_to`, `texted_by_name`; `UploadRequestView.textable`, `texted_to`, `texted_by_name` — as `emailable` / `emailed_to` / `emailed_by_name`.
  - **A PIN for a request** (`upload_request_pin`): `POST /api/v1/upload-requests` takes `with_pin: true` (never with a password: `422`), and answers `pin` (four digits) once; `RevealedUploadRequest.pin` shows it again; `PATCH /api/v1/upload-requests/{id}` takes `secret: "pin"` and answers a new `pin` (taking a PIN away, or a password down to a PIN, reaches further: `change_share`). `UploadProtection` gains `pin` (in `protection` and the drop preview). **Note for older clients:** one that looks only for `password` in a request's `protection` will take a request with a PIN for an unprotected one (a phone app is to understand `pin` before it pins to this vault, `features.upload_request_pin`). `POST /api/v1/drop/unlock` takes `pin` (a PIN sent as `password` is read too); every wrong PIN uses up one of the request's ten tries, reserved before it is checked, and the tenth locks it. The email of a request with a PIN says it asks for a PIN, never which.
  - **Changed words:** a request locked by ten wrong tries is "a PIN, password or code" in the activity log and the asker's alert.

- **Connected apps hardened before going live** (0.9.0-dev.72). **Additive**,
  but for one **deprecation**; migration 0119. Nothing changes for a
  signed-in client.
  - **New `features`**, absent from older vaults: `connected_app_tokens`
    (`true`).
  - **New route: `POST /api/v1/apps/token`** — an access token, as OAuth 2.0's
    client credentials grant (RFC 6749 §4.4) has it. Send the API key as
    `Authorization: Basic base64(client_id:secret)` and the form body
    `grant_type=client_credentials` (`Content-Type:
application/x-www-form-urlencoded`). Answered `200` with `Cache-Control:
no-store` and `Pragma: no-cache`:

    ```json
    {
      "access_token": "fdvt_…",
      "token_type": "Bearer",
      "expires_in": 900,
      "scope": "documents.send documents.read"
    }
    ```

    `access_token` is `fdvt_` and 43 base64url characters (32 random bytes),
    opaque; the vault keeps its SHA-256 alone. `scope` is what it may do, the
    key's permissions among the app's, space-separated (informational: each
    request is held to the key and the app as they are when it arrives). A
    `scope` sent in the form is ignored. The key is checked exactly as on any
    other app route, in the same order and with the same codes
    (`app_key_invalid`, `app_revoked`, `app_key_revoked`, `app_key_expired`,
    `address_not_allowed`, `https_required`, `member_locked`, …), but a paused
    or waiting app is given tokens, as `GET /apps/me` answers it. Refusals of
    its own: `400 invalid_request` (a body not sent as
    `application/x-www-form-urlencoded`, an optional `charset` beside it —
    `text/plain` and JSON are refused —; no `grant_type`, one sent twice, or
    `client_secret` in the body: the key goes in the header alone), `400
unsupported_grant_type` (any grant but `client_credentials`), `401
app_key_required` for a Bearer token or a sign-in here (the key alone is
    taken), and `429 rate_limited` (retriable, `Retry-After`) past 60 tries an
    address a minute (an IPv6 address by its /64), asked before the key is
    looked at, or 10 tokens a key a minute, asked before its use is noted
    (counted on the app as a refusal, the minute's first alone). Errors are in
    the vault's own envelope (`{ "error": { "code", "message", … } }`), not
    RFC 6749 §5.2's.

  - **Every other app route takes `Authorization: Bearer <access token>`.**
    Checked first, before anything else of the request: a token the vault
    never gave (or not as it writes them), `401 app_token_invalid` — counted
    with the address's guesses, as a wrong secret is; past its 15 minutes,
    `401 app_token_expired` (ask for another). Then exactly as with the key:
    the app removed `401 app_revoked`, the key revoked `401 app_key_revoked`,
    the key past its expiry `401 app_key_expired`, `403 app_paused` / `403
app_not_approved` (but for `GET /apps/me`), the address, https, its
    person, `403 scope_not_granted` against the key's permissions and the
    app's, and the app's rate. So a token ends **at once** when its key is
    revoked or expires, or its app is paused or removed. A sign-in's bearer
    token on an app route is `401 app_key_required`, as before; an app's
    token on any other route is `401 app_key_not_accepted`, as its key is.
  - **Deprecated: the key as Basic on every app route but the token route.**
    Still taken, as before, and answered with `Deprecation: @1795046400`
    (RFC 9745: deprecated since 19 November 2026); it will be **removed in a
    later 0.9.0 development build**, after which those routes take Bearer
    alone. In `GET /api/v1/capabilities` `deprecations`: `{ "field":
"Authorization: Basic on /api/v1/apps/* but POST /api/v1/apps/token",
"removed_in": "0.9.0" }`. `APP_REFUSALS.app_key_required`'s words now
    point at the token route.
  - **Changed default:** `POST /api/v1/connected-apps/{id}/keys` takes
    `expires_in_days` as optional; left out, the key lasts **90 days**.
    `null` still means it never expires (Settings warns before sending it).
  - **New field:** `AppKeyView.connection_string` — what to paste into the app
    for that key (the vault's address and its client ID, never the secret),
    present while the key is live. `ConnectedAppView.connection_string` (the
    newest live key's) stays.
  - **Unusual use** (no change to any answer): the owners are emailed, and the
    activity log gains `app.key_new_network` (`client_id`, `network`) the first
    time a key is used from an IPv4 /24 or IPv6 /64 it never was — not for its
    very first — and `app.busy_day` (`requests`, `usual`) when an app's
    requests on a household day pass five times its usual (the median of the
    seven days before, a day with none counted as none; never for an app with
    no day before) and 200. Each at most once a key, or an app, a day. A key
    keeps 500 networks at most (past them a new one is neither kept nor told
    of); one not seen in 90 days is forgotten by the hourly sweep.
  - **The app's rate (120 requests a minute) is asked before anything of the
    request is written**: a request past it notes no use, no network and no
    day, and only the minute's first such refusal is counted on the app.
  - **Client:** `createAppClient` trades the key for a token at the token
    route, holds it in memory, asks again a minute before it ends (or halfway,
    for a short one) and on `401 app_token_expired` or `app_token_invalid`
    (sending that request once more), and never logs it. A vault from
    before tokens answers the token route `401 app_key_not_accepted` (dev.63
    to dev.71: it is not an app route there) or `404 not_found`; unless its
    capability document (asked without the key) says
    `connected_app_tokens: true`, the client then sends the key as Basic and
    asks the token route again after 10 minutes (`APP_TOKEN_REPROBE_MS`), so
    an upgraded vault moves it to tokens. `now` in its options
    now also drives when a token is renewed. New shared names:
    `APP_TOKEN_PREFIX`, `APP_TOKEN_PATTERN`, `APP_TOKEN_SECONDS`,
    `APP_TOKENS_PER_KEY_PER_MINUTE`, `APP_TOKENS_PER_ADDRESS_PER_MINUTE`,
    `APP_BASIC_DEPRECATION`, `APP_KEY_DEFAULT_DAYS`, `APP_BUSY_DAY_TIMES`,
    `APP_BUSY_DAY_MIN` and the type `AppAccessToken`. **Fake vault**
    (`@fdv/client/testing`): the token route, Bearer, tokens ended with their
    key or app, the `Deprecation` header, the 90-day default and each key's
    connection string; `expireAppTokens()` ends every token, as time would.
    A contract scenario holds both vaults to it (`expireAppTokens` in
    `ContractContext`, optional).
  - **Logs:** an `fdvt_…` token is cut from an error's words, as a secret is,
    and from a `Bearer` value as any other.

- `FDV_APPS_LOCAL_HTTP=on` (0.9.0-dev.66, development only): `403 https_required` is no longer answered to a connected app calling over plain http when the vault's `FDV_BASE_URL` is `http://localhost`, `127.0.0.1` or `[::1]`. No change for any other vault. **Additive.**

- `GET /api/v1/capabilities` — the capability document. Fetch it first,
  unauthenticated. Shape:

  ```json
  {
    "product": "family-document-vault",
    "server_version": "0.0.1",
    "api_version": 1,
    "min_client_version": "0.0.1",
    "edition": "self_hosted",
    "protection_mode": "standard",
    "features": { "...": false },
    "limits": { "max_upload_bytes": 104857600, "max_members": null, "max_storage_bytes": null },
    "deprecations": [],
    "branding": { "display_name": "Our family vault" }
  }
  ```

  `null` in `limits` means unlimited. Every `features` flag starts `false` and
  is switched on by the release that ships it. `setup_required` is `true`
  until the first-run wizard has created the household.

- `POST /api/v1/setup` — first run only. Body: `household_name`, `display_name`,
  `email`, `password` (10+ characters). Creates the household, its first
  member and the owner account; answers `201` with tokens. `409 already_set_up`
  afterwards.

- `POST /api/v1/auth/password` — body `email`, `password`. Answers with tokens:

  ```json
  {
    "access_token": "…",
    "expires_in": 900,
    "refresh_token": "…",
    "refresh_expires_in": 2592000,
    "household_id": "…",
    "member_id": "…",
    "role": "owner",
    "scopes_unlocked": ["household", "adults", "member"]
  }
  ```

  Wrong email and wrong password both answer `401 invalid_credentials`,
  in the same time.

- Two-step sign-in. When an account has an authenticator, `POST /auth/password` answers `{ "mfa_required": true, "mfa_token": "…" }` instead of tokens; `POST /api/v1/auth/mfa` with `{ mfa_token, code }` completes it (`401 totp_invalid`, `401 mfa_expired` after five minutes). `POST /api/v1/auth/totp/enrol` (bearer) → `{ secret, otpauth_url }`; `POST /api/v1/auth/totp/confirm` `{ code }` → `204`; `POST /api/v1/auth/totp/disable` `{ code }` → `204` (owners: `403`). `GET /me` now carries `totp_enabled` and `totp_required`.

- `POST /api/v1/auth/refresh` — body `refresh_token`. Rotates it. Presenting
  a token that was already rotated revokes the whole session (`401 session_ended`).
- `POST /api/v1/auth/logout` — bearer; `204`.
- `GET /api/v1/auth/sessions` — bearer; `{ items: [{ id, current, user_agent, ip, created_at, last_used_at }] }`.
- `DELETE /api/v1/auth/sessions/{id}` — bearer; signs that device out; `204`.
- `GET /api/v1/me` — bearer; `{ account_id, household_id, member_id, role }`.

- Errors: `401 unauthenticated` (no or bad bearer), `401 session_ended`
  (revoked, expired or replayed), `422 validation_failed`, `429 rate_limited`
  with `Retry-After` on the auth endpoints (10 requests per minute per
  address) and everywhere else (300 per minute).

- Vaults (where files are kept). All bearer; changes are owner-only.
  - `GET /api/v1/vaults` — `{ items: [{ id, kind, provider, label, endpoint, bucket, region, prefix, path_style, role, status, active, last_verified_at, last_error }] }`. Never includes keys.
  - `GET /api/v1/vaults/providers` — presets: `[{ key, name, endpoint, pathStyle, region?, hint }]`.
  - `POST /api/v1/vaults` — `{ provider, label?, endpoint?, region?, bucket, prefix?, path_style?, access_key_id, secret_access_key }` → `201` with the vault, `status: "untested"`.
  - `POST /api/v1/vaults/{id}/test` — writes, reads back and deletes a test object: `{ ok, message, code?, detail? }`. `message` is for the person.
  - `POST /api/v1/vaults/{id}/activate` — `204`; `409 vault_untested` unless the last test passed.
  - `DELETE /api/v1/vaults/{id}` — `204`; `409 vault_in_use` for the active vault.
  - Storage error codes: `not_found`, `unreachable`, `credentials_rejected`, `bucket_missing`, `permission_denied`, `verification_failed`.

- Household (bearer).
  - `GET /api/v1/profile` — `{ household_name, owns_home, rents_home, vehicle_count, has_pets, has_business, country, answered_at }`. `PUT` with any subset (adults only).
  - `GET /api/v1/members` — `{ items: [{ id, display_name, date_of_birth, relationship, is_deceased, colour, has_account, role, is_me, document_count }] }`.
  - `POST /api/v1/members` — `{ display_name, date_of_birth?, relationship? }` → `201`. A person without a sign-in; their private-scope key is created immediately.

- Documents (bearer). Viewers are read-only; teens may change only their own documents.
  - `GET /api/v1/document-types` — the built-in types: `{ items: [{ key, label, category, fields, expiry_driver, reminder_leads, usually_essential, default_visibility }] }`.
  - `GET /api/v1/documents` — filters `member_id`, `category`, `type_key`, `tag`, `visibility`, `essential`, `status`, `deleted=true` (the trash), `updated_since`; `sort=recent|expiring|alpha`; `limit`, `cursor`. Answers `{ items, next_cursor, has_more }`.
  - `GET /api/v1/documents/counts` — `{ by_member: [{ member_id, count }], by_category: [{ category, count }] }`.
  - `GET /api/v1/tags?q=` — `{ items: [{ tag, count }] }`.
  - `POST /api/v1/documents` — any subset of `type_key, title, owner_member_id, category, visibility, issued, expires, identifier, physical_location, is_essential, tags, notes, extra`. Dates are `{ date, precision }`. A body with `status` is refused (`422`). Answers `201` with the document and an `ETag`.
  - `GET /api/v1/documents/{id}` — with `ETag`. `PATCH` honours `If-Match` and answers `409 conflict` (the current copy is in `detail`) on a stale tag.
  - `POST /api/v1/documents/{id}/visibility` — `{ visibility }` → `204`. Rewraps every version's file key under the new scope and moves the OCR text into or out of the search index. Moving into or out of `private` is allowed only for the owning member. A `PATCH` carrying `visibility` does the same.
  - `DELETE /api/v1/documents/{id}` — soft delete; `POST /api/v1/documents/{id}/restore` brings it back.
  - `GET /api/v1/documents/{id}/versions` — `{ items: [{ id, version_no, filename, mime, byte_size, sha256, page_count, ocr_status, uploaded_at }] }`.
  - `POST /api/v1/documents/{id}/versions` — multipart, one `file`, **`Idempotency-Key` header (UUID) required**. The type is detected from the bytes; accepted: PDF, JPEG, PNG, HEIC, TIFF, WebP, DOCX, XLSX (`415 unsupported_type` otherwise; `413 too_large` over the limit). A retry with the same key returns the same version.
  - `POST /api/v1/capture` — multipart, same headers; creates a Needs-info document with its first version: `201 { document_id, version_id, job_id, state: "stored" }`.
  - `GET /api/v1/versions/{id}/content` — streams the decrypted file with `Content-Disposition`; supports `Range` (`206`, `Content-Range`; `416` outside the file). Every call is audited.

  - `GET /api/v1/search?q=&member_id=&category=&limit=` — full-text search over titles, identifiers, tags, notes and the text inside documents: `{ items: [{ document_id, title, type_key, category, owner_member_id, status, snippet, matched_in: "title" | "content", rank }], sealed_pending: { count } }`. `snippet` marks matches with `<em>`. `sealed_pending` counts the caller's private documents whose text is not searched server-side.
  - `GET /api/v1/versions/{id}/thumbnail` — a JPEG preview of the first page; `404 no_thumbnail` until the worker has produced one.
  - After an upload the worker counts pages, makes a thumbnail and runs OCR; `ocr_status` on the version moves from `pending` to `done`, `failed` or `skipped`.

  A document's `status` is `{ value, label }` with `value` one of `active`, `expiring_soon`, `expired`, `valid`, `needs_info`, `superseded`, `missing`. Treat unknown values as opaque.

- Reminders (bearer). Derived reminders are created from the document type's lead times whenever a document's expiry or type changes; manual ones are yours.
  - `GET /api/v1/reminders?state=due|upcoming|all` — `{ items: [{ id, document_id, document_title, kind, fire_at, lead_days, note, recurrence, status, snoozed_until, label }] }`. `label` is pre-rendered ("In 12 days · 2 Oct", "Due today", "Overdue by 3 days", "Later · 17 Oct").
  - `POST /api/v1/reminders` — `{ document_id, fire_at, note?, recurrence? }` (`monthly`, `quarterly`, `annual`, `every:Nm`) → `201`.
  - `POST /api/v1/reminders/{id}/snooze` — `{ until: "YYYY-MM-DD" | "expiry" }`.
  - `POST /api/v1/reminders/{id}/acknowledge` — Done. A recurring reminder answers with its next instance.
  - `DELETE /api/v1/reminders/{id}` — manual reminders only.
  - Uploading a second or later version of a document resolves its open reminders.
  - `PUT /api/v1/profile` accepts `timezone` (IANA name); reminders fire on the household's local calendar date and the daily digest goes out at 9 am local.

- Notifications.
  - `GET /api/v1/notifications/push-key` — **unauthenticated**; `{ public_key, enabled }`. The browser needs it before it can subscribe.
  - `GET/POST /api/v1/devices`, `DELETE /api/v1/devices` (body `{ endpoint }`) — Web Push subscriptions for the signed-in account. `POST` is idempotent on the endpoint and revives a subscription that had failed. `503 push_unavailable` when the server has no VAPID keys.
  - `GET/PUT /api/v1/notifications/preferences` — `{ daily_push, daily_email, weekly_email }` per account. Defaults: push on, daily email off, weekly email on.
  - `GET /api/v1/notifications/smtp/providers` — presets `[{ key, name, host, port, secure, hint }]`.
  - `GET/PUT /api/v1/notifications/smtp` — the household's own mail server (owner only). Saving always sets `status: "untested"`; the password is never returned.
  - `POST /api/v1/notifications/smtp/test` — sends a real message to the caller's address and answers `{ ok, message }` in plain words. Only a passing test sets `status: "ok"`, and nothing is sent through untested settings.

- Exports (bearer; adults). `POST /api/v1/exports` → `202 { id, state: "queued", … }`; `GET /api/v1/exports` and `GET /api/v1/exports/{id}` report `state` (`queued`, `running`, `done`, `failed`), `document_count`, `byte_size`, `expires_at`; `GET /api/v1/exports/{id}/content` streams the ZIP (`410 export_expired` after seven days). The ZIP holds every original the requester can see, in folders by category, plus `index.json`, `index.csv`, `index.html` and `README.txt`.

- Invitations (SHR-02). An invitation carries two secrets: a **link token**
  (32 random bytes, base64url) and an eight-character **code**. The server
  stores only their hashes, so both appear once, in the `201` that creates
  the invitation, and cannot be retrieved afterwards.

  - `POST /api/v1/invitations` — `{ member_id | display_name, email, role }`
    → `201 { invitation, link_token, code }`. `member_id` invites someone
    already in the household who has no sign-in; `display_name` adds them.
    Exactly one of the two. Requires an adult, and `role` of `adult` or
    `owner` requires an owner (`403 forbidden`). `409 email_in_use` when the
    address already signs in here; `409 already_signed_in` when the person
    does. Asks for step-up (`change_people`).
  - `POST /api/v1/members/{id}/invite` — the same thing for an existing
    person: `{ email, role }`.
  - `GET /api/v1/invitations` — `{ items: [{ id, member_id, display_name,
email, role, invited_by, created_at, expires_at, state, attempts_left }] }`,
    `state` one of `pending`, `accepted`, `revoked`, `expired`, `locked`.
    Adults only.
  - `DELETE /api/v1/invitations/{id}` — revokes a pending one, `204`.
  - `GET /api/v1/invitations/{link_token}` — **unauthenticated**. What the
    invitee is shown before deciding: `{ household_name, display_name,
email, role, role_label, invited_by, expires_at }`. Rate-limited.
  - `POST /api/v1/invitations/{link_token}/accept` — **unauthenticated**.
    `{ code, password }` → `201` with the same token set as a sign-in. The
    code is compared case- and punctuation-insensitively. A wrong code is
    `401 invitation_code_wrong` and says how many tries are left; after five
    the invitation is dead. Anything else wrong with the link — unknown,
    expired, revoked, already used, locked — is `404 invitation_not_valid`
    with one message, so a link cannot be probed for its state.

  Creating a second invitation for the same person revokes the first: nobody
  holds two live links.

- Passwords. A member's scope key is wrapped by a key derived from their
  password, so both routes below rewrap it: with the current password it is
  unwrapped with the old credential and rewrapped with the new one, and without
  it the key comes back through the master key and is given a fresh wrap.

  - `POST /api/v1/auth/password/change` (bearer) — `{ current_password?,
new_password }` → `204`. `current_password` may be omitted only by a
    session that has stepped up within the last five minutes
    (`403 step_up_required`, action `change_password`), which is how somebody
    who signs in with a passkey sets a first password. `401
invalid_credentials` for a wrong current password — note that this is _not_
    a dead session. Revokes every other session for the account.
  - `POST /api/v1/auth/password/forgot` — **unauthenticated**, `{ email }` →
    `202` with a fixed message, identical for a known and an unknown address.
    When the address is known, an `alert.send` job carries a one-time link to
    it, email only.
  - `GET /api/v1/password-resets/{token}` — **unauthenticated**:
    `{ household_name, email, issued_by_operator, expires_at }`.
  - `POST /api/v1/password-resets/{token}` — **unauthenticated**,
    `{ password }` → `200 { email }`. Deliberately returns **no session**: an
    account with two-step sign-in must still be asked for its code. Revokes
    every session for the account. A link lives one hour, is good once, and
    asking for another retires the first.

  Every dead link — unknown, spent or expired — is `404 reset_not_valid`.

  There is **no endpoint by which one member resets another's password**, and
  a test asserts the obvious spellings all 404. An owner who could do it could
  sign in as that person and read their private documents. A household with no
  mail server uses `cli.mjs reset-password <email>`, which is available to
  whoever holds the master key and therefore can read everything anyway.

- The household activity log (SHR-07). `GET /api/v1/audit?before=&limit=` →
  `{ items: [{ id, at, text, notable, document_id }], next }`, newest first.
  `text` is the whole sentence and is safe to show verbatim; `next` is the id
  to pass as `before` for the page after. Owners, adults and teens
  (`audit.read`); a viewer is refused.

  Lines about a private document are returned only to the member it belongs to,
  and adults-only documents only to adults — **left out, not redacted**, so
  there is no gap where one used to be. Actions that cannot be said in a
  sentence (step-ups, reminder housekeeping, dismissed suggestions) are not in
  this list; they remain in the hash-chained log, the nightly verification and
  the export. An event with no signed-in actor, such as a shared link being
  opened, is attributed to its label.

- **Changed:** `POST /api/v1/documents/{id}/visibility` answers `200
{ notice }` instead of `204`. `notice` is `{ title, body }` the first time a
  given member makes a given document private, and `null` every other time —
  the SEC-19 moment, said once and never repeated for that document.

- Share links (SHR-05). A link carries a 32-byte secret; the server stores only
  its SHA-256, so it is shown once at creation and can be replaced but never
  recovered. An optional PIN is four digits, hashed with Argon2 and guarded by a
  ten-attempt counter.

  - `POST /api/v1/documents/{id}/share` — `{ expires_in_days?, recipient_label?,
with_pin? }` → `201 { share, link_token, pin? }`. Adults only
    (`document.share`). `422 nothing_to_share` when the document has no file on
    it. Somebody else's private document is `404`, not `403`.
  - `GET /api/v1/shares` — every live and dead link the caller may know about,
    with `open_count`, `last_opened_at`, `state` (`active`, `expired`,
    `revoked`, `locked`) and a `summary` sentence. Links to a private document
    appear only for its owner.
  - `DELETE /api/v1/shares/{id}` — revokes it, `204`.
  - `GET /api/v1/shared/{link_token}` — **unauthenticated**:
    `{ household_name, needs_pin, expires_at, document_title, shared_by }`.
    `document_title` is `null` while a PIN is outstanding.
  - `POST /api/v1/shared/{link_token}/open` — **unauthenticated**, `{ pin? }` →
    the document's details. This is the call that counts as an open and writes
    `share.opened` to the audit log under an actor _label_ rather than an
    account. `401 pin_wrong` for a bad PIN.
  - `GET /api/v1/shared/{link_token}/content?pin=` — **unauthenticated**; the
    file, with `Cache-Control: private, no-store` and
    `X-Robots-Tag: noindex, nofollow`. Logged as `share.downloaded`, which does
    not count as a second open.

  Every dead end — unknown, expired, revoked, locked, or a document moved to
  the trash — is `404 link_not_valid` with one message.

- Co-owners (bearer; owner, and all of them ask for step-up).

  - `POST /api/v1/members/{id}/role` — `{ role }` → `{ applied, role, request?, message }`.
    `message` is written for a person and safe to show. Promoting and any
    change to a non-owner applies at once (`applied: true`). Taking the owner
    role off somebody else answers `applied: false` with a `request`: nothing
    has changed yet. `422` for your own role, `409 already_requested` when one
    is already waiting or ready. A lapsed one does not count: asking again
    after it opens a new request.
  - `POST /api/v1/me/step-down` — `{ role }`. Immediate, as long as another
    owner remains.
  - `DELETE /api/v1/members/{id}/sign-in` — `204`. The member row, their
    documents and their scope key stay; their sessions are revoked.
    `409 owner_notice_required` for an owner.
  - `GET /api/v1/owner-changes` — every member sees these, because one may be
    about them: `{ items: [{ id, target_member_id, target_name,
requested_by_name, action, requested_at, opens_at, lapses_at, state,
about_me, summary }] }`, `state` one of `waiting`, `ready`, `refused`,
    `withdrawn`, `completed`, `lapsed`. `summary` is a sentence.
  - `POST /api/v1/owner-changes/{id}/refuse` — only the person it is about;
    `403` otherwise, `409 already_settled` once refused, withdrawn or
    completed, `409 request_lapsed` once it has lapsed.
  - `POST /api/v1/owner-changes/{id}/complete` — any owner, once `opens_at`
    has passed. `409 notice_period` before then, `409 request_lapsed` after
    thirty days, `409 no_longer_owner` if the person is not an owner any
    more.
  - `DELETE /api/v1/owner-changes/{id}` — any owner withdraws it.
    `409 already_settled` once settled, `409 request_lapsed` once lapsed.

  A role change takes effect on the next request, not on the next token: the
  `role` in an access token is advisory and the server reads the live one.

  A household always keeps at least one owner. That is a deferred constraint
  trigger, so the last owner cannot be demoted or removed by any route,
  including one that does both halves of a swap in a single transaction.

- New-device alerts (SEC-11). A sign-in from a user agent an account has not
  used before enqueues `alert.send`, delivered by push and by the household's
  mail server at once rather than in the daily digest. There is no preference
  to switch it off. The first device an account uses is never an alert.

- Roles. Every endpoint that refuses on the grounds of a role now answers
  `403 { "error": { "code": "forbidden", "message": … } }`, where `message`
  says who _can_ do it and is safe to show verbatim. The check runs before
  the body is validated, so a caller who is not allowed is told that rather
  than being told about their form. An adults-only document remains absent
  rather than refused (`404`) for teens and viewers, in listings, in search
  and by id — telling them it exists would be the leak.

- Privacy fixes (0.4.2). Each of these closed a route across the privacy wall;
  clients that relied on the old behaviour were relying on the leak.

  - `GET /api/v1/exports`, `GET /api/v1/exports/{id}` and
    `GET /api/v1/exports/{id}/content` answer only for the person who asked for
    the export. Anybody else, an owner included, gets `404` — an export holds
    its requester's _Only me_ documents. The list no longer shows other
    people's exports.
  - `GET /api/v1/shares` and `GET /api/v1/tags` apply the same visibility rule
    as every other list: teens and viewers no longer see links to, or tags on,
    adults-only documents, and nobody sees another member's private ones.
  - A member who has ever had a sign-in cannot be invited again:
    `POST /api/v1/invitations` (with `member_id`),
    `POST /api/v1/members/{id}/invite` and
    `POST /api/v1/invitations/{token}/accept` answer
    `409 { "error": { "code": "had_sign_in" } }`. Their private documents are
    locked to their own password, and an invitation would hand them to whoever
    holds its link and code.
  - **New:** `POST /api/v1/members/{id}/sign-in` (owner; step-up
    `change_people`) — `{ "role": "adult" | "teen" | "viewer" }` → `200
{ "message" }`. Gives a removed sign-in back to the same account, which
    signs in with its own password as before. `409 already_signed_in`, or
    `409 no_sign_in_to_restore` when there is no removed sign-in to give back.
  - `GET /api/v1/members` items gain `sign_in_removed: boolean` — true when the
    person's sign-in was taken away and can be given back.
  - Share links (`/api/v1/shared/{token}`…) answer `404` once the person who
    made the link could no longer open the document themselves — made private
    by its owner, maker demoted, or maker's sign-in removed. Checked on every
    open.
  - Exports expire when their requester is demoted to teen or viewer or has
    their sign-in removed.
  - `PATCH /api/v1/documents/{id}` refuses to change `owner_member_id` of a
    private document (`422`) or of one that belongs to another member with a
    sign-in (`403`).
  - Step-up: a new action, `change_sign_in`, for
    `POST /api/v1/auth/passkeys/challenge`, `POST /api/v1/auth/passkeys` and
    `DELETE /api/v1/auth/passkeys/{id}`. `POST /api/v1/documents/{id}/share`
    asks `open_private_document` for a private or Essential document. Clients
    should treat `action` as opaque and show the server's message.
  - `POST /api/v1/auth/totp/enrol` answers `409 totp_already_on` while two-step
    sign-in is on.
  - A teen uploading a version to somebody else's document gets `403`.
  - `404`, not `403`, for another member's private document from
    `POST /documents/{id}/visibility`, `DELETE /reminders/{id}`,
    `DELETE /shares/{id}` and `GET /versions/{id}/content`.
  - `POST /api/v1/password-resets` completion also removes the account's
    passkeys. `POST /api/v1/auth/password/forgot` sends a link only through the
    operator's mail server (`FDV_SMTP_URL`), or through the household's to its
    only owner; its answer is unchanged either way.
  - `POST /api/v1/invitations/{token}/accept` takes an optional `email`: the
    address the new account signs in with, chosen by the person joining.
    `409 email_taken` if it is somebody's already. Creating an invitation for a
    person who already has a pending one answers `409 already_invited` unless
    the caller made it or is an owner. `409 had_sign_in` also covers a person
    with no sign-in who owns private documents.
  - `POST /api/v1/auth/totp/enrol` and `/confirm` ask for step-up
    `change_sign_in`. `GET /api/v1/exports/{id}/content` asks for
    `export_everything`.
  - Uploads: an `Idempotency-Key` already used on another document answers
    `422 idempotency_key_reused`; a replay on the same document still returns
    the original version. `POST /api/v1/capture` with a key it has seen returns
    the original `{ document_id, version_id }` and creates nothing. An upload
    that completes after the document's visibility or owner changed answers
    `409 document_changed` (`retriable: true`).
  - `POST /api/v1/devices` ties the device to the session that registered it,
    and nothing is pushed to it once that session ends — signed out, revoked,
    or expired. A password change removes the account's devices on every
    other session; a reset removes them all.

- Capabilities that tell the truth (0.4.4).

  - `server_version` is the release (for example `0.4.4`). Every earlier
    server answered `0.0.1`, whatever it was.
  - `features.push` is `true` exactly when the vault can send Web Push (its
    VAPID keys are configured) — the same fact as
    `GET /api/v1/notifications/push-key` `enabled`. `features.share_links`
    is `true`. Both were hard-coded `false` although both had shipped.
  - **New, additive:** `instance_id`, a random UUID made once per
    installation and never changed. A client that approved a vault at an
    address can tell whether the same vault still answers there. Absent from
    older servers; clients must treat it as optional.

- A lapsed owner change is over (0.4.6).

  - `POST /api/v1/members/{id}/role` on an owner whose earlier request
    lapsed opens a new request. Until 0.4.6 it answered `409
already_requested` for ever, about a request no client showed.
  - Refusing or withdrawing a lapsed request answers `409 request_lapsed`;
    until 0.4.6 either one settled it.
  - Two owners asking at the same moment: one gets the request, the other
    `409 already_requested` (it was a `500`).

- How an owner change ends (0.4.7).

  - **New, additive:** `state` `withdrawn`, for a request that ended without
    a refusal: an owner withdrew it, the person it was about stepped down,
    or a restore from a backup withdrew it. `summary` says which. Until
    0.4.7 a withdrawal answered `refused`. Treat a `state` you do not
    recognise as settled.
  - `POST /api/v1/me/step-down` closes the requests about the caller.
  - `POST /api/v1/owner-changes/{id}/complete` answers `409
no_longer_owner` when the person has stopped being an owner since.

- Uploads you can retry (0.4.8, `features.idempotent_capture`).

  - `POST /api/v1/capture` and `POST /api/v1/documents/{id}/versions` are
    reserve-then-commit on their `Idempotency-Key`: a retry with the same
    key never makes a second document or version, however the tries
    overlap, and a failed try leaves nothing behind (not even an empty
    Needs-info document), so the same key works again.
  - A retry of a finished upload answers `201` with what the first try made
    and the header `Idempotent-Replayed: true` — only to the account that
    made it, for the same request, while it can still see the document.
  - A try that overlaps one still running (for less than 15 minutes) answers
    `409 upload_in_progress`, `retriable: true`, `Retry-After: 5`. Wait, and
    retry with the same key. A try older than 15 minutes is taken over.
  - **Changed:** a key used for another request, another document or by
    another account answers `409 idempotency_key_reused` (it was `422`), and
    never says what the key made.
  - **Tightened:** the key must be a UUID written 8-4-4-4-12; any other
    form answers `422 validation_failed`.
  - **New, additive:** `GET /api/v1/uploads/{key}` — bearer; one of the
    caller's own keys: `{ state: "done", document_id, version_id }` or
    `{ state: "in_progress", since }`. A key never seen, someone else's, or a
    try that failed answers `404 not_found`.
  - **Fixed:** every `429`, from the general limit or an endpoint's own, is
    the error envelope with `code: "rate_limited"`, `retriable: true` and a
    `Retry-After` header. It answered `bad_request` with `retriable: false`.
    `503 storage_unreachable` now carries `Retry-After: 30`.
  - **Fixed:** a file cut off at the size limit on the way in answers `413
too_large` and is not kept. Until 0.4.8 the part that arrived was stored
    as a new version before the `413`.

- A capture that knows what it is (0.4.9, `features.capture_metadata`).

  - `POST /api/v1/capture` takes an optional `metadata` field, sent **before**
    the file: JSON with any of `type_key`, `title`, `owner_member_id`,
    `visibility`, `issued`, `expires`, `identifier`, `physical_location`,
    `is_essential`, `tags` and `notes`, as `POST /api/v1/documents` takes
    them. The document is made with them, and its file is wrapped for the
    people they say from the first byte: an Only me capture is never, even
    briefly, readable by anyone else. `category` and the type's other
    defaults follow from `type_key`. Without `metadata` the document is
    filed as Needs info, as before.
  - The details are checked before the upload is claimed, so a refusal
    stores nothing and the same key works again: `422 validation_failed`
    with the same messages `POST /documents` gives; `403 forbidden` for a
    teen filing a document for somebody else. Also refused: Only me for a
    document that is not the caller's (whatever the type's default), an
    expiry for a type that does not expire (or with no type), and a date
    whose precision it does not agree with — a month is sent as its last
    day and a year as 31 December, as `parseDateInput` makes them.
  - A teen never files a document as Adults only (they could not see it):
    asking for it answers `403 forbidden`, and a type whose default is
    Adults only is filed for everyone instead. `POST /api/v1/documents`
    keeps the same rule. A document filed Only me records that its owner
    was told what that means, as a visibility change does.
  - The details may also be sent as a file part (a Blob of JSON, up to
    64 KB) or as a field typed `application/json`. Anything else answers
    `422 validation_failed` and nothing is kept: a field or file after the
    file ("Send the details before the file."), a file part not named
    `file`, any field but one `metadata`, and details that are not JSON. A retry of a finished capture answers with what it
    made, whatever details it carries.
  - `@fdv/client`: `capture(token, { file, metadata? }, key)`; a body
    already built is still accepted. `@fdv/shared`: `checkCaptureMetadata`,
    `autoTitle`, `reminderSentence`, and `parseDateInput` now reads
    "14 Mar 2031", "March 2031", "March 14, 2031" and, given the reader's
    order, "14/03/2031".

- Who issued it (0.4.10, `features.issued_by`).

  - **New, additive:** `issued_by` (text, up to 200 characters) on document
    views, `POST`/`PATCH /api/v1/documents` and capture metadata. It is kept
    as typed, with spaces tidied; blank is `null`. A vault without
    `features.issued_by` refuses the field (`422`), so send it only to one
    that has it.
  - **New, additive:** `issued_by_label` on document types: the type's own
    word for it ("Institution", "Provider", "Insurer"…), `null` for "Issued
    by". The types' own fields that held it (institution, provider, lender,
    issuer, insurer, employer, vendor, vet, issuing country) are no longer
    in their `fields`; values stored under them in `extra` moved to
    `issued_by` (migration 0025, which leaves `updated_at` alone).
  - **Changed:** every document's ETag is new in 0.4.10, so a `PATCH` made
    with an `If-Match` from before the upgrade is refused (`412`) instead of
    putting an old `extra` back — fetch the document again. A client that
    syncs with `updated_since` should fetch everything once after upgrading:
    the move above does not change `updated_at`.
  - `GET /api/v1/documents?issued_by=` filters by it, regardless of case.
    Search matches it (weighted with the tags, below the title), takes
    `issued_by` as a filter too (the second, private pass keeps it), and
    each hit carries `issued_by` and `issued`.
  - **New:** `GET /api/v1/issuers?q=&type_key=&member_id=&category=` — the
    household's issuers the caller can see, one spelling each (the one used
    most), most used first; with `type_key`, only those who have issued
    that type: `{ items: [{ issued_by, count }] }`. An issuer seen only on a
    document the caller cannot see is not there.
  - **New:** `GET /api/v1/documents/{id}/issuer-suggestions` — who probably
    issued it, from its latest pages and the household's issuers:
    `{ state, items: [{ value, source }] }`, where `state` is `ready`,
    `pending` (the pages have not been read yet) or `unavailable`, and
    `source` is `known` or `page`. Offered, never filled in;
    `cache-control: no-store`. Needs the right to change the document.

- Sessions a phone can live with (0.4.11).

  - **New, additive:** the `X-FDV-Installation` request header — a UUID an
    app makes once and keeps — read on setup, password and MFA sign-in,
    passkey sign-in, invitation acceptance and refresh. A session records
    the installation that signed in. `@fdv/client` sends it when given
    `installationId`. Browsers send none.
  - **Changed:** new-device alerts key on the installation when there is
    one: an app update is not a new device; a second phone is. Browsers
    are recognised by their user agent, as before.
  - **New:** a refresh token that has just been replaced may be presented
    once more — within 30 s of its rotation, from the session's own
    installation — and gets a new rotation (audited as
    `auth.refresh_replayed`); the token it displaces becomes the previous
    one. Both the replayed token and the one it displaced are kept for the
    session's life: presented again, however many rotations later, either
    ends the session. Every other replay ends the session, as before. A
    browser never gets this.
  - **Changed:** sessions slide. Each refresh sets the session's end to 30
    days from now, but never past 180 days from the sign-in, and
    `refresh_expires_in` says what is really left. Sessions open before
    the upgrade get their 180 days from when they began.
  - **New, additive:** `401 session_ended` carries `error.reason`:
    `expired`, `revoked`, `reused`, `removed` or `malformed` — on refresh,
    and on any request with a token whose session has ended. `reused`
    means a spent token was presented and that ended the session; a
    refresh token the vault does not recognise at all is `revoked`.
    `detail` stays a free-text string.
  - **New, additive:** `GET /api/v1/auth/sessions` items carry `client`
    (`app`, `browser` or `other`) and `label` ("the app on a Google Pixel
    8a", "Firefox on a Mac").

- Pages the vault draws (0.4.12, `features.page_previews`).

  - **New:** `GET /api/v1/versions/{id}/pages/{n}` — page `n` (from 1) of a
    version, as a JPEG 1600 px on its long edge, with no metadata, sent
    `Cache-Control: private, no-store`. Checks run in this order: a version
    the caller may not see is `404 not_found`, exactly as one that does not
    exist; then an Essential or an "only me" document may answer `403
step_up_required`; then the page. A page not drawn yet is queued and
    answered `404 preview_pending` (`retriable: true`, `Retry-After: 3`);
    ask again. A file the vault cannot draw (Word, Excel…), a page past the
    last, or past the 30th, is `404 no_preview`: open the file itself. Every
    page served is audited as `document.viewed` (`detail: { version_id,
page }`); fetch a page when it is looked at, not ahead of time.
  - **New, additive:** `preview_pages` on versions: how many pages are drawn
    (at most 30); `null` until they are, or while a drawing is still being
    tried; `0` when there will be none — a file the vault cannot draw, or one
    it gave up on after three tries (a page then answers `no_preview`). An
    Essential given up on is tried again when the worker next starts, a day
    later at the soonest. `page_count` is the document's real length, which
    can be more than is drawn. Essentials are drawn as soon as they are
    processed or marked Essential; others the first time a page is asked for.
  - **New:** the step-up action `open_essential` ("to open an Essential
    document"), asked when opening an Essential's file or pages, or making a
    link to it. `open_private_document` stays for "only me" documents, and
    wins when a document is both. Treat actions as opaque: show the message.
  - **Changed:** the thumbnail of an Essential or an "only me" document is
    sent `Cache-Control: private, no-store`; others stay `private,
max-age=3600`.
  - **New:** the activity log says "looked at" for page views, one line per
    sitting (one person, one document, each view within ten minutes of the
    next).
  - `@fdv/client`: `page(token, versionId, n)`. The fake draws nothing: a
    version it made is `preview_pending` until a test sets
    `state.pages.set(versionId, count)`. `@fdv/shared`: `PREVIEW_MAX_PAGES`,
    `describeEvents()`.

- Essentials a phone may keep (0.4.13, `features.offline_essentials`).
  - **New:** `POST /api/v1/offline/grant` `{password, include_private?}` →
    `{granted_at, expires_at, include_private}`: this session may fill its
    phone until `expires_at` — 30 days at most, never past the session's
    own end. The password itself, not a code. Refusals: `422` from a
    session with no installation id (only an app keeps documents), `401
invalid_credentials` for a wrong password, `403` for viewers; 10 a
    minute. `DELETE /api/v1/offline/grant` ends it (`204`); so does
    anything that ends the session, and a password change (on this device
    or another). It never relaxes the step-up on
    `/content` or `/pages`.
  - **New:** `GET /api/v1/offline/essentials` → `{items: [{document,
version: {id, mime, page_count, preview_pages, preview_state},
private}], grant, max_offline_days, server_time, truncated}` — the
    complete set this person's phone may keep, at most 500: **what is not
    in it is to be removed from the phone.** With no grant in force (never
    given, ended, or lapsed) it is empty: keep nothing. Essentials the person can see,
    not in the bin, with a file; teens only their own; viewers none; the
    person's own Only me ones only under a grant with `include_private`.
    `mayKeepOffline()` in `@fdv/shared` is the same rule.
  - **New:** `GET /api/v1/offline/pages/{version_id}/{n}` — a page for the
    phone's copy. Visibility first (`404`, as a version that does not
    exist), then the current version of an Essential in the set (`404`),
    then the grant (`403 offline_grant_required`). Otherwise as
    `/versions/{id}/pages/{n}` (`preview_pending`, `no_preview`), without a
    step-up. Recorded once per session and version as
    `document.cached_offline`, not per page.
  - **New:** `POST /api/v1/offline/opens` `{events: [{id, version_id,
opened_at, mode: 'view'|'show', online}]}` (at most 200) → `{accepted,
duplicates, dropped}`. Each event id is recorded once, however often
    it is sent, as `document.opened_offline` on its document; an event
    about something the person cannot see is dropped and writes nothing.
    The record is dated when it arrived; the phone's `opened_at` is kept in
    `detail`, never later than now nor earlier than `max_offline_days` ago.
  - **New, additive:** `offline` on `GET /api/v1/auth/sessions` items: the
    device keeps Essentials. New activity lines: "Sarah's phone kept …
    for offline use", "Sarah opened … on their phone without a connection",
    and the Show and online variants.
  - **Not built:** the specification's general `GET /sync`. A phone keeps
    only the Essentials, so it asks for exactly those.
  - `@fdv/client`: `offlineGrant`, `endOfflineGrant`, `offlineEssentials`,
    `offlinePage`, `offlineOpens`; the fake answers them from
    `state.offlineEssentials`.

- UnifiedPush for the phone app (0.4.14, `features.unified_push`, the same
  fact as `features.push`).
  - `POST /api/v1/devices` takes `kind: 'web_push' | 'unified_push'`
    (default `web_push`). The push address must be `https://` (`422`
    otherwise) and must not point inside the vault's own network — by name
    or written out, an IPv4 address inside an IPv6 one included — unless
    the operator allows it (`422`). A device is bound to the session that
    registered it (and the app installation); the same address registered
    again moves it to the new session.
  - `GET /api/v1/devices` items gain `kind`, `this_session`, `failed_at`
    and `signed_out`: its session expired or was ended, so `working` is
    false and it hears nothing until that device signs in again.
  - **New:** `POST /api/v1/devices/{id}/test` (`202`) sends a test to one
    of your own devices; anybody else's is a `404`, a signed-out one a
    `409 signed_out`.
  - Signing out, `DELETE /api/v1/auth/sessions/{id}`, refresh-token reuse,
    a password change or reset and a removed sign-in now also remove that
    session's push devices. Once that has committed, each UnifiedPush
    device among them is sent `{"v":1,"type":"session_ended"}`, tried again
    for about four hours if its push service does not take it.
  - UnifiedPush messages carry no titles:
    `{"v":1,"type":"digest","count":3,"date":"2026-10-03"}`, `new_device`,
    `owner_change`, `session_ended` or `test`, encrypted per RFC 8291 with
    the vault's VAPID keys. Digests, tests and `session_ended` carry one
    Topic per type (a newer one replaces an older one still waiting);
    alerts carry none, so one never replaces another. The Sunday summary
    is email only.

- The Phase 4 release (0.5.0). Six changes:
  - A push address whose host is `localhost`, or ends in `.localhost`, is
    refused (`422`) by its name, as `127.0.0.1` is — whatever DNS answers
    for it.
  - Every answer carries `Cache-Control: no-store` unless its route says
    otherwise (`private, no-store` for files and pages). That includes
    `GET /api/v1/capabilities`, which was `public, max-age=300`: it says
    which vault this is and what it runs, so read it fresh every time. Do
    not keep API answers in an HTTP cache; `@fdv/client` sends
    `Cache-Control: no-cache, no-store` (and `cache: 'no-store'`) with every
    request, and its `fresh` request option is gone.
  - Every thumbnail is `private, no-store`. An everyday document's was
    `private, max-age=3600`.
  - **New:** every answer carries `X-FDV-Server-Version`, the same version
    as the capability document's `server_version`. An app that sees a
    different one knows the vault was upgraded (or rolled back) and reads
    the capability document again; `@fdv/client`'s `createHttp` takes
    `onServerVersion` to hear it. A vault before 0.5.0 sends none.
  - `GET /api/v1/shares` answers an empty list to anybody who may not share
    (teens and viewers); it used to list every link to a document they
    could see.
  - `POST /api/v1/auth/logout` answers with `Clear-Site-Data: "cache"`, so
    a browser forgets what it kept of the vault. Browsers act on it over
    https and on `localhost` only; apps ignore it.

- After 0.5.0 (Phase 5):
  - `VersionView.uploaded_by_name` — who added the version, by the name the
    household knows them by, in `GET /api/v1/documents/{id}/versions` only.
    Null for a viewer (the activity log's rule: `audit.read`) and when that
    person has left the household; still the name when only their sign-in
    was taken away. Absent from older vaults.
  - `@fdv/client`: `restoreDocument(token, id)`, for the existing
    `POST /api/v1/documents/{id}/restore`.
  - The activity sentences for `document.deleted` and `document.restored`
    say "moved … to the Trash" and "took … out of the Trash".
  - **Changed (5.3), for viewers only** — they are given documents, not the
    family: `GET /api/v1/members` answers `date_of_birth: null` for
    everyone but themselves; `GET /api/v1/profile` answers every household
    answer as null (the name and time zone stay); `GET /api/v1/suggestions`
    answers no items and `profile_answered: null` (the type is now
    `boolean | null`). The fields stay, so older clients read them as
    unknown. New capability `family.details` (owners, adults, teens).
  - **Changed (5.3):** `GET /api/v1/notifications/smtp` answers `provider`,
    `host`, `port`, `username`, `from_name`, `from_email` and `last_error`
    as null to anybody without `notifications.manage` (everyone but owners);
    `configured`, `secure`, `status` and `last_verified_at` stay.
  - **Changed (5.3):** `GET /api/v1/invitations/{token}` shows `email`
    masked ("j•••@example.com"); accepting without an `email` keeps the one
    it was sent to, as before.
  - **Changed (5.4):** taking a check away asks for it (SEC-17).
    `PATCH /api/v1/documents/{id}` with `is_essential: false` on a document
    that is Essential answers `403 step_up_required` with
    `action: "open_essential"` unless a credential was presented in the
    last five minutes; `POST /api/v1/documents/{id}/visibility`, or a
    `PATCH` carrying `visibility`, that takes a document out of `private`
    answers the same with `action: "open_private_document"`. Nothing is
    changed until then. Turning Essential on, making a document private
    and every other edit ask nothing, and a role that may not make the
    change, or a document the caller cannot see, is answered as before
    (`403 forbidden`, `404`). Send these through the confirm-it-is-you flow
    (`POST /api/v1/auth/step-up`) and try again, as a download of the same
    document already is.
  - Document types belong to the household (5.7). A household has types of
    its own, and its own changes to the built-in ones; nothing in the API
    makes either yet (5.11 will), so every list is as it was until then.
    - `GET /api/v1/document-types` items gain `builtin`, `hidden`, `core`,
      `short_label` and `issuer_noun`, and each of `fields` gains
      `required`. `core` is the fixed fields (`identifier`, `issued_by`,
      `issued`, `expires`, `physical_location`, `tags`, `notes`), each
      `{ shown, required, label }`; a null `label` is the app's own word,
      and `issued_by`'s is `issued_by_label`. A field's `kind` may now also
      be `long_text`, `number`, `money`, `choice` (with `choices`) or
      `yes_no`. All absent from older vaults.
    - `GET /api/v1/document-types?all=true` lists every type, hidden and
      archived ones included.
    - **New:** `GET /api/v1/document-attributes` — the fields a type can
      ask for, the vault's and the household's:
      `{ items: [{ key, label, kind, choices, builtin }] }`.
    - A household's own type keys are `h_` and ten base32 characters, and
      never change.
    - **Changed:** a type the household has hidden or archived leaves the
      default list, so it is no longer offered — unless a document the
      caller can see still uses it. That one stays, marked `hidden: true`,
      so a client that looks a document's type up in this list (app 0.2.0
      does, offline, for an Essential's expiry) still finds it.
    - A capture or an edit naming a type the household does not have —
      another household's own included — is refused as an unknown type
      always was: `422 validation_failed`, "That kind of document is not
      on the list."
    - `@fdv/client`: `documentTypes(token, { all })` and
      `documentAttributes(token)`; the fake answers both, the in-use rule
      included.
  - **Changed:** text containing a NUL character (U+0000), in any field of
    any request, is refused with `422 validation_failed`, "That text
    contains a character the vault cannot keep." It was a `500`.
  - A type's details are kept, searched and exported (5.8). A document's
    `extra` holds its type's own fields, by key.
    - **Changed:** `extra` on `POST /api/v1/documents` and
      `PATCH /api/v1/documents/{id}` was taken as it came; it is now
      checked against the type the document will have, as the caller's
      household has it (hidden types included): only its fields' keys, each
      value of its field's `kind` — `text` a string of up to 500
      characters, `long_text` up to 10,000, `date` a `{ date, precision }`
      as every date is sent, `year` a whole year, `number` a number, `money`
      a number with no more than two decimal places, `choice` one of the
      field's `choices`, `yes_no` true or false — and the whole object up to
      16 KB as JSON. Text is kept trimmed, and blank text is no value.
      Anything else — text with a NUL or half a surrogate pair included —
      answers `422 invalid_extra`; `detail` is the key and `message` names
      it. A document with no type has no details to give. Two edits at once
      are measured one after the other, so together they cannot pass the
      16 KB either.
    - **Changed:** `PATCH /api/v1/documents/{id}` merges `extra` into what
      the document holds, and `null` takes a key away — a key the type no
      longer asks for included. Before, `extra` replaced the whole object,
      so a client that showed some of the details wiped the rest, and two
      people editing different details lost one of the edits. A client that
      sends the whole object gets the same result, except that leaving a
      key out no longer deletes it (send `null`). A value sent back exactly
      as the document holds it is left as it is and never refused, so an
      edit never fails on what it did not change.
    - `POST /api/v1/capture`'s `metadata` takes `extra`, checked the same
      way before anything is kept (`422 invalid_extra`, the key in
      `detail`). A vault before 0.5.7 refuses the field, and replaces a
      document's details whole on an edit: send `extra` on a capture, or a
      partial set on an edit, only when the capability document's
      `server_version` is 0.5.7 or later (every vault's types have had
      fields since 0.1, so they cannot tell you). A type the household has
      hidden or archived is still accepted, since a phone queues a scan
      against the list it had.
    - **Changed:** a required field with no value never stops a document being saved.
      It makes the document `needs_info`, in words that name the field:
      "Needs a passport number", "Needs an insurer and an expiry date",
      "Needs a passport number and 2 more details". An expiry that has
      passed or is close is still said first. The built-ins now require: a
      passport its number (`core.identifier`, labelled "Passport number")
      and expiry; a driving licence its expiry; an insurance policy its
      insurer and expiry. Existing documents of those types that lack any
      of them read Needs info from this release on, so `?status=active` and
      `?status=valid` list fewer of them and `?status=needs_info` more. (A
      vehicle registration's `plate`, now labelled "Registration plate", is
      required from the release whose card can ask for it.) An older
      phone never sends `extra`, so its captures of such a type read Needs
      info; nothing is refused. App 0.2.0 works an Essential's status out
      offline without the details, so a passport with a future expiry and
      no number reads Valid on the phone and Needs info on the vault until
      the app is updated.
    - Search matches the details' words and numbers, and a date detail's
      date (not its precision), weighted with the issuer and the tags, and
      shows them in the snippet — for documents the household or the adults
      can see. An Only me document's details are not in the index.
    - The export's `index.csv` gains a column for each detail, named as
      its type names it, guarded against spreadsheet formulas like every
      other cell (the names too); `index.json` carries each document's
      `extra` and a `details` list of `{ key, label }`; `index.html` lists
      them.
    - `@fdv/shared`: `checkExtra`, `checkDetail`, `missingFields`, and
      `CaptureMetadata.extra`, which `checkCaptureMetadata` checks offline;
      `deriveStatus` takes `missing`. `@fdv/client`: `DocumentInput.extra`.
      The fake keeps `extra` on captures, creates and edits (merged, as the
      vault does), answers `GET` and `PATCH /api/v1/documents/{id}` — with
      an `etag`, `409 conflict` for a stale `If-Match`, and `501` for a
      field it does not keep, rather than dropping it — and says the Needs
      info words.
  - Only me notes and details are sealed (5.9). An Only me document's
    `notes` and its type's details (`extra`) are sealed under its owner's own
    key, as its pages' text always has been: from this release on they are
    in no plain column, no search index and no new backup. Those written
    before are sealed when the worker first starts, and by a restore.
    - `GET /api/v1/documents/{id}` gives them to the document's owner as
      before, and so do the answers to creating, editing and restoring it.
    - **Changed:** `GET /api/v1/documents`, and each `document` of
      `GET /api/v1/offline/essentials`, answer an Only me document with
      `notes: null` and `extra: {}`. The reason: a list would have to open
      every Only me document's notes and details to show them, in every
      list, and no client shows them there; they are opened only when their
      owner asks for the document itself. A new field, `has_notes`, says
      whether a document has notes, on every document. A client that reads
      notes from `GET /api/v1/documents/{id}`, as the web and the app do,
      sees no change. Absent from older vaults.
    - An Only me document's `status` still names what it needs ("Needs a
      box number"), in a list too: which details it has is written down,
      unopened, whenever its owner writes them.
    - Search: an Only me document's notes, like its details (5.8), are no
      longer in the index. The second pass (`GET /api/v1/search/sealed`)
      opens them, with its pages, for its owner alone, and a match there is
      `matched_in: "title"`, as the first pass says of a document's own
      words. `sealed_pending.count` counts the caller's Only me documents
      with pages, notes or details to open.
    - The export opens the requester's own Only me documents' notes and
      details, and nobody else's are in it (as before). It is now kept
      under the requester's own key rather than the household's.
    - `@fdv/shared`: `DocumentView.has_notes`, `withSealed`. `@fdv/crypto`:
      `sealPrivate`, `openPrivate`. The fake keeps `notes`, answers
      `has_notes`, and seals an Only me document's notes and details in a
      list; a contract scenario holds the vault and the fake to it.
  - The card asks for a type's details (5.10). No endpoint changes.
    - **Changed:** a vehicle registration's `plate` ("Registration plate")
      is required (`fields[].required: true` in `GET /api/v1/document-types`),
      as 5.8 said it would be once the web's card could ask for it. Nothing
      is refused for want of it: a car without one reads "Needs a
      registration plate", so `?status=needs_info` lists existing cars that
      have none and `?status=active` fewer. An Only me car whose plate is
      sealed counts it as given. A household that has changed the type's
      own fields keeps its own list.
  - Kinds of document, managed (5.11). Owners and adults (`types.manage`)
    add the household's own kinds, change them and the built-ins, and hide,
    archive or delete them. Teens and viewers are refused every one of
    these with `403 forbidden`, "Only an adult can change the kinds of
    document the family keeps.", before the body is read.
    - **New:** `POST /api/v1/document-types` — `{ label, category,
short_label?, issuer_noun?, core?, fields?, reminder_leads?,
default_visibility?, usually_essential? }` → `201` with the kind, as
      `GET /document-types` lists it, and an `ETag`. Its key is `h_` and ten
      base32 characters and never changes, whatever its name becomes.
      `category` is one of the twelve (`identity`, `legal`, `property`,
      `financial`, `tax`, `insurance`, `medical`, `education`, `bills`,
      `work`, `pets`, `other`; `other` if left out). `core` changes the
      fixed fields key by key, each `{ shown?, required?, label? }`:
      `expires.shown` is whether the kind expires at all (one that does and
      names no lead times is reminded 30 days before), and a field is
      required only where it is shown (`422` otherwise, the field in
      `detail`). `expires.required` is always whether the kind expires: a
      document of a kind that expires has always read "Needs an expiry
      date" without one, whatever the rule said, so every kind — a built-in
      whose rule said otherwise, such as a visa, included — now says so, and
      asking for anything else is refused rather than kept and ignored:
      `422 validation_failed`, `detail: "expires"`, "A kind of document that
      expires always needs its expiry date. Switch Expires off instead." (or,
      for one that does not expire, "A field has to be shown to be
      required."). `fields` is the kind's own fields, the whole list in
      order, each `{ key, label?, required? }` naming a field of the
      library by key — its kind and answers are the library's, its label
      the library's unless given (`422`, the key in `detail`, for one the
      library does not have). Names are trimmed and 80 characters at most.
    - **New:** `PATCH /api/v1/document-types/{key}` — any of the same, and
      `hidden` for a built-in; what is left out stays as it is. Send the
      kind's `etag` as `If-Match`: a kind changed since answers
      `409 conflict`, "Someone else changed this kind of document. Reload
      and try again.", with the kind as it now is in `detail`. A built-in
      keeps its name and category (`label`, `category`, `short_label` and
      `issuer_noun` are `422`); the household's change to it is kept beside
      it, and a release's changes to the built-in still reach it. A kind of
      the household's own is archived, not hidden (`hidden` is `422`, on
      `POST` too). Expires switched on for a kind with no lead times is
      reminded 30 days before, as a new kind that expires is, unless the
      change names its own. When its lead times change, or Expires is
      switched on or off, every document of the kind — whoever can see it —
      has its reminders made again by the worker (`types.regenerate`): only
      those whose day is still ahead are made, so a lead added, or Expires
      switched off and on again, never makes a reminder due for a document
      long expired or whose lead day has passed, nor brings back one the
      family already dealt with; a reminder that stays as it was keeps its
      state (done, snoozed or settled). A document's own edit still makes a
      lead whose day has passed due, as filing it does.
    - **Letting more people see a kind by default is an owner's decision**:
      Only me or Adults only to Everyone, or Only me to Adults only. Anybody
      else is refused `403 forbidden`, "Only an owner can let more people
      see a kind of document from now on." An owner who has not confirmed
      it is them in the last five minutes is answered
      `403 step_up_required` with `action: "widen_type_visibility"`, and
      nothing changes until they do. Narrowing asks nothing more than
      `types.manage`.
    - **New:** `POST /api/v1/document-types/{key}/archive` and `/restore` —
      no longer offered for a new document, or offered again; a built-in
      is hidden rather than archived. They answer with the kind. Its
      documents keep it, and it stays in the default list, marked
      `hidden: true`, while a document the caller can see uses it; a
      phone's scan queued against it is still taken.
    - **New:** `DELETE /api/v1/document-types/{key}` — a kind of the
      household's own. The answer depends only on the documents the caller
      can see: while one of them uses it, in the Trash included, it is
      `409 type_in_use`, "This kind of document is still in use, so it can't
      be deleted. Archive it instead: every document filed under it stays
      as it is."; otherwise `204`, and "… deleted …" in the log, whether or
      not documents the caller cannot see (another member's Only me) use
      it — a refusal would say that they exist. A kind no document uses is
      gone. One that only such documents use is deleted for everybody all
      the same: left out of `GET /document-types`, `?all=true` included, for
      anybody who can see none of them; `404` to every change, archive,
      restore, impact and delete, for everybody; refused as not on the list
      by `POST /api/v1/documents`. It still names the documents filed under
      it — their owner finds it in the list, `hidden: true`, and may edit
      them — and is gone for good once none uses it, when the last is filed
      under another kind (nothing purges a document from the Trash yet). A
      built-in is `422`.
    - **New:** `GET /api/v1/document-types/{key}/impact` — what a change
      would touch, for the editor's warnings ("12 passports have no number
      yet"): `{ key, documents, in_trash, core: { <field>: { with_value,
without_value } }, fields: [{ key, label, with_value, without_value }],
reminders, unseen }`. Only the documents the caller can see are
      counted; `unseen` is always "Documents you can't see may also be
      affected.", with no number, so nothing says that somebody's Only me
      documents are of the kind.
    - **New:** `POST /api/v1/document-attributes` — `{ label, kind,
choices? }` → `201` with the field, for the library; a `choice` has at
      least one answer, and nothing else has any.
    - `GET /api/v1/document-types` items gain `etag`. Absent from older
      vaults.
    - **Changed:** somebody who files no documents (a viewer) is given the
      built-in kinds and, of the household's own, only those of documents
      they can see — with `?all=true` too — and of
      `GET /api/v1/document-attributes` the built-in fields and, of the
      household's own, only those a document they can see has a value for,
      so that a detail its kind no longer asks for still has its name. A
      kind's name ("Divorce proceedings") says what the family keeps; a
      viewer is given documents, not the family. Everybody who files
      documents is offered every kind and field, as before.
    - **Changed:** a kind whose default is Only me never files somebody
      else's document, or nobody's, as Only me. `POST /api/v1/documents`
      now refuses it as `POST /api/v1/capture` did: `422 validation_failed`,
      "This kind of document is kept private to the person it belongs to.
      Choose who can see this one." (`detail: "visibility"`). Before, it
      filed the document as the other person's Only me, out of reach of
      whoever filed it, or failed with a `500` when nobody was named. A teen's
      document is theirs from the start, so a teen may now ask for Only me
      without naming themselves, as a capture always could.
    - **Changed:** `POST /api/v1/capture` no longer refuses an expiry date on
      a kind that does not expire, nor one with no kind yet: a scan queued
      while the household's kind still expired, sent after its Expires was
      switched off, was refused for good, while `POST /api/v1/documents`
      kept the same date. Both keep it now; it counts — status and
      reminders — only while the kind expires. `checkCaptureMetadata` no
      longer refuses it offline either.
    - **Changed:** `POST /api/v1/capture` naming a kind the household does
      not have — deleted since the phone queued the scan offline, or never
      its own — files the document with no kind (`type_key: null`) instead
      of refusing it `422` for good. Everything else is kept as sent; its
      details are kept where the field library has the key, read as that
      field's kind, and any other is left out; and, the kind's default
      gone with it, a document sent with no `visibility` is filed for as
      few people as its filer may choose: Only me when it is theirs (a
      teen's always is), else Adults only. Another household's key is not
      seen, and is filed exactly as a key nobody has. Typed in, with
      somebody there to choose, a kind not on the list is still refused by
      `POST /api/v1/documents`.
    - The activity log says, to everyone who reads it: "Sam added a kind of
      document, “Allotment tenancy”", "Sam changed “Allotment tenancy”",
      "Sam archived …" (a built-in: "stopped offering …", and back:
      "offered … again" / "brought back …"), "Sam deleted …", "Sam added
      “Plot size” to the fields a kind of document can ask for", and, marked
      notable when it lets more people see them, "Sam made new “Will /
      trust / power of attorney” documents visible to everyone in the
      family".
    - Suggestions ("No vehicle registration yet") leave out a built-in the
      household has hidden.
    - `@fdv/shared`: capabilities `types.manage` and
      `types.widen_visibility`; `DocumentTypeInput`,
      `DocumentAttributeInput`, `DocumentTypeImpact`, `widensVisibility`,
      `TYPE_IN_USE`, `EXPIRY_ALWAYS_REQUIRED`, `UNSEEN_DOCUMENTS`,
      `PRIVATE_BY_DEFAULT`. `@fdv/client`: `createDocumentType`,
      `updateDocumentType(token, key, body, etag)`, `archiveDocumentType`,
      `restoreDocumentType`, `deleteDocumentType`, `documentTypeImpact`,
      `createDocumentAttribute`; the fake answers all of them as the vault
      does — the kind as it now is in a stale edit's `detail`, `hidden`
      refused on a new kind, names 80 characters at most, a document's
      `issued`, `physical_location` and `tags` kept and counted by impact,
      and a capture naming a kind it does not have filed with none — and
      contract scenarios hold the two to it.
    - The worker's daily digest holds the reminders it sends until it has
      recorded them, so one deleted meanwhile (a document edited, or a
      kind's reminders made again) no longer rolls the digest back to be
      sent a second time; and one household whose digest fails no longer
      stops the others'.
  - Kinds of document: the editor (5.12). The web's Settings → Kinds of
    document uses the endpoints of 5.11; on the wire, one flag and one
    more count.
    - **New:** `features.custom_types: true` in `GET /api/v1/capabilities`:
      the household keeps kinds of document of its own, each under one of
      the twelve categories, and changes the built-ins. A client that
      groups kinds by category, or files a document into one with no
      details, needs nothing new; a document whose kind requires a field
      it has no value for is Needs info, naming it. Absent from older
      vaults.
    - `GET /api/v1/document-types/{key}/impact`'s `fields` lists, after
      the kind's own, every other field one of the documents it counts
      keeps a value for — one the kind dropped, kept under Other details
      — with `label: null`. So an editor that shows it again as required
      says how many would need it, as Needs info will; a field not listed,
      none of them has. The fake counts the same, and the contract holds
      both to it (the 5.12 review).
    - `@fdv/shared`: `CapabilityFeatures.custom_types`, `leadWords` (the
      reminder sentence's words for a lead time). The fake answers
      `features.custom_types`, and `GET /api/v1/documents/{id}/versions`
      with each version's `uploaded_by_name` — null for a viewer, as the
      vault answers (its `state.role` says who is signed in) — and a
      contract scenario holds the vault and the fake to both.
  - Lists of documents (5.14, `features.lists`). A list is a name, a few
    words, who it is for, and the documents on it in the order they were
    put there. It never widens who may see a document.
    - **New:** `GET /api/v1/lists` → `{ items: [ListView] }`, by name.
      `ListView` is `{ id, name, description, audience, owner_member_id,
mine, item_count, created_at, updated_at, etag }`. `item_count` is how
      many of its documents the caller can see, out of the Trash: never how
      many they cannot, and nothing else says so either.
    - **New:** `POST /api/v1/lists` `{ name, audience, description? }` →
      `201` with the list (`ListDetail`: the view, the first page of its
      `items`, `next_cursor` and `has_more`) and its `ETag`. `audience` is
      `everyone` (owners, adults and teens), `teens` (the same, for now),
      `adults` (owners and adults) or `only_me` (its maker alone). The
      name is tidied, 1–80 characters (`422
validation_failed`, `detail: "name"`); what it is for, 1000 at most;
      with no audience, `422` (`detail: "audience"`). Owners, adults and
      teens (`list.manage`): a viewer is `403 forbidden`, "Viewers can open
      and download documents, but not make lists of them." A list is for an
      audience its maker is in: a teen's for the adults is `403`, "Only an
      adult can make a list for the adults."
    - **New:** `GET /api/v1/lists/{id}` → `ListDetail`, with `ETag`.
      `items` is `[{ document, added_at, hint }]`: the documents on it the
      caller can see, out of the Trash, in the order they were put there,
      each as the document list gives it (an Only me one's notes and details
      sealed). `hint` is for the list's maker only — "Teens in this list’s
      audience can’t see this one.", "Only you can see this one. It is
      private." — and null for everybody else.
    - `items` come a page at a time, as `GET /api/v1/documents` gives
      documents: `?limit` (1–200; 50 unasked) and `?cursor`, the last
      page's `next_cursor`, which is null, with `has_more: false`, on the
      last page. `item_count` is all of them the caller can see, on every
      page. A cursor names the last document the caller was given and
      nothing else; one naming anything else — a document taken off the
      list since, or out of the caller's sight — is `422
validation_failed`, "That page cursor is not valid.", whatever it
      names: start again from the first page.
    - **New:** `PATCH /api/v1/lists/{id}` `{ name?, description?,
audience? }`, made to the list as the caller saw it: a stale
      `If-Match` is `409 conflict`, with the list as it now is in `detail`.
      `DELETE /api/v1/lists/{id}` → `204`: gone for everybody; its
      documents are untouched. A change answers with the list as `GET`
      gives its first page, read once the change is made.
    - **New:** `POST /api/v1/lists/{id}/items` `{ document_ids }` (1–200) →
      the list: put on at the end, in the order given, each once; one
      already on it stays where it is. Each must be one the caller can see,
      out of the Trash: if any is not, none is put on, and the answer is
      `404 not_found`, "That document is not in the vault.", as for one that
      does not exist. `DELETE /api/v1/lists/{id}/items/{documentId}` →
      `204`; one not on it is `404`.
    - **New:** `GET /api/v1/documents/{id}/lists` → `{ items: [ListView] }`:
      the lists it is on, of those the caller may see. One in the Trash is on
      none until it is brought back; one the caller cannot see is `404`.
    - Only a list's maker changes it: anybody else in its audience is
      `403 forbidden`, "Only the person who made this list can change it.";
      anybody outside it, `404`, exactly as for a list that does not exist. A
      viewer sees no list at all, not even one for everyone, until a later
      release lets one be granted to them: `GET /api/v1/lists` answers
      `{ items: [] }`.
    - A list's maker keeps it, whatever their role now. Made a teen or a
      viewer, they still see it (`mine: true`, in `GET /api/v1/lists`, by
      id and among a document's lists), with the documents on it their
      role now may see, counted so, and they may `DELETE` it, a viewer
      too; its lines in the activity log are theirs as well (a viewer reads
      no log). Once they are outside its audience they may no longer
      change it: `PATCH` and its items are `403 forbidden`, "This list is
      for people you are no longer one of. You can still delete it, but not
      change it." (a viewer is told what a viewer is told of any change).
    - When nobody may change a list any more — its maker is outside its
      audience now, or has no sign-in in the household — an owner who can
      see it may `DELETE` it: `204`, and "Owner deleted the list “…”" in
      the log, as for its maker. They never change it (`403`, "Only the
      person who made this list can change it.") and are given no more of
      it than they see anyway; anybody else is `403` as before. An Only me
      list whose maker has no sign-in stays invisible to everybody, an
      owner too: it is kept as it is, and is its maker's again with their
      sign-in.
    - A document taken to the Trash, or made somebody else's Only me, is
      gone from every list at once for whoever can no longer see it; brought
      back, it is where it was. A list's `updated_at` and ETag move with its
      name, words and audience, never with what is on it.
    - The activity log: "Sam made the list “Holiday”", "Sam renamed a list,
      now “…”", "Sam changed the list “…”" (its words or audience) and "Sam
      deleted the list “…”", to the list's audience as it is now; "Sam added
      “Passport” to the list “Holiday”" and "Sam took “…” off the list “…”",
      one line per document, to whoever may see both the document and the
      list. The log keeps a list's id, never its name.
    - `features.lists: true` in `GET /api/v1/capabilities`. Absent from
      older vaults.
    - A copy of everything (`POST /api/v1/exports`) is unchanged: it holds
      documents, not lists.
    - `@fdv/shared`: capability `list.manage`; `LIST_AUDIENCES`,
      `canSeeList` (a list's maker always), `inListAudience`,
      `listItemHint`, `LIST_HINT_TEENS`, `LIST_HINT_PRIVATE`,
      `LIST_HINT_SOME`, `LIST_NAME_MAX`, `LIST_DESCRIPTION_MAX`,
      `LIST_ITEMS_PAGE`, `LIST_ITEMS_PAGE_MAX`, `ListView`, `ListDetail`
      (with `next_cursor` and `has_more`), `ListItemView`, `ListInput`,
      `CapabilityFeatures.lists`. `@fdv/client`: `lists`, `createList`,
      `getList(token, id, { limit?, cursor? })`,
      `updateList(token, id, body, etag)`, `deleteList`, `addToList`,
      `removeFromList`, `documentLists`. The fake keeps lists and what is
      on them as the vault does, for each role (`state.lists`), pages them,
      and lets a maker, and an owner, delete as the vault does; a contract
      scenario holds the vault and the fake to it.
  - Links whose secrets stay out of URLs (5.16). A new link is
    `{origin}/s#{link_token}`: the token is in the fragment, which no
    server is sent, and the page takes it out of the address bar and
    that tab's history. The browser's own history of visited pages may
    still hold the link, which no page can change; a PIN is the lock for
    anything sensitive. The page previews, opens nothing until the person
    presses Open, and sends the token and the PIN in POST bodies. Open
    gives a session cookie, inside which the document is fetched. The
    cookie is `Secure`, so Open needs a secure page: over plain http
    anywhere but localhost the page turns Open off, and nothing is
    counted.
    - **New:** `POST /api/v1/shared/preview` `{ token }` →
      `ShareLinkPreview` `{ household_name, shared_by, protection,
expires_at, document_title }`. `protection` is what Open asks for:
      `["pin"]`, or `[]`. `document_title` is null while a protection is
      on. Nothing is counted and nothing is written to the activity log.
      Unauthenticated; 20 a minute per address.
    - **New:** `POST /api/v1/shared/unlock` `{ token, secret? }` →
      `SharedSession` `{ household_name, shared_by, expires_at,
session_expires_at, items: [{ id, title, type_label, filename,
content_type, byte_size }] }`, with `Set-Cookie: fdv_share=…;
Path=/api/v1/shared; HttpOnly; Secure; SameSite=Strict; Max-Age=…`.
      The cookie is 32 random bytes the vault keeps only as a SHA-256. The
      session lasts 30 minutes from its last use and ends at the earlier
      of 4 hours and the link's `expires_at` (`session_expires_at`). This
      is the call that counts an open and writes `share.opened`. A wrong
      PIN is `401 pin_wrong`; each uses one of the link's ten tries,
      reserved before the PIN is checked, so tries made at once never get
      past ten, and a right PIN gives its try back. The tenth locks the
      link: `share.locked` is written once, its sessions end, and the
      sharer is sent an alert (no title, no recipient). Every dead end —
      unknown, expired, revoked, paused, locked, the sharer no longer able
      to see the document, the document in the Trash — is `404
link_not_valid`, as before. 20 a minute per address.
    - **New:** `GET /api/v1/shared/items` (the cookie) → `SharedSession`,
      and `GET /api/v1/shared/items/{document_id}/content` → the file
      (`share.downloaded`; not a second open). Each request checks the
      session (`401 share_session_ended` once it is over, idle, or never
      was) and the link again, as Open did (`404 link_not_valid`, and the
      session is ended). A document the link was not made for is `404
not_found`, as one that does not exist. 120 a minute per address.
    - Every answer under `/api/v1/shared/` carries `Referrer-Policy:
no-referrer`, `X-Content-Type-Options: nosniff`, `X-Robots-Tag:
noindex, nofollow` and `Content-Security-Policy: default-src 'none';
frame-ancestors 'none'; sandbox`.
    - **New, additive:** `CreatedShare.link_url` — the link to send, on the
      vault's public-only site when the operator set `FDV_PUBLIC_URL`
      (`https://share.example.com/s#…`), else null: put the app's own
      origin before `/s#{link_token}`. `FDV_PUBLIC_URL` must be an
      `https://` address alone — no path, query, fragment or user name
      (`http://` only for localhost) — and is kept as its origin.
      `Share` gains `flow` (`legacy` or
      `v2`), `paused_at` and `paused_reason`, and `state` gains `paused`.
      All absent from older vaults.
    - **Changed:** the legacy routes — `GET /api/v1/shared/{token}`,
      `POST /api/v1/shared/{token}/open` and
      `GET /api/v1/shared/{token}/content` — answer only the links made
      before 0.5.14 (`flow: "legacy"`): a new link's token is `404
link_not_valid` on each, whatever its options, and a legacy link's is
      the same on the new routes. No new legacy link is made, so the last
      lapses within 90 days. The three are listed in `deprecations`
      (`removed_in: "0.9.0"`). Their PIN tries are reserved the same way.
    - **Changed:** a restore pauses every live link (`state: "paused"`,
      `paused_reason: "restored"`), since one revoked after the backup was
      made would otherwise work again, and ends every link session. A
      paused link is `404 link_not_valid` on every route until it is
      turned back on.
    - **New:** `GET /api/v1/after-restore` → `{ links: [Share] }`: the
      paused links the caller may decide about — an owner, every one to a
      document they can see, to turn back on or take back; anybody else
      with `document.share`, the links they made, only to take back.
      `POST /api/v1/shares/{id}/resume` → the `Share`, active again
      (`share.resumed`); it asks what making the link asks (step-up for an
      Essential or Only me document). Only an owner (`restore.review`)
      may: for anybody else it is `403 forbidden`, whoever made the link
      and whatever its document, since the backup brought back whatever
      an owner took back since. So a link to a non-owner's own Only me
      document, which no owner can see, stays paused: its maker takes it
      back and makes a new one. For an owner, a link that is not paused
      is `404`. Taking a paused link back (`DELETE /api/v1/shares/{id}`)
      is unchanged. 5.21 and 5.28 add upload requests and sign-ins to
      `after-restore`.
    - An outsider's address is kept cut to its /24 (IPv4) or /48 (IPv6),
      in the activity log's share lines and in the session.
    - The activity log says "A link to “Lease” stopped working: its PIN was
      typed wrong ten times" and "Sam turned a link to “Lease” back on after
      a restore".
    - `@fdv/shared`: capability `restore.review` (owners); `ShareProtection`,
      `ShareLinkPreview`, `SharedItem`, `SharedSession`; `Share.flow`,
      `paused_at`, `paused_reason`; `CreatedShare.link_url`.
      `@fdv/client`: `previewLink`, `unlockLink(token, secret?)`,
      `linkItems`, `linkItemContentUrl`, `afterRestore`, `resumeShare`. A
      pasted `/s#…` link gives the phone its vault's origin, the fragment
      dropped, as other pasted links do.
  - Reminders from any date: the server (5.16a). A kind reminds from one
    date it shows: Expires (Review by on the Will), or one of its own
    `date` fields — a bill's Due date, a car's MOT. Issued and years are
    never offered. Nothing repeats: a bill's next due date is a new date.
    Built-ins keep reminding from Expires, and a document's status is
    still about Expires only.
    - **Added:** `features.reminder_dates` in the capability document. It
      is present and `false` in 0.5.15, and turned on with the web's editor
      (5.16b). A client offers what follows only when it is `true`.
    - **Added:** `due_date` ("Due date", a `date`) in every household's
      library (`GET /api/v1/document-attributes`, `builtin: true`). A
      household's own field of that name keeps its key and its data.
    - **Added:** `DocumentTypeView.remind_from` — `'expires'`, a date
      field's key, or `null` for no reminders — and `remind_leads`, that
      date's lead times (while nothing reminds, the times Expires kept).
      `DocumentTypeInput` takes both, on `POST` and `PATCH
/document-types`. `remind_from` must be a date the kind shows: a
      `date` field it asks for, or `'expires'` while Expires is shown. With
      no `remind_leads`, a date chosen starts with its default: 7 days for
      `due_date`, 30 for any other, and Expires takes back the times it
      kept while switched off. A kind's ETag moves with `remind_from` and
      `remind_leads` only while a date field reminds, so every existing
      kind kept its ETag at the upgrade.
    - **Added:** `DocumentTypeImpact.reminders_by_source` — the reminders
      not dealt with yet, on documents the caller can see, by the date each
      is about: `{ "expires": 3, "due_date": 2 }`. `reminders` is their
      total, as before.
    - **Added:** `ReminderView.source` (`'expires'`, a field's key, or null
      for a manual reminder) and `about`, the date it is about in the
      kind's words and how far off it is: "Due date: 10 Oct, in 7 days".
      `label` is unchanged.
    - **Changed:** `reminder_leads` is Expires's alone: `[]` while a date
      field reminds, so an older phone never says "before it expires" of a
      bill's due date, and its offline status agrees with the vault's. It
      is `[]` too while nothing reminds and Expires is shown, as after
      `remind_from: null` (it always was after `reminder_leads: []`).
    - **Changed:** `reminder_leads` in a body sets the lead times of the
      date the kind reminds from, whichever it is; `[]` is still "no
      reminders". Left out with `remind_from`, the rule every vault has
      kept: a kind that reminds nobody starts reminding from Expires when
      Expires is switched on, when it is made showing Expires, or when lead
      times are sent while it shows Expires — the times sent, else those
      kept, else `[30]`. A kind reminding from another date keeps it.
    - **Changed:** new `422 validation_failed` refusals, each with its
      sentence: a `remind_from` the kind does not ask for (`detail:
"remind_from"`); reminders on with no lead times, or lead times with
      `remind_from: null` (`detail: "remind_leads"`); `remind_leads` and
      `reminder_leads` together; the reminding field made optional
      (`detail`: its key) — the reminding field is kept `required: true`,
      which is how an older phone asks for it; and `POST
/document-attributes` with a `label` the library has already, a
      built-in's included, in any case (`detail: "label"`), which only the
      web checked before.
    - **Changed:** hiding the date reminders come from — Expires switched
      off, or the field taken off the kind — switches them off, audited
      with `remind_from` in the line's `fields`. Expires keeps its lead
      times for when it is switched on again; a field's are cleared.
    - **Changed:** a document's reminders are made again when an edit sets
      or takes away the detail its kind reminds from, as for `expires` and
      `type_key`; any other detail leaves them as they are.
    - **Changed:** a due date (any date field) that has already passed
      makes no reminders when a document is filed or edited, and takes
      none away: an edit after the due day never deletes a reminder nobody
      has dealt with. Taking the date away takes its reminders, as for
      Expires. An expiry that has passed still makes one.
    - **Changed:** of the reminders whose day has already passed when a
      document is filed or edited, only the one nearest the date is made
      `due`, and none if a nearer one is held: a passport filed with two
      months left is one line, not two. This is so for Expires too.
    - **Changed:** snoozing a derived reminder `until: "expiry"` waits for
      the date it is about (its expiry, or its due date). A snooze of a
      reminder about a date field never goes past that date while it is
      ahead: a later day is cut back to it, so an older phone's "A month"
      on a bill due in 9 days waits 9 days.
    - **Changed:** in the digest (email, web push), a derived reminder
      "has lapsed" only once the date it is about has passed, not when the
      reminder itself is late; its line says `about` where there is one.
      An Only me item's email says neither its title nor its date: "One of
      your private documents — Due today".
    - **Changed:** an Only me document's reminding date is readable to the
      vault, as its expiry date always was: its owner's own writes, and the
      vault's `types.regenerate` job, open that one sealed date (never in
      the Trash, never logged or kept) to make its reminders. Everything
      else in its details stays sealed. Its only plain trace is the
      reminder rows, as an Only me expiry date's already is.
    - `@fdv/shared`: `remind_from`, `remind_leads`, `reminders_by_source`,
      `source`, `about`, `reminder_dates`; `reminderOf`, `reminderChoices`,
      `reminderWord`, `defaultLeads`, `nextReminder` (the rules above, which
      the fake keeps too), `leadTimes`, `DUE_DATE`, the sentences
      (`REMIND_FROM_NOT_ASKED`, `REMIND_NEEDS_LEADS`, `REMIND_OFF_NO_LEADS`,
      `REMINDING_DATE_REQUIRED`, `ONE_SET_OF_LEADS`, `libraryHasName`);
      `dateReminderSentence`, `REMIND_ONCE` (`reminderSentence` is
      unchanged, word for word); `reminderAbout`, `aboutDate`, `lapsed`.
  - Reminders from any date: the web (5.16b). **Changed:**
    `features.reminder_dates` is `true` from 0.5.16, with the web's editor
    for them; nothing else on the wire changes. `@fdv/shared`'s `Profile`
    has `timezone`, which `GET /api/v1/profile` already answers to every
    role: the web's snooze buttons count days on the household's calendar,
    as the vault does.
  - Invitation and reset links the same way (5.17). A new link is
    `{origin}/join#{link_token}` or `{origin}/reset#{token}`: the token is
    in the fragment, which no server is sent — not the vault, not a proxy
    on the way — and the page reads it, takes it out of the address bar
    and that tab's history, and posts it in a body. The browser's own
    history of visited pages may still hold the link, which no page can
    change; what protects it there is that it works once and expires — an
    hour for a reset, the invitation's own days for an invitation, which
    also needs its code. The reset email and `cli.mjs reset-password` give
    `/reset#…`; the web's invitation hand-over, and its Copy, `/join#…`.
    A link made before 0.5.17 (`/reset/{token}`, `/join/{token}`) still
    opens the page, which takes the token out of the address the same way
    and posts it in the same bodies.
    - **Added:** `POST /api/v1/password-resets/lookup` `{ token }` →
      `ResetPreview`, as `GET /api/v1/password-resets/{token}` answers; and
      `POST /api/v1/password-resets/complete` `{ token, password }` →
      `200 { email }`, as `POST /api/v1/password-resets/{token}` does — no
      session, every session ended, the link spent. The same refusals:
      `404 reset_not_valid` for every dead link, `422 validation_failed`
      for a token under 16 characters, a missing one, or (for `lookup`) a
      field beside it. Unauthenticated; 10 a minute per address, each, as
      the path forms.
    - **Added:** `POST /api/v1/invitations/lookup` `{ token }` →
      `InvitationPreview`, as `GET /api/v1/invitations/{token}` answers;
      and `POST /api/v1/invitations/accept` `{ token, code, password,
email? }` → `201` with tokens, as
      `POST /api/v1/invitations/{token}/accept` does, a wrong code using
      one of the same five tries. The same refusals: `404
invitation_not_valid`, `401 invitation_code_wrong`, `422
validation_failed`. Unauthenticated; 10 a minute per address, each.
    - **Changed:** an invitation's code tries are reserved before the code
      is checked, as a share link's PIN tries are (5.16): tries made at
      once, by either way in, never get past five — the rest are `404
invitation_not_valid` — where each used to read the count and all were
      tried. A right code uses no try, as before, even when it is then
      refused for something else (`409 email_taken`).
    - The request log names the four routes, and keeps no token, code or
      password from them, as for every other route; a body that is not
      JSON is `400 bad_request`, and its line keeps nothing of it either.
    - **Deprecated:** the path forms — `GET /api/v1/password-resets/{token}`,
      `POST /api/v1/password-resets/{token}`,
      `GET /api/v1/invitations/{token}` and
      `POST /api/v1/invitations/{token}/accept` — listed in `deprecations`
      (`removed_in: "0.9.0"`). They keep working, for any link, until then:
      a page loaded before an upgrade asks them, and the links made before
      0.5.17 last an hour, or the invitation's days.
    - `@fdv/client`: `lookupReset`, `completeReset(token, password)`,
      `lookupInvitation`, `acceptInvitationLink(token, body)`, which a vault
      older than 0.5.17 refuses (`404`; `422` for the reset ones, whose
      names it reads as a path form's token); `resetPreview`,
      `resetPassword`, `invitationPreview` and `acceptInvitation` are the
      path forms, kept for those vaults. A pasted `/join#…` or `/reset#…` link gives the
      phone its vault's origin, the fragment dropped, as every other pasted
      link does; an older phone does the same.
  - Lists are called collections (5.17b). **Changed (breaking,
    deliberately):** lists of documents are collections now, on the wire as
    on the screens. The owner chose the word (A70): "list" reads as a list
    of names, or a to-do list, and a document can be in several
    collections. The routes, the feature flag, the capability and the wire
    names change with **no aliases**. This is the one deliberate exception
    to rule 2's window of four minor releases, for the owner's reason:
    nobody but the owner uses the vault yet, and no released phone reads
    lists (the phone gains them later, as collections). The earlier entries
    about lists stay as they are, since they say what shipped then.
    Everything else is as it was: the same shapes, answers and refusals,
    with each sentence saying "collection".
    - `GET`/`POST /api/v1/lists` → `/api/v1/collections`;
      `GET`/`PATCH`/`DELETE /api/v1/lists/{id}` → `/api/v1/collections/{id}`;
      `POST /api/v1/lists/{id}/items` and
      `DELETE /api/v1/lists/{id}/items/{documentId}` →
      `/api/v1/collections/{id}/items…`; and
      `GET /api/v1/documents/{id}/lists` →
      `GET /api/v1/documents/{id}/collections`. The old paths are gone:
      `404 not_found`, as for any path that does not exist.
    - `features.lists` → `features.collections` in
      `GET /api/v1/capabilities`. Absent from older vaults, which say
      `features.lists`.
    - The capability `list.manage` → `collection.manage`. Its refusal is
      "Viewers can open and download documents, but not make collections
      of them.", and every other refusal says "collection" too: "That
      collection does not exist.", "Only the person who made this
      collection can change it.", "This collection is for people you are no
      longer one of. You can still delete it, but not change it.", "That
      document is not in this collection.", "Only an adult can make a
      collection for the adults." and the rest.
    - The activity log writes `collection.created`, `collection.renamed`,
      `collection.updated`, `collection.deleted`, `collection.item_added`
      and `collection.item_removed`, with `object_type: "collection"` (a
      document's line keeps `detail.collection_id`). Its sentences say
      "collection": "Sam made the collection “Holiday”", "Sam added
      “Passport” to the collection “Holiday”", "Sam took “Passport” out of
      the collection “Holiday”". Lines already written about a list are
      never rewritten, since the log is hash-chained and still verifies;
      with no rule left for `list.*`, they are shown to nobody.
    - A collection's `ETag` is seeded with its new name, so one read before
      the upgrade is stale once: a change made with it is `409 conflict`,
      with the collection as it now is in `detail`.
    - `@fdv/shared`: `CollectionView`, `CollectionItemView`,
      `CollectionDetail`, `CollectionInput`, `CollectionAudience`,
      `COLLECTION_AUDIENCES`, `COLLECTION_NAME_MAX`,
      `COLLECTION_DESCRIPTION_MAX`, `COLLECTION_ITEMS_PAGE`,
      `COLLECTION_ITEMS_PAGE_MAX`, `canSeeCollection`,
      `inCollectionAudience`, `collectionItemHint`,
      `COLLECTION_HINT_TEENS`, `COLLECTION_HINT_PRIVATE`,
      `COLLECTION_HINT_SOME` and `CapabilityFeatures.collections`.
      `@fdv/client`: `collections`, `createCollection`, `getCollection`,
      `updateCollection`, `deleteCollection`, `addToCollection`,
      `removeFromCollection` and `documentCollections`; the fake keeps
      `state.collections`. The old names are gone, with no deprecated
      aliases.
    - The database: 0039 renames `doc_list`, `doc_list_item` and `list_id`
      to `doc_collection`, `doc_collection_item` and `collection_id`, with
      their rules, trigger, functions, keys and indexes, in place. Every row
      keeps its id and every item its place, and a backup made before 0039
      restores and is brought up to date.
  - A person's profile, and their photo (5.17c). The family sees
    everyone's photo; a viewer sees only their own, and initials for
    everybody else (A65). Owners set anyone's; adults their own and those
    of people without a sign-in; teens their own; viewers none; anybody may
    remove a photo of themselves (A66).
    - **Added:** `features.member_photos` in the capability document, `true`.
    - **Added:** `Member.photo` — `{ id }` once a photo is ready, else null;
      null for everybody but themselves to a viewer. `Member.photo_status` —
      `'processing'` while one is being made, `'failed'` when the vault
      could not use it, else null; told only to whoever may change their
      photo. `Member.can_change_photo`. All absent from older vaults.
    - **Added:** `PUT /api/v1/members/{id}/photo`, multipart: an optional
      `crop` field (JSON `{ x, y, w, h }`, fractions of the upright picture,
      each 0–1, inside it, at least 0.05 a side; none for the middle; up to
      0.001 over an edge, as rounding leaves it, is taken as the edge), then
      the picture as `file`, and nothing else. `202` with the person
      (`photo_status: "processing"`); the worker makes a 512-pixel square
      JPEG, from a picture of up to 16,000 pixels a side: a JPEG of up to 128
      megapixels, a HEIC, WebP or PNG of up to about 50 (an iPhone's "HEIF
      Max" is 48), turned upright by its EXIF orientation (a WebP's too), and
      GET /members says `photo` when it is ready. Refused, in this
      order: a person the caller cannot see, `404`; `403 forbidden` (a
      viewer, in the matrix's words; anybody else not allowed, "Only an
      owner or the person themselves can change this photo. For someone
      without a sign-in, any adult can."); a crop that is not one, `422
validation_failed` (`detail: "crop"`); a crop after the file, a
      second file or any other part, `422` "Send the crop first, then the
      photo."; anything but JPEG, PNG, WebP or HEIC/HEIF by its bytes,
      whatever it is called or declared, `415 unsupported_type`; over 20 MB
      (or the vault's `max_upload_bytes`, if smaller), `413 too_large`.
      Nothing of a refused photo is kept. No step-up and no idempotency
      key: the newest photo sent wins, and one still being made is dropped.
    - **Added:** `DELETE /api/v1/members/{id}/photo` → `204`, also when
      there was none; by whoever may change it, or the person themselves.
    - **Added:** `GET /api/v1/members/{id}/photo/{photo_id}` → the JPEG,
      `cache-control: private, no-store`, `x-content-type-options:
nosniff`, with a sign-in. Not allowed, no photo, an old id, anything
      else: `404 no_photo`, the same every time.
    - The three take the ids in any case, as every uuid in the API is
      taken: a photo is filed, sealed and answered by the person's own id,
      so the `202` is the person as `GET /members` gives them, and a photo
      opens however its address is spelled.
    - **Changed:** `Member.relationship` follows the family's details, as
      `date_of_birth` has since 0.5.3: a viewer gets null, except their own.
    - **Changed:** a teen's own document of a kind that is Adults only by
      default — a social security card, a medical record — is their Only me
      (`visibility: "private"`), where it was for Everyone, viewers
      included (the owner's decision). This is only the default: what a
      document made or captured is when it says nothing about who sees it,
      and where the web's card starts; a teen who sends `visibility` as
      `household` gets Everyone, as before. A teen's documents are always
      their own, so it is always theirs. Nobody else can open it, and only
      they can change who sees it afterwards (next).
      `effectiveVisibility` in `@fdv/shared` says the same; a phone that
      sends the visibility its own copy preselected keeps sending Everyone
      until it is updated.
    - **Changed:** a teen can change who sees their own documents that they
      filed, between Only me and Everyone (A72).
      `POST /api/v1/documents/{id}/visibility`, and
      `PATCH /api/v1/documents/{id}` with `visibility`, take `private` or
      `household` from a teen, for a document whose `owner_member_id` is
      theirs and that they filed, and answer as they do anybody: out of
      Only me asks what opening it asks (`step_up_required`,
      `open_private_document`), and the activity log says it as any change
      of who can see a document. Adults only is refused, `403 forbidden`:
      "Adults only would hide it from you too. You can make the documents
      you filed Only me or Everyone." Anybody else's document, and one an
      owner or adult filed for them (which, made Only me, the family would
      lose with no trace), is refused as before, `403` "Only an adult can
      change who is able to see a document."; one they cannot see is
      `404`, as it is for everybody (it was a `403` before the vault
      looked). Owners, adults and viewers are unchanged; so is the role
      matrix, whose `document.visibility` is still an owner's and an
      adult's.
    - **Added:** `DocumentView.filed_by_me`: whether the one asking filed
      the document, so a screen offers a teen the change only where it is
      theirs to make. Only ever about the caller, never who else did.
      Absent from older vaults (read it as false).
    - `@fdv/shared`: `visibilityRefusal`, `visibilityChoices` (both take
      `{ role, mine, filedByMe }`), `VisibilityAsker`,
      `mayChangeVisibilityAtAll`, `PRIVATE_OWNER_ONLY`,
      `TEEN_NOT_ADULTS_ONLY`.
    - The activity log says "Mansoor added a photo of Aisha", "Sara changed
      their photo", "Mansoor removed Aisha’s photo" (owners, adults, teens).
    - Nothing of a photo is in the capability document, an invitation's
      page, a link's preview, an email, a push or the digest.
    - `@fdv/shared`: capability `member.photo`, `canChangePerson`,
      `canChangePhoto`, `canRemovePhoto`, `PHOTO_REFUSAL`; `initialsFor`
      and `shortName` (people.ts); `PHOTO_MAX_BYTES`, `PHOTO_EDGE`,
      `PHOTO_TYPES`, `PhotoCrop`; `ActivityEvent.actor_member_id`.
      `@fdv/client`: `setMemberPhoto` (the crop sent first),
      `removeMemberPhoto`, `memberPhoto`, `memberPhotoUrl`, `photoUpload`;
      the fake makes a photo by the next GET /members.
    - `initialsFor` keeps going until two people's letters differ: after
      the first letter, the second, and the last name's, the letter where
      their first names part ("Sr" and "Sm" for Sara and Sam Khan), then a
      middle name's ("MA" and "MU"); letters are whole graphemes, never
      two people's in different cases, and shared only by the same name.
      `graphemesOf` splits a word as a reader sees its letters.
  - An id that is not one, for every route (5.17c review). **Fixed:** a
    path given something that is not a uuid where one belongs —
    `GET /api/v1/documents/abc`, a `PATCH` of it, `POST .../visibility` —
    reached the database and could answer `500 internal_error`. It is now
    `404 not_found`, "Nothing in the vault has that id.", as for any id
    that names nothing. A valid id is answered as before.
  - The activity log's chain, for every route (5.17c review). **Fixed:** an
    id sent in capitals — a `DELETE` of `/api/v1/auth/sessions/{ID}`, a
    `PATCH` of `/documents/{ID}`, any route — was hashed as sent, while the
    table kept it in lower case, so the row never verified and the chain
    read as tampered with from then on. Every row is now hashed as the
    table keeps it (ids as the database's `uuid` gives them back, the
    detail as `jsonb` does). Rows already written are unchanged, and so is
    the rule that checks them; a chain broken this way before stays broken
    at that row.
  - Until a date and time, view or download, so many opens (5.18,
    `features.share_options`). A new link can end at a time, be for viewing
    only, and be opened so many times. One use is one Open that worked:
    reloading the page it opened, turning its pages and downloading again
    inside that session are free.
    - **Added:** `features.share_options` in the capability document,
      `true` from this release and absent before it. Send what follows
      only when it is `true`.
    - **Added:** `POST /api/v1/documents/{id}/share` takes `expires_at` (ISO
      8601 with an offset; at least 5 minutes ahead and at most
      `FDV_SHARE_MAX_DAYS` days, 90 unless the operator shortens it),
      `permission` (`view` or `download`, the default), `max_opens` and
      `max_downloads` (1 to 1000, or null for no limit). Refusals:
      `422 expiry_out_of_range` ("Choose a time at least 5 minutes from
      now.", "A link can last 90 days at most."); `422 view_not_possible`
      for a file the vault cannot draw (Word, Excel: "Word and Excel files
      can only be shared to download…"); `422 validation_failed` for both
      `expires_at` and `expires_in_days`, or `max_downloads` on a link to
      view. **Kept:** `expires_in_days` (1 to 90) for older clients; with
      neither, a week, as before. Neither of those is refused for being
      past `FDV_SHARE_MAX_DAYS`, which an older client cannot know: they
      are cut to it, and the answer's `expires_at` says when the link ends.
    - **Added:** `limits.share_max_days` in the capability document: the
      longest a link may last (`FDV_SHARE_MAX_DAYS`). A client offers only
      ends within it. Absent from older vaults, which take 90.
    - **Added:** `Share` gains `permission`, `max_opens`, `max_downloads`,
      `downloads_used` and `pages` (`{ state: 'drawing' | 'ready' |
'failed', shown, total }` for a link to view, else null), and `state`
      gains `used_up`: opened as often as it allows (a page opened with it
      lasts to its own end). Its `summary` reads "Shared with the letting
      agent, opened 2 of 5 times; 3 downloads. Stops working on 2 October
      at 17:00.", the time on the household's clock.
    - **Added:** `ShareLinkPreview` gains `permission` and `opens_left`
      (null for no limit); `SharedSession` gains `permission` and
      `downloads_left`; `SharedItem` gains `pages` and `downloaded` (this
      session has had the file, and may again, free, once the link's
      downloads are used up). All absent from older vaults, where every
      link downloads and has no limits.
    - A view-only link's pages still to be drawn are asked of the worker
      whenever the link is looked at — the preview, Open, `GET
/shared/items`, a page, and the family's `GET /shares` — once for each
      link and version however often it is asked, so a newer version, a
      lost job or a worker that started after the API never leaves a link
      "being drawn" for ever. Pages the worker could not draw, on its last
      try, are `pages.state: "failed"` for that version for an hour; after
      that, somebody looking at the link asks for them again (a newer
      version, or an owner turning the link back on, does so at once). A
      version whose own previews failed, or a kind of file the vault cannot
      draw, is `failed` for good.
    - An `expires_at` up to 5 minutes past the longest is taken, for a
      client whose clock is ahead.
    - **Added:** `GET /api/v1/shared/items/{document_id}/pages/{n}` (the
      cookie) → a JPEG: page `n` of a view-only link's document, drawn by
      the worker from the vault's page previews with the link's
      recipient label and the day it was made written across the whole
      page in a slanted grid, and once more below it, in any script. The
      first 30 pages; past them `404 no_preview` ("Pages after 30 were not
      shared."); not drawn yet `404 preview_pending` (retriable,
      `Retry-After: 3`), and the worker is asked to draw them. On a link
      to download, `404 no_preview`. 120 a minute per address, as the
      session's other routes.
    - **Changed:** a view-only link never gives the file: `GET
/api/v1/shared/items/{id}/content` is `403 view_only`, and the legacy
      routes answer only legacy links, which are always to download (the
      database holds every 5.18 option to `flow = 'v2'`).
    - **Changed:** Open (`POST /api/v1/shared/unlock`) counts within
      `max_opens` in one guarded statement, however many press it at once;
      past it, Open and the preview answer `410 link_used_up` ("This link
      has been opened as many times as it allows…"), and no PIN is tried.
      A download is counted against `max_downloads` once per document per
      session; past it, the file is `403 downloads_used_up`.
    - **Changed:** on the new routes, `share.downloaded` is written once
      per document per session, not on every fetch; **new** `share.viewed`, once per
      document per session, the first time a view-only link's pages are
      fetched. `share.created`'s detail gains `permission`, `max_opens`
      and `max_downloads`. The activity log says "Sam made a view-only link
      to “Lease” for the GP" and "Shared link (the GP) looked at the pages
      of “Lease”".
    - **Added:** `FDV_SHARE_MAX_DAYS` (1 to 90, default 90): the longest a
      link may last.
    - The worker: `share.pages` draws a view-only link's pages. It is queued
      when the link is made, when an owner turns it back on after a
      restore, and whenever a live link's pages are still to be drawn and
      somebody looks at it (the preview, Open, `GET /shared/items`, a page,
      `GET /shares`), once for each link and version. The last try failing
      is recorded on the link, and somebody looking at the link an hour or
      more later asks for its pages again. A drawing that fails part-way
      removes what it wrote (even with the database out of reach) and no
      page names; one whose link ended meanwhile keeps nothing.
      `share.pages.prune` removes a link's pages when it is taken back, and
      nightly for links that have ended or been used up and a version a
      newer one replaced.
    - `@fdv/shared`: `SharePermission`, `SharePages`, `ShareInput`,
      `SHARE_MIN_MINUTES`, `SHARE_MAX_DAYS`, `SHARE_LIMIT_MAX`,
      `SHARE_END_GRACE_MINUTES`, `canShareToView`, `sharePagesNote`,
      `pagesNotSharedNote`, `shareUses`, `zonedParts`, `zonedTime`,
      `shareQuickPicks(timezone, now, maxDays)` (only the picks within the
      vault's longest), `latestShareEnd`, `defaultShareEnd` (a week, or an
      hour safely inside a shorter longest), `shareEndWords`,
      `shareEndProblem` (with `maxDays` and `graceMinutes`);
      `CapabilityFeatures.share_options`, `CapabilityLimits.share_max_days`,
      `SharedItem.downloaded`.
      `@fdv/client`: `share` takes a `ShareInput`; `linkItemPageUrl`. The
      fake says `share_options: true`.
    - A multi-page TIFF (a document scanner's) is a page a frame: its
      `page_count` counts them (from the frames' headers, up to 1000), and
      its previews, and so a view-only link, draw up to 30.
    - The database: 0041 adds `share_link.permission`, `max_opens`,
      `max_downloads`, `downloads_used`, `pages_failed_version` and
      `pages_failed_at`, each 5.18 option checked to a
      v2 link (`flow = 'v2' or …`), the counts held within their limits,
      and a link's own writes to the counts alone; `share_session_use`
      (what each session has had) and `share_page` (a view-only link's
      pages), each with a rule for every kind of caller.
  - Share a collection (5.19, `features.collection_shares`). A collection
    can be shared outside the family by a link, as its sharer ticked it:
    exactly those documents, each checked again on every request. One the
    sharer can no longer see, taken out of the collection, in the Trash or
    with no file is simply not given, and nothing says it was there.
    - **Added:** `features.collection_shares` in the capability document,
      `true` from this release and absent before it.
    - **Added:** `GET /api/v1/collections/{id}/share-preview` (bearer) →
      `CollectionSharePreview { collection_id, collection_name, audience,
items: [{ document_id, title, type_label, ticked, lock, reason,
viewable }] }`: the documents in the collection the caller can see,
      out of the Trash, in the collection's order — none they cannot, and
      no count of them. `ticked` when everybody the collection is for may
      see it; otherwise `lock` says why: `adults` ("Adults only — include
      anyway?"), `private` ("Only you can see this. It is private.", never
      ticked for you) or `no_file` (it cannot go). Refusals: `403
forbidden` without `document.share` ("Only an adult can share a
      document outside the family.": a teen never shares a collection,
      A18); `404 not_found` for a collection the caller is not given;
      `422 collection_only_me` for an Only me collection ("An Only me
      collection is yours alone, so it cannot be shared outside the
      family. Change who it is for first.").
    - **Added:** `POST /api/v1/collections/{id}/shares` (bearer) → `201
CreatedShare`. Body: `document_ids` (the ticked ones, at most 200; at
      least one unless following), `follow_collection` (optional),
      `left_out_ids` (optional, at most 10000 — a household's worth,
      NFR-05: what the share sheet offered and was left unticked, below),
      and
      every 5.18 option (`expires_at` or `expires_in_days`,
      `recipient_label`, `with_pin`, `permission`, `max_opens`,
      `max_downloads`). **Every one asks to confirm it's you**, whatever is
      in it: `403 step_up_required` with `action: "share_collection"` ("…to
      share a collection outside the family"), asked after who may and
      after the collection is found, so a collection that is not there for
      the caller is `404`, never a question first. A document that is not
      in the collection now, or that the caller cannot see, is `404
not_found` ("That document is not in this collection."); one with no
      file `422 nothing_to_share`; a Word or Excel file on a link to view
      `422 view_not_possible`, naming it. With `follow_collection`, what an
      owner or an adult puts in the collection later goes too — decided
      once, as it is put in: only what everybody the collection is for now,
      and was for as the link was made, may see (which a private document
      never is), and never a document in the collection as the link was
      made that was left unticked, however it is taken out and put back —
      nor one in `left_out_ids`, what the sheet offered and was left
      unticked, though it left the collection before the link was made, or
      was made one the caller cannot see meanwhile (every one of the
      household's documents named is kept so; ids of nothing, or of another
      household's, are dropped, never an error: a left-out document only
      ever narrows the link); a teen's never follows; one
      that followed and is taken out is decided again, and logged again,
      if it is put back — and
      the link lasts 30 days at most: a later `expires_at` is `422
expiry_out_of_range` ("A link that keeps up with its collection lasts
      30 days at most…"), and older `expires_in_days` are cut to 30 (30
      days is counted on the database's clock: an end chosen within
      `SHARE_END_GRACE_MINUTES` past it, as every link's end is let through,
      is cut to it; the answer's `expires_at` says). When
      somebody other than the collection's maker shares it, the maker is
      told by `alert.send` (email): who shared one of their collections,
      and nothing of which, with whom, or what.
    - A collection's link gives, on every request, the documents that were
      ticked, or that followed (decided as each was put in, above), and
      that are in the collection now, out of the Trash, with a file, and
      that its sharer can still see; one that followed, only while it is
      still for the whole of the audience of the collection now and of
      the one the link was made for. Nothing that changes later sends out
      anything more — narrowing a collection, or widening a document's
      visibility, only takes away. It stops
      altogether when the collection is deleted or made Only me (its links
      are taken back for good: widening it again does not bring them
      back; a link being made as the collection is made Only me is not
      made, or is taken back with the rest), or when its sharer can no
      longer see the collection or is no longer an owner or an adult.
    - **Changed:** `Share` (in `GET /shares`, `GET /after-restore` and a
      `CreatedShare`): `document_id` is `null` for a link to a collection,
      which carries **new** `collection_id`, `collection_name` (its name
      now) and `follow_collection`; `document_title` is null for it, and
      `pages` too. A client that finds a document's links by `document_id`
      finds none of these. `GET /shares` lists a collection's link only to
      a reader who may share and can see the collection and every document
      it was made with or has followed (or made it), and never says how
      many went; the summary adds "Keeps up with the collection." for a
      live following link. **Changed (every link):** a link taken back says
      by whom — "You took this link back." to the one who did, "Sam took
      this link back." to anybody else — and a collection's link that ended
      with its collection says so ("It stopped when the collection was made
      Only me." / "…was deleted.").
    - **Changed:** `DELETE /shares/{id}` takes back a collection's link for
      its sharer, an owner who can see the collection, or anybody who may
      share and can see the collection and every document it was made with;
      anybody else is `404`, as for a link that does not exist. `POST
/shares/{id}/resume` turns one back on for an owner, and always asks
      to confirm it's you (`share_collection`). A restore pauses
      collections' links as it does every link.
    - **Added:** `ShareLinkPreview` and `SharedSession` gain `kind`
      (`document` or `collection`; absent from older vaults: a document)
      and `collection_name` (withheld behind a PIN, as a title is). A
      collection's session's `items` are what it gives now, in the
      collection's order; `content` and `pages/{n}` answer only those,
      anything else `404`. A download counts once per document per session,
      as before.
    - **Added:** `CollectionView.shared_outside`: `{ with, following }`
      while a link outside still works for the collection — `with` the
      recipient labels of the links `GET /shares` gives the reader (a
      reader who may share, and made the link or can see every document it
      was made with or has followed; empty for anybody else) — or null.
      Absent from older vaults. `sharedOutsideWords(shared, role)` tells a
      teen that what they put in stays in the family.
    - The activity log: `share.created`, `share.opened`, `share.revoked`,
      `share.locked` and `share.resumed` of a collection's link are about
      the collection (`object_type: "collection"`), shown to whoever in
      the collection's audience `GET /shares` gives the link to (above),
      with its name now and never a count ("Sam made a link to the
      collection “For the lawyer” for Jane Smith, which keeps up with it";
      "A link to the collection “Holiday” stopped working: Sam deleted the
      collection"); `share.created`'s detail keeps the ids that went
      (`document_ids`) and `follow_collection`. `share.downloaded` and
      `share.viewed` stay about each document, and are shown, for a
      collection's link, only to whoever may see the document and is given
      the link, too — in the collection's audience now: made Only me, its
      links' lines are its maker's alone; deleted, they stay, as the
      collection's own lines do. **New** `share.followed`:
      a document put in a collection whose link keeps up with it, and
      decided then to follow, one line per link, shown to whoever may see
      the document and the collection and is given the link.
    - **Changed (every line):** an activity line's `at` is the database's
      clock, to the millisecond, taken as the log is held — no longer the
      API's.
    - **Changed (the database, 5.6 review):** a share link reaches only
      what its page needs, in every table. Besides its documents, their
      newest files, its share and snapshot, its collection and its
      sessions, it reads its household, its sharer's member and membership,
      and the scope key and vault its files are under — and nothing else of
      the household's tables or of the sign-ins (accounts, credentials,
      reset links, passkey challenges), which gain a rule for it. Of its
      snapshot, only the rows of what it gives now. It writes
      only its own counts and sessions and its own lines in the activity
      log, which it no longer reads: `appendAudit` chains through a new
      `audit_chain_head()` and no longer reads its insert back. Each line
      it writes is one of `app_link_audit_actions()`, held to its own name
      (`shared link (label)`, by `app_link_label()`), about a document it
      gives or its own collection (`app_link_may_name()`), chained to the
      log's head, and dated now; that it locked, only once it has
      (`app_link_locked()`: its tenth wrong PIN). And as each goes in
      (`audit_event_link_line`, a trigger): on the head as it is then, so
      one statement cannot write two lines on one head; saying only the
      keys `app_link_line_keys(action)` gives (today `share_id` and
      `user_agent`), each a string or null; and hashed as `appendAudit`
      hashes, which the trigger works out again — the chain verifies after
      anything a link writes. A later release adds an action, or a key,
      by redefining those two functions alone.
    - `@fdv/shared`: `CollectionSharePreview`, `CollectionShareItem`,
      `CollectionShareInput`, `CollectionShareLock`, `CollectionSharedOutside`,
      `COLLECTION_SHARE_REASONS`, `FOLLOW_MAX_DAYS`,
      `withinCollectionAudience`, `collectionShareItem`,
      `sharedOutsideWords`; `CapabilityFeatures.collection_shares`.
      `@fdv/client`: `collectionSharePreview` and `shareCollection`. The
      fake says `collection_shares: true`, and its collections
      `shared_outside: null`.
    - The worker: `share.pages` draws a collection's link to view for each
      document it gives (the job's `version_id` names one), asking the
      database as the link itself which those are. One document failing
      leaves the others drawn, and cleans up after itself as a document's
      link does (a first drawing removes all it wrote; a redraw, only what
      no page names). It holds the link FOR NO KEY UPDATE as it keeps them,
      and a collection's addition holds each following link FOR KEY SHARE
      before its documents, so the two never deadlock. Likewise, deleting a
      collection or making it Only me holds its links before the activity
      log, as every other writer of a link does, and a collection's link
      holds the documents it names in id order, as an addition does.
    - **Changed (every link, sessions):** ending a link — taking it back,
      its tenth wrong PIN, its collection deleted or made Only me — ends
      its sessions without waiting for one in use at that moment. A
      session request (`GET /shared/items`, `…/content`, `…/pages/{n}`)
      whose link ends while it is being answered — its session removed as
      it waited, anything it asks failing or coming back empty, or its link
      found gone as it finishes — is answered `404 link_not_valid`, with
      all it did undone (a first download is not counted, a first look at
      pages is not written down) and its session removed; a first download
      that waited on the link as it was taken back, locked or paused is
      refused at its count. Its session goes with that answer, so a later
      request of it is `401 share_session_ended`, as after any
      `link_not_valid` (5.16). A session whose request finished just before
      its link ended is refused `404 link_not_valid` at its next request,
      and removed. A request whose link still works keeps its own answer.
    - **Changed (pages that could not be drawn):** 5.18's rules now hold a
      version at a time, for a document's link and each document of a
      collection's alike. The worker's last failed try is kept for the
      link, the version and when (`share_page_failure`); that document's
      `pages.state` is `failed`, and an hour on (`PAGES_RETRY_MS`) whoever
      looks at a live link has it asked for again. The version's own
      previews failing, or a file the vault cannot draw, stays failed; a
      link that is not live says failed. Drawing a document's pages clears
      its failures; an owner turning a link back on clears all of the
      link's. Nothing on the wire changes.
    - The database: 0042 lets `share_link.document_id` be null and adds
      `collection_id`, `follow_collection` (30 days at most, held by a
      check), `follow_audience` (the collection's audience as a following
      link was made) and `revoked_why` (`collection_only_me` or
      `collection_deleted`), exactly one of a document and a collection,
      each a v2 link's alone; `share_link_target_fixed` keeps what a link
      is to, and the audience it follows for; `share_link_item`, the
      snapshot, a row for each document `ticked`, `followed` or `left_out`
      (`kind`), and `share_page_failure`, what a
      view-only link could not draw — 0041's `pages_failed_version` and
      `pages_failed_at` move into it, and go — each with a rule for every
      kind of caller; `app_live_share()`, `app_link_documents()`,
      `app_link_versions()`, `app_link_collection()`, `app_link_sharer()`,
      `app_link_label()`, `app_link_may_name()`, `app_link_locked()`,
      `app_link_audit_actions()`, `app_link_line_keys()` and
      `collection_audience_sees()` for the link's rules;
      `audit_chain_head()`; and the `audit_event_link_line` trigger. The
      restore check knows each, and a backup from before 0042 is brought up
      to date with its failures kept.
  - A second factor for someone with no account (5.20,
    `features.share_second_factor`, `features.share_email_code`). A link —
    to a document or to a collection — can ask for more than itself, in any
    combination: a PIN or a password, a code emailed to an address its
    sharer typed, and to open in one browser only.
    - **Added:** `features.share_second_factor` in the capability document,
      `true` from this release; `features.share_email_code`, `true` only
      when whoever runs the vault has set `FDV_SMTP_URL` (A21). Both absent
      from older vaults.
    - **Added (making a link):** `POST /documents/{id}/share` and `POST
/collections/{id}/shares` take `with_password` (the vault makes one
      up: three groups of four letters and digits, returned once as
      `CreatedShare.password`; checked without regard to capitals, dashes
      or spaces, since it is read out and typed unseen), `password` (typed:
      8 to 64 characters, never returned, checked as typed), `code_email`
      (the address a code goes to: `isShareAddress`, the same rule the
      share sheet checks, else `422 validation_failed` whose `detail`
      starts `code_email:`) and `this_device_only`. One secret at most: a
      PIN, a made-up password or a typed one, else `422 validation_failed`.
      `code_email` without the operator's mail server is `422
email_code_unavailable`, with the reason (the household's own mail
      settings are never used for it).
    - **Added (the page):** `POST /api/v1/shared/code` `{ token }` → `200 {
sent_to, expires_at }`: a six-digit code, good for 10 minutes and 5
      tries and used once, sent to the address the sharer typed — the page
      never says one, and `sent_to` is masked (`j•••@e•••.com`) — through
      the operator's mail server alone, as a plain-text email with no link
      and no title. A newer code ends the ones before it: only the newest
      works, and the page and the email say so. At most 3 a link in 15
      minutes and 10 a day: `429 code_limit` with `Retry-After`. `409
no_code_needed` for a link that asks for none; `403 other_device` from
      another browser than a bound link's; `503 email_code_unavailable`
      when the vault can no longer send one (worded for the person the link
      is for: ask whoever sent it for a new link); `503 code_not_sent`
      (retriable, `Retry-After: 60`) when its email could not be queued —
      then nothing was kept: no code, no line in the activity log, no place
      in the count of sends, and the code before it still works; the error
      is logged, with no address or code. Rate-limited as the other share
      routes are.
    - **Changed:** `POST /api/v1/shared/unlock` takes `code` beside
      `secret` (the PIN, or now the password). **One counter of ten**
      (A23): every failed PIN, password or code uses up one of the link's
      ten, reserved before anything is checked, however many arrive at once.
      With a password and a code, the code is tried only once the password
      is right, and a wrong one of either gets the same answer, word for
      word: `401 secret_wrong`. A PIN alone still answers `401 pin_wrong`.
      The tenth locks the link (`share.locked`, the sharer told), as
      before. A link for one device binds the browser of the first Open
      that works with a cookie, `fdv_share_device_<kid>` (httpOnly,
      Secure, SameSite=Strict, `/api/v1/shared`, kept only as a hash with
      the link's id), whose name carries a short id of the key it was made
      under, so that after the master key is rotated the browser keeps its
      earlier cookie beside the next and every link bound before still
      finds its own: a binding is matched against every
      `fdv_share_device*` cookie the browser brings. Only the vault makes
      one — random bytes and their HMAC under a key derived from the master
      key — and a new binding keeps the browser's cookie only when it is
      the current key's own; any other is replaced, so a cookie planted
      before the first open is never bound. A link bound already keeps the
      cookie it matched, whatever key made it. From any
      other browser Open is `403 other_device` ("…opened in another
      browser already…") before anything is tried or counted, and a
      session cookie taken to another browser is refused there (`items`,
      `content`, `pages`).
    - **Added:** `ShareLinkPreview.protection` may say `password` and
      `code`; **new** `code_to` (masked), `this_device_only` and
      `other_device` (this browser is not the one it opens in: title and
      collection name withheld). `Share` gains `protection`, `code_to`
      (masked; null once the link has ended) and `this_device_only`;
      `has_pin` stays true for a PIN only. The summary says "Asks for a
      password and a code emailed to j•••@e•••.com. Opens in one browser
      only." where it does.
    - The activity log: **new** `share.code_sent` ("A code to open a link
      to “Lease” was emailed to j•••@e•••.com"), written as the link, with
      the address masked; `share.created`'s detail says `with_password`,
      `code_to` (masked) and `this_device_only`. `share.locked` reads "its
      PIN, password or code was wrong ten times".
    - The address is cleared when the link ends: taken back, locked, or
      opened as often as it allows, in the statement that ends it; a link
      whose end has passed, by the worker's nightly prune.
    - The worker: **new** job `mail.to_address` — one email to one address,
      through `FDV_SMTP_URL` only; its address and text are sealed on the
      queue under a key derived from the master key. The nightly
      `share.pages.prune` also clears ended links' addresses and codes past
      their day. Neither logs an address.
    - The database: 0043 adds `share_link.secret_kind` (`pin`, `password`
      — typed — or `generated` — made up, hashed lowercase without dashes
      or spaces; the argon2 hash stays in `pin_hash`), `code_email`,
      `this_device_only` and `device_hash`, each a v2 link's alone;
      `share_link_factors_fixed` keeps a link's protection as it was made,
      binds a device once, and clears the address only when the link has
      ended; `share_code` (`code_hash` an HMAC-SHA256 under a key derived
      from the master key, never a plain hash; 10 minutes; 5 tries; used
      once), with a rule for each kind of caller — its own link and the
      vault, and nobody else, the family included — and
      `share_code_writes`. `share_session.verified_by` may say `password`,
      `code`, `pin+code` or `password+code`. A link may write
      `share.code_sent`, with `to` (masked) beside `share_id` and
      `user_agent`: 0043 redefines 0042's `app_link_audit_actions()` and
      `app_link_line_keys(action)` (as 0042 has them: stable, parallel
      safe, its search_path, the application's to call) and nothing else,
      so the line is held by 0042's own rule and trigger — its own label,
      its own document or collection, the chain's head, the database's
      clock (15 minutes behind to 1 ahead). `to` on any other line is
      refused. A restore deletes every code.
    - `@fdv/shared`: `ShareSecretKind`, `ShareCodeSent`, `maskEmail`,
      `readShareCode`, `SHARE_PASSWORD_MIN`/`MAX`, `SHARE_CODE_*`,
      `SHARE_CODE_TRUTH`, `SHARE_CODE_UNAVAILABLE`, `SHARE_CODE_CANNOT_SEND`,
      `SHARE_NEWEST_CODE_ONLY`, `isShareAddress`; `ShareProtection` gains
      `password` and `code`. `@fdv/client`: `sendLinkCode`, and
      `unlockLink(token, secret?, code?)`. The fake says
      `share_second_factor: true, share_email_code: false`.
  - Ask someone to send documents: the server (5.21). An owner or an
    adult asks somebody outside the family — the accountant, the solicitor
    — to send documents in, through a write-only link. What comes in waits,
    encrypted and apart from the documents, for review (5.23 files it; the
    web's pages are 5.22's). `features.upload_requests` arrives with 5.23;
    until then these routes are for the web and tests.
    - **Added:** `POST /api/v1/upload-requests` (owners and adults) with
      `title` (1–120), `message` (up to 2,000), `items` (up to 10 named
      things to send, each up to 80: "W-2", "1099"), `recipient_label`,
      `recipient_email`, `expires_at` (ISO 8601 with an offset; at least 5
      minutes ahead and at most `FDV_SHARE_MAX_DAYS`, 90 unless shortened:
      `422 expiry_out_of_range` "A request can last 90 days at most."; there
      is no "no end"), `with_password` (the vault makes one up, shown once)
      or `password` (8 to 64 characters), `email_code`, `this_device_only`,
      `max_visits` (1–1000, or null), `max_files` (1–10, 10 unless said),
      `max_total_bytes` (up to 200 MB, 200 MB unless said), `accept_types`
      (`standard`: PDFs and photos; `office`: Word and Excel too),
      `review_by` (`me`, the default, or `adults`), `suggested_member_id`
      and `suggested_type_key` (hints for the reviewer, never shown to the
      sender) and `close_after_submit`. `201` `CreatedUploadRequest`:
      `{ request, link_token, link_url, password? }`; `link_url` is
      `{FDV_PUBLIC_URL}/drop#{link_token}` when the vault has a public-only
      site, else null. `email_code` without operator mail (`FDV_SMTP_URL`)
      is `422 email_code_unavailable`; without `recipient_email`, `422`.
    - **Added:** `GET /api/v1/upload-requests` answers
      `{ items, email_code_available }`, each item an `UploadRequestView`:
      the requests the reader reviews — their own, and those any adult
      reviews. Another adult's review-by-me request is not listed, not even
      to an owner.
      `DELETE /api/v1/upload-requests/{id}` → `204`: taken back, its link
      opens nothing, its sessions and codes end, and its address is
      cleared; files already sent stay for review.
      `POST /api/v1/upload-requests/{id}/resume` → the request, turned back
      on after a restore: owners only (`403 forbidden` for an adult).
    - A teen or a viewer is answered `404 not_found` on every one of these,
      as if there were no such thing; the role matrix's
      `upload_request.create` (owners and adults) is new.
    - **Changed:** `GET /api/v1/after-restore` gains `upload_requests`: the
      paused requests the reader may decide about. An adult's review-by-me
      request is theirs alone, so it stays paused until they take it back.
    - **Added**, the sender's routes (no sign-in; on the public-only site):
      - `POST /api/v1/drop/preview` `{ token }` → `DropPreview`: the
        household's name, who asked, what Open asks for (`protection`:
        `password`, `email_code`, `this_device`) and the end. Never the
        title, the message, the items or the hints. Nothing is counted.
      - `POST /api/v1/drop/code` `{ token }` → `{ sent_to, expires_at }`: a
        6-digit code to the address the requester gave, masked
        (`j•••@e•••.com`), by operator mail only (5.20's `mail.to_address`);
        10 minutes, 5 tries, once, and only the newest works: sending one
        ends the ones before it. 3 a quarter of an hour and 10 a day
        (`429 too_many_codes`). Kept as an HMAC under a server key; the
        email has no link and no title. A request that ends as the code is
        asked for sends none (`404 link_not_valid`); one that cannot be
        queued is `503 code_not_sent`, and nothing of it is kept. A
        this-device-only request already bound to a browser sends a code
        only for that browser (its device cookie); any other is
        `403 other_device`, before anything is sent or counted. A code
        asked for while the request is being opened waits for the Open.
      - `POST /api/v1/drop/unlock` `{ token, password?, code? }` →
        `DropSession` (with its `request_id`), and a session cookie named
        for the request, `fdv_drop_s_<request id without dashes>`
        (httpOnly, Secure, SameSite=Strict, path `/api/v1/drop`; 30 minutes
        idle — a file still arriving is use of it — 4 hours at most, never
        past the request's end), so a browser
        can have two requests open. Opens pressed at once wait for each
        other. A wrong password or code, in either, is `401 secret_wrong`,
        the same answer, and uses up one of the request's ten tries for its
        life; the tenth locks it (the requester is told). The code a
        request was just opened with, pressed again, is `409 code_used` and
        uses up no try. Past `max_visits`, `410 request_used_up`, however
        many press Open at once. This device only (5.20's device cookies):
        one `fdv_drop_device_<key id>` cookie per browser, made by the vault
        alone — one it did not make, planted before the first Open, is
        replaced, never bound — and set again with its full 90 days by every
        Open that uses it; each request is bound to it by the first Open
        that works, and every other Open, at once or later, from another
        browser is `403 other_device`. A binding made under a master key
        since turned still opens, with its own cookie, which is kept. A
        first Open whose request ends as it binds is `404 link_not_valid`.
      - Inside an opened request, a call says which request it is about
        with `X-FDV-Drop-Request: <request_id>`; with only one session
        cookie in the browser it need not. With two and no header, it is
        `401 drop_session_ended`.
      - `GET /api/v1/drop/session` → `DropSession`: the household, who
        asked, the title, the message, the items, what it takes
        (`accept_types`, `accepted`), `files_left`, `bytes_left`,
        `max_file_bytes` and the files this browser has sent. Never another
        session's, and never the hints.
      - `POST /api/v1/drop/files`, multipart: an optional `item_id` field,
        then `file`, and nothing else; 20 a minute per address. `201`
        `DropFile`. Its room is reserved before a byte is read: its
        `Content-Length`, or the most it could be, within the file's own
        limit (`max_upload_bytes`), what is left of the request's bytes and
        files, and the household's room for files waiting for review
        (2 GB), each counting the files still arriving as well as those in.
        No room: `413 too_large` (or `409 files_used_up`) at once, before
        its body has arrived. Refused, and nothing of it kept:
        `415 unsupported_type` for anything but a PDF or a photo by its bytes —
        stopped as soon as its first bytes say so — and, with `office`, a
        Word or Excel file only as its package's own main part declares it
        (read as XML: character references decoded, comments ignored, a
        document type refused), a package of more than 500 parts not at
        all; `415 macros_refused` for a Word or Excel file with anything
        that runs or reaches outside — a VBA project by its content type,
        relationship or name, a macro-enabled document or template main
        part (.docm, .dotm, .xlsm, .xltm), a macro sheet, ActiveX, an
        embedded OLE object, or a template, frame or object fetched from
        elsewhere. A plain template (.dotx, .xltx), or any package whose
        main part is not exactly a Word document or an Excel workbook, is
        `415 unsupported_type`. `413 too_large` when more arrives than the
        room reserved, and at the commit when the household's room is
        taken meanwhile (a reservation stops counting once its file has
        been arriving for 15 minutes, or its session has ended).
      - `DELETE /api/v1/drop/files/{id}` → `204`: a file this session sent,
        before Finish. `POST /api/v1/drop/finish` `{ note? }` (up to 1,000
        characters) → `{ files, closed }`; `422 nothing_to_send` with no
        file. With `close_after_submit`, the request closes.
      - The preview, a code and Open answer a request that has been taken
        back, closed, paused, locked, run out of time, or whose requester
        is no longer an owner or an adult as `404 link_not_valid`, and one
        opened as many times as it allows as `410 request_used_up`. The
        routes inside a session answer `401 drop_session_ended` once the
        request has stopped, because its sessions end with it; they answer
        `404 link_not_valid` only for a session that outlives a stop the
        database alone knows of (a requester's role changed by hand). A
        used-up request's sessions keep working to their own end. A request
        taken back while one of its sessions is in use does not wait for it:
        that call is answered `404 link_not_valid`, all it did undone, and
        its session ends. 20 a
        minute per address for the preview, a code, Open and a file; 120
        for the rest inside a session. Every answer carries the public
        pages' headers (no referrer, nosniff, noindex, a strict sandboxing
        policy).
    - **Changed:** a requester made a teen or a viewer, or whose sign-in is
      taken away, loses their requests: each is closed, its sessions and
      codes end, and its address is cleared (A39).
    - A file is encrypted from its first byte under the key of whoever
      reviews it — the requester's own member key, or the adults key — and
      is never a document, never searched, listed, reminded or counted,
      until it is reviewed (5.23). Nothing of the vault is ever given to a
      sender, and nothing a sender sends is decoded: 5.23 draws review
      previews under the existing ImageMagick limits.
    - The activity log says "Sam asked Jane, accountant to send documents",
      "Upload link (Jane, accountant) opened a request to send documents",
      "Upload link (Jane, accountant) sent 2 files", and a request's code
      sent, lock, taking back, closing and turning back on — to whoever
      reviews the request only. Never its title or a file's name, which the
      log does not keep.
    - The request log keeps no token, password, code, file name or cookie:
      `/api/v1/drop/*` paths other than the routes' own names, and anything
      after `/drop/`, are cut, and the headers @fastify/multipart logs at
      trace level are redacted (they carried a bearer token too).
    - After a restore, every live request is paused for an owner to turn
      back on (A55), and no sender's session or code survives.
    - A request's address is cleared by whatever ends it: the tenth wrong
      try, its last visit, taking it back, closing it; one that runs out of
      time, by the nightly prune.
    - **Added:** `503 busy` (retriable, `Retry-After: 1`), on any route,
      for two requests that got in each other's way in the database (a
      deadlock or a serialization failure): nothing was done.
    - The worker: the nightly `uploads.prune` also takes away files whose sending died,
      with their objects, ended senders' sessions and codes, and the
      address of a request that has ended.
    - `@fdv/shared`: capability `upload_request.create`;
      `UPLOAD_REQUEST_MAX_FILES`, `UPLOAD_REQUEST_MAX_BYTES`,
      `INCOMING_HOUSEHOLD_MAX_BYTES`, `SENDER_NOTE_MAX`,
      `UPLOAD_PASSWORD_MIN`, `uploadRequestTypes`,
      `uploadRequestTypesWords`, and the types
      `UploadRequestInput`, `UploadRequestView`, `CreatedUploadRequest`,
      `DropPreview`, `DropCodeSent`, `DropSession`, `DropFile`,
      `DropFinished`. `@fdv/client`: `createUploadRequest`,
      `uploadRequests`, `revokeUploadRequest`, `resumeUploadRequest`,
      `dropPreview`, `dropCode`, `dropUnlock`, `dropSession(requestId)`,
      `dropFilesUrl`, `dropRemoveFile(requestId, id)`,
      `dropFinish(requestId, note?)`, `dropHeaders(requestId)`; the fake
      keeps requests (`state.uploadRequests`).
    - The database: 0044 adds `upload_request`, `upload_request_item`,
      `upload_session`, `upload_code` and `incoming_file`, each with a rule
      for every kind of caller: an upload link reaches its own request
      while it can be used and its own session's files alone; a
      review-by-me request and its files are its requester's alone. And,
      as 0042 does for a share link (A74), each of the household's other
      tables and the sign-ins gets a rule of its own for an upload link: it
      reads its household, its requester's member row, the one key its
      files are encrypted under and the vaults they are kept in, and
      nothing else; writes none of them; and of the activity log reads
      nothing and writes only its own lines, under its own name, about its
      own request, on the log's head, hashed as every line is.
  - Removing a document for good (5.24, `features.remove_for_good`). Nothing
    empties the Trash by itself; an owner may remove a document in it for
    good — at once one they filed, or one that is theirs when nobody is
    named as filing it or whoever did no longer signs in here; anybody
    else's only `PURGE_NOTICE_HOURS` (24) after whoever filed it was told.
    - **Added:** `features.remove_for_good` in the capability document,
      `true` from this release and absent before it.
    - **Added:** `POST /api/v1/documents/{id}/purge` (bearer, owners only).
      **Every call asks to confirm it's you**: `403 step_up_required` with
      `action: "remove_for_good"` ("…to remove a document for good"), asked
      after who may and after the document is found, so a refusal is never
      a question first. A document the caller filed (`created_by`), or
      that is theirs (`owner_member_id`) when nobody is named as filing it
      or whoever did no longer signs in to the household, is removed at
      once: `204`. One handed to the caller is not theirs to remove at
      once: whoever filed it is asked about first. Anybody else's is asked
      about instead: `202` with the document, now carrying
      `purge_requested_at` and `purge_allowed_from`; whoever filed it, while
      they are in the household, and the other owners are told by
      `alert.send` (email, and web push) — who asked, and when it may go,
      never which document. A call from `purge_allowed_from` on removes it
      (`204`); before then `409 purge_not_yet` ("Whoever filed it has been
      told, and can bring it back until then: it can be removed for good
      from Saturday 3 October at 14:05.", the household's clock; `detail`
      is `purge_allowed_from`). The day counts from the asking, on the
      database's clock — never from the Trash, so a document trashed before
      this release cannot be removed by another owner the moment it lands.
      Refusals: `403 forbidden` for anybody but an owner ("Only an owner
      can remove a document for good."); `404 not_found` for a document the
      caller cannot see (another member's Only me document, too) or that is
      not there; `409 not_in_trash` out of the Trash; `409 file_found`
      when a version a restore marked removed for good has its file where
      it is kept after all — the mark is cleared and nothing is removed, so
      the owner can look at it first.
    - What goes: every version's file, its thumbnail, its page previews,
      the pages any link to view drew of it, the file of an upload to it
      that never finished. In one transaction each is written down
      (`purge_leftover`), then the document goes, every row that names it
      going with it (its versions, text, reminders, links and their
      sessions, collection items, collection links' snapshot rows), then the
      line in the log. The objects are deleted after it, a missing one being
      fine; one storage could not delete is left for the worker's new
      `purge.leftovers` job (queued then, one a household, and every night),
      never a document half removed. A place that fails once is not tried
      again for the rest, there or in the job's run, so the owner is answered
      in the time one try takes. A kind deleted while it still used it goes with
      it if it was the last. An export made before the removal keeps its
      copy until it expires (seven days); a phone keeping it offline drops
      its copy when it next connects.
    - **Changed:** `POST /api/v1/documents/{id}/restore` (Bring it back)
      clears an owner's request; asked again, the day starts again. A
      document removed for good meanwhile is `404`, never a fault.
    - **Added:** `DocumentView.purge_requested_at` and `purge_allowed_from`
      (null when nobody has asked; in the Trash only), `purge_at_once`
      (whether the caller, an owner, may remove it at once: what a client
      offers, as the vault decides it), and `file_removed`;
      `VersionView.file_removed`. All absent from older vaults. `GET
/api/v1/documents` takes `purge_requested=true|false`.
    - **Added (restore):** a backup holds only the database, so restoring
      one made before a removal brings back the record, not the file. Given
      where the files are kept (`restore-backup` does), the restore looks
      for every version's file; each one missing is marked, listed in the
      report (`filesRemoved`, by document), and answers `410 file_removed`
      ("The file was removed for good.") from `GET /versions/{id}/content`,
      `/pages/{n}` and `/thumbnail`, and through a link, with no download
      written down. Its `file_removed` says so, and it leaves a phone's
      offline set. Only where the place files are kept clearly holds files:
      a folder that is not there, a place that cannot be opened or reached,
      or one holding none of the files it should marks nothing — counted in
      `filesUnchecked`, with why in `filesUncheckedWhy`. The new worker
      command `recheck-files` unmarks every version whose file is back, and
      a removal for good looks first (`409 file_found`, above). A restore
      clears every request to remove for good (`purgeRequestsCleared`):
      asked again, the day starts again.
    - **Changed (shares):** `POST /api/v1/documents/{id}/share` of a
      document whose newest file was removed for good is `422 file_removed`
      ("The file was removed for good, so there is nothing to send."). A
      collection's `GET /share-preview` leaves it unticked with `lock:
"no_file"` and that reason, and `POST /collections/{id}/shares` naming
      it is `422 file_removed`. A collection's link gives it no longer — not
      listed by `GET /shared/items`, not opened — until `recheck-files`
      finds its file back (0045 redefines 0042's `app_link_documents()` to
      say so too).
    - **Changed (storage):** an S3-compatible place gives up connecting
      after 10 seconds, and a stat or a delete after 20, retries and all, as
      out of reach (`unreachable`); reading and writing a file are not cut
      short.
    - **Changed (exports):** `index.csv` gains a last column, `file_note`,
      and `index.html` the same note: a version whose file was removed for
      good, or was not where it is kept, is listed there without its file,
      and the export is made.
    - The activity log: **new** `document.purge_requested` ("Sam asked to
      remove “Payslip” for good", notable) and `document.purged` ("Sam
      removed a document for good", notable, no title, nowhere to go), each
      a line about the document. `document.restored` of one an owner had
      asked about says "…out of the Trash, so it will not be removed for
      good". Once a document is removed, its lines — old and new — are
      shown to whoever could see it, by its tombstone, and to nobody else;
      a line about a document with neither a row nor a tombstone is shown
      to nobody. A collection's link made with a document since removed
      stays unknown to a reader who could not see that document — in `GET
/shares`, a collection's `shared_outside`, taking it back, and the
      log.
    - `@fdv/shared`: `PURGE_NOTICE_HOURS`, `FILE_REMOVED`,
      `COLLECTION_SHARE_FILE_REMOVED`,
      `CapabilityFeatures.remove_for_good`, capability `document.purge`
      (owners). `@fdv/client`: `purgeDocument(token, id)` → `{ removed:
true }` or `{ removed: false, document }`, and `PurgeResult`. The fake
      keeps a Trash (`DELETE`, `restore`, `?deleted=true`), removes for good
      as the vault does, says `purge_at_once`, and a document a test marks
      `filedBySomeoneElse` is asked about first, whoever it belongs to.
    - The database: 0045 adds `document.purge_requested_at` and
      `purge_requested_by` (only in the Trash; both or neither; set only by
      an owner, as themselves, at the database's now —
      `document_purge_request_owner`), `document_version.file_removed_at`,
      and `document_tombstone (id, household_id, visibility,
owner_member_id, link_ids, removed_at)`: read by the family and the
      vault, written only by an owner of a document in the Trash saying
      what its row says, never changed or removed; and `purge_leftover
(household_id, vault_id, object_key, removed_document, tries,
last_error)`, the objects still to be deleted, read and written only by
      an owner and the vault. The restore check knows each.
  - Change a person's details; the owner's view of a sign-in (5.25,
    `features.member_edit`).
    - **Added:** `features.member_edit` in the capability document, `true`.
      Absent from older vaults, which change nobody's details.
    - **Added:** `Member.version` — moved on by one with every change to the
      person's name, date of birth, relationship or passing (never by a
      photo); null to whoever is not given their details (a viewer, but for
      their own). `Member.can_edit` — whether the caller may change their
      name, date of birth and relationship. Both absent from older vaults.
    - **Added:** `PATCH /api/v1/members/{id}` with `{ display_name?,
date_of_birth?, relationship?, is_deceased? }`, strict: what is sent is
      changed, and nothing else; a blank relationship is none; a date of
      birth is a real day, not after tomorrow. Send `If-Match: "<version>"`
      (also `W/"<version>"`, a bare number, or `*`), as with the other
      PATCHes: an older version is `409 conflict`, with the person as they
      are now (as `GET /members` gives them to the caller) in `detail`, and
      nothing is changed. `200` with the person and `ETag: "<version>"`.
      Nothing different sent: no new version, nothing logged. Who may
      change whom is A66, as with photos: an owner, anybody; an adult,
      themselves and anybody with no sign-in; a teen, themselves; a viewer,
      nobody, not even themselves. Refused, in this order: a person the
      caller cannot see, `404`; a viewer, `403 forbidden` in the matrix's
      words (`member.edit`: "Viewers can open and download documents, but
      not change anybody's details."); anybody else not allowed, `403
forbidden` ("Only an owner or the person themselves can change these
      details. For someone without a sign-in, any adult can."); `is_deceased`
      changed by anybody but an owner, `403 forbidden` ("Only an owner can
      record that someone has passed away."); a stale If-Match, `409
conflict`; `is_deceased: true` for somebody who can still sign in, `409
signed_in` ("… Take their sign-in away first, then record that they
      have passed away."); and a change to `is_deceased`, either way, asks
      for a step-up, `403 step_up_required` with `action: "change_people"`
      (any credential, as `change_people` always has). Recording a passing
      takes back, in the same change, every invitation still waiting for
      them (an `invitation.revoked` line each, as one taken back by hand).
    - **Changed:** nobody recorded as passed away is given a sign-in. `POST
/members/{id}/invite` (and `POST /invitations` with their `member_id`),
      accepting an invitation for them (`POST /invitations/accept` and the
      path form), and `POST /members/{id}/sign-in` answer `409 passed_away`
      ("Grandad is recorded as having passed away, so they can't be given a
      sign-in."), and nothing is made. An invitation made or accepted, a
      sign-in given back and a passing recorded each hold the person first:
      one sent again at the moment a passing is recorded is refused, or
      taken back with it, and never left waiting.
    - **Changed:** `POST /api/v1/members` checks `date_of_birth` as the
      PATCH does: a real day, not after tomorrow; otherwise `422
validation_failed`. It took any `YYYY-MM-DD` before.
    - **Added:** `GET /api/v1/members/{id}/account` — an owner's view of
      somebody's sign-in, read-only: `{ member_id, role, email, two_step,
passkeys, last_signed_in_at, devices: [{ label, client, last_used_at,
offline }] }` — `two_step` is two-step sign-in with an authenticator app,
      `passkeys` how many, `last_signed_in_at` their most recent sign-in
      here (null for never), and `devices` where they are signed in now (not
      signed out, not expired), most recently used first, each in words
      ("Safari on a Mac", "the app on a Google Pixel 8a"), `app`, `browser`
      or `other`, and whether it keeps Essentials offline. No address a
      device signed in from, no user agent, no session, credential or
      account id, and nothing secret. Anybody but an owner: `404 not_found`
      ("That page does not exist."), whoever's card they ask for, their own
      included. A person with no sign-in: `404 not_found` ("They have no
      sign-in to show."). Each card given is a line in the activity log
      (below); a refusal writes none.
    - **Changed (A54): new owner powers refuse an owner without two-step
      sign-in.** A power added from this release on — today only `GET
/api/v1/members/{id}/account`; later the locks, owner-started resets and
      signing out everywhere of 5.28–5.30, the restrictions of 5.33, guest
      invitations (5.34) and identity (5.26) — answers an owner who has
      neither two-step sign-in nor a passkey `403 totp_required_for_owner`
      ("Turn on two-step sign-in to manage other people's sign-ins."), and
      asks any other for a step-up whose credential is a passkey or a code
      from an authenticator app, never the password: `403
step_up_required` with **new** `action: "manage_sign_ins"` ("Please
      confirm it is you to manage other people's sign-ins."). `POST
/auth/step-up` with a password still answers `200`, and still opens
      everything it opened before, but not these; one with a `passkey` or a
      `code` opens them for five minutes. A sign-in with a passkey, or with
      a password and a code, is fresh for them at once; one with a password
      alone is not. Every power from before this release is as it was: the
      password still confirms each, and a password-only owner keeps them.
    - The activity log: **new** `member.updated` ("Mansoor changed Aisha's
      date of birth and relationship"; "Sara changed their name") with
      `detail.fields` — which details, never what they were or are — and
      `member.deceased` ("Mansoor recorded that Grandad has passed away",
      or "took back the record that…"), notable, with `detail.deceased`.
      Both are the family's, as a member's lines are: owners, adults and
      teens. And `member.account_viewed` ("Mansoor looked at Sara's
      sign-in"), notable, with no detail at all, for the owners and for the
      person looked at, nobody else (a viewer reads no log).
    - The database: 0046 adds `member.version`, `updated_at` and
      `updated_by` (an account; null for the vault itself), which the
      trigger `member_versioned` keeps — nobody sets them — and which
      refuses anybody signed in but an owner who would change
      `is_deceased`; `member_change_actor`, a restrictive rule for updates
      that holds A66 for every kind of caller (the vault itself; an owner;
      an adult, themselves and anybody with no sign-in; a teen, themselves;
      nobody else); and `session.factor_verified_at`, when the session last
      saw a passkey or a code. `member_versioned` also refuses to record the
      passing of somebody who has a sign-in, and the trigger
      `account_household_not_deceased` refuses a sign-in to somebody
      recorded as passed away, whoever asks, holding the person's row while
      it looks. The restore check knows both triggers and the rule.
    - `@fdv/shared`: `MemberEdit`, `MemberAccount`, `MemberAccountDevice`,
      `FACTOR_STEP_UPS`, `canChangeDetails`, `DETAILS_REFUSAL`,
      `DECEASED_REFUSAL`, `DECEASED_SIGNED_IN`, and the capability
      `member.edit` (owners, adults, teens). `@fdv/client`: `updateMember`
      (the version as If-Match) and `memberAccount`; the fake keeps each
      person's version and answers the account card only for an owner with
      `ownerTwoStep`.
  - Incoming: look before it is filed (5.23). What somebody outside the
    family sends through a request waits for whoever reviews it to look at
    it, then file it or refuse it. `features.upload_requests` is **on** from
    here: the requests (5.21), the sender's routes, and these.
    - **Added:** `GET /api/v1/incoming` → `{ items: IncomingFileView[] }`,
      newest first: the files sent (Finish pressed) and waiting for the
      reader — the requester alone for a request they review alone (A43),
      the owners and adults for one any adult reviews, the owners alone
      once moved to them (below). Each: `id`, `request_id`,
      `request_title`, `recipient_label`, `item_label`, `name` (as sent,
      made safe to show), `content_type` (what its bytes are), `byte_size`,
      `sender_note`, `sent_at`, `removed_at` (30 days after it arrived),
      `scan_state` (`pending` while it is being got ready, then `unscanned`:
      this vault scans for nothing, A42 — never `clean` without a scanner),
      `preview_state` (`pending`, `ready`, `unsupported`, `failed`),
      `preview_pages`, the request's hints `suggested_member_id` and
      `suggested_type_key`, `review_by`, and `moved_to_owners`.
    - **Added:** `GET /api/v1/incoming/{id}/pages/{n}` → a JPEG the worker
      drew for review (1600 px on its long edge, as a version's), `nosniff`,
      never kept by the browser. `404 preview_pending` (retriable,
      `Retry-After: 3`) while it is drawn; `404 no_preview` for a kind the
      vault does not draw (Word, Excel) or a page past those drawn; `409
already_decided` once somebody has filed or refused it.
    - **Added:** `GET /api/v1/incoming/{id}/content` → the file, always
      `Content-Disposition: attachment`, under its own name with the ending
      its bytes say, never the sender's ("invoice.html" that is a PDF is
      "invoice.pdf"); `X-Content-Type-Options: nosniff`, a sandboxing
      `Content-Security-Policy`, `Cache-Control: private, no-store`; and,
      when it was not scanned for viruses (every file, here),
      `X-FDV-Scan: unscanned` and `Warning: 199 - "Not scanned for viruses"`.
      Each copy is a line in the activity log. `409 incoming_not_ready`
      (retriable) while it is still being got ready; `409 already_decided`
      once somebody has filed or refused it.
    - **Added:** `POST /api/v1/incoming/{id}/accept`
      `{ owner_member_id?, type_key?, title?, visibility? }` → `201
IncomingAccepted` `{ document_id, version_id }`: a new document, its
      details checked as a capture's are (the person in the family, Only me
      for one's own only), and a kind the household does not have refused,
      `422 validation_failed` with `detail: "type_key"` — not filed with no
      kind, as a phone's queued capture is: this is chosen now, from the
      list as it is; or
      `{ into_document_id }`, a new version of a document the reviewer may
      see and change, as adding a version asks (the teen's rule included):
      any other is `404 not_found`, and both at once is `422`. It goes
      through the commit every upload goes through; the file is never
      encrypted again — its key is rewrapped for the document, as a
      visibility change rewraps a version's — and its bytes are copied to
      where versions are kept, then its own object and every page of it
      removed, whatever was drawn. A filing whose answer is lost (the
      connection gone as it commits) keeps its copy unless the filing
      certainly did not happen; the daily sweep then removes the file's own
      object only once the version's copy is there — made again from it
      when it is not. The new document's `created_by` is the reviewer,
      never null. Its OCR, page count and previews are queued only now
      (`version.process`).
      `409 already_decided` once somebody has filed or refused it; `409
incoming_not_ready` (retriable) while it is still being got ready.
    - **Added:** `POST /api/v1/incoming/{id}/reject` → `204`: refused, its
      bytes and every page removed, and with them its name, the sender's
      note and its hash. What stays is its row, decided: that a file of that
      kind and size came through the request, and who refused it when. `409
already_decided` once decided.
    - A file sent but not finished (its sender never pressed Finish) is not
      waiting: not listed, and `404 not_found` on every one of these.
    - A teen or a viewer is answered `404 not_found` on every one of these;
      so is another adult, and an owner, for a file of a request somebody
      reviews alone. A decision waits for the reviewer's own role being
      changed, and the change for it: one demoted as they file is answered
      `404` and files nothing. `503 busy` (retriable) for a role that
      changed while the call was on its way.
    - Nothing waiting is searched, listed, reminded or counted: it is not a
      document until it is filed.
    - Removing a document for good (5.24) takes the file it was filed from
      in the same statement: its row, with the sender's name for it and
      their note, and — if they are still there — its bytes and pages,
      written down to be deleted with the rest (`purge_leftover`).
    - **Changed:** `VersionView` gains `sent_through`: "Sent through a
      request link (Jane, accountant)" on a version that came in through a
      request — to whoever may review that request; to anybody else, as on
      an older vault, `null`, and `uploaded_by_name` names whoever filed it.
    - The activity log: "Sam filed a document sent by Jane, accountant",
      "Sam refused a file sent by Jane, accountant", "Sam saved a copy of a
      file sent by Jane, accountant, to look at it", "2 files sent by Jane,
      accountant were removed: nobody filed them within 30 days", and "2
      files sent by Jane, accountant were given to the owners to look at:
      whoever asked for them can no longer" — to the request's reviewers
      only, as its own lines are; never a file's name. The sender's own
      lines read "Upload link (Jane, accountant) …", as since 5.21.
    - The push: **new** `PushMessage` `{ v: 1, type: 'incoming', count }`
      — how many files are waiting for this person, and nothing else; a
      browser is told "3 files sent to your vault are waiting for you to
      look at.", and a tap opens `/incoming` (the push's `url`, where the
      email's link goes). Never a teen, a viewer, or anybody whose sign-in
      was taken away. A phone older than 5.31 shows a push of a type it does not
      know as nothing. The email, through the household's mail server, says
      the same count and where to look, and nothing else.
    - The worker: **new** `incoming.scan` (sent when a sender presses
      Finish): `scan_state` `unscanned` (no `FDV_CLAMD_URL`: scanning is
      built only if asked for, A42), the review pages drawn under the same
      ImageMagick limits as a version's, encrypted under the file's own key
      beside its object; then its reviewers told, once, of every file ready
      and not yet told of (`told_at`) — so a job that stopped between the
      two is made good by the next, or by the sweep. **New** `incoming.move`
      (sent after a role change or a sign-in taken away): what was sent for
      somebody alone to review, once they can no longer review it, is moved
      to the owners — each waiting file's key rewrapped from their own key
      to the adults key, the request's reviewers made `adults` and both
      marked the owners' alone, the request closed — with a line in the
      activity log, and the owners told. **New** daily `incoming.sweep`: a
      file not filed within 30 days of arriving is removed, its bytes, every
      page and its row; a decided file's bytes left behind are removed (a
      filed one's only once its version's copy is there); a request
      past its end with nothing waiting and nothing ever filed from it is
      removed, with its items, sessions, codes and refused files' rows (one
      something was filed from stays: a document's history says it came
      through it); and what a lost job missed is done.
    - Restore: a file waiting in the backup whose bytes have gone since
      (filed, refused or removed after the backup was made) is dropped, and
      the report says how many (`incomingDropped`); a decided file's bytes
      found gone are written down as gone. Only where the files are kept
      clearly holds files, as for versions (5.24): a folder not there, or a
      place holding none of these files and none of its documents', drops
      nothing, and the log says why.
    - `@fdv/shared`: `IncomingFileView`, `IncomingAcceptInput`,
      `IncomingAccepted`, `IncomingScanState`, `IncomingPreviewState`,
      `INCOMING_KEEP_DAYS`, `NOT_SCANNED`, `incomingFileName`,
      `sentThroughWords`, `incomingWords`; `PushMessage` gains `incoming`;
      `CapabilityFeatures.upload_requests`. `@fdv/client`: `incoming`,
      `incomingPage`, `incomingContent`, `acceptIncoming`,
      `rejectIncoming`; the fake keeps files sent in (`state.incoming`) and
      says `upload_requests: true`; the contract gains a scenario (and its
      context `sendFiles`).
    - The database: 0047 adds `incoming_file.preview_state` (`none`,
      `drawing` — one job at a time, taken over after an hour — `ready`,
      `unsupported`, `failed`), `preview_requested_at`, `preview_pages`,
      `object_removed_at`, `owners_only` and `told_at`, a version filed from
      at most one file (`incoming_file_version_key`), and `upload_request
.moved_to_owners_at`. A refused file's `original_name` and `sha256`
      may be null (`incoming_file_named`; `incoming_file_received_whole`
      asks the hash of every other). `document_id` and `version_id` go with
      what they name (`on delete cascade`, where 0044 let go of them), and
      `incoming_file_leaves_bytes` writes a decided file's bytes and pages,
      not yet known gone, into `purge_leftover` as its row goes. Rules of its
      own beside 0044's, which it does not change: a moved request and its
      files are the owners' alone (`upload_request_moved`,
      `incoming_file_moved`); a reviewer never removes a file
      (`incoming_file_account_delete`); and `incoming_file_account_writes`
      lets somebody signed in only file a waiting file — once, as
      themselves, as the version that very transaction made of it, which
      they uploaded, in its own document — or refuse it, naming nothing and
      letting go of its name, note and hash; say once that a decided file's
      object is gone; and nothing else, ever: where a filed file went is
      never changed afterwards, and a sender's session is let go of only by
      the database as it ends. The restore check holds both triggers and
      the owners' rules to being there.
  - Making a request, and the sender's page (5.22). The web's pages for
    5.21's requests, and the changes to the sender's routes that they
    needed.
    - **Changed:** a password the vault makes up for a request
      (`with_password`) is checked as a share link's is (5.20): without
      regard to capitals, dashes or spaces, since it is read out and typed
      unseen — `ABCD EFGH JKMN` opens `abcd-efgh-jkmn`. A password the
      requester typed (`password`) is still checked exactly as typed, and
      so is one a request was made with before this release.
    - **Changed:** `GET /api/v1/drop/session` no longer lists the files
      Finish has sent (`DropSession.files`): they are the reviewer's, and
      Remove could not reach them. A session's next file is listed, and
      sent, on its own.
    - **Added:** `DropPreview` gains `request_id` (which request it is: a
      page with a session for it in this browser already — another tab, or
      the link followed again — carries on in that one with `GET
/drop/session` rather than pressing Open, which would start another
      session under the same cookie name and leave the first one's files
      where nothing can send them), `code_to` (where an emailed code goes,
      masked as `j•••@e•••.com`, as 5.20's link preview says it; null when
      the request asks for none, and in another browser) and
      `other_device` (a this-device-only request already opened in another
      browser: Open would be refused, so the page says so first). The
      preview reads the browser's `fdv_drop_device*` cookies for it, and
      still counts and writes down nothing. All three are absent from
      older vaults.
    - **Changed:** a call inside a session is answered only for the request
      it names — `X-FDV-Drop-Request`, or, with no header and one session
      cookie, the request that cookie's name carries. A cookie under one
      request's name that holds another request's session is `401
drop_session_ended` on every route under `/api/v1/drop` that works
      inside a session, `files` included: neither request is opened by it.
    - **Changed:** the preview of a request opened as many times as it
      allows answers, with its `request_id`, to a browser that presents a
      live session of that request (its own cookie, not past its end and
      not idle for 30 minutes), so that browser can carry on in it: it
      opened the request already. Every other browser is still `410
request_used_up`, and nothing is counted.
    - **Added:** `DropSession.file_limit_bytes`, the vault's own limit for
      one file (`FDV_MAX_UPLOAD_BYTES`), beside `max_file_bytes` (that
      limit, or what is left of the request if less), so a page that gives
      room back when a file is removed caps one file by the vault's limit
      too, and never offers more.
    - The database: 0048 adds `upload_request.secret_kind` (`generated`,
      made up by the vault, hashed and checked lower case without dashes
      or spaces; `password`, typed, checked as typed; null for no password,
      or one from before 0048, checked as typed), only where there is a
      password (`upload_request_secret_kind_hashed`). 0044's rules stand as
      they are: an upload link can change no column but its counters.
    - `@fdv/shared`: `DropPreview.request_id`, `code_to` and
      `other_device`; `DropSession.file_limit_bytes`; and `dropFileName`,
      the rule the vault keeps a sent file's name by (NFC, no control or
      direction characters, runs of space as one, trimmed, 200 characters
      at most), which the API now uses and a page compares names with.
      `@fdv/client` is unchanged: its methods return the new fields as
      they are.
  - Identity records, sealed (5.26, `features.member_identity`).
    - **Added:** `features.member_identity` in the capability document,
      `true`. Absent from older vaults, which keep no identity details.
    - **The honest limit.** Every identity value is sealed, and no owner can
      open another person's Only me part through the vault, by any route.
      But whoever runs the server holds the master key, which wraps every
      key that seals them, and could. A client says exactly that where Only
      me is offered (5.27).
    - **Added:** each person's identity details, in two parts. `shared` is
      read by the person, by the owners, and as the household's audience
      says (below) by all adults or the whole family; viewers never read
      anybody's but their own. `only_me` is the person's alone (A33): no
      owner, nobody else signed in, reads, writes or is told anything of it.
      The fields (A35): `title`, `given_name`, `middle_name`, `family_name`,
      `other_names`, `place_of_birth`, `country_of_birth` (ISO 3166-1
      alpha-2), `sex` (`F`, `M` or `X`, as on documents), `nationalities`
      (alpha-2 each, at most 10), `username`, `company`, `job_title`,
      `notes`, and lists whose entries each carry an `id` the client chooses
      (`[A-Za-z0-9_-]{1,40}`, unique in its list): `emails` and `phones`
      (`{ id, label?, value }`, at most 20 each), `addresses` (`{ id, label?,
line1?, line2?, line3?, city?, region?, postal_code?, country? }`, at most
      10), `ids` — government IDs, `{ id, kind, label?, number?, issuer?,
issued_on?, expires_on?, document_id? }`, `kind` one of `passport`,
      `national_id`, `driving_licence`, `residence_permit`, `tax_id`,
      `social_security`, `health_insurance`, `other`, at most 30 — and
      `custom` (`{ id, label, value?, hidden? }`, at most 50). No blood type
      and no allergies. Every ID's `number`, and every hidden custom field's
      `value`, is masked.
    - **Added:** `GET /api/v1/members/{id}/identity` → `{ member_id,
audience, can_edit: { shared, only_me }, versions: { shared, only_me },
shared, only_me }`, each part `{ fields, masked, filled, version,
updated_at }`: a masked value is left out of `fields` — no `number` in
      that ID, no `value` in that hidden custom field — and named in `masked`
      (`ids.<id>`, `custom.<id>`), so that a part sent back as it was shown
      keeps every value it was never shown; `filled` names what has a value, by key
      (`given_name`, `nationalities`, `ids.<id>`…), never a value. A part
      never written is `{}`, version 0. To anybody but the person, `only_me`
      and `versions.only_me` are null. An ID's `document_id` is left out for
      a reader who may not see that document. Anybody not given the record —
      another adult before the audience is `adults`, a viewer, a person in
      another household, an id that is nobody — is `404 not_found` ("That
      page does not exist."), the same in each case. A look at somebody
      else's record is a line in the activity log, once a sitting (ten
      minutes); one's own is none.
    - **Added:** `PUT /api/v1/members/{id}/identity` with `{ part, version,
fields }`, strict: the whole part, made from the `version` it was read at
      (0 for a part never written). Who writes: the person, both parts of
      their own (an owner, an adult or a teen; a viewer writes nothing, `403
forbidden`); an owner, the shared part of anybody's, people with no
      sign-in included. Another person's Only me part is `404` for everybody,
      at any version: nothing anybody else sends reaches it. A version moved
      on is `409 conflict` with `detail` `{"part", "version"}`, and nothing
      changes; two writes of a part at once, one is made and the other is
      `409`. What the writer was shown masked, or may not see, is kept: an
      entry's `number` (or a hidden custom field's `value`) left out keeps
      what it had, and null or blank clears it; an ID's `document_id` that
      the writer may not see stays, whatever is sent, and one they may see
      is kept when left out and cleared by null. A hidden custom field whose
      `value` is left out stays hidden, whatever `hidden` says: unhiding one
      takes its value, which only a reveal gives. A document linked anew must
      be one the writer may see (`422 validation_failed`). A part whose JSON
      would be more than 128 KiB (131,072 bytes) is `422 validation_failed`
      ("These details are too long to keep. Shorten some of them."), and
      nothing is written. Nothing different is no change: no new version, no
      line. `200` with the record as the writer is shown it. Each part has
      its own version: a change to Only me moves nothing anybody else is
      shown.
    - **Added:** `POST /api/v1/members/{id}/identity/reveal` with `{ part?,
keys }` (`part` defaults to `shared`; 1 to 100 keys) → `{ part, values }`:
      the masked values asked for, by key; a key naming nothing masked is
      left out. Another person's Only me part, and any record not given, is
      `404`, before anybody is asked who they are. Then it asks. Another
      person's numbers, whoever asks — an owner, or an adult or a teen the
      household's audience lets read them: **new** `403 step_up_required`
      with `action: "open_identity"`, a passkey or a code from an
      authenticator app, never the password; somebody with neither is
      refused outright, an owner `403 totp_required_for_owner` and anybody
      else **new** `403 two_step_required`, each "Turn on two-step sign-in to
      see another person's identity numbers." One's own numbers, owners
      included: **new** `action: "reveal_identity"`, any credential. Each
      reveal is a line naming the keys shown, never a value.
    - **Added:** `GET /api/v1/household/identity-audience` → `{ audience,
pending, can_change }`, for anybody signed in: `audience` is who reads
      other people's shared parts now — `owners_and_self` (the default),
      `adults` or `family` — and `pending` a wider one waiting for its
      notice, `{ to, requested_at, notice_until }`, or null. A client shows
      a widening waiting to everybody it is for; this is how every adult is
      told in the app (A34).
    - **Added:** `PUT /api/v1/household/identity-audience` with `{ audience
}`, owners only (anybody else `403 forbidden`, "Only an owner can change
      who sees identity details.", the capability `identity.audience`); an
      owner power (A54): `403 totp_required_for_owner` ("Turn on two-step
      sign-in to change who can see identity details.") for an owner with
      neither two-step sign-in nor a passkey, and **new** `action:
"identity_audience"`, a passkey or a code, never the password.
      Narrowing takes effect at once, withdraws a widening waiting, and
      expires the exports of everybody who no longer reads other people's
      details. Widening waits **72 hours**: `pending` is set, and from
      `notice_until` the wider audience reads — every request counts it from
      then, without anybody having to ask again; everything that reads the
      audience reads that one. Everybody with a sign-in but the owner asking
      — owners, adults, teens and viewers, whose details all gain readers —
      is told: in the app (`pending`), and by the operator's mail server
      where there is one (`FDV_SMTP_URL`), never by push, with nothing of
      anybody's details and the moment it applies on the household's clock,
      its zone named ("From Monday 5 October at 07:00 (America/Los_Angeles),
      …"). The mail is queued last, in the request's transaction: if it
      cannot be, nothing was asked, and asking again asks. Each may mark fields Only me meanwhile.
      Asking again
      for the same does not start the clock again; asking for another
      withdraws the one waiting, and the new one waits its own 72 hours;
      asking for the audience as it is withdraws one waiting. Refused, `409
member_cannot_be_told` ("Tariq cannot sign in just now, so could not be
      told, or mark anything Only me first. …"), while anybody with a
      sign-in, of any role, cannot sign in to be told (today: their account
      switched off, which no mail reaches either; from 5.28, a sign-in locked
      or paused after a restore). `200` with the audience as `GET` gives it.
    - **Changed (A54):** `FACTOR_STEP_UPS` adds `open_identity` and
      `identity_audience`: a client asking for either offers no password
      field. `reveal_identity` takes any credential. **Changed:** the message
      of `403 totp_required_for_owner` names what was asked for ("Turn on
      two-step sign-in to …"); for the account card it is as it was.
    - The activity log: **new** `identity.viewed` ("Mansoor looked at Sara's
      identity details"), `identity.revealed` ("Mansoor showed one of Sara's
      identity numbers", notable when it is somebody else's) with
      `detail.part` and `detail.keys`, `identity.updated` ("Sara changed
      their own identity details") with `detail.part` and `detail.keys` —
      which fields, never a value — each shown to the owners, the person it is
      about and whoever did it, nobody else, and a line about an Only me part
      to the person alone; the person sees a line whenever somebody else
      shows their numbers (A38). And `identity.audience_changed` ("Mansoor
      asked to let all adults see identity details from 5 October at 07:00",
      the moment on the household's clock; "…made identity details visible to
      the owners and each person only"; "…withdrew letting everyone in the
      family see identity details"), notable, with `detail.from`,
      `detail.to`, and `detail.notice_until` or `detail.withdrawn`, shown to
      everybody who reads the log: everybody it tells.
    - Restore: every notice still waiting is withdrawn, so a widening
      withdrawn since the backup cannot come back, and every household's
      audience goes back to `owners_and_self`. The report says how many
      notices were withdrawn (`noticesWithdrawn`) and, for each household,
      what its audience was (`identityAudiences`); the command line says it
      in words. Widening it again goes through the notice.
    - The database: 0049 adds the scope kind `identity` — the household's
      identity key, minted on the first write of a shared part, rewrapped by
      every master-key rotation as every scope key is. 0050 adds
      `household.identity_audience`; `member_identity (household_id,
member_id, part, sealed, dek_wrapped, wrapped_by_scope, filled, version,
updated_at, updated_by)`, each part AES-256-GCM under a fresh data key
      bound to `identity:<household>:<person>:<part>`, the data key wrapped
      under the identity key (shared) or the person's member key (Only me);
      and `notice_request (kind, subject, requested_by, requested_at,
notice_until, completed_at, withdrawn_at)`, a primitive for anything done
      only after the people it touches were told. Their rules: Only me rows
      are the person's alone, whoever asks (an owner's query with no WHERE
      clause finds none of anybody else's); each kind of caller is named —
      somebody signed in reads their own and the shared parts the audience
      in effect gives their role (`identity_audience_now()`,
      `identity_audience_sees()`), the vault itself everything, a share link,
      an upload link, a signed-out page and a caller who says nothing
      nothing; the person writes both parts of their own and an owner the
      shared part of anybody's. Neither table's rows are ever removed but
      with their person or household. Triggers keep each part's version,
      under the key of its part; keep a notice as it was asked, 72 hours at
      least, ending once; and refuse an audience wider than the one in
      effect — nobody widens before the notice runs out, the vault itself
      included. The restore check knows the triggers, asks for the rules that
      say who writes by name and command, and tries them in a transaction it
      rolls back: a viewer changes no identity details of their own, a teen
      with the whole family the audience nobody else's, and nobody signed in
      but an owner asks for a notice.
    - `@fdv/shared`: the field catalogue (`IDENTITY_FIELDS`, `IdentityFields`
      and its entries, `IDENTITY_ID_KINDS`), `IDENTITY_MAX_BYTES`,
      `identityTooLong`, `IDENTITY_TOO_LONG`, `maskIdentity`,
      `identityFilled`, `revealIdentity`, `mergeIdentityWrite`,
      `identityChanges`, `IDENTITY_AUDIENCES`, `IDENTITY_NOTICE_HOURS`,
      `IdentityView`, `IdentityWrite`, `IdentityReveal`,
      `IdentityAudienceView`, `canSeeIdentity` and `canEditIdentity` beside
      `canSee`, `identityAudienceSees`, and the capability
      `identity.audience` (owners). `@fdv/client`: `identity`,
      `updateIdentity`, `revealIdentity`, `identityAudience` and
      `setIdentityAudience`; the fake keeps each part and its version, and
      the audience with its 72 hours.
  - Identity on the web, and in the export (5.27). No route changes; the
    export's contents do.
    - The export holds the people the requester may have (A68):
      `people/<name>.jpg`, each photo they may see (owners, adults and
      teens everybody's; a viewer their own), and `identity/<name>.json`,
      each identity record they may read when it is built — the person's
      own, and others' as `canSeeIdentity` gives them under the audience in
      effect then. `index.json` gains `people`, `{ id, name, photo,
identity }` for everybody, the paths null where the export has none,
      and `index.html` a section for each. A record is `{ person,
member_id, shared, only_me? }`, each part `{ fields, masked? }`.
    - The requester's own record is whole: both parts, every number.
      Anybody else's is their shared part as `GET …/identity` shows it, with
      every ID number and hidden field left out and named in `masked` — the
      vault shows those only to whoever confirms it is them with a passkey
      or a code (A54), each a line the person sees (A38), and an export is
      asked for with any credential. Another person's Only me part is in no
      export. An ID's `document_id` is kept only where the requester may see
      that document.
    - The command line's restore summary says who can see identity details
      went back to the owners and each person, and what it was.
    - **Changed:** a person who takes a field out of their own shared part
      — into Only me, or away — ends every export anybody else asked for
      (`expires_at` now), as making a document Only me does: those were
      built while they could read it. An owner's change to somebody else's
      shared part ends none.
    - **Changed:** a role change that takes away sight of other people's
      identity details under the audience in effect ends that person's
      exports, beside the rule for the adults' documents: an owner who steps
      down to adult, or is made an adult by an owner change carried out,
      while the audience is the owners and each person.
    - **Changed:** a restore ends every export still to be downloaded, as it
      ends every session: one made under a wider audience would otherwise be
      served again. The report counts them (`exportsExpired`), and the
      command line says so.
  - Lock a sign-in (5.28, `features.member_admin`).
    - **Added:** `features.member_admin` in the capability document, `true`.
      Absent from older vaults, which lock nobody.
    - **Added:** `POST /api/v1/members/{id}/lock` with `{ until?, end_links?,
note? }`, strict: `until` an ISO moment with its offset, in the future and
      within a year (`LOCK_MAX_DAYS`, 365), or left out or null for "until an
      owner unlocks it"; `end_links` true to take their links and requests
      back for good rather than pause them; `note` (trimmed; blank is none;
      500 characters at most, `LOCK_NOTE_MAX`) for the owners, never shown
      to the person. `200` with `{ member_id, suspension: { reason: "locked",
since, until, note, by } }`, `by` the locking owner's name. Owners only
      (A52; the capability `member.suspend`). Refused, in this order: what
      was sent, `422 validation_failed`; anybody but an owner, `403
forbidden` ("Only an owner can lock or unlock someone's sign-in."); an
      owner power (A54), as the account card is — `403
totp_required_for_owner` for an owner with neither two-step sign-in nor a
      passkey, otherwise `403 step_up_required` with `action:
"manage_sign_ins"`, a passkey or a code, never the password; a person with
      no sign-in, or nobody, `404 not_found` ("They have no sign-in to
      lock."); oneself, `422 validation_failed` ("You cannot lock your own
      sign-in."); an owner, `409 owner_notice_required` (A50: "… one owner's
      sign-in is never locked by another. Ask for their role to be changed
      first — that takes seven days, and they are told about it."); somebody
      locked already, `409 already_locked`; an end gone by, or more than a
      year off, `422 validation_failed`. Somebody paused after a restore may
      be locked: the lock takes the pause's place. What a lock does, in one
      transaction (A51): every session of theirs ends, with the reason
      `suspended`, and every device with it (their phones are pushed
      `session_ended` once it commits); the invitations they sent are taken
      back and their reset links used up; their exports stop being
      downloadable; their share links, collection links and requests to send
      documents stop answering — `404 link_not_valid` to whoever holds one,
      as any link that has stopped, and a page open with one stops at its
      next request — and answer again, as they were, once the lock ends;
      with `end_links` those still live are taken back instead (a
      `share.revoked` or `upload_request.revoked` line each), and stay so —
      one that has run out, or locked itself after ten wrong tries, is left
      as it ended, with no line; a wider audience for
      identity details still waiting is withdrawn (5.26: an
      `identity.audience_changed` line with `detail.withdrawn`). Once it
      commits, what was sent for them alone to review moves to the owners
      (`incoming.move`, 5.23), and its request closes — a lock alone does
      that: a pause after a restore takes nobody's right to review away, and
      what was sent for them waits, untold, until they are turned back on.
      The person is emailed, with nothing secret and not the note; the other
      owners are told.
    - **Added:** `DELETE /api/v1/members/{id}/lock` — the lock ends now:
      `204`. Asked and refused as a lock is; somebody not locked (never,
      past its end, or paused after a restore) is `409 not_locked`. Their
      links and requests that were not taken back answer again, and they
      sign in as before; the person is emailed, the other owners told.
    - **Added:** a lock with `until` ends by itself: from that moment every
      read takes it as over — signing in, their links and requests, the
      account card, who can be told of a widening — with nothing written and
      nothing to run. The next lock writes over it.
    - **Added:** `GET /api/v1/members/{id}/account` gains `suspension` — `{
reason, since, until, note, by }` while their sign-in is locked
      (`reason: "locked"`) or paused after a restore (`reason: "restored"`,
      `by` null), null otherwise — and `max_offline_days`, how many days a
      phone may go on showing the Essentials it keeps without reaching the
      vault (FDV_OFFLINE_MAX_DAYS, the `max_offline_days` a phone is given):
      what a phone that never reconnects keeps after a lock. Both absent from
      older vaults.
    - **Added:** `403 membership_suspended`, with `error.reason` `locked` or
      `restored`, for a sign-in refused while it is locked or paused — said
      only once the password, the code (with two-step sign-in, at `POST
/auth/mfa`; the password step still answers `mfa_required`) or the
      passkey is proven, so it tells nobody else which accounts there are.
      A wrong password is still `401 invalid_credentials`. Its message says
      until when, on the household's clock ("An owner has locked your
      sign-in until Monday 5 October at 07:00 (Europe/London). …"). Treat a
      reason never heard of as paused.
    - **Added:** `401 session_ended` gains the reason `suspended`: a session
      ended by a lock, and any request or refresh of a session whose person
      is locked or paused after a restore. A client says the person's sign-in
      is paused, not that something went wrong; older apps wipe as for every
      reason but `expired`.
    - **Changed:** a switched-off account's passkey sign-in is refused (`401
passkey_rejected`), as its password always was; it went straight on.
    - **Changed:** `PUT /household/identity-audience` refuses a widening, `409
member_cannot_be_told`, while anybody with a sign-in — of any role — is
      locked or paused after a restore, as for a switched-off account.
    - **Changed:** `POST /members/{id}/role` making a locked or paused person
      an owner is `409 locked`: unlock them, or turn them back on, first.
    - **Changed:** a link or a request whose maker's sign-in is locked or
      paused after a restore has `state: "paused"`: it works again by itself
      once they can sign in, and no owner turns it on — `GET /after-restore`
      lists only a restore's own pauses, and `POST /shares/{id}/resume` on
      one is `404`. Why is said to an owner and to its maker alone:
      `ShareView.paused_reason` and `UploadRequestView.paused_reason` gain
      `locked` (their sign-in is locked) and `sign_in_paused` (it waits after
      a restore), with `paused_at` when that began. Anybody else is given
      `paused_reason: null` and `paused_at: null`, and a link's `summary`
      says only that it is paused: a lock is the owners' and the person's to
      know (A51). A link or request turned back on after a restore whose
      maker still waits answers `state: "paused"`, `sign_in_paused`; one
      whose maker's lock the restore kept answers `locked`. Say what it
      still waits for from the answer, not that it works again, and offer
      turning one on only for `paused_reason: "restored"`. Treat a reason
      never heard of as paused.
    - **Changed: a restore pauses every sign-in but the owners'** (A55). A
      backup cannot know of a lock made after it, nor of a sign-in taken away
      since; so after a restore each person but the owners waits, `reason:
"restored"`, for an owner to turn their sign-in back on. A lock in force
      the backup holds, on somebody who is no owner, stays a lock, and loses
      any end of its own (it may have been made longer since); one past its
      end is over — paused like the rest, or, on somebody since made an owner,
      cleared away — and an owner's is left as it is. A backup from
      before 0051 is brought up to date, then paused. The report says how
      many wait (`signInsPaused`) and how many locks it kept (`locksKept`),
      and the command line says why. The restore fails, closed, if any
      sign-in but an owner's is left open, or a household is left with no
      owner who can sign in.
    - **Added:** `GET /api/v1/after-restore` gains `sign_ins`: `[{ member_id,
display_name, role, paused_at }]`, every sign-in a restore paused, for an
      owner (anybody else, `[]`); its role is shown to confirm, and 5.33 adds
      a viewer's restriction beside it. Absent from older vaults. **Added:**
      `POST /api/v1/members/{id}/resume` turns one back on: `204`. Owners
      only (`restore.review`, "Only an owner can turn things back on after a
      restore."), asked as a lock is (`manage_sign_ins`); somebody not paused
      by a restore is `409 not_paused` (a lock is unlocked, not resumed).
    - Alerts, reminders and digests go to nobody whose sign-in is locked or
      paused, as to nobody switched off; only what is about their own sign-in
      — the lock, and its end — reaches them.
    - Somebody made an owner whose lock ran out by itself has what was left
      of it cleared, whoever makes them one: an owner is never unlocked, and
      a restore would otherwise have found it.
    - The activity log: **new** `member.locked` ("Mansoor locked Sara’s
      sign-in until 5 October at 07:00, and ended their links for good") with
      `detail.until`, `detail.end_links` and how many sessions, invitations,
      links, requests and exports it ended (`detail.widening_withdrawn` when a
      widening was), never the note; and `member.unlocked` ("Mansoor unlocked
      Sara’s sign-in"; with `detail.reason: "restored"`, "… turned Sara’s
      sign-in back on after the restore"). Both notable, for the owners and
      the person they are about, nobody else.
    - The database: 0051 adds to `account_household` `suspended_at`,
      `suspended_by`, `suspended_until`, `suspend_reason` (`locked` or
      `restored`) and `suspend_note` (500 characters at most), and
      `suspension_in_effect(at, until)`, which every read of one asks. The
      owner floor (`assert_owner_remains`, now 0051's) asks for an owner who
      can sign in — not locked, not paused — however the change is made: the
      API, the vault itself, a restore, a statement by hand. The trigger
      `account_household_suspension` lets only an owner signed in change a
      suspension, never their own, never another owner's (A50), and lets
      nobody signed in make a locked person an owner. `app_shared_document()`,
      `app_live_share()` and `app_live_upload_request()` (now 0051's) give a
      link or a request nothing while its maker's sign-in is suspended; and
      `upload_requests_end_for_lock()` takes back a locked person's requests,
      with the owner's rights, for a lock with `end_links`. The restore check
      knows the new trigger.
    - `@fdv/shared`: `MemberSuspension`, `SuspendReason`, `MemberLock`,
      `PausedSignIn`, `LOCK_MAX_DAYS`, `LOCK_NOTE_MAX`, `suspensionInEffect`,
      `MemberAccount.suspension` and `max_offline_days`, the capability
      `member.suspend` (owners), and `features.member_admin`. `@fdv/client`:
      `lockMember`, `unlockMember`, `resumeMember`, and `afterRestore`'s
      `sign_ins`; the fake locks and unlocks, ends a locked person's sessions
      with `suspended`, refuses their right password with `403
membership_suspended`, takes a lock past its end as over, and pauses
      sign-ins as a restore does (`pauseSignIns()`).
  - A password reset the owner starts (5.29, D5, A48–A50).
    - **Added:** `POST /api/v1/members/{id}/password-reset` with `{
stop_now? }`, strict. Owners only (the capability `member.reset_password`:
      "Only an owner can start a reset of someone's password."), and an owner
      power (A54) asked as a lock is — `403 totp_required_for_owner` for an
      owner with neither two-step sign-in nor a passkey, otherwise `403
step_up_required` with `action: "manage_sign_ins"`, a passkey or a code,
      never the password. Refused, in this order: what was sent, `422
validation_failed`; anybody but an owner, `403 forbidden`; the owner
      power; a person with no sign-in, or nobody, `404 not_found` ("They have
      no sign-in to reset."); oneself, `422 validation_failed`; an owner, `409
owner_notice_required` (A50); somebody locked, or paused after a restore,
      `409 locked`; `stop_now` where no link can reach them (`operator`, below),
      `409 stop_now_unavailable`, with nothing done. `200` with `{ member_id, path, stop_now, link?,
expires_at?, command? }`, where `path` is the way it went:
      - `mail` — whoever runs the server set `FDV_SMTP_URL`: a link that
        works once, for an hour (`expires_at`), goes to the person's own
        sign-in address by that mail server alone, never the household's,
        by email alone. The answer and the activity log carry no link.
      - `handover` — no operator mail, and the person keeps nothing private:
        no Only me document (in the Trash too, or removed for good), note or
        detail; no Only me identity part, whatever it holds (a label alone
        too); no request to send documents that they alone review, in any
        state — taken back, closed, run out — until the worker removes it,
        nor any file sent through one that is still kept while the request is
        still theirs to review (one moved to the owners is not); no export that has
        not run out; no Only me collection, deleted too. The answer's `link`
        (`/reset#…`) is shown this once, and works once, for an hour. It
        stops working — `404 reset_not_valid`, as any dead link, saying
        nothing of why — if the person keeps anything private, or has been
        made an owner, by the time it is spent: asked again as it is.
      - `operator` — anybody else: no link is made. `command` is what
        whoever runs the server types: `docker compose exec api node
apps/api/dist/cli.mjs reset-password '<their address>'`, the address
        quoted for a POSIX shell (each `'` written `'\''`), so it is passed
        whole and as it is.

      The answer says only which way, never what was found. A teen follows
      the same rule (A49). With `stop_now`, on `mail` and `handover` only,
      their password stops working at once and every session of theirs ends
      (`401 session_ended`, reason `revoked`; their phones are pushed
      `session_ended`): nobody is given a password (A48), and they choose one
      through the link. A passkey of theirs still signs them in until the link
      is spent; a lock is what keeps somebody out. Spending any link signs
      them out everywhere, removes their passkeys and leaves two-step sign-in
      to be asked for, as before. The person is told — by the link's own
      mail, or by a mail with no link — and the other owners are told
      (`owner_change`). Once a `handover` link is spent, the person's mail says
      an owner was given it, and to set a password of their own.

    - **Added:** `GET /api/v1/members/{id}/account` gains `reset_path`:
      `mail`, `handover` or `operator`, which way a reset would go now; null
      for an owner, or somebody locked or paused. Absent from older vaults,
      which have no such reset. Treat a value never heard of as `operator`.
    - **Added:** `GET /api/v1/me` gains `reset_notice` — `{ by, at, spent_at,
passkeys_since, two_step_since, links_since }`: the owner who was given a
      link to hand over for this sign-in (`by` null once their sign-in is
      gone) and when; when such a link was last spent (null while none has
      been); and what was added to the sign-in since — each passkey `{ label,
added_at }`, when two-step sign-in was turned on (null if it was not), and
      each share link made as them that still works `{ title, made_at }` — until the
      person says they saw it with **`DELETE /api/v1/me/reset-notice`** (`204`,
      also when there is nothing to see). Null otherwise; absent from older
      vaults. And `handover_since`: when such a link was last spent, null if
      never.
    - **Changed: after a hand-over link is spent, every change of the
      password, and every reset, removes each passkey and two-step sign-in
      added to the sign-in since, and ends each share link made as them since**
      (document and collection links still working, each with a
      `share.revoked` line) — whoever spent the link chose the password and
      could have added them. Not only the first change: an owner could change
      it first, add a passkey, and then hand the person a password. The
      person's own added since go too (a client says so before the change,
      from `handover_since`); `auth.password_changed`'s
      `detail.passkeys_removed`, `detail.two_step_removed` and
      `detail.links_removed` say what went. A reset keeps two-step sign-in
      turned on after the last change of the password, which may be the
      person's own: a reset leaves two-step sign-in to be asked for.
    - **Changed:** a change of the password holds the person's sign-in while
      it is made, as a reset and a lock do: a passkey added, two-step sign-in
      turned on, or another change, from a session it ends, waits for it and
      is then refused, `401 session_ended`.
    - **Added:** `POST /api/v1/password-resets/lookup` (and its path form)
      gains `issued_by`: `self`, `operator` or `owner`; `issued_by_operator`
      is true for an owner's link too. Absent from older vaults.
    - **Changed:** every reset link spent — the person's own, an owner's, the
      command line's — now also ends the person's exports
      (`auth.password_reset`'s `detail.exports` says how many).
    - **Changed:** `401 session_ended`, with the reason the session ended
      for (`revoked`, or `suspended` for a lock), also answers a request that
      waited for a reset, a stopped password or a lock to end the session it
      came from: one that would have made something private for its person, a
      password change, a passkey added, two-step sign-in turned on. None of
      them is made.
    - **Changed:** a sign-in whose password or passkey was proven just before
      a reset, or a stopped password, commits opens no session: `401
invalid_credentials` (a password) or `401 passkey_rejected` (a passkey),
      as for a wrong one. Checked again where the session opens.
    - The activity log: **new** `member.reset_started` ("Mansoor made a
      one-time link to reset Sara’s password, and stopped their password
      now"; "… sent Sara’s sign-in address a password reset"; "… asked for
      Sara’s password to be reset by whoever runs the vault") with
      `detail.path`, `detail.stop_now` and how many sessions it ended, never
      a link. Notable, for the owners and the person it is about, nobody
      else.
    - The database: 0052 lets `password_reset.issued_by` be `owner`, and adds
      `household_id`, `issued_by_account`, `handover` and `told_at`; a rule
      for somebody signed in (`password_reset_account`) reaches their own
      reset links, and an owner those of their household's people, no other;
      and an owner's reset is read by no caller in another household
      (`password_reset_household`); `account.handover_spent_at` says when a
      hand-over link was last spent, and `account.password_changed_at` when the
      password was last changed (not reset); `handover_links_end(account)` ends
      the share links made as them since, with the owner's rights, for the
      account itself or the reset of it spent this very transaction. `member_holds_private(account)` answers
      yes or no, with the owner's
      rights, to an owner or to the reset being spent for that account, and
      refuses anybody else; `password_reset_expire_exports(account)` ends the
      exports of the account whose reset this very transaction spent. Writing
      anything private for somebody (`member_private_gained`, on documents,
      collections, identity parts, requests, incoming files and exports)
      waits for a reset being spent for them, and is refused for a session
      that ended meanwhile, with the vault's own SQLSTATE `FDV01` (no other
      error is answered as a session's end). The restore check knows the new
      triggers and the rule; a restore ends owners' links with every other.
    - `@fdv/shared`: `ResetPath`, `OwnerResetInput`, `OwnerResetResult`,
      `ResetNotice`, `RESET_LINK_MINUTES`, `resetCommand`, `shellQuoted`,
      `MemberAccount.reset_path`, `Me.reset_notice`, `Me.handover_since`,
      `ResetPreview.issued_by`
      and the capability `member.reset_password` (owners). `@fdv/client`:
      `startPasswordReset` and `dismissResetNotice`; the fake starts a reset
      by the way its `operatorMail` and `keepsPrivate` say, stops a password
      with `stop_now` (refusing it on `operator`), and keeps the notice until
      it is dismissed.
  - Role changes reach every device; sign out everywhere (5.30,
    `features.sign_out_everywhere`).
    - **Added:** `features.sign_out_everywhere` in the capability document,
      `true`. Absent from older vaults.
    - **Added:** `DELETE /api/v1/members/{id}/sessions` signs somebody out
      everywhere (A53): `200` with `{ member_id, sessions_ended }`. Every
      session of theirs ends — `401 session_ended`, reason `revoked`, to its
      access and refresh tokens alike — with its offline grant, and every
      device of theirs here; their phones are pushed `session_ended` once it
      commits. Their sign-in is as it was: they sign in again with their own
      password. A co-owner too, who is emailed; anybody else it is about is
      emailed as well (no push: their devices went with their sessions).
      Oneself: every session but the one asking, as a password change does.
      Owners only (the capability `member.sign_out`): anybody else `403
forbidden` ("Only an owner can sign someone out everywhere."), oneself
      included. An owner power (A54), asked as a lock is: `403
totp_required_for_owner` for an owner with neither two-step sign-in nor a
      passkey, otherwise `403 step_up_required` with `action:
"manage_sign_ins"`, a passkey or a code, never the password. Nobody with a
      sign-in: `404 not_found` ("They have no sign-in to sign out.").
    - **Added:** `RoleChangeResult.effects` — what a role change did besides
      the role, each `{ effect, count }`, only what happened (`[]` for
      nothing, and for a change that did not happen or waits its seven
      days): `offline_ended` (the sessions whose offline grant ended),
      `requests_closed`, `exports_ended`. On `POST /members/{id}/role`, `POST
/me/step-down` and `POST /owner-changes/{id}/complete`. Its `message`
      says them too ("Wes is now a teen. Their phone removes the Essentials it
      keeps at its next sync."). Absent from older vaults; treat an effect
      never heard of as something it did. `@fdv/shared`'s
      `roleChangeEffects(from, to)` says which a change may do, before it is
      made.
    - **Changed:** a role change that takes sight away — an owner or an adult
      made a teen or a viewer, anybody made a viewer (`reducesSight`) — ends
      the offline grant of every session of theirs: `GET
/offline/essentials` answers `items: []` and `grant: null` at the phone's
      next sync, so it removes what it keeps (older phones already take no
      grant as an empty set, 4.9). Keeping Essentials again asks for the
      password, as ever. And a viewer is given no grant whatever their
      session holds.
    - **Changed:** a role change that takes away `upload_request.create`
      closed their requests already (A39); it now says how many, and a line
      says so. Only live ones are counted, and have an `upload_request.closed`
      line: one that had run out, or locked itself after ten wrong tries, is
      closed too, with no line, as for any change that takes asking away
      (0053 narrows what `upload_requests_close_lost()` returns).
    - **Changed: token families.** Every refresh token names its session:
      `household.session.secret`, the secret 16 random bytes and 16 of an
      HMAC under a key derived from the master key. Any token the vault made
      for a live session, presented once it has been replaced, ends the
      session as `reused` — not only the token just replaced: a thief who
      spends a stolen token and then its successor before the owner does
      loses the session when the owner's token comes in, whichever is
      presented second. The 30-second grace for an answer that never
      arrived is unchanged. A token that names a session but whose tag is
      not the vault's ends nothing (`revoked`). Treat refresh tokens as
      opaque, as ever: a token from before (`household.secret`) still
      refreshes, and is answered with one of a family; the vault keeps it
      with the tokens a grace touched, so it too ends the session if it is
      ever presented again. A spent token of a session that has ended says
      why it ended, as the token just replaced always did.
    - **Changed: trusted proxies.** `FDV_TRUST_PROXY` gains `network`, the
      new default: `X-Forwarded-For` is believed only from the networks the
      API's own container is on (nginx and Caddy in the compose setup),
      never from a device on the LAN, and only the one address that peer
      wrote last: a proxy of one's own must overwrite the header, not add to
      it. `private` (the old default, every
      private address), `all` and `none` stay. nginx passes on the address a
      request came from and nothing the caller wrote; the TLS overlay's
      Caddy sends `/api/*`, `/healthz` and `/readyz` to the API itself, and
      binds `:8080` to `127.0.0.1`; there Caddy bounds a request's headers (10
      seconds), its whole body (30 minutes) and an idle connection (2
      minutes), as nginx did. An `X-Forwarded-For` entry that is not an
      address is not believed — the address recorded is the last good one —
      where it was a `500`.
    - **Changed:** an upload over the size limit (`POST /documents/{id}/versions`,
      `POST /capture`) is answered `413 too_large` as before, and if the
      client is still sending five seconds later the connection is closed;
      until now the rest was read to nowhere for as long as it came.
    - The activity log: **new** `member.signed_out_everywhere` ("Mansoor
      signed Sara out everywhere"; oneself, "… signed out of every other
      device") with `detail.sessions` (and `detail.self`), notable;
      `member.offline_ended` ("Mansoor changed Wes’s role, so their phone
      stops keeping Essentials") with `detail.sessions`; and
      `member.requests_closed` ("… so their request to send documents
      closed") with `detail.requests`. Each for the owners, the person it is
      about and whoever did it, nobody else. The role change's own line keeps
      its audience.
    - `@fdv/shared`: `SignedOutEverywhere`, `RoleChangeEffect`,
      `RoleChangeEffectDone`, `RoleChangeResult.effects`, `reducesSight`,
      `roleChangeEffects`, the capability `member.sign_out` (owners), and
      `features.sign_out_everywhere`. `@fdv/client`: `signOutEverywhere`;
      the fake signs people out everywhere, and ends a session when any token
      it has spent is presented again.
  - The restriction, enforced by the database (5.32, D6, A56–A59). No route
    changes yet: 5.33 adds `PUT`/`DELETE /members/{id}/access` and the
    screens. Older phones simply see fewer documents.
    - **Added:** `GET /api/v1/after-restore`'s `sign_ins[]` gain
      `restriction`: `{ summary }`, a restricted viewer's restriction in a
      sentence ("Restricted: sees 1 person's documents of 2 kinds and 1
      collection. Adults-only documents included."), shown to confirm beside
      the role (A55); `null` for somebody with none. It counts only
      collections that grant something (for Everyone, not deleted), and says
      so when every kind, or every person, it named has been deleted since
      ("… so it gives no documents by person or kind"). Absent from older
      vaults.
    - **Changed:** a restricted viewer is given, by every route, only what
      their restriction grants — the database narrows each table, so a list,
      a count, a search, a page, a file, a reminder, a link or a digest that
      does not ask still cannot reach outside it. Within the ceiling (the
      household's documents; Adults only ones when an owner allows it, D6;
      their own Only me ones; never somebody else's Only me): their own
      documents, those of the people named and the kinds named together
      (A56), and those in a granted collection while it is for Everyone and
      not deleted; a document of nobody's only with the checkbox (A57).
      Deleting a person or a kind that is named only narrows: once every one
      named is gone, that part gives nothing. Nothing at all once the
      restriction's end date has passed. People: themselves, those named,
      and the owners of what they can see, and what hangs off a person
      follows them (sign-ins, their accounts, invitations, keys, dismissed
      suggestions); sessions, devices, known devices and notification
      settings only their own; no collection but those granted and their
      own; identity details, their own only; none of the household's
      answers; kinds of document, the built-ins and those granted or in use
      on what they can see; exports, their own; a link's sessions as the
      link is given; lines of the activity log about a document, a reminder,
      a person, a kind or a collection as that is given, and any other only
      their own.
    - **Changed:** who may see Adults only documents is worked out once for
      each sign-in (`seesAdults`): the role's `document.see_adults`, or a
      viewer whose restriction an owner lets include them. Every copy of the
      visibility rule — the document list, search, tags, issuers, reminders,
      collections, suggestions, counts, links, the digest and the export —
      reads it. An unrestricted viewer sees no Adults only document, as
      before.
    - **Changed:** a restriction stands only beside a viewer's role (A58).
      Changing a restricted person's role to anything else, giving their
      sign-in back as anything else, or inviting them as anything else is
      refused with **new** `409 restricted` ("… access is limited to some
      documents. Remove their limits first."), and accepting such an
      invitation is refused the same way.
    - **Changed:** a link lends no more than its maker may see now. A link
      made by somebody restricted since gives only what their restriction
      gives (a document outside it, or a collection, gives nothing: `404` as
      for any link that has stopped). To an owner and to its maker,
      `GET /shares` lists it as `paused` with **new** `paused_reason:
"limited"` ("Paused: the access of whoever made it is limited, and it
      gives nothing outside what they may see now."); anybody else is told
      it is paused. Treat a reason never heard of as paused, as before.
    - The database: 0054 adds `access_restriction`, keyed on the person (not
      on their sign-in: taking it away and giving it back keeps it, and asks
      the owners to confirm it again, `reconfirm_since`), with
      `include_adults_only`, `include_no_person_docs`, `limits_people`,
      `limits_types`, `expires_at`, `created_by`, `updated_at` and
      `private_confirmed_at`; and `access_restriction_member`, `_type` and
      `_collection`. Owners read and write them, the person reads their own;
      a new one is for a viewer only, one for somebody who keeps Only me
      documents needs `private_confirmed_at` (A59), and nobody restricted is
      given another role (`account_household_restricted_role`, SQLSTATE
      `FDV02`). `app_restricted()`, `app_grant()` (the caller's grant, read
      once a statement), `app_granted_documents()`, `app_granted_people()`,
      `app_granted_collections()` and `app_granted_types()` answer with the
      owner's rights; `doc_in_grant()` is the rule itself, a pure function
      of a grant and a document, with no rights of its own. A restrictive
      rule on every table a document's rows hang from, and on the family's
      own, asks them. `app_grant_of()` and `maker_lends()` read anybody's
      grant and are granted to nobody; `share_link_lends()` answers whether a
      link's maker still lends what it was made for, and
      `app_shared_document()`, `app_live_share()` and `app_link_documents()`
      (now 0054's) ask `maker_lends()`. The restore check knows the new rules
      and triggers, fails if any is missing or if the application role can
      run `app_grant_of()`, and asks each restricted person's documents as
      them.
    - `@fdv/shared`: `seesAdults`, `restrictionMayWiden`, `mayBeRestricted`,
      `AdultsGrant`, `canSee`'s `seesAdults`, `restrictionSummary`,
      `RestrictionCounts`, `RestrictionSummary`, `PausedSignIn.restriction`
      and `ShareView.paused_reason`'s `limited`.
  - Limit what a viewer can see (5.33, `features.access_restrictions`; D6,
    A17, A27, A29, A56–A59). Older phones simply see fewer documents.
    - **Added:** `PUT /api/v1/members/{id}/access` with `{ people[],
types[], collections[], include_adults_only, include_no_person_docs,
expires_at, limits_people?, limits_types?, confirm_private? }` (each
      optional; a list left out is none, a checkbox false, the end none)
      limits a viewer to that grant, or changes their limits, and answers
      `MemberAccess`: the grant, `limits_people` and `limits_types`,
      `summary` (the sentence `restrictionSummary` makes), `reconfirm_since`,
      `private_confirmed` and `updated_at`. `limits_people` and
      `limits_types` say whether it names people, or kinds, at all: true
      whenever one is named, and still true once every one it named has been
      deleted — then it gives nothing by person or kind (R532-01). Send them
      back as `MemberAccess` gave them. An empty list never clears one by
      itself: left out, it stays as it is; only `false` lets an empty list
      mean anybody's, or any kind. `DELETE` takes the limits off (`204`, also
      when there were none); the viewer then sees every family document but
      the Adults only ones. Both are owners only and an owner power (A54),
      with **new** step-up action `limit_access`. A PUT is refused in this
      order: anybody but an owner `403 forbidden`; a body of the wrong shape
      `422`; an owner with neither two-step sign-in nor a passkey `403
totp_required_for_owner` ("Turn on two-step sign-in to limit what a
      viewer can see."), and any other without a passkey or a code within five
      minutes `403 step_up_required` (`limit_access`; `FACTOR_STEP_UPS` lists
      it), never the password; nobody of the family `404`; anybody but a
      viewer (or somebody with no sign-in) `409 not_a_viewer`; what the grant
      names `422` (people, kinds and collections of the family, a collection
      for Everyone, an end in the future); somebody who keeps Only me
      documents `409 confirm_private` until it is sent again with
      `confirm_private: true` — they are then told by email (A59), once, or,
      with no sign-in then, when their sign-in is given back. Putting the
      same grant again after their sign-in was given back confirms it
      (`reconfirm_since` becomes null) — its end too, even one that has
      passed, which stays ended; a new end in the past is refused. Taking the
      limits off clears it too. A change applies from the viewer's next
      request. A change that lets a flag go, as any widening, is logged as
      `access.changed`, never as a confirmation.
    - **Added:** only a collection for Everyone may be granted (A17): any
      other is `422 validation_failed` with a sentence ("“Teen papers” is for
      Teens and up, so it cannot be given to a viewer. Only a collection for
      Everyone in the family can be."; `onlyEveryone` in `@fdv/shared`). A
      collection whose audience changes away from Everyone, or that is
      deleted, leaves every grant in the same transaction, and is not given
      again by itself should it be made Everyone, or brought back. A deleted
      collection sent in a grant is left out, not refused; `MemberAccess`
      names only collections that still grant.
    - **Added:** `GET /api/v1/members/{id}/access/preview` counts a grant not
      yet saved — `?people=a,b&types=x,y&collections=c&include_adults_only=true&include_no_person_docs=false&expires_at=…`
      (lists comma-separated; `limits_people` and `limits_types` too) — by
      the rule itself, as a PUT would write it, and answers `{ documents,
keeps_private? }`: what they would then see out of the Trash, but for
      their own Only me documents, whose number is told to nobody else.
      `keeps_private` says there are some, and is there only for an owner
      whose session gave a passkey or a code within five minutes. Only
      somebody who could be limited is counted: anybody else `409
not_a_viewer`. `GET /api/v1/access/preview` counts for somebody not yet
      in the family, who owns nothing. An owner's, or an adult's (who may
      invite a viewer) without Adults only documents (`403`); anybody else
      `403`.
    - **Added:** `GET /me` gains `restriction`: for a restricted viewer, `{
summary, people[{ id, display_name }], types[{ key, label }],
collections[{ id, name }], include_adults_only, include_no_person_docs,
expires_at }`, in their own words ("You can see: Tax return documents for
      Ahmed, the collection “For the accountant” and your own."), naming
      only what the vault gives them now; `null` for anybody else.
    - **Added:** `GET /members` gains `restriction: { summary } | null` on
      each person, for owners alone; absent for anybody else. `GET
/members/{id}/account` gains `access`: a viewer's `MemberAccess`, or
      `null`.
    - **Added:** an invitation (`POST /invitations`, `POST
/members/{id}/invite`) takes `restriction`, a grant as above, for a
      viewer only (`422` otherwise), checked as the inviter sees the family.
      Accepting it applies it in the same transaction that makes the
      sign-in, so the viewer is never unrestricted for a moment; what it
      names that was deleted since (or a collection no longer for Everyone)
      is left out, and what it named still narrows. Its `limits_people` and
      `limits_types` follow the rule a PUT does: left out with an empty list,
      they keep what the person's limits say now. An owner's replaces
      limits set on that person before the invitation was made; limits set
      after it, or any already there for an adult's, stay, and the owners
      are asked to confirm them. The invitation list's items gain `limited`.
    - **Changed:** an adult inviting a viewer must give `restriction` — an
      unrestricted viewer invitation from an adult is refused `403
forbidden` ("Only an owner can invite a viewer who sees every family
      document. Choose what they can see.") — and may not include Adults
      only documents (`403 forbidden`, A27). Owners may still invite an
      unrestricted viewer.
    - **Changed:** a restricted viewer's `GET /collections` and `GET
/collections/{id}` (and `GET /documents/{id}/collections`) give the
      collections for Everyone granted to them, with the documents in them
      they are given (A17, U515-11); until now a viewer was given only
      collections they had made. A viewer with no limits is given none, as
      before.
    - **Changed:** a sign-in given back to somebody whose limits were set
      while it was away says so in its email: "An owner has limited what you
      can see in the vault: only the documents they have given you, and your
      own." — nothing of what is given.
    - **Added:** `POST /collections/{id}/items` answers `warnings`: one
      sentence for each viewer given the collection who will now see what
      was put in ("Jane (viewer) will be able to see this.", "… these.", "…
      2 of these."); absent when there is nobody.
    - The activity log: **new** `access.restricted` ("Mansoor limited what
      Val can see", with an end and Adults only said; "…, as they accepted
      their invitation" for an invitation's, as its inviter),
      `access.changed` ("… changed what Val can see"; "… confirmed what Val
      can see" when the same limits were put again after a sign-in was given
      back) and `access.removed` ("… took the limits off what Val can
      see"), notable, each for the owners, the person and whoever did it.
      They say how many people, kinds and collections, never which.
    - **Added: push** `{ v: 1, type: "notice" }` (5.26's notice, a follow-up
      from 5.31): everybody told of a widening of who sees identity details
      is pushed the word and nothing else — not whose details, who asked or
      from when — on each of their devices whose sign-in has not ended,
      beside the notice in the app and the operator's mail, whether or not
      there is a mail server: pushed once the notice has committed, as best
      effort, so a notice that is not asked pushes nothing, and a push that
      cannot be queued leaves the notice and its mail standing. A browser is
      told "Something about your
      details is changing. Open the vault to see what." Phones since app
      0.2.2 show it; an older one shows nothing. TTL a day, Topic
      `fdv-notice`.
    - The database: 0055 adds `invitation.restriction` (jsonb, a viewer's
      invitation's alone); `access_restriction_collection_everyone` (a
      collection named in a grant is for Everyone and not deleted, held FOR
      SHARE while it is named) and `doc_collection_leaves_grants` (made for
      fewer, or deleted, it leaves every grant), both known to the restore
      check; it also removes any grant naming a collection deleted, or not
      for Everyone, before it; and
      `collection_viewers_given(collection, documents[])`, which says to
      somebody signed in, not restricted, which viewers given a collection
      would see which of these documents.
    - `@fdv/shared`: `AccessGrant` (with `limits_people`, `limits_types`),
      `namedAllGone`, `ACCESS_GRANT_MAX`, `MemberAccess`,
      `AccessPreview`, `MyRestriction`, `NamedGrant`, `youCanSee`,
      `onlyEveryone`, `NOTICE_WORDS`, `Me.restriction`,
      `Member.restriction`, `MemberAccount.access`, `Invitation.limited`,
      `CollectionDetail.warnings`, `PushMessage`'s `notice` and
      `features.access_restrictions`. `@fdv/client`: `setMemberAccess`,
      `removeMemberAccess`, `previewAccess`, and `invite`'s `restriction`;
      the fake keeps limits, counts them by the vault's rule, and tells a
      restricted viewer on `/me`.
  - Someone outside the family (5.34, `features.guests`; D4, A27, A28,
    A34, A54). A guest is an attorney or an accountant with a sign-in of
    their own: on the wire a **viewer** (`role: "viewer"`) with `kind:
"guest"`, so an older phone treats them as one; always limited; their
    sign-in ends on a day within a year, which an owner renews; never shown
    among the family.
    - **Added:** an invitation takes `kind` (`family`, the default, or
      `guest`), `access_expires_at` and `relationship` (somebody new's
      relationship to the family; for a guest what they are to it,
      "attorney", 60 characters at most). A guest's invitation is a viewer's
      (`422` otherwise), always with `restriction` (`422`, "A guest is
      always limited to what they are given. Choose what they can see."),
      and with `access_expires_at` in the future and within
      `limits.guest_max_days` (366) days (`422`); nobody else's has an end
      (`422`). An existing person invited as a guest must be one (`409
not_a_guest`), and a guest invited as one of the family is `409
guest`. An adult may invite a guest limited to what the adult sees,
      never with Adults only documents (A27, `403 forbidden`). Accepting
      gives the sign-in its end, and its limits in the same transaction.
      Accepting one whose end has passed is `409 access_ended`. The
      invitation list's items and the invitation preview (`POST
/invitations/lookup`) gain `kind` and `access_expires_at`; the preview
      also gains `timezone`, the household's, which a guest's end is said
      on (the review's second round).
    - **Changed (the 5.34 review):** a guest who has had a sign-in here — a
      sign-in now, one taken away, or an invitation accepted once — is
      never invited again as themselves: `409 had_sign_in` ("Jane Smith has
      had a sign-in here. An owner can give it back, with a new end, from
      People outside the family; or invite them by their name as somebody
      new."). An owner gives it back with `POST /members/{id}/sign-in`. An
      adult's invitation of somebody an owner gave Adults only documents is
      `403 forbidden` ("An owner gave them Adults only documents, so only an
      owner can invite them."). Both are checked again as the invitation is
      accepted, under its locks, and nothing is made: a guest who has had a
      sign-in here meanwhile is `409 had_sign_in`; an adult's invitation of
      somebody an owner has given Adults only documents since is `409
owner_needed` ("This invitation cannot be accepted as it is. Ask an
      owner of the family to invite you."). An invitation whose guest an
      owner removed meanwhile is `404 invitation_not_valid`, its preview
      too.
    - **Changed (stricter owner invitations):** an owner's invitation that
      decides what a viewer sees — **any guest**, a viewer who sees every
      family document (no `restriction`), Adults only documents for a
      viewer (`include_adults_only`), or limits that would replace limits
      already set on that person (the 5.33 review, S533-02) — is an owner
      power (A54), asked as `PUT /members/{id}/access` is: an owner with
      neither two-step sign-in nor a passkey `403 totp_required_for_owner`
      ("Turn on two-step sign-in to limit what a viewer can see."), any
      other without a passkey or a code within five minutes `403
step_up_required` (`limit_access`), never the password. It is asked
      after the body's shape and the guest's and adult's refusals, and
      **before** the ordinary step-up (`change_people`): a passkey or a code
      counts for that too, so one confirmation is enough. A family viewer
      limited to what the owner sees, with no Adults only documents, asks
      only the ordinary step-up, as an adult's invitation does.
    - **Added:** `GET /me` gains `kind` and `access_expires_at` (a guest's
      end; null for the family). A guest's `restriction` is never null.
    - **Changed:** `GET /members` lists the family: a guest is never among
      them, to anybody, but for a guest themselves, to themselves. Each
      person gains `kind` and `access_expires_at` (a guest's end, to an
      owner and to the guest). `GET /members?kind=guest` lists the people
      outside the family, with their `restriction` and end, for owners
      alone (anybody else `403 forbidden`). `GET /members/{id}/account`
      gains `kind` and `access_expires_at`, and a guest's `access`.
    - **Added:** `POST /api/v1/members/{id}/renew` with `{ access_expires_at
}` renews a guest's sign-in, sooner or later, within a year, and
      answers `{ member_id, access_expires_at }`. Refused in this order:
      anybody but an owner `403 forbidden`; a body of the wrong shape `422`;
      an owner power with **new** step-up action `renew_guest` (`403
totp_required_for_owner`, "Turn on two-step sign-in to renew a guest's
      sign-in."; `403 step_up_required`; `FACTOR_STEP_UPS` lists it); an end
      not in the future, or more than a year away, `422`; nobody with a
      sign-in `404`; somebody of the family `409 not_a_guest`. Logged as
      `member.access_renewed` ("Mansoor renewed the sign-in of Guest — Jane
      Smith, attorney until 4 January 2027 at 23:59"), notable, for the
      owners, the guest and whoever did it.
    - **Added:** a guest's sign-in past its end stops: every session of
      theirs answers `401 session_ended` with the **new** reason
      `access_ended` (a refresh too), so every client, an older one too,
      goes back to its sign-in; signing in again is refused, once the
      password (and code) are right, `403 access_ended`, with the day it
      ended on the household's clock, and its year ("Your access to this
      family vault ended Monday 5 October 2026 at 09:00 (Europe/London). Ask
      whoever invited you to renew it."). The database gives an ended guest
      nothing either, and the worker sends them no digest and no alert.
    - **Added:** `POST /members/{id}/sign-in` (giving a sign-in back) takes
      `access_expires_at`: a guest's comes back as a viewer's only (`409
guest`), always with a new end (`422` without one), asked as renewing
      is (`renew_guest`); nobody else's takes one (`422`). Their limits stay,
      and the owners are asked to confirm them again (5.32). For a guest, or
      with an end, the passkey or code is asked **before** the ordinary
      step-up (`change_people`), which it counts for too: one confirmation
      (the review's second round). The body's shape is checked before
      either.
    - **Added (the 5.34 review):** `DELETE /api/v1/members/{id}` removes a
      guest who never signed in, with their invitations and limits: `204`.
      Owners only (`403 forbidden`), asked as taking a sign-in away is
      (`change_people`); nobody there `404`; somebody of the family `409
not_a_guest`; anybody who has had a sign-in — one now, one taken away,
      an invitation accepted — `409 had_sign_in` (take it away instead).
      Logged as `member.removed` ("Mansoor removed Rex, a guest who never
      signed in"), notable. A removed guest invited again is somebody new.
    - **Changed (hardening, the 5.34 review):** a limited caller — a guest,
      or a viewer an owner limited — is told nothing of where files are
      kept or of the mail server: `GET /vaults` and `GET
/notifications/smtp` answer them `403 forbidden`, and the database
      gives them neither (a limited caller reads a storage row only for a
      file they open).
    - **Changed:** what a collection says of who will see what is put in it
      names a guest as one: "Jane Smith (guest) will be able to see this.".
    - **Changed:** a guest is a viewer and nothing else: `POST
/members/{id}/role` for a guest is `409 guest` ("Jane Smith is from
      outside the family: a guest is always a viewer, limited to what they
      are given."). `DELETE /members/{id}/access` for a guest is `409
guest_always_limited`. A guest owns no document, by any path — made,
      changed or handed over (`POST`/`PATCH /documents`), captured, a file
      sent in filed as theirs: `422 validation_failed` ("A guest owns no
      documents. Choose someone in the family.", `detail:
"owner_member_id"`). A guest is nobody's way in to a viewer's limits
      (`422`, "Choose people from the family."), has no identity record (`GET
/members/{id}/identity` `404`, their own too; never told of a widening,
      A34) and no member key, is given no suggestions, and never holds a
      widening of who sees identity details back.
    - **Changed (hardening, R532-04's remainder):** somebody signed in reads
      their own account and those of the household's sign-ins, never
      another household's; an owner also those of its people whose sign-in
      was taken away (the 5.34 review), nobody else. No route answers
      differently.
    - With no member key, a guest's sign-in, refresh, password change (with
      the current password, or after a passkey or a code) and a reset by
      either path an owner starts all work; their reset's path is
      `handover` unless the vault has a mail server (5.29: only an unexpired
      export of theirs could stand in the way, and a viewer makes none).
      `POST /exports` is `403` (adults only, as for every viewer) and `POST
/offline/grant` is `403` ("People outside the family can't keep
      documents on a phone."), as for every viewer.
    - The activity log names a guest as one: "Guest — Jane Smith, attorney"
      (their name, and their relationship to the family when there is one),
      whether they did it or it is about them. `invitation.created` for a
      guest says "… invited jane@example.com to sign in as a guest until 4
      November 2026"; `member.added` "… added Jane Smith as a guest from
      outside the family".
    - The database: 0056 adds `member.kind` (`family` or `guest`, fixed once
      made), `account_household.access_expires_at` (a guest's alone, always
      set, within a year) and `invitation.kind` and
      `.access_expires_at`; guards that a guest owns no document (SQLSTATE
      `FDV04`), is a viewer (`FDV03`), never signs in without a restriction
      nor loses it while signed in (both as the transaction commits), and
      has no identity details and no member key; `app_restricted()` is true
      for every guest, so a guest whose restriction row is missing sees
      nothing; a guest's grant gives nothing past their end; and the
      `account_reach` rule above; since the review, rules that only an
      owner removes a person (a guest who never signed in) and that a
      limited caller reads no mail server and only the storage rows of
      files, and `member_given_adults_only()`. A guest's end is within 366
      days of being set, counted as the vault counts it (366 × 24 hours).
      The restore check knows each, and fails a backup in which a guest
      owns a document, signs in unrestricted or without an end, ends more
      than a year after the restore, or has a member key or identity
      details.
    - `@fdv/shared`: `MemberKind`, `GUEST_MAX_DAYS`, `GUEST_DEFAULT_DAYS`,
      `GUEST_DESCRIPTION_MAX`, `guestLabel`, `guestEndProblem`,
      `guestAccessEnded`, `guestEndWords`, `guestAccessEndedWords`,
      `shareEndWords`'s `year`, `GUEST_ONLY_VIEWER`,
      `GUEST_ALWAYS_LIMITED`, `GUEST_OWNS_NOTHING`, `GuestRenewal`, `kind`
      and `access_expires_at` on `Me`, `Member`, `MemberAccount`,
      `Invitation` and `InvitationPreview`, `features.guests` and
      `limits.guest_max_days`. `@fdv/client`: `guests`, `renewGuest`,
      `removeGuest`, `restoreSignIn`'s end, and `invite`'s `kind`,
      `access_expires_at` and `relationship`; the fake keeps guests and
      invitations, refuses as the vault does (an owner's guest invitation
      asked for a passkey or a code first, `access_ended`'s `reason`, a
      re-invited guest, removal), and ends a guest's sign-in at its end.
  - Notes you can write (5.35; A30, A31, A32). One note a document, in a
    small Markdown that each client draws as its own elements — never as
    HTML. Plain text, as every note was until now, is already valid, so an
    older phone showing notes as plain text shows the same words. No
    feature flag: a vault before 5.35 is told by the fields below being
    absent.
    - **Added:** every document view (`GET /documents/{id}`, the lists,
      what `POST`/`PATCH /documents` answer, a collection's documents)
      gains `notes_updated_at`, when the note's words last changed —
      written, changed or taken away, by any route: `POST`/`PATCH
/documents`, a capture's metadata, a file sent in and filed. Only the
      words move it: an edit of anything else, the same words saved again
      (once trimmed), a move to or from Only me leave it as it was. Null
      until somebody writes a note on 5.35 or later (nothing is filled in
      for older notes). And `notes_updated_by_name`, who changed them, as
      the household knows them, on the activity log's terms like a
      version's `uploaded_by_name`: null to a viewer (a guest among them),
      and when that person has left the household.
    - **Unchanged:** `notes` is a string of 10,000 characters at most
      (`422` beyond), written through `PATCH /documents/{id}` by whoever may
      change the document (a viewer or a guest `403`; a teen their own
      only), with `If-Match` as ever (`409 conflict`, the document as it is
      now in `detail`). An Only me document's note stays sealed under its
      owner's key (0.5.8, A31).
    - **Added:** the activity line `document.notes_changed`, with
      `detail.change` `added`, `changed` or `removed` and never the note's
      words ("Sarah changed the note on “Water bill”"), for whoever may see
      the document. **Changed:** an edit of the note alone is no longer also
      `document.updated`, and `document.updated`'s `fields` never name
      `notes`.
    - **Changed:** a search's snippet shows a note as plain text ("Blue bins
      go out on Mondays", not "\*\*Blue\*\* bins…"), in both passes; the
      index still holds a note's words as written.
    - The Markdown (`@fdv/shared`, `parseNotes`): paragraphs and line
      breaks; bold (`**`) and italic (`*` or `_`); bulleted (`- `, `* `,
      `+ `), numbered (`1. `) and checklist (`- [ ] `, `- [x] `) items, one
      level deep; level-3 headings (`### `); links, `[words](address)` or an
      address written out, to `https:`, `http:` or `mailto:` only, drawn
      with their address as the browser will reach it (a host in another
      script as punycode). Anything else — HTML, images, tables, other
      headings, a `javascript:` or `data:` link, and a link whose address
      could show as somewhere it does not go: one with a control, format
      (Unicode Cf: bidi overrides, zero-width characters, the soft hyphen)
      or line-separator character in it, or a name before its host
      (`https://bank.example@evil.example`) — is text, exactly as written.
      The parser is linear in a note's length, a note of many lines too.
    - The database: 0057 adds `document.notes_updated_at` and
      `.notes_updated_by` (a sign-in; its name comes off if the sign-in is
      removed, the moment stays), and a guard that somebody signed in
      stamps a note only as themselves and now. The restore check knows it.
    - `@fdv/shared`: `NOTES_MAX`, `parseNotes`, `notesPlainText`,
      `noteTreeText`, `noteLinkAllowed`, the `NoteTree` types,
      `DocumentView`'s `notes_updated_at` and `notes_updated_by_name`, and
      `whenExactly`'s time zone. `@fdv/client`: the fake keeps a note's stamp
      as the vault does, refuses a viewer's edit and a teen's of somebody
      else's document, and, as the vault does, takes back an invitation still
      waiting when the same person is invited again — by its maker or an
      owner only (`409 already_invited`).

  - The vault reads what it can, and suggests (5.37,
    `features.detail_suggestions`; A44, A46).
    - **Added:** `GET /api/v1/documents/{id}/suggestions` — what the
      words on a document's newest version propose for the fields it has no
      value for: `{ "state": "ready" | "pending" | "unavailable",
"version_id": "…" | null, "proposal": { … } }`. `version_id` is the
      version whose pages were read (null unless `ready`): a client offers
      the proposal only while that is still the document's newest version,
      and asks again when one is added. `proposal` has at most `type_key`,
      `owner_member_id`, `issued`, `expires` (each a `DateValue`),
      `identifier` and `issued_by`, each `{ "value", "confidence", "cue" }`:
      a confidence from 0 to 1, never below `PROPOSAL_THRESHOLDS` for its
      field (anything below is left out), and a cue from a fixed list
      (`PROPOSAL_CUES`: `kind_words`, `machine_lines`, `name_labelled`,
      `issue_label`, `expiry_label`, `due_label`, `period_end`,
      `number_label`, `known_issuer`, `letterhead`, `issuing_body`,
      `issuing_country`, …) —
      a reason, never the page's words. A field the document has a value
      for is never proposed. `pending` while the worker is still reading
      the pages; `unavailable` with no file, or a kind of file it does not
      read — and when the proposal could not be made in time: it is made
      on a thread of the API's own, one page at a time, and a page that
      takes more than a second, finds eight waiting, or finds that the
      thread cannot be started (it is tried again ten seconds later), is
      answered `unavailable`, never an error, while every other request is
      answered as usual. `proposal` is `{}` unless `ready`, and often then. Offered,
      never filled in: nothing is written, and neither the words nor the
      proposal is kept or logged (`Cache-Control: no-store`). An Only me
      document's words are opened only in its owner's own request (404 to
      anybody else, as for a document that does not exist). Refused as any
      edit is: `403` to a viewer, limited or not, and a guest, whatever the
      id; a teen is answered for their own documents only.
    - The rules (`@fdv/shared`, `proposeDetails`): no cue, no answer; no
      date and no number without a confident kind — the document's own, or
      one the page proposes at the 2.6 spike's bar (a score of 5, 2 ahead
      of the next); only the dates that kind keeps; whose it is, by the
      family's names: a first name with the person's own surname beside it
      or on the form's surname line — for somebody known by a first name
      only, the household's surname ("The Thompsons"), never another
      member's — never a first name alone, never a first name that is also
      a word ("Bill To:", "May 2025") without its surname, never a name
      with a doctor, a parent or a signature before it on its line, or in
      a transaction (what is right of a name, in a column of its own, is
      not about it: "Our ref"), never a surname past a comma ("Sarah
      Ahmed, Lucy Thompson"), never a guest, and nobody when two of the
      family are named together, or when a name is said too often to look
      at every time; a passport's machine-readable lines
      believed only with their check digits right, its holder only with
      the family's surname, and its expiry's century the one that fits its
      issue; a kind whose issuer is a country (a passport's "Issuing
      country") offered a country, never an office; a pet's vaccination
      record never a person's medical record; "issued" a label only in a
      label's form — its date right after it ("Issued: 14 March"), or
      alone on its line with the date below — never in a sentence, wrapped
      or not;
      a number read whole, never a phone number or a postcode;
      a date in numbers whose order the document does not show read in the
      household's (`profile.country`, the US month first), and not at all
      without one. English only (A46). Read from the text's first 60,000
      characters, each line's first 2,000, and no run of white space
      longer than 40; each pattern linear, and each stopping after so many
      matches, so the same text always gets the same answer.
    - **Unchanged:** `GET /documents/{id}/issuer-suggestions` stays, for
      older phones.
    - **Changed (the worker):** a PDF's text is read from the PDF itself
      (poppler's `pdftotext -layout`, so a table's label stays beside its
      value); a page is drawn and OCR'd only when it is a scan — no text of
      its own, or a line or so (under 200 letters) with a picture covering a
      tenth of it or more (poppler's `pdfimages`) — and then keeps both
      texts, so nothing searched before is lost. A page with more text of
      its own is read by it alone: a text PDF, an illustrated one and a
      searchable scan with its own text layer never reach Tesseract. A Word file's words
      are read from its XML (its headers, body and footers), the XML turned
      into text on a thread of its own that is stopped at its deadline; so
      it is searched, and suggested from, as a PDF is; `ocr_status` is
      `done` for it. An Excel workbook is still not read. The text kept of
      one version is at most 500,000 characters. `FDV_OCR_MAX_PAGES` (20)
      is now the pages of a PDF read, by its own text or by OCR.
    - `@fdv/shared`: `proposeDetails`, `ProposalContext`, `DetailProposal`,
      `Proposed`, `PROPOSAL_FIELDS`, `PROPOSAL_CUES`, `CUE_WORDS`,
      `PROPOSAL_THRESHOLDS`, `KIND_MIN_SCORE`, `KIND_MIN_LEAD`,
      `scoredIssuers`, `DetailSuggestions` and
      `features.detail_suggestions`. `@fdv/client`: `detailSuggestions`;
      the fake answers what a test gives it, `unavailable` otherwise, and
      refuses a viewer as the vault does.
  - The Phase 5 exit (5.41).
    - **Changed, for viewers only:** where a document's paper original is
      kept is the household's. `physical_location` is `null` for a viewer,
      limited or not, and so for a guest, in every answer that carries a
      document (`DocumentView`): `GET /api/v1/documents/{id}`,
      `GET /api/v1/documents`, `GET /api/v1/collections/{id}`'s items, and
      the rest. Owners, adults and teens are answered as before; nobody
      else could write it, and still cannot. Neither pass of a search (`GET /api/v1/search`,
      `GET /api/v1/search/sealed`) finds, ranks or leaves out a document by
      its location's words for a viewer: they are matched against the index
      without them (migration 0058 gives the location a weight of its own,
      `D`, which also ranks a location's words a little lower for everybody
      else). Nothing a share link, the drop page, the activity log, a
      digest, an email or a push carries names a location, as before. The
      field stays, so older clients read it as unknown. New capability
      `document.see_location` (owners, adults, teens); `@fdv/shared`:
      `seesLocation(role)`. `@fdv/client`'s fake answers the same.
    - **Fixed:** `POST /api/v1/auth/passkey/verify`, and
      `POST /api/v1/auth/step-up` with a `passkey`, given a response that
      names no credential (`{ "response": {} }`), answered `500`. Now
      `401 passkey_rejected`, as any passkey not accepted.
    - **Changed (the queue, not the API):** a password reset's link in an
      `alert.send` job is sealed under a key derived from the master key
      (`sealed_url`, `ALERT_LINK_KEY_PURPOSE`), as 5.20's `mail.to_address`
      jobs are: the queue's table, which the application role reads, and
      every backup of it, hold no working link. The worker opens it as it
      sends; a job queued by an older API, its `url` in words, is still
      sent.
    - **Changed (A54):** writing another person's identity details
      (`PUT /api/v1/members/{id}/identity`, an owner writing their shared
      part) is an owner power: `403 totp_required_for_owner` to an owner with
      neither two-step sign-in nor a passkey, `403 step_up_required` with
      `action: "change_identity"` (a passkey or a code, never the password)
      to one who has not given one in five minutes. Reading them is as
      before, masked, and so is writing one's own. `FACTOR_STEP_UPS` adds
      `change_identity`.
    - **Changed:** a lock, or a restore's pause, outlives a sign-in taken away
      (migration 0059). `DELETE /api/v1/members/{id}/sign-in` keeps it with
      the person, and `POST /api/v1/members/{id}/sign-in` gives the sign-in
      back still locked or paused — its message says so, the person is not
      told they can sign in, and the other owners are told — so only an
      owner power ends it. A restore pauses a sign-in that was taken away
      when the backup was made, for whenever it is given back. The database
      refuses to delete a locked or paused sign-in that has not been kept so
      (`409 sign_in_suspended`).
    - **Changed:** `POST /api/v1/devices` with a push address another sign-in
      registered answers `409 device_taken` and leaves that device as it was;
      it used to move it to the caller (and answered a limited viewer or a
      guest `500`). An address of one's own is updated as before. An address
      whose sign-in has ended (signed out of nowhere: revoked, as a restore
      does, or run out) is anybody's to take over (migration 0060): only a
      live one of somebody else's is `409 device_taken`. A client given
      `device_taken` may give the address up and post a new one; the web app
      does so.
    - **Changed:** somebody whose sign-in is given back still locked or
      paused is emailed so, when an owner limited what they see while it was
      away, with the words of a limited sign-in given back (L533-03); the
      emails as a lock ends (`DELETE /api/v1/members/{id}/lock`) and as a
      restore's pause ends (`POST /api/v1/members/{id}/resume`) carry those
      words too, for anybody limited.
    - **Added (the owner's decision of 6 Oct 2026):** `GET` and
      `PUT /api/v1/household/sharing` — whether this household's Only me
      documents can be shared outside the family (`OnlyMeSharing`:
      `only_me_shareable`, on unless an owner turned it off, and
      `can_change`). Read by owners and adults (`403` to anybody else);
      changed by an owner (`sharing.only_me_rule`; `403 forbidden` to an
      adult), an owner power (A54): `403 totp_required_for_owner`, `403
step_up_required` with `action: "only_me_sharing"`. Turned off, every
      live link that sends an Only me document — a document's link to it, or
      a collection's link that ticked it — is paused, `paused_reason:
"only_me_not_shared"` on the link (to an owner and its maker; anybody
      else sees it paused), and each maker is emailed how many of theirs;
      turned back on, those links work again, unless something else stops
      them. Neither the answer nor the activity log counts them: how many
      links other people had to their Only me documents is theirs to know.
      While it is
      off no link serves an Only me document at all, whatever its row says:
      `POST /api/v1/documents/{id}/share` to one, and `POST
/api/v1/collections/{id}/shares` ticking one, answer `409
only_me_not_shared`. The activity log says it, notable, to owners and
      adults: "Olivia turned off sharing Only me documents outside the
      family". Migration 0061; a vault restored from an older
      backup has it on, and a link it had paused waits for an owner after a
      restore, as every link does (A55).
    - **Changed:** a visibility change into Only me (`POST
/api/v1/documents/{id}/visibility`, or `PATCH /api/v1/documents/{id}`
      with `visibility: "private"`) takes `own_links: "end" | "keep"`. With
      links of the caller's own that could send the document — a link to it,
      or a collection's link that ticked it, whether live or paused (by the
      household's rule or a restore), and the collection's even while the
      document is out of the collection — and no `own_links`, it answers
      `409 links_choice_needed` and changes nothing;
      its `detail` is JSON (`LinksChoiceNeeded`): each link's `id`, `kind`,
      `recipient_label`, `collection_name`, `expires_at` and `protection` —
      never a token — `keep_allowed`, and `others`, how many links somebody
      else made stop with it. A link a restore paused, for anybody but an
      owner, is marked `will_end: true`: no owner can turn it back on while
      the document is Only me, so it ends whichever is chosen, and `keep`
      keeps, and the notice counts, only links that can send. `end` ends a
      document's link as Take it back does, and leaves the document out of a
      collection's link; `keep`
      leaves them; while the household does not share Only me documents
      outside the family, `keep` is `409 only_me_not_shared`. Links others
      made stop, as before. The answer (`VisibilityChange`) adds `links`
      (`yours`, `yours_now`: `ended` | `kept` | null, `others`), and the
      notice says what is true now: "Only you can open this. Your 2 links to
      it have ended.", "Only you, and the people your 1 link is for, can open
      this." The activity log's line counts them (`links_ended`,
      `links_kept`, `links_others_stopped`). A client that sends no
      `own_links` gets the `409` only when there are such links.
    - **Changed:** a document's `status`, to a viewer or a guest, never asks
      for where the original is kept: a kind that requires it is worked out
      without it for them (the document, a list, a search).

- After 0.6.0 (Phase 6):
  - Documents as a table (R2, `features.document_table`). **Added:**
    `GET /api/v1/documents` sorts by a column — `sort=title`, `kind`,
    `person`, `issued`, `expires`, `status`, `visibility`, `collections` or
    `location` — with `direction=asc|desc` (ascending unless said; a blank
    goes last either way; a tie by the document's id). With one of those:
    `member_id=none` (nobody's), `collection_id=<id>|none` (in that
    collection, which the caller may see, or in none they may),
    `location=<text>` (kept there, whatever the case); `status` gives full
    pages and is counted, not filtered after the page; each page has
    `total`, how many the filters give the caller; each document has
    `collections` (`[{ id, name }]`, those the caller may see, by name;
    none in the Trash). `next_cursor` holds the sort and direction it came
    with, and is refused (`422 validation_failed`) with any other. A sort
    or filter by location is refused (`422 validation_failed`) to a viewer,
    limited or not, and so to a guest. `limit` is still 200 at most. A
    status is worked out as the document's own view says it to the caller
    — to a viewer or a guest, never asking for where the original is kept
    (5.41), in the order or a `status` filter either — so a sort by
    status (most pressing first: expired, expiring soon, needs details, in
    date, nothing to renew; then the sooner expiry) reads every document
    the other filters give. **Unchanged:** `sort=recent|expiring|alpha`,
    or none, answer as before — no `total`, no `collections`, `status`
    filtered after the page — and refuse `direction`, `collection_id`,
    `location` and `member_id=none` (`422`) rather than leave them out.
    `GET /api/v1/tags` is in `@fdv/client` (`tags`). `@fdv/shared`:
    `DOCUMENT_SORTS`, `DocumentSort`, `SortDirection`, `isDocumentSort`,
    `STATUS_ORDER`, `statusRank`, `DOCUMENT_PAGE_MAX`, `maySortByLocation`,
    `DocumentListParams`, `DocumentPage`. The client fake answers the same.
  - Many documents at once (I1, `features.batches`). **Added**, for whoever
    may add documents (an owner, an adult, a teen; a viewer or a guest is
    `403 forbidden`): `POST /api/v1/batches` (`{ name?, defaults? }`) makes
    a batch of the caller's own, with defaults that fill only what an
    accept does not say — `owner_member_id`, `type_key`, `visibility`
    (null: as each kind says, and never wider than the batch chose),
    `physical_location`, `collection_id` (one the caller may add to),
    `tags`, `is_essential` — and an end (`ends_at`) 30 days after it was
    made, when what is undecided in it is removed with it. `GET
/api/v1/batches` lists the caller's own, newest first, each with
    `counts` (`items`, `waiting`, `accepted`, `duplicates`); `GET`, `PATCH`
    (name and defaults) and `DELETE /api/v1/batches/{id}` (what is
    undecided removed, its bytes too; accepted items stay documents).
    `POST /api/v1/batches/{id}/items`: one file a request, multipart as
    `file`, the size limit and the kinds a single add takes (`413
too_large`, `415 unsupported_type`), at most `BATCH_MAX_FILES` (200)
    in a batch (`422 batch_full`), before its end (`409 batch_ended`);
    each item says its `name`, `byte_size` and `sha256` (a resumed upload
    sends only what is not there), `state` (`waiting` | `accepted`),
    `reading` (`waiting` until I2 reads it), its pages (`preview_state`,
    `preview_pages`, drawn by the worker one item at a time a household,
    at `GET …/items/{itemId}/pages/{n}`), and `duplicate` — of a document
    the caller can see (`{ of: 'document', document_id, title }`), never
    one they cannot, or of another of their own items waiting (`{ of:
'item', batch_id, batch_name, batch_created_at, item_id, same_batch }`).
    `DELETE …/items/{itemId}` removes one, as a refused file sent in is.
    `POST …/items/{itemId}/accept` files it as a new document with every
    detail a capture takes and `collection_id`, in one transaction; a
    detail not sent takes the batch's default; answers `{ document_id,
version_id, warnings? }`; `409 already_decided` once decided. Somebody
    else's batch, an owner's included, is `404`: a batch and its items are
    their uploader's alone, and nothing — the activity log, a count, the
    files sent in, a search — says they exist until an item is accepted,
    when it is a document's lines as any new document's are. `@fdv/shared`:
    `BATCH_MAX_FILES`, `BATCH_NAME_MAX`, `BatchDefaults`, `BatchInput`,
    `BatchView`, `BatchDetail`, `BatchItemView`, `BatchDuplicate`,
    `BatchAcceptInput`, `BatchAccepted`, `batchVisibility`,
    `duplicateWords`. `@fdv/client`: `createBatch`, `batches`, `batch`,
    `updateBatch`, `removeBatch`, `addBatchItem`, `batchItemsUrl`,
    `removeBatchItem`, `acceptBatchItem`, `batchItemPage`. The client fake
    answers the same. A batch made Only me (`visibility: 'private'`) is its
    uploader's own: `owner_member_id` is the uploader where none is sent,
    somebody else is `422` (as a capture's), and an accept naming somebody
    else without a `visibility` is refused, never widened. `DELETE
/api/v1/batches/{id}` ends the batch first, so a file sent while it is
    removed is `409 batch_ended`. `POST …/items` takes an optional
    `Idempotency-Key` (a UUID): a file sent again with the key of one that
    arrived is answered `201` with that item and `idempotent-replayed:
true`; one still on its way is `409 upload_in_progress`; one removed
    since, `409 already_decided` (`addBatchItem`'s fourth argument). An
    accepted item's `preview_state` is `none`: its pages went with its
    bytes. **Unchanged:** `GET /api/v1/incoming` lists files sent through a
    request alone, and a batch's item is never decided there.
  - The vault reads each item and suggests (I2, `features.batch_proposals`).
    **Added**, to each item of `GET /api/v1/batches/{id}` (and the item `POST
…/items` answers), for its uploader alone: `reading` goes `waiting` →
    `reading` → `read`, or `failed` with `read_failure` (`blank` |
    `password` | `unreadable` | `too_slow` | `not_read` | `not_reachable`, the
    vault itself unable to get to it for a day; null otherwise);
    `level` (`ready` | `check` | `unrecognised` | `problem`; null while it is
    not read, unless it is a duplicate, and once it is accepted); `tags`
    (`[{ code, kind: 'problem' | 'check' | 'info', words, detail?, field? }]`:
    `duplicate_document`, `duplicate_in_batch`, `duplicate_item`, `unread`,
    `not_read`, `clash_kind`, `clash_person`, `kind_unsure`,
    `person_unsure`, `expiry_unsure`, `missing`, `person_missing`,
    `not_theirs` (a teen's pages naming someone else), `narrowed`); `proposals` (what the card starts from: `type_key`,
    `owner_member_id`, `issued`, `expires`, `identifier`, `issued_by`, each
    `{ value, from: 'pages' | 'batch' | 'both', confidence, cue }`, and
    `visibility: { value, from: 'batch' | 'kind' | 'narrowed' }`; null once
    accepted); and `clashes` (`[{ field, pages: { value, confidence, cue },
batch }]`, where the pages disagree with a default at `CLASH_CONFIDENCE`,
    0.8, or more). Worked out as they are asked, from what the worker sealed,
    the batch's defaults now and the kinds now: a default or a kind changed
    re-levels every item. **Unchanged:** an accept takes what it is sent and
    the batch's defaults, never a proposal; nobody else — an owner included
    — is given a batch or its items. Absent from an older vault's items.
    `@fdv/shared`: `levelItem`, `levelSummary`, `storedProposal`,
    `BatchLevel`, `LEVEL_WORDS`, `BatchReadFailure`, `READ_FAILURES`,
    `READ_FAILURE_WORDS`, `BatchTag`, `BatchTagCode`, `ItemSuggestion`,
    `ItemVisibility`, `ItemProposals`, `BatchClash`, `ITEM_SURE`,
    `CLASH_CONFIDENCE`, `householdDateOrder`. The client fake levels its
    items the same way, read as a test says (`FakeBatchItem.reading`,
    `read_failure`, `proposal`).
  - The review queue (I3, `features.batch_review`). **Added**, for a batch's
    uploader alone (anybody else, an owner included, `404`; a viewer or a
    guest `403`): `POST /api/v1/batches/{id}/accept-ready` (`{ item_ids? }`,
    at most `ACCEPT_READY_MAX`, 50, else `422`) files every item Ready now —
    levelled again for each, inside its own transaction, against the
    batch's defaults and the kinds as they are then, never a client's list
    taken on trust: named items not Ready now are skipped — each as its
    card would file it untouched (`untouchedAccept`), item by item; answers
    `{ accepted: [{ item_id, document_id, version_id, warnings? }], skipped:
[{ item_id, reason: 'not_ready' | 'decided' | 'not_found', level? }],
failed: [{ item_id, code, message }], undo_until, more }` (`more`: more
    were Ready than one request takes, none named). `POST
/api/v1/batches/{id}/accept-ready/undo` (`{ item_ids }`, 1 to 200) takes
    documents filed so back for `ACCEPT_UNDO_MINUTES` (5): each removed for
    good — no tombstone, so its lines in the activity log are shown to
    nobody — and its item waiting again, its pages drawn and read again;
    answers `{ restored, kept: [{ item_id, reason: 'too_late' |
'not_undoable' | 'changed' | 'not_found' | 'failed', message }] }` (a
    document somebody changed, made a link to, added a copy to or moved to
    the Trash meanwhile is `changed`, and kept; so is one a collection's
    link ticked or followed, one any link drew pages of, one with a line in
    the log by anybody else or from outside, and one somebody else put in a
    collection, set a reminder for, snoozed or acknowledged one of its
    reminders, or linked to, and one an export by somebody else, begun since
    it was filed, may hold). A kind hidden, of no
    document the caller can see, is no kind in an item's levelling. `GET
/api/v1/batches?with=levels` gives each batch `levels` (`{ ready, check,
unrecognised, problem, unread }`); `counts.removed` on every batch.
    **Changed:** `POST /api/v1/documents/{id}/share` holds the document
    until the link is made: one removed meanwhile is `404`, and so is a page
    looked at, a file downloaded or a copy kept on a phone; any other write
    naming a row that went while it waited is `409 gone_meanwhile`, never a
    `500`. `DELETE /api/v1/vaults/{id}` of a place that still keeps files
    is `409 vault_has_files`. `@fdv/shared`:
    `ACCEPT_READY_MAX`, `ACCEPT_UNDO_MINUTES`, `untouchedAccept`,
    `BatchAcceptReadyInput`, `BatchAcceptReadyResult`, `AcceptReadySkip`,
    `BatchUndoInput`, `BatchUndoResult`, `UndoKept`, `BatchLevelCounts`.
    `@fdv/client`: `acceptReady`, `undoAcceptReady`, and `batches(token, {
levels })`. The client fake answers the same.
  - Home, People, Collections, Activity and Trash for wide screens (R4).
    **Added** to each line of `GET /api/v1/audit`, for the Activity table's
    Who column and filters: `actor_member_id`, the member who did it, only
    where the line's own words name them to its reader — `null` for
    "Somebody", a link, an invitation accepted (named by its address), a
    code sent, a link or request locked or closed, files removed or moved,
    and anything else that does not say who — and `kind`, from the action
    alone: `added`, `changed`, `opened`, `shared`, `people`, `sign_in`,
    `trash` or `vault` (any action not listed is `vault`). Which lines
    anybody is shown is unchanged. Absent from an older vault's lines; a
    client ignores them if it does not know them. `@fdv/shared`:
    `ActivityKind`, `ACTIVITY_KINDS`, `activityKind`, and `eventWords` (a
    line with whether its template names who did it: the id is given only
    where the template says so and its words agree); `whenWords` takes the
    household's time zone, optionally. The client fake keeps a log of the
    documents created, and answers `GET /audit` with them.
  - The vault learns from your corrections (I4, `features.batch_learning`).
    Each accept of a batch's item (one, Accept and next, or Accept all
    Ready) is compared with what its card started from, field by field;
    a field changed, or filled where nothing was proposed, teaches the
    uploader's own rules — the key (`issuerKey`) of the issuer filed, never
    one only the pages named → a kind, and →
    a person (never for a teen) — keeping only that key, the kind's key or
    the member's id, how often each was confirmed and contradicted, and the
    day it was last used; a rule contradicted more often than confirmed is
    dropped, and a person keeps `LEARNED_RULES_MAX` (500) at most. A
    person made a viewer keeps none, nor their count. Rules are the
    person's own aggregates, with no link to the documents they came
    from: they stay, a document removed for good or not, until the person
    forgets them. The worker reads an item with its uploader's rules, as
    them. **Added:**
    `GET /api/v1/batches/learned` answers the caller's own `{ counted,
unchanged, window, rules: [{ id, issuer, field: 'type_key' |
'owner_member_id', value, label, confirmed, contradicted, sure,
last_used }], rules_max }` — of their newest `window` (50) items read and
    accepted, how many needed no change; `DELETE /api/v1/batches/learned`
    forgets their rules and count (`204`), and sends their waiting items
    the rules spoke on back to be read again. A viewer or a guest is `403`;
    nobody is given anybody else's, an owner included. An item's
    `proposals.*.from` may be `learned` (proposed, or made surer, by the
    uploader's rules), with the new cue `learned` where only the rules
    proposed it; `tags` gain `clash_learned` (a sure rule disagreeing with
    the pages, whose proposal stands: Check). Taken back by Undo, an
    accept's lessons and count are taken back too, a rule it removed put
    back as it was. **Unchanged:** an accept
    takes what it is sent and the batch's defaults; levels are worked out
    as before, a learned proposal sure (`sure`, `ruleTrusted`) only once its
    rule is confirmed `LEARNED_SURE_CONFIRMATIONS` (3) times, never
    contradicted, and no other rule of its issuer and field was ever
    confirmed; a clash with a batch's default is the pages' own confidence
    (`page_confidence`), never one a rule raised.
    `@fdv/shared`: `BatchLearning`, `LearnedRuleView`, `LearnedRule`,
    `LearnedField`, `LearnedClash`, `LearnedContext`, `KeptRule`,
    `LearningStep`, `ruleSure`, `ruleTrusted`, `isLearned`, `bestRule`, `applyLearned`,
    `proposeLearned`, `proposeWithTie`, `correctionsOf`, `learningOf`,
    `teach`, `learnedIssuerKey`, `storedLearnedClash` and the
    `LEARNED_*`/`LEARNING_*` constants. `@fdv/client`: `batchLearning`,
    `forgetBatchLearning`. The client fake learns and answers the same.
  - A collection's own page adds documents (the web's "Add documents"):
    search and the Documents table's list, filtered by person, kind,
    status and tag, and those chosen put in with
    `POST /api/v1/collections/{id}/items`, as before. **Added:** a
    `SearchHit`, from `GET /api/v1/search` and `GET /api/v1/search/sealed`,
    gives `expires` (a date and its precision, or `null`) and `tags`: what
    the document says to whoever may see it, as `GET /documents/{id}`
    does. Absent from older vaults. Nothing else changes: who is found,
    and what may be put in a collection, is as it was.
  - **Fixed (share sessions):** a session request (`GET /shared/items`,
    `…/content`, `…/pages/{n}`) that had found its session just as its
    link ended — taken back, locked, or its collection deleted or made
    Only me — was answered `401 share_session_ended`, as if it had come
    after; it is answered `404 link_not_valid`, as every request under way
    as its link ends is (5.19). A request that comes once its session is
    gone is `401 share_session_ended`, as before.
  - **Added (`@fdv/client`'s session):** `token({ wait: 'join' })`, for
    an interactive read that has something to show meanwhile. It joins a
    renewal under way (a cold start's) and is answered with it; once that
    renewal begins waiting out a refusal for too many tries, it is answered
    at once: `{ kind: 'offline', tooMany: { retryAfterSeconds } }`, the
    seconds left. With nothing under way it starts a renewal that waits for
    nothing, as `wait: false` does. It never waits out a refusal itself.
    **Unchanged:** `token()` and `token({ wait: false })`.
  - **Added:** `GET /api/v1/batches/counts` answers `{ waiting }`: how
    many of the caller's own items wait, every batch of theirs together —
    the sum of `counts.waiting` over `GET /api/v1/batches`, counted by the
    database in one count, nothing opened. A file sent through a request
    is not counted. Whoever may add documents: a viewer or a guest is
    `403`, as for `/batches`; nobody is given a count of anybody else's,
    an owner included. A vault without it answers `404`, or `422` (a 0.7.0
    candidate up to rc.2, whose `/batches/{id}` takes `counts` for an id):
    sum the list there, as before. `@fdv/shared`: `BatchWaitingCounts`.
    `@fdv/client`: `batchCounts`. The client fake answers the same. The
    web's sidebar and the Inbox's "Your uploads" tab count with it.

- After 0.7.0:
  - Inviting family members to sign up. The web offers an invitation as a
    person is added, from their page, and on Invite's "Who is it for?":
    each is `POST /api/v1/invitations` with `member_id` (or `POST
/api/v1/members/{id}/invite`), as since SHR-02. Who has no sign-in and
    no live invitation is worked out from what an inviter is already given
    (`GET /members`' `has_account`, `sign_in_removed` and `date_of_birth`,
    and `GET /invitations`), so no field is added for it. **Changed:** an
    invitation for somebody already in the vault who is under 13 by their
    date of birth, on the household's calendar, is refused `422 too_young`
    (`detail: "member_id"`); so is accepting one once their date of birth
    has been changed to say so. Nothing was made or spent. Somebody with
    no date of birth is invited as before. **Changed:** for somebody
    already in the vault, the role must be one their age allows, by date of
    birth on the household's calendar: from 13 to 17 `teen` alone, from 18
    any but `teen`; any other is `422 role_not_for_age` (`detail: "role"`),
    by either route. Accepting one is refused the same way once a changed
    date of birth says they are under 13 today, or that its role did not
    suit their age on the day it was made (so a teen's invitation made at
    17 is still good at 18); either refusal at accept says "This invitation
    no longer fits. Ask whoever invited you for a new one." With no date of
    birth, any role the inviter may hand out. `@fdv/shared`: `roleSuitsAge`, `ROLE_NOT_FOR_AGE`.
    **Added:** an owner's reminders
    that somebody of the family has turned 13 and may now have a sign-in
    of their own. The worker's reminder tick makes one on their 13th
    birthday on the household's calendar (or within the week, for a vault
    that was off), for somebody already in the vault before it with no
    sign-in, none taken away and no live invitation; once each person,
    ever. `GET /api/v1/reminders/people` answers an owner `{ items: [{ id,
kind: 'turned_13', member_id, display_name, fire_at, title, label }] }`
    — each due, not dismissed, while the person may still be invited —
    and `POST /api/v1/reminders/people/{id}/dismiss` is `204` (`404` once
    dismissed); anybody else is `403` on both. They are in the owners'
    daily digest, once, by email and on a browser; a phone's push counts
    only reminders about documents, and is not sent for these alone.
    **Unchanged:** `GET /api/v1/reminders` and the document reminders'
    routes never answer one of these; who may invite, the roles an
    inviter may hand out, a viewer's limits set at invitation, one live
    invitation for each person, and the outside-the-family path.
    `@fdv/shared`: `PersonReminderView`, `OWN_SIGN_IN_AGE`,
    `GROWN_UP_AGE`, `UNDER_13_NOTE`, `TOO_YOUNG`, `birthdayAt`,
    `oldEnoughToSignIn`, `rolesToHandOut`, `rolesForAge`, `mayBeInvited`
    and `turnedThirteenWords`. `@fdv/client`: `personReminders`,
    `dismissPersonReminder`. The client fake answers both, adds people
    (`POST /members`) and takes back an invitation (`DELETE
/invitations/{id}`), and refuses an under-13 as the vault does.
  - The review's findings on the above. **Changed:** an invitation run out
    or used up (five wrong codes) no longer stands in anybody's way: an
    adult may invite somebody whose owner's invitation has died, as
    `GET /invitations` already said (`expired`, `locked`), and the dead one
    is taken back. **Changed:** a date of birth corrected after a
    turning-13 reminder was made — to another day, or none — takes it away:
    `GET /reminders/people` no longer lists it, the digest does not carry
    it, and the next tick resolves it. **Changed:** the date of birth of
    somebody under 13 by it, with no sign-in, is an owner's to change or
    clear: anybody else is `403 child_birthday_owners` (`detail:
"date_of_birth"`) on `PATCH /api/v1/members/{id}`; their other details,
    and anybody else's birthday, are as before. **Changed:** the owners'
    daily digest says of somebody turned 13, by email and push, only
    "Someone in the family can now have their own sign-in. Open the vault
    to invite them." — no name, no date; the app's own Home names them.
    **Changed:** a reminder's deliveries are given to whoever is given the
    reminder, and nobody else. `@fdv/shared`: `CHILD_BIRTHDAY_REFUSAL`,
    `childBirthday`, `TURNED_13_TOLD`. The client fake refuses a child's
    date of birth to anybody but an owner, as the vault does.
  - Duplicates as versions (S1, `features.batch_versions`). **Added:** each
    batch item's `renewals`, `[{ document_id, title, by }]`, best first,
    five at most: documents the uploader may change that the item is
    probably the same paper as, or a renewal of, judged on what its pages
    proposed alone (never the batch's defaults), as it is asked. `by` is
    `number` (the same kind and number, spaces, dashes and case aside) or
    `details` (the same kind, person and issuer). Empty while it is not
    read, once it is accepted, and when it is the same file as a document
    the uploader can see (`duplicate`). Out of the Trash only, documents
    the uploader can see, and a teen's own only. Nothing of a match is
    stored. **Changed:** an item with a near match is `check`, never
    `ready`, with a tag of its own (`code: "renewal"`, "New version of
    …?"), so Accept all Ready never files a renewal as a document of its
    own: it skips one it is named (`not_ready`, `level: "check"`). Items
    waiting are re-levelled as they are next asked for. **Added:** `POST /api/v1/batches/{id}/items/{itemId}/accept`
    takes `into_document_id`: the item is added as that document's new
    version, through the same commit as `POST /documents/{id}/versions`
    (its open reminders resolved, `version.process` queued); `issued`,
    `expires` and `identifier`, when sent, change the document as `PATCH
/documents/{id}` does (`null` clears one; one not sent stays), and
    only what differs is written. Anything else beside it is `422
validation_failed`. A document the uploader can see but not change (a
    teen's not their own) is `403 forbidden`; one they cannot see, or in
    the Trash, `404 not_found`. It answers `{ document_id, version_id,
undo_until }`, and counts as an accept for `GET /batches/learned`.
    **Changed:** `POST /api/v1/batches/{id}/accept-ready/undo` also takes
    back an item added so, until `undo_until`: the version removed, the
    document's number and dates put back as an edit puts them, the
    reminders it resolved open again, its expiry's reminders each as it
    stood (acknowledged, snoozed or open, even where putting the expiry
    back made them again), and the item waiting to be read again — the
    document kept. Kept, with a message of its own (`changed`), once the
    document was changed (by anybody, its uploader too, by the log's own
    order), another version added, a link made or used, or somebody else
    looked at it since; `not_undoable` for an uploader since made a teen,
    of a document not their own. What the Undo needs is let go by the
    worker's nightly sweep once `undo_until` has passed. A new line in the activity
    log, `batch.version_undone` ("Sana took back the new copy of …"), for
    whoever may see the document. **Unchanged:** a single accept with no
    `into_document_id` cannot be undone; `duplicate` still names only a
    document the uploader can see. `@fdv/shared`: `BatchRenewal`,
    `RENEWALS_MAX`, `VERSION_ACCEPT_FIELDS`, `numberKey`, `issuerMatchKey`,
    `renewalWords`, `sameAsWords`; `BatchAcceptInput.into_document_id`,
    `BatchAccepted.undo_until`. The client fake does not claim
    `batch_versions` yet.
  - A watched folder for network scanners (0.8.0, S3, CAP-10). **Added:**
    `features.watch_folder`, `true` only while the worker has
    `FDV_WATCH_DIR` set, the folder there and writable, and has said so in
    the last two minutes; absent from older vaults. **Added:** `GET
/api/v1/watch-folder` answers an owner `{ available, folder: { state,
dir, checked_at, words }, enabled, member_id, member_name, paused:
{ reason, words } | null, last_added_at, candidates: [{ member_id,
display_name, role }] }` — `state` one of `ready`, `off`, `missing`,
    `not_a_folder`, `not_writable` or `unknown` (the worker has not said
    lately), `words` what it means; `paused.reason` one of `removed`,
    `no_sign_in`, `cannot_add`, `locked`, `restored`, `sealed`,
    `no_storage` or `day_full`; `candidates` whose Inbox it may fill:
    somebody of the family with a sign-in who may add documents. `PUT
/api/v1/watch-folder` takes `{ enabled, member_id? }` (left out or null:
    the owner turning it on) and answers the same; turning it on while the
    folder is not offered is `409 watch_folder_unavailable`, a viewer, a
    guest or nobody `422`, and another household on the server having it
    on `409 watch_folder_in_use`; turning it off is always taken. Anybody
    but an owner is `403` on both. A change is a line in the activity log
    (`watch_folder.changed`), for the owners and the person it names.
    **Added:** `GET /api/v1/watch-folder/notices` answers the caller's own
    `{ items: [{ id, file_name, reason, title, words, at }] }` — a file the
    folder could not add for them, moved to its `rejected/` folder, `reason`
    one of `unsupported`, `too_large`, `unreadable` or `empty` — newest
    first, kept 30 days; and `POST
/api/v1/watch-folder/notices/{id}/dismiss` is `204` (`404` for one not
    theirs, or gone). Whoever may add documents; a viewer or a guest is
    `403`; nobody is given anybody else's, an owner included. What the
    folder adds is a batch's item, as an upload is: in the person's batch of
    the day, named "Scanner, 12 Oct" on the household's calendar, read and
    proposed for as theirs, theirs alone until they accept it. **Unchanged:**
    every batch route answers a scanner's batch as any other. `@fdv/shared`:
    `WatchFolderView`, `WatchFolderInput`, `WatchNoticeView`, `WatchCandidate`,
    `WatchDirState`, `WatchPause`, `WatchRejectReason`, `WATCH_POLL_MS`,
    `WATCH_STABLE_MS`, `WATCH_STALE_MS`, `WATCH_REJECTED_DIR`,
    `WATCH_NOTICE_DAYS`, `WATCH_REJECTED_TITLE`, `UPLOAD_KINDS`,
    `watchDirWords`, `watchPauseWords`, `watchRejectWords`, `watchPauseOf`,
    `mayFillFromScanner`, `scannerDay` and `watchIgnored`. `@fdv/client`:
    `watchFolder`, `setWatchFolder`, `watchNotices`, `dismissWatchNotice`.
    The review's findings on the above. **Added:** `GET /watch-folder`
    answers `stuck_files` and `stuck_words` too — scans stored in the vault
    that the worker could not then delete from the folder, said to the
    owners with what to do (`null` for none) — and `folder.words` names the
    folder both inside the worker and on the server as the README sets it
    up. `stuck_files` also counts files meant for rejected/ that could not
    be moved there. A notice's `reason` may also be `linked` (a hard link to
    a file kept elsewhere), and each notice carries `left_in_place`: true
    when the file could not be moved to rejected/ either, and its `words`
    say so. **Changed:** a pause the worker said is answered only while
    its word on the folder is fresh and ready. `@fdv/shared`:
    `WATCH_INCOMPLETE_GRACE_MS`, `WATCH_HOST_DIR`, `WATCH_LEFT_IN_PLACE`,
    `watchStuckWords`.
  - Email documents to the vault: a household mailbox checked over IMAP
    (0.8.0, S4, CAP-09). **Changed:** `features.email_ingest`, reserved and `false` until now, is `true` only while
    the worker has a mailbox set up (`FDV_MAIL_IN_*`) and has checked it in
    its last two polls (and a minute); always `false` in older vaults. **Added:**
    `GET /api/v1/mail-in` answers an owner `{ available, server: { state,
address, folder, after, sender_check, poll_seconds, checked_at, words },
enabled, last_checked_at, last_error: { code, words, at } | null,
last_added_at, unknown_senders, unverified, waiting, counts,
sender_warning }` — `state` one of `ready`, `not_configured` or `unknown`
    (the worker has not said lately); `after` `move` or `delete`;
    `last_error.code` one of `login_failed`, `unreachable`, `certificate`,
    `no_folder`, `not_filed`, `sealed`, `no_storage` or `unreadable`, its
    `words` what to do, never the mail server's message; `counts` the mail
    left in the mailbox, in sentences; `sender_warning` while
    `FDV_MAIL_IN_AUTHSERV_ID` is unset. Never the mailbox's password, which
    the API never has. `PUT /api/v1/mail-in` takes `{ enabled }` and answers
    the same; turning it on while it is not offered is `409
mail_in_unavailable`, another household on the server having it on `409
mail_in_in_use`; turning it off is always taken. Anybody but an owner is
    `403` on both. A change is a line in the activity log
    (`mail_in.changed`), for the owners. **Added:** `GET
/api/v1/mail-in/me` answers whoever may add documents (an owner, an
    adult, a teen) `{ on, address, email, confirmed, code_expires_at,
sender_check }`: where to email documents, from which address (their
    sign-in's), and whether that address is confirmed; `on: false` names no
    mailbox. `POST /api/v1/mail-in/me/code` makes a new code (`{ code,
expires_at }`, `cache-control: no-store`, lasting a day; the last one
    stops working), `409 mail_in_unavailable` while email in is off. A
    viewer or a guest is `403` on both. **Changed:** `GET
/api/v1/watch-folder/notices` answers an email's notes too, each with
    `source` (`scanner` or `email`); an email's `reason` is one of
    `message_too_large`, `too_large` (an attachment, named), `unreadable` or
    `nothing_to_add`, and its `file_name` may be `null`. An S3 client reads
    them as it reads the scanner's. **Added:** a batch's item answers
    `sender_unverified: true` when it came from an email whose sender the
    mailbox's provider could not vouch for; absent otherwise. What email in
    adds is a batch's item, as an upload is: in the sender's batch of the
    day, named "Email, 13 Oct". `@fdv/shared`: `MailInView`, `MailInInput`,
    `MailInMine`, `MailInCode`, `MailInError`, `MailInAfter`,
    `MailNoticeReason`, `MAIL_IN_POLL_SECONDS`, `MAIL_IN_MAX_MESSAGE_BYTES`,
    `MAIL_IN_INLINE_SKIP_BYTES`, `MAIL_IN_FILED_FOLDER`, `MAIL_IN_CODE_MS`,
    `MAIL_IN_CODE_ALPHABET`, `MAIL_IN_CODE_PATTERN`, `MAIL_IN_STALE_POLLS`,
    `MAIL_IN_STALE_GRACE_MS`, `MAIL_IN_SENDER_WARNING`, `SENDER_NOT_VERIFIED`,
    `emailDay`, `normaliseMailInCode`, `mailInCodesIn`, `mailServerWords`,
    `mailInErrorWords`, `mailInCountWords`, `mailNoticeTitle` and
    `mailNoticeWords`. `@fdv/client`: `mailIn`, `setMailIn`, `myMailIn`,
    `newMailInCode`.
    The review's findings on the above. **Changed:** an address is
    confirmed only in a way that proves it: `POST /api/v1/mail-in/me/code`
    only while the mailbox checks senders (`409 mail_in_no_sender_check`
    otherwise), answering `{ code, expires_at, mailto }` with a mailto link
    whose subject is the code; or, with the operator's mail server, **Added:**
    `POST /api/v1/mail-in/me/email-code` emails a code to the caller's own
    sign-in address (`{ sent_to, expires_at }`, `sent_to` masked; `409
mail_in_no_operator_mail` without one) and `POST /api/v1/mail-in/me/confirm`
    takes `{ code }`: `204` confirmed, `422 code_wrong` (one of five tries
    spent), `410 code_gone` (expired, used, or tried five times). Both make
    a code at most once a minute and five times a day (`429 rate_limited`,
    with Retry-After). A viewer or a guest is `403` on all of them.
    **Added:** `GET /mail-in/me` answers `code_kind` (`send` or `enter`),
    `confirm: { send_from, emailed }` — how the caller may confirm — with
    `confirm_words` when neither, and `held: { unverified, unconfirmed,
last_at } | null`, the caller's own mail left in the mailbox. `GET
/mail-in` answers `confirm`, `confirm_warning`, and in `server`,
    `filing` (`move`, `delete` or `leave`: as the server allows) and
    `filing_words`. **Changed:** an email's notice `reason` is one of
    `message_too_large`, `unreadable`, `nothing_to_add` or `skipped` (no
    longer `too_large`: attachments not added are one `skipped` notice, with
    how many and why in its words), and **`file_name` is nullable** on every
    notice — an email's notice names no file; a client that showed it must
    allow for none. `@fdv/shared`: `MailInEmailed`, `MailInConfirmWays`,
    `MailInFiling`, `MailSkippedCounts`, `MAIL_IN_EMAILED_CODE_PATTERN`,
    `MAIL_IN_NO_CONFIRM`, `skippedWords`, `mailFilingWords`. `@fdv/client`:
    `emailMailInCode`, `confirmMailIn`.
  - Folder names → suggested details (0.8.0, S2, CAP-11). **Added:**
    `features.folder_suggestions`, `true`; absent from older vaults.
    **Added:** `POST /api/v1/batches/{id}/items` takes an optional
    `relative_path` field before the file: the folders it was in under the
    folder chosen or dropped — folders only, as `"Passports/Ahmed"`; a last
    segment equal to the file's own name is dropped (compared in NFC) — at
    most 4,096 bytes of UTF-8 (longer is `422 validation_failed`, `detail:
"relative_path"`). A field of any other name, or one after the file, is
    `422 validation_failed`, as before; an older vault refuses the field,
    so send it only with `features.folder_suggestions`. What is kept is
    each segment in NFC, trimmed, stripped of control characters and of
    letters that draw nothing (U+3164, U+2800, U+115F, U+1160, U+FFA0…),
    one with no letter or digit left dropped, `.` and `..` gone, at most 10
    segments and 512 characters (the deepest kept) — sealed under the
    item's own key, never in a plain column or a log. A scanner folder's
    subfolders (`features.watch_folder`) are kept the same way. **Added:**
    each batch item's `folder` (`"Passports/Ahmed"`, or `null`), for its
    uploader alone, kept while it waits and once accepted (an Undo puts it
    back), gone once removed. **Added:** a proposal's `from` may be
    `folder`: a kind or a person the folder's name alone suggests, at
    `confidence` 0.8 (under the bar a Ready item needs) and `cue: null`;
    `kind_unsure` and `person_unsure` say "Kind from the folder name" and
    "Whose it is: from the folder name". A proposal of the pages' (or the
    uploader's rules') may carry `folder: true`: the folder says the same,
    and its `confidence` is what the pages alone said raised by 0.1 — to
    0.95 at most where the pages alone were 0.80 or more, otherwise to just
    under the bar (0.84), so still `check`; a proposal of the rules alone is
    raised past the bar only if the rule is sure. **Added:** an item's tag
    `clash_folder` (`check`): the folder says another kind or person than
    the pages, whose value stands ("The folder says Passport; the pages
    look like a driver's licence", kinds by their short names). **Added:**
    `proposals.tags`, `[{ value, from: "folder", existing, ticked }]`,
    where the batch chose no tags: a tag already on a document the
    uploader can see (`existing`), or the folder's own words as written,
    dates gone; `ticked` only for one already on a document seen at least
    as widely as the item would be filed — what the card starts with.
    Accept all Ready, and the card's untouched body (`untouchedAccept`),
    never file a folder's tag. Matching is the uploader's own, as it is
    asked: the household's kinds by their names, short names, the parts of
    their names of more than one word and a fixed list of words that say
    one kind only (never "Statements", "Licences", "Receipts" and the
    like); a kind's words beside others give the kind and the rest as a
    tag ("Car insurance"); a specific kind under its general one gives the
    specific (`FOLDER_KIND_PARENTS`: "Tax/P60" is a tax form); the family
    the uploader may choose, by the name the household knows them by or its
    first word — a teen only themselves, and a segment with somebody else's
    name gives them no person and no tag; never a guest; a name two of
    them share says nobody; the household's own name ("The Khan family") a
    container; tags they can see. A batch's defaults win over the folder,
    silently. Accepting what the folder suggested counts as accepting a
    proposal for `GET /batches/learned`. **Unchanged:** an item sent with
    no `relative_path` is answered exactly as before, with `folder: null`.
    `@fdv/shared`: `itemFolder`, `folderMatcher`, `suggestFromFolder`,
    `isGenericFolder`, `foldKey`, `foldWords`, `singular`, `folderWords`,
    `FOLDER_KIND_WORDS`, `FOLDER_KIND_PARENTS`, `FOLDER_CONFIDENCE`,
    `FOLDER_AGREE_RAISE`, `FOLDER_AGREE_MAX`, `FOLDER_AGREE_FLOOR`,
    `FOLDER_SEGMENTS_MAX`, `FOLDER_CHARS_MAX`, `FOLDER_NEW_TAGS_MAX`,
    `RELATIVE_PATH_MAX`, `FolderSuggestion`, `FolderTag`, `FolderContext`,
    `SeenTag`, `ItemTagSuggestion`. `@fdv/client`: `addBatchItem(…, {
relativePath })`, `batchItemUpload(file, relativePath)`; the client fake
    keeps the folder and suggests from it.
  - A computer that sends scans (D1, `features.device_uploads`). **Added:**
    `POST /api/v1/device-pairings` (bearer; owner, adult or teen — a viewer
    or a guest is `403 forbidden`; the step-up first, `403
step_up_required`, action `change_sign_in`) answers `201 { code,
expires_at, vault_address, download_url }`: `code` is two halves of four
    from `ACDEFGHJKMNPQRTWXY34679` (`KX7P-3M9Q`), shown once, for 10
    minutes; one live code a person, a new one ending the last.
    `vault_address` is `FDV_BASE_URL`; `download_url` is
    `FDV_DESKTOP_DOWNLOAD_URL` or `null`. **Added:** `POST
/api/v1/devices/pair` (no sign-in; 10 a minute for each address, `429
rate_limited` after) takes `{ code, device_name, platform }` — the code
    as typed (case, the dash and spaces aside), a name of 1 to 60
    characters once trimmed, `platform` one of `windows`, `macos`, `linux`,
    `other` — and answers `201 { device_id, key, member_name, vault_name }`.
    The key (43 base64url characters) is answered once. A code that is
    wrong, run out, used or ended is `401 pairing_code_invalid`, whichever:
    a wrong try at a live code counts on the code its first half names, and
    five end it. Its person no longer able to add, or locked, or paused
    after a restore is `403 cannot_add`, `403 member_locked` or `403
member_paused`, and the code is spent. Its person is emailed (`A
computer was added to your sign-in`, never to a lock screen) and the
    activity log says so (`computer.paired`). **Added:** the key, sent as
    `Authorization: Device <device_id>.<key>`, is taken by two routes
    alone. `GET /api/v1/devices/me` answers `{ device_id, device_name,
member_name, active, paused, limits: { max_upload_bytes,
batch_max_files, accepted_types } }`; `paused` is `cannot_add`,
    `locked`, `paused_after_restore` or `null`. `POST
/api/v1/device-uploads` takes multipart: an optional `relative_path`
    field (1024 characters at most; not kept yet), then one file as `file`;
    an `Idempotency-Key` (a UUID) is required (`422 validation_failed`,
    `detail: "idempotency-key"`). The file goes into its person's batch for
    the day on the household's calendar, "From <name>, <date>" (made by the
    first file that day, no defaults), as `POST /batches/{id}/items` puts it
    — sniffed, sealed under the person's member key, read and proposed for
    — and the answer is `201 { item_id, status }` (`waiting` or
    `accepted`) and nothing more; a key sent before, on any day, answers
    the item it made with `idempotent-replayed: true`. Refusals: `401
unauthenticated` (a key the vault does not know), `401
device_revoked`, `403 cannot_add`, `403 member_locked`, `403
member_paused`, `422 batch_full` (200), `413 too_large`, `415
unsupported_type`, `409 upload_in_progress`, `409 already_decided`.
    **Changed:** every other route, a public one and one that is not there
    included, answers a request carrying `Authorization: Device …` `401
device_key_not_accepted` before anything else; and the two device
    routes refuse a bearer (`401 unauthenticated`). **Added:** `GET
/api/v1/paired-devices` (owner, adult or teen) answers `{ items: [{ id,
name, platform, member_id, member_name, mine, added_at, last_used_at
}] }`, the live ones, newest first: the caller's own, and to an owner
    everybody's — `last_used_at` is `null` for anybody else's. `DELETE
/api/v1/paired-devices/{id}` revokes one for good, `204`: the caller's
    own, or an owner anybody's; anybody else's is `404`. A revoked key is
    `401 device_revoked` on both device routes. A key is revoked by the
    vault itself as its person's sign-in is taken away or their role can no
    longer add (a viewer), and a restore revokes every key and forgets every
    code (`devicesEnded` in its report). New activity lines, for the
    owners, the person and whoever did it: `computer.paired` and
    `computer.revoked` (`detail.reason`: `member`, `owner`,
    `sign_in_removed`, `cannot_add`). `@fdv/shared`: `DevicePairingCode`,
    `DevicePairInput`, `DevicePaired`, `DeviceMe`, `DevicePausedReason`,
    `DeviceUploaded`, `PairedDevice`, `DEVICE_PLATFORMS`,
    `DEVICE_REFUSALS`, `PAIRING_ALPHABET`, `normalisePairingCode`,
    `showPairingCode`, `deviceName`, `deviceBatchName`. `@fdv/client`:
    `createDevicePairing`, `pairDevice`, `deviceMe`, `deviceUpload` (a
    file as bytes, a Blob, or a stream read as it is sent — `UploadBody`
    kind `stream`, sent half-duplex), `listDevices`, `revokeDevice`,
    `deviceHeaders`; the fake answers every one, and refuses a key
    elsewhere.
  - The D1 review's findings. **Added:** `DELETE /api/v1/device-pairings`
    (owner, adult or teen; `204`) ends the caller's own code if one is
    waiting; the web calls it as the pairing dialog closes. `@fdv/client`:
    `endDevicePairing`. **Added:** a computer's day has room for
    `FDV_DEVICE_DAILY_BYTES` (2 GB unless set): past it, `POST
/api/v1/device-uploads` is `422 device_day_full` (refused before a byte
    is kept once the day is full, and as a file arrives that would pass
    it); `GET /devices/me`'s `limits` carries `daily_bytes`, and
    `day_resets_at` — the next midnight on the household's clock (ISO), when
    the day's batch and its room in bytes start again. `@fdv/shared`:
    `nextLocalMidnight`. **Changed:** `POST /api/v1/devices/pair` takes
    the code with three characters more (`KX7P-3M9Q-R4T`), as the web's
    pairing dialog now shows it: the check of the address the dialog shows
    (SHA-256 of the address normalised — scheme and host in lower case, an
    IDN host as punycode, no default port, no trailing slash, no query or
    fragment — its first three bytes each `% 23` into the pairing
    alphabet). The vault lets the three go and never checks them: the
    uploader app works them out from the address it was given and refuses
    to pair, before it sends anything, when they differ. The eight alone
    are taken as ever. `@fdv/shared`: `pairingAddressCheck`,
    `normalisePairingAddress`, `showPairingCodeFor`, with published test
    vectors (`pairing-address.test.ts`). **Changed:**
    signing somebody out everywhere (`DELETE /members/{id}/sessions`), an
    owner's reset with `stop_now`, and a password changed (`POST
/auth/password/change`) or reset (`POST /password-resets/complete`)
    revoke every key of that person's and end their code; `computer.revoked`
    lines say `signed_out` (signed out everywhere), `owner_stopped` (an
    owner's reset with `stop_now`) or `password_changed`, and the person's email
    says the computers must be paired again. **Changed:** a key revoked, or
    a sign-in taken away, while a file arrives lands nothing (`401
device_revoked`, `403 forbidden`). A file whose sender went away part
    way, or whose part ended early, keeps nothing — no row, no object —
    on this route and on `POST /batches/{id}/items`; a stream already ended
    is `400 upload_incomplete`. A second `relative_path` is `422
validation_failed` at once. **Changed:** `last_used_at` is when a
    computer last sent a file, never when it asked `GET /devices/me`. A
    day's batch whose first file was refused is not left empty. The pairing
    limit counts an IPv6 /64 as one address, and a first half that names
    no code is answered after the same work as one that does. The
    pairing email names the computer's platform and the time, on the
    household's clock. `@fdv/client`: multipart boundaries come from
    `crypto.getRandomValues` (`newBoundary`).
  - The Smart exit's two kinds (0.8.0, S5, migration 0072). **Added:** two
    built-in kinds in `GET /api/v1/document-types`, and as `type_key`
    anywhere one is taken or given: `credit_card_statement` ("Credit card
    statement", category `financial`, `default_visibility: "adults"`, an
    expiry labelled "Payment due" that reminds 7 days and a day before, as
    a bill's does; `issued_by_label: "Card issuer"`) and `school_report`
    ("School report", category `education`, no expiry; `issued_by_label:
"School"`). A client knows kinds only as the vault lists them, and
    nothing it sends need change; one released before them lists, files
    and reads them as any other (`client-contract.test.ts`, run with the
    phone's older client). **Changed:** what a batch item's pages propose
    (`proposals`): a credit card statement is proposed as its own kind, and
    a statement with the marks of both a card's and a bank's, or of
    neither, is offered below `ITEM_SURE` (Check); two of the family named
    together — a joint account, a mortgage, a register of title — propose
    the first named, and an initial with the family's surname ("Mrs O
    Khan") the one person it can only mean, each at 0.78 with the cue
    `name_on_page` (Check), where nobody was proposed before. No cue or
    field is new.
  - An expiry the family adds (0.8.0, S5, the owner's decision of 16
    October). **Changed:** for the built-in kinds `will`,
    `vehicle_registration`, `employment_contract` and `property_deed`, a
    document without an expiry no longer lacks one: its `status` is
    `valid` (not `needs_info` "Needs an expiry date"), as the worker's
    status refresh and `status=` filters count it, and a batch item's card
    gains no `missing` tag for it, so a sure one is Ready. One with an
    expiry given counts it as before: `expiring_soon`, `expired`, and
    reminders at the kind's lead times. Every other kind that expires,
    and every household kind, still needs its expiry. `@fdv/shared`:
    `EXPIRY_OPTIONAL_KINDS`, `expiryOptional(type)`; `missingFields` and
    `deriveStatus` read the kind's `key`. **Unchanged on the wire:** `GET
/api/v1/document-types` still gives these kinds `core.expires.required:
true`, as it says of every kind that expires, so a client released
    before 0.8.0 reads what it read; a client that asks `missingFields`
    gets the new answer. No migration: the rule is the vault's, not a row.

- After 0.8.0 (for 0.9.0):
  - Tags you can use (0.9.0, T1, migration 0073). Everything is
    **additive**: nothing a 0.4.x, 0.8.0 or phone 0.3.x client sends or
    reads changes meaning, and the older clients' contract runs
    (`OLDER_CLIENT_REF`) are unchanged.
    - **New `features`:** `tag_details` and `tag_management`, both `true`;
      absent from older vaults.
    - **Detail tags.** A tag whose first `: ` has text on both sides is a
      detail tag, `label: value` ("locker: 12", "policy holder: Ahmed").
      The vault keeps it as every tag — in `tags`, in plain text, searched
      by whoever may see its document (an Only me one's by its owner
      alone) — with its spaces tidied, its label in lower case and its
      value as written. **Changed:** tags sent in a create, an edit, a
      capture's `metadata` or a batch's `defaults` are tidied (trimmed, a
      run of spaces one), and two that differ only in case are one, the
      first spelling kept. A plain tag is still kept in lower case, so
      everything a vault kept before reads exactly as it did, and one with
      `: ` in it is a detail tag now with nothing rewritten. Tags are 40
      characters at most and 50 a document, as always: past either,
      `422 validation_failed` says which, in words ("A tag can be 40
      characters at most: “…” is 41."), where it used to be zod's message;
      the 40 and the 50 are counted once the tags are tidied — a batch's
      `defaults` too. A capture's check (`checkCaptureMetadata`) says the
      same.
    - **Compared by the database.** Whatever is asked about a tag (`tag=`,
      `tag_label=`, `q`, a rename's `from` and `to`, a delete's `tag`) is
      keyed by the vault's database, as the tags themselves are (0073's
      stored `tag_keys` and `tag_labels`): spaces tidied, the no-break ones
      too; in lower case, a final "ς" as "σ" and "İ" as "i". A client need
      not, and should not, key a tag itself.
    - **Search** finds a detail tag by its label, by its value or by the
      whole tag (`GET /search?q=`), as it found any tag's words.
    - **`GET /api/v1/documents`** (the older list and every column sort):
      `tag=` matches whatever the case and spacing ("Agent: sam lee" finds
      "agent: Sam Lee"); new `tag_label=` gives every document with a
      detail tag of that label, any value (`tag_label=locker`), and with
      `tag=` a label and its value. Both narrow what the caller may see.
    - **`GET /api/v1/tags`** takes `limit` (1 to 1,000; 50 unless said),
      matches `q` against the tags whatever their case ("locker: " gives
      the values used for that label; `%` and `_` are themselves), counts
      a tag once for each document whatever its spellings, and gives the
      spelling used most. Past 1,000, ask with `q`. Each item gains `label` and `value` (a detail
      tag's halves, the label in lower case; `null` for a plain tag) and
      `changeable`: how many of the counted documents the caller may
      change. Only documents the caller can see, out of the Trash, are
      counted, as before.
    - **New routes** (`tag_management`), for whoever may change documents
      (owners, adults and teens; a viewer or a guest is `403`):
      - `POST /api/v1/tags/rename` — `{ from, to, merge? }`. `from` becomes
        `to` on every document the caller may change (a teen, their own)
        among those they can see, in the Trash too, as the Trash list gives
        them: a tag deleted is not given back by a restore. Into a tag one
        of the
        documents they can see out of the Trash carries already, it is a
        merge, asked first:
        without `merge: true`, `409 tag_exists` ("“…” is a tag already.
        Renaming “…” to it merges the two."); a document with both keeps
        one, the first. A tag only on documents they cannot see is no tag
        to merge into, and is never said to be there.
      - `POST /api/v1/tags/delete` — `{ tag }`. Taken off every document
        the caller may change.
      - Each answers `{ changed, kept, merged, in_trash }`: on how many
        documents it changed, of those how many are in the Trash, and on
        how many they can see but may not change it stays. A document they
        cannot see is never touched and never counted. Each document changed
        moves its `updated_at`, so its ETag: an edit made against it as it
        was is `409 conflict`.
      - One call changes 5,000 documents at most: past it, `422
too_many_documents`, before any is held, says to do it in parts.
        A call is one statement for its documents and one for their
        activity lines (2,000 in about 2 s, 5,000 in about 4 s, measured
        through the API); its documents are held in the order of their ids
        before the household's activity log, as an edit holds its one.
    - **Activity:** each document a rename, a merge or a delete changes has
      its line, `document.tags_changed` (`detail.change`: `renamed`,
      `merged`, `removed`), for whoever may see the document, as an edit's
      is: "Sarah renamed a tag on “Pension”". It never holds the tag's
      words. Adding or taking off a tag in an edit (the document page's
      chips, and Documents' Add a tag and Remove a tag, each a `PATCH` with
      its document's ETag) is `document.updated`, as ever.
    - `@fdv/shared`: `TAG_MAX`, `TAGS_MAX`, `TAGS_SEEN_NOTE`, `tagDetail`,
      `normaliseTag`, `normaliseTags`, `tagKey`, `tagLabelKey`,
      `tagsProblem`, `tagWords`, `looksSecret`, `secretTagWarning`,
      `tagSuggestions`, `groupTags`, `TagView`, `TagChangeResult`;
      `DocumentListParams.tag_label`. `@fdv/client`: `tags(token, q,
{ limit })` (its items `TagView`), `renameTag`, `deleteTag`; the fake
      answers every one, and keeps tags on an edit.
  - The Reading check (0.9.0, R0): an owner's measure of the reader on the
    family's own papers, numbers only. **New feature:**
    `features.reading_check` (`true`; absent from older vaults). **New
    routes**, each an owner's alone (`403 forbidden` for an adult, a teen,
    a viewer or a guest; the database's rule too, 0074):
    - `GET /api/v1/reading-checks` — `{ items: ReadingCheckView[], others,
filed }`: the caller's own checks, newest first (the last 20 are kept);
      `others`, the other owners' checks as `{ state, requested_by }` —
      whose each is and its state, never its numbers nor when (a check is
      its asker's alone, in the database too); and how many documents filed
      through review the caller can see, out of the Trash (never somebody
      else's Only me), with a scored detail a person confirmed.
    - `POST /api/v1/reading-checks` — body `{ n?, include_edited? }` (`n`
      a whole number from 10 to 500, default 50; `include_edited` default
      `true`), answers `202` with the check `waiting`, and the worker reads
      it in the background. `409 reading_check_running` while the
      household's last one waits or runs; `422` for anything else in the
      body; `503 reading_check_not_started` (retriable) when its job could
      not be sent, and nothing is left behind.
    - `GET /api/v1/reading-checks/{id}` — `ReadingCheckDetail`: the
      caller's own check, and `misses` (`[{ document_id, title, type_key,
fields, level, wrong_ready }]`, the documents that needed typing and
      which of `kind`, `person`, `expiry`, read without the learned rules)
      with `misses_until` — only for documents they can still see, and for
      seven days; afterwards `misses: null`. Another owner's check is `404`.
    - `POST /api/v1/reading-checks/{id}/cancel` — the caller's own check
      `waiting` or `running`, `cancelled`; `409 reading_check_not_running`
      otherwise; another owner's, `404`. What it had read so far goes at
      once, and the document it was reading is let go.
    - `DELETE /api/v1/reading-checks/{id}` — the caller's own, `204`, its
      misses with it; another owner's, `404`.
  - `ReadingCheckView`: `id`, `state` (`waiting`, `running`, `done`,
    `cancelled`, `failed`), `failure` (`stopped` — its owner can no longer
    run checks — or `restored`), `n`, `include_edited`, `requested_by` (`{
member_id, name }`), `mine`, `created_at`, `started_at`, `finished_at`,
    `progress` (`{ total, done }`), `reader` (`{ server_version, rules }`:
    the release that read, and twelve hex characters of a keyed hash of the
    learned rules it read with) and `summary`, `null` until `done`. The
    summary is numbers only (the database refuses anything else): `chosen`,
    `read`, `skipped`, `edited` (a scored detail changed by hand since it
    was filed: kind, whose, the expiry; a title or tags is not),
    `partly_confirmed` (read with a detail a person did not confirm — an
    Inbox file, or a version added to a document there, confirms only what
    its accept set — which is not scored, never a miss; a document with
    none of kind, whose and the expiry confirmed is not read), and
    `without_rules` and `with_rules` (the
    asking owner's own rules on the documents they filed themselves,
    optimistic, since the rules were learned from these papers; on a
    document anybody else filed it equals `without_rules`), each
    `{ all, text, scan, by_kind }` of `ReadingCounts` — `documents`,
    `ready`, `check`, `unrecognised`, `problem`, `not_read`,
    `needs_typing`, `wrong_ready`, `ready_detail_wrong`,
    `expiry_not_on_paper`, `kind_typed`, `person_typed`, `expiry_typed` —
    with `by_kind` keyed by a kind's key, `(none)` for Something else, and
    `(only_me)` for the requester's own Only me documents, never by their
    kind. Scored as the Smart exit scores (`@fdv/shared` reading-score.ts,
    moved there from testdata, which re-exports it). `@fdv/shared`:
    `ReadingCheckView`, `ReadingCheckDetail`, `ReadingChecksList`,
    `ReadingCheckOther`, `ReadingCheckInput`, `ReadingCheckSummary`,
    `READING_CHECK_N`,
    `numbersOnly`, `scoreReading`, `readingComparison`. `@fdv/client`:
    `readingChecks`, `startReadingCheck`, `readingCheck`,
    `cancelReadingCheck`, `deleteReadingCheck`; the client fake answers the
    same, and reads a check on its second asking.
  - The scanner folder and the email-in mailbox set from Settings, and
    kept scans (0.9.0, O1, migration 0076). Everything is **additive**: a
    client that sends what it sent before is answered as before, but where
    "Changed" says; nothing an older client reads changes meaning.
    - **The scanner folder chosen** (owners): `PUT /api/v1/watch-folder`
      takes `dir` (a path inside the worker's container: `null` for the
      server's own, `FDV_WATCH_DIR`; left out, as it was) and `keep_days`
      (0 to 365; left out, as it was; 7 for a household that never said, 0 for
      a setting made before 0.9.0).
      A `dir` outside the folders the worker may use (`FDV_WATCH_ROOTS`,
      and `FDV_WATCH_DIR`), written with `.`, `..`, `//` or a backslash,
      or one of the vault's own folders, inside one or above one, is `422
watch_folder_path_refused` with what to do in words; while the worker
      has not said lately which folders it may use, `409
watch_folder_unavailable`. Turning it on (`enabled: true`) with a
      folder chosen needs the worker to have found that very folder ready
      within the last two minutes, or a Verify of it to have passed in the
      last ten: else `409 watch_folder_unavailable`. The worker refuses the
      folder again every round, by its real path.
    - **`GET /api/v1/watch-folder` gains** `choice: { dir, default_dir,
roots }` (the folder chosen, `null` for the server's own; the server's
      own; the folders one may be chosen inside, empty while the worker has
      not said lately), `keep_days` and `kept_warning` (the sentence said
      beside it). **Changed:** `folder` is the folder in use — the one
      chosen, as the worker last found it, else `FDV_WATCH_DIR` — and its
      `state` may be `refused` (one of the vault's own folders or above
      one, outside the folders it may use, or a link out of them).
    - **Verify, browse, Test** (owners; `403` to anybody else, before the
      body is read): `POST /api/v1/watch-folder/verify` and `POST
/api/v1/watch-folder/browse`, `{ path }`, refused first as a Save
      would be (browse may go through a folder above one of the vault's
      own, never into one); `POST /api/v1/mail-in/mailbox/test`, no body.
      Each answers `202` with a `SettingsCheckView` — `{ id, kind, state:
"waiting", requested_at, words }` — that the worker answers; `GET
/api/v1/settings-checks/{id}` (owners, `cache-control: no-store`)
      gives it, `state` `waiting`, `done` (with `folder`, `browse` or
      `mailbox`) or `late` (no answer in a minute: `words` say so). Twenty
      checks a minute a household; past it, `429 rate_limited`.
      - `folder`: `{ path, ok, steps: [{ check, ok, words }], free_bytes,
words }`, the checks `exists`, `folder`, `inside`, `not_vault`,
        `read`, `create`, `move`, `delete`, `space` in order, each `true`,
        `false`, or `null` (not tried, as one before it failed).
      - `browse`: `{ path, folders, truncated, problem }` — folders by
        name alone, at most 200; never a file, a link, a hidden folder, the
        vault's own, `rejected` or `processed`.
      - `mailbox`: `{ source, problem, messages, move, uidplus,
authserv_id_seen, authserv_id_set, ok, lines }` — `problem` one of
        `not_set_up`, `login_failed`, `unreachable`, `certificate`,
        `no_folder`; `lines` say it in words. It touches no mail: a
        sign-in, the folder opened with EXAMINE, and the newest message's
        Authentication-Results asked for with BODY.PEEK.
    - **The household mailbox set up in Settings** (owners): `PUT
/api/v1/mail-in/mailbox` — `{ host, port, username, password?,
folder, after, authserv_id, poll_seconds }` — and `DELETE
/api/v1/mail-in/mailbox`, each answering the `MailInView`. It overrides
      the worker's `FDV_MAIL_IN_*` for the household. `password` left out
      keeps the one set; it is sealed under a key derived from the master
      key with the household bound in, and never returned, logged, or put
      in an export or the activity log (`mail_in.mailbox_saved` says only
      `password_changed`). `422 validation_failed` for a server or an
      authserv-id that is not a host name.
    - **`GET /api/v1/mail-in` gains** `source` (`settings`, `server` or
      `none`) and `mailbox` (`{ host, port, username, password: "set" |
"not_set", folder, after, authserv_id, poll_seconds, updated_at }`, or
      `null`). **Changed:** `server` describes the mailbox in use — the
      household's own when it has one — and its `words`, `last_error.words`
      and `sender_warning` name Settings' fields for it; `last_error.code`
      may be `password_sealed` (the password does not open with this
      master key). `GET /api/v1/mail-in/me` and an email's notes say the
      household's own mailbox's address and filing too.
    - **`/capabilities`:** `email_ingest` is `true` too while a household
      has a mailbox of its own with a password, and the worker has said so
      lately (it counts them, naming none).
    - **Activity:** `watch_folder.folder_changed` (`detail: { dir_chosen,
keep_days }`, never the path), `mail_in.mailbox_saved` and
      `mail_in.mailbox_removed`: the owners'.
    - `@fdv/shared`: `WatchFolderInput.dir`, `.keep_days`;
      `WatchFolderView.choice`, `.keep_days`, `.kept_warning`;
      `WatchDirState` `refused`; `watchPathRefusal`, `watchPathWords`,
      `watchPathWithin`, `watchPathTidy`, `WATCH_SYSTEM_DIRS`,
      `WatchVerifyCheck`, `WatchVerifyResult`, `watchVerifyResult`,
      `watchVerifyWords`, `WatchBrowseResult`, `WATCH_PROCESSED_DIR`,
      `WATCH_KEEP_DAYS_DEFAULT`, `WATCH_KEEP_DAYS_MAX`,
      `WATCH_KEPT_WARNING`; `MailInSource`, `MailInMailboxView`,
      `MailInMailboxInput`, `MailInTestFound`, `MailInTestResult`,
      `mailInTestResult`, `mailInSenderWarning`, `MAIL_IN_AUTHSERV_HINT`,
      `MAIL_IN_PORT_DEFAULT`; `SettingsCheckView`, `SETTINGS_CHECK_LATE_MS`.
      `@fdv/client`: `verifyWatchFolder`, `browseWatchFolder`,
      `settingsCheck`, `setMailInMailbox`, `removeMailInMailbox`,
      `testMailInMailbox`; the fake answers each.
    - **After the O1 review** (still additive, but where it says):
      - **`PUT /api/v1/mail-in/mailbox` asks for the step-up**
        (`403 step_up_required`, `action: "change_mailbox"`), and the app
        password is sealed for its server, port and sign-in as well as the
        household: one of them changed without a `password` is `422
mailbox_password_needed` ("Type the app password again for the new
        server."); a host's case is not a change. `mail_in.mailbox_saved`'s
        `detail` gains `host_changed` (the server or the port) and
        `user_changed`, never their values. A sign-in or a folder with a
        control character in it is `422 validation_failed`.
      - **Where a mailbox set up in Settings may be:** on a port in the
        worker's `FDV_MAIL_IN_ALLOWED_PORTS` (993 alone by default), and
        not at an address inside the server's own network (loopback,
        link-local, private, carrier-grade NAT, the worker's own) unless
        `FDV_MAIL_IN_ALLOW_PRIVATE=true`: else `422
mailbox_address_refused` with what to do in words. The worker checks
        every address the name resolves to each time it connects, and
        connects to the one it checked; one refused there is
        `last_error.code` `address_refused`. The server's own
        `FDV_MAIL_IN_*` are not limited.
      - **Test the mailbox:** `problem` may be `password_sealed` (the
        password does not open with this master key, or for this server)
        or `address_refused`; a failure that is not a certificate's is
        `unreachable`, whatever the port answered. It reads the
        Authentication-Results of the newest three messages, and
        `authserv_id_seen` is set only when all three name the same one at
        their top; a new `headers_read` says how many were read. Its
        `lines` call it a hint, to check against the provider's own
        documentation. One at a time a household: another asked while one
        is under way (30 seconds) is `429 rate_limited`; the worker gives up
        after 15 seconds (`unreachable`).
      - **The scanner folder:** a `dir` another household on this server
        uses — it, one inside it or one above it (browsing may go through
        one above) — is `422 watch_folder_path_refused` for a Save, a
        Verify and a browse, saying nothing of the other household. `GET`
        gains `choice.refused_roots` and `choice.refused_words`
        (`FDV_WATCH_ROOTS` the worker refuses: `/`, or one holding the
        vault's own folders), `processed_words` (a `processed` folder the
        vault didn't make is there: it keeps no scans in it), `kept_left`
        and `kept_left_words` (scans kept in a folder it may no longer use,
        left there). `kept_warning` says too that anything else saved into
        `processed` is never touched, nor added: the worker deletes only
        the scans it recorded keeping (`watch_kept`, which only the vault
        reads: nobody signed in, an owner included, is given its file
        names).
      - **After the re-check:** `GET /api/v1/watch-folder` gains
        `kept_changed` and `kept_changed_words` (kept scans whose change
        time moved on a file system with no birth time to know them by:
        left in place, never deleted) and `kept_untracked` and
        `kept_untracked_words` (files in the vault's own `processed` it has
        no record of after a restore: never deleted). Test the mailbox's
        `problem` may be `busy` (another test of the household's mailbox is
        running, on any worker), and with `address_refused` it carries
        `allowed_ports`; every `address_refused` sentence, and the `422
mailbox_address_refused` message, names the ports
        `FDV_MAIL_IN_ALLOWED_PORTS` allows. The `@fdv/client` fake answers
        `PUT` and `DELETE /api/v1/mail-in/mailbox`, with
        `mailbox_address_refused` and `mailbox_password_needed` as the
        vault refuses them (`state.mailInAllowedPorts`,
        `state.mailInAllowPrivate`).
      - **`/capabilities`' `email_ingest` is the installation's**, not a
        household's: `true` while the server's own mailbox, or any
        household's, is set up and checked. `/capabilities` is asked before
        anybody signs in; `GET /api/v1/mail-in` says whether it is on for
        the caller's household.
      - `@fdv/shared`: `MAIL_IN_ADDRESS_REFUSED`, `mailInAddressRefused`,
        `mailInErrorWords`' `ports`, `MailInTestFound.allowed_ports`,
        `MailInTestProblem` `busy`, `watchKeptChangedWords`,
        `watchKeptUntrackedWords`, `MAIL_IN_AUTHSERV_AGREE`,
        `MailInTestFound.headers_read`, `MailInTestProblem`
        `password_sealed` and `address_refused`, `MailInError`
        `address_refused`; `WATCH_PROCESSED_UNTOUCHED`,
        `WATCH_PROCESSED_MARKER`, `WATCH_PROCESSED_FOREIGN`,
        `watchKeptLeftWords`, `watchRefusedRootsWords`, `WatchPathRefusal`
        `used_elsewhere`, and the new `WatchFolderView` fields.
  - A collection from a checklist (0.9.0, C1, migration 0077). Everything
    is **additive** but one label (below): nothing an older client sends
    or reads changes meaning.
    - **New `features`:** `collection_checklist`, `true`; absent from older
      vaults.
    - **Two built-in kinds** in `GET /api/v1/document-types`:
      `pay_statement` ("Pay statement / payslip", Financial, Adults only,
      no expiry, issuer "Employer") and `investment_statement`
      ("Investment statement", Financial, Adults only, no expiry, issuer
      "Institution"). **Changed:** `bank_statement`'s label is now "Bank
      statement" (was "Bank / investment statement"); its key, fields,
      short label and documents are as they were, and its `etag` moves, so
      a client holding it loads it again. What a page proposes may now be
      either new kind (only with its own marks — a payslip's pay for a
      period, an investment's holdings and value — and never a W-2 or a
      P60 as a payslip; with another kind's marks too, it is offered below
      sure). Folder words: "Payslips", "Pay stubs", "Investments",
      "Brokerage" (no longer a bank statement's). A household that already
      has a kind of its own by one of the new kinds' names ("Payslip",
      "Pay statement", "Investment statements" …) has that built-in
      hidden for it by 0077 (`hidden: true`, as if hidden in Kinds of
      document); its own kind and documents are untouched.
    - **New routes**, under `/api/v1/collections/{id}`, for the family who
      see the collection (owners, adults and teens; a viewer or a guest is
      `403`, a collection they do not see `404`); all but the `GET` for its
      maker alone, while in its audience (`403` otherwise):
      - `GET …/checklist` — the checklist kept on the collection, matched
        again for the caller: `CollectionChecklist` `{ saved_at, items,
missing, to_add, left_out, mine }`; `saved_at: null` and no items when
        none is kept. Nothing is ever added by it.
      - `POST …/checklist` — `{ text }` (10,000 characters at most; past
        it `422`) read with plain rules, or `{ items }` (as the answer gave
        them, changed by the person) read again, and matched: nothing is
        written. A list is read on the API's proposal thread: when it
        cannot be read in time, `503 checklist_unavailable` — try again.
      - `PUT …/checklist` — `{ items }` (100 at most): kept on the
        collection; the answer is the checklist, matched. Its activity line
        is `collection.updated` (`detail.checklist: true`), as a
        collection's words changed are. The same items again are no
        change: nothing is written, no activity line, and `saved_at` is
        the one kept before.
      - `POST …/checklist/add` — `{ document_ids }` (1 to 200): each the
        caller may see, out of the Trash and not in the collection
        already, put in by the collection's own rules (its links, its
        warnings, a `collection.item_added` line each); the answer is `{
added, skipped: [{ document_id, why: "in_collection" | "not_found" }],
warnings, collection }`. One that is somebody else's Only me, gone or
        in the Trash is `not_found`, as one that never was — one taken to
        the Trash while the add runs too: the rest still go in (`200`,
        never `404`).
    - **An item** (`ChecklistItemCheck`): `line` and `heading` as written;
      what it asks for — `type_key`, `member_id` (null: anyone's), `count`
      (the N most recent, 24 at most), `months` (each of the last N, 24 at
      most), `in_months` (months named, `YYYY-MM`, 12 at most; optional),
      `within` ("dated within N months", 1 to 24, or null; optional),
      `years`, `current`, `form` ("W-2"; null unless the kind is a tax
      form or a return), `skipped`, `unresolved`; how it was read —
      `understood`, `problem` (`kind`, `person_unknown`, `person_shared`,
      `years`: a run of ten years or more), `person_choices`, `note` (what
      to know, in words: a count read as the most a line asks for, years
      not read); and how it stands — `summary` ("3 most recent pay
      statements, Mansoor’s"), `wanted`, `found` (in the collection or
      ticked to go in), `found_not_added` (found, and will not go in: an
      Only me one in a collection others see), `missing` (in words) and
      `matches` (`{ document_id, title, type_key, owner_member_id,
visibility, issued, added_at, ticked, chosen, in_collection, note }`,
      newest first, those asked for then a few more). Only documents the
      caller may see are ever matched or counted; an Only me one in a
      collection others see is found and never ticked (its `note` says
      why); a tax form or a return is matched by the tax year it keeps
      (the caller's own Only me one's too), else the year its title names
      — with neither it is never ticked, nor is any document with no date
      (offered last, its `note` says to check). A line naming a form ticks
      only documents whose title names it, offering the others unticked;
      an investment line offers the person's bank statements unticked
      (`note`: filed as a bank statement before 0.9.0).
    - `@fdv/shared`: `readChecklist`, `checkItem`, `checkChecklist`,
      `prepareChecklistDocs`, `checklistSummary`, `checklistMissing`,
      `itemAgain`, `savedItem`, `sentItem`, `checklistReadersWords`,
      `isTaxKind`, `CHECKLIST_*`, the
      types above. `@fdv/client`: `collectionChecklist`, `checkChecklist`,
      `saveChecklist`, `addFromChecklist`; the fake answers each, and has
      the two kinds.
  - The vault learns each sender's papers from your corrections (0.9.0, R1,
    migration 0075). Everything is **additive**: no route is new, nothing a
    0.4.x, 0.8.0 or phone 0.3.x client sends changes meaning, and what such
    a client reads is what it read, with fields it does not know beside it.
    - **What it is.** Beside I4's issuer rules, the vault learns each
      sender's paper _shape_ from the caller's own accepts of items it
      read: the issuer filed, the page's heading and label words (only
      words of a fixed list, `SHAPE_WORDS`, never the family's names), and
      for the kind, whose it is, the issue date, the expiry and the number,
      what was filed — for a date or the number, the _label_ it was under
      on the page ("payment date"), never the value. Sure only once
      confirmed 3 times and never contradicted, and only on a page whose
      words match it at a Jaccard of 0.8 or more with the pages naming its
      issuer; a near miss (0.5 or more) is shown unsure.
    - **`GET /api/v1/batches`, `GET /api/v1/batches/{id}`** (each item's
      `proposals`): a suggestion a shape proposed or made surer has
      `from: "learned"` and the new `shape: true` — on the kind and whose
      it is, as I4's, and now also on `issued`, `expires` and `identifier`,
      whose `from` was only ever `pages` before. **Changed:** an expiry
      read at a learned label below 0.8 is tagged `expiry_unsure`, as one
      the pages read is. Where a sure shape gives another date or number
      than a page reading, the pages' stands and the item is Check, with a
      `clash_learned` tag: "The pages and your earlier papers from
      Northgate Water give different expiry dates" (issue dates, numbers).
      Ready still needs every check it needed.
    - **`GET /api/v1/batches/learned`** gains `shapes` (newest first:
      `id`, `issuer`, `words` — how many —, `lessons` each `field`,
      `value`, `label`, `confirmed`, `contradicted`, `sure`, and
      `last_used`) and `shapes_max` (200). The caller's own alone, as the
      rules are; absent from older vaults. **`DELETE`** forgets them with
      the rules and the count, and sends back to be read any waiting item
      a shape spoke on. Being made a viewer removes them in the same
      transaction. An Undo of an accept as a version takes back exactly
      what it taught a shape.
    - **Stored** sealed under the caller's own member key (`intake_shape`,
      bound to its household, person and row): its row holds nothing in
      the clear but whose it is and the day it was last taught. The page's
      reading the worker seals beside an item's proposal (under the item's
      key) gains `paper`: the shape's words, and each date and number with
      its label and coarse place — what an accept learns from, so the API
      never reads a page.
    - **What teaches it, and when it is sure** (the R1 review). Only an
      accept a person looked at teaches a shape: one item's accept
      (`POST …/items/{itemId}/accept`, a version's included). **Accept all
      Ready** (`POST …/accept-ready`) teaches no shape, and its Undo takes
      back none. A lesson is sure only once it is confirmed 3 times, never
      contradicted, and at least once _vouched for_: a field the person
      changed, or the pages' own value confirmed on an item that was not
      Ready. A value the batch's defaults gave, filed unchanged, teaches no
      person; and a value a shape suggested itself (`shape: true` with
      `cue: "learned"`), filed unchanged, teaches that field nothing at all
      (the R1 re-check, N2). Whose it
      is is sure only on a page whose number (read at the learned label)
      is one that person's papers from that sender were filed with; the
      lesson keeps a keyed hash of each (HMAC-SHA-256 under a key derived
      from the caller's member key, 16 bytes, at most 8), never the
      number, and anything else — a second account at the same bank, a
      page with no number — is offered at 0.78 and Check. Where a shape
      learned more than one person (one bank's statements for several of
      the family), a page whose number one person's lesson alone holds is
      proposed as that person's, and sure once that account was filed for
      them on 3 papers, at least one vouched for, on a sure match, and no
      other person lesson of the shape is full (8 accounts); a number no
      lesson holds, or more than one does, is as before. Another account
      filed for somebody else no longer contradicts a person's lesson —
      only the same account filed for another, or a paper with no number
      read. A lesson's `numbers` keeps each hash once for each paper, up to
      3 times. **The R1 re-check:** the account rule is sure only of a
      lesson never contradicted (N4); each 3 papers of other accounts filed
      for somebody else weigh as one contradiction toward unlearning a
      person's lesson, never toward whether it is sure (`drift`, N3), so a
      lesson only ever misfiled is in time removed; and a person sure from
      I4's rule or a shape is offered at 0.78 on a page whose number, at
      the learned label, that person's lesson does not hold (N1). A match is sure
      only when the page names its issuer exactly, and never when a second
      shape within 0.1 of it says something else. And on a page that
      matches one of the sender's shapes (a layout the vault has learned),
      I4's issuer rule for the kind or the person is sure only if that
      shape's own lesson for the value is trusted; otherwise it is offered
      at 0.78, and still disagrees with the pages as a trusted rule does. A
      page of a layout not learned yet is as in I4.
    - **Words** (the R1 review). A line with no value that parts into
      columns (`Payment method    Direct debit`) gives only its first
      column; an addressee's block in the top 30 lines (a run of short
      lines in one column starting with a house number or ending at a
      postal code of any country, with the line above it) and a "Dear …"
      or "To …" line give none; the names of the household, its members and its guests are
      never words of a shape, and a stored shape loses a word, and any
      lesson read at a label using it, once it is somebody's name. On a line set out with single spaces (`Account number NW 4417`), a number's value no longer carries its label's words (the R1 re-check).
      `SHAPE_WORDS` (1,001 words) is frozen for 0.9.0, with its SHA-256 in
      docs/smart-exit.md; words that are values (yes, no, male, single,
      joint), name-like (cash, kit, bank) or a fact about somebody
      (diagnosis, disability, blood, debt, arrears, probation) are not in
      it. A shape may still hold words that say what kind of paper it was
      (prescription, hospital, overdraft), sealed under its person's key.
    - `@fdv/shared`: `shapes.ts` (`readPaper`, `matchShape`,
      `applyShapeKind`, `applyShapeFields`, `shapeLessonOf`, `teachShape`,
      `unteachShape`, `storedPaper`, `storedShape`, `storedShapeTaught`,
      `lessonTrusted`, `SHAPE_*`, `SHAPES_MAX`, `LearnedShapeView`,
      `PaperReading`, `withoutNames`, `plainNumber`, `ShapeNumberHash`),
      `SHAPE_WORDS`, `pageText`; `ProposalContext.guests` (for `readPaper`; the worker never tells the proposal thread of a guest, and takes their names out of what it read with `paperWithoutNames`);
      `LearnedContext.numberKey`; `layoutVouches`, and `applyLearned`'s
      `layout`; `proposeOnThread` (what the proposal thread runs: no
      number key and no account's hash in what it is given,
      `withoutAccounts`, the R1 re-check, N5), `settleAccounts` (whose
      account it is, settled by the worker from the number the thread read,
      `ThreadProposal.account`), `shapeNumberOn`, `ShapeCard`, `SHAPE_DRIFT`,
      `ShapeLesson.drift`; `proposeLearned(text, ctx, learned,
{ number })`, which offers the pages' proposal alone should a shape
      fail to be read; `ShapeLesson.vouched` and `numbers`. `@fdv/crypto`:
      `shapeNumberKey`, `shapeNumberHash`; `Proposed.shape`,
      `ItemSuggestion.shape`; `LearnedContext.shapes`; `LearnedClash`
      gains `issued`, `expires` (a date) and `identifier` (`"differs"`);
      `BatchLearning.shapes` and `shapes_max`; `proposeLearned` also
      answers `paper`. `@fdv/client`: the fake learns shapes from an item's
      `paper`, and its contract's `readBatchItems` may seal one.

  - Periodic kinds are never renewals (0.9.0, the owner's decision of 18
    Oct 2026). No migration: the rule is the vault's, not a row.
    - **`GET /api/v1/document-types`**: each kind gains `periodic` (`true`
      for `bank_statement`, `credit_card_statement`, `utility_bill`,
      `tax_form`, `tax_return`, `medical_record` and `school_report`, and
      for `investment_statement` and `pay_statement`, kinds the vault may
      add later; `false` for every other, `prescription` and a household's
      own included: a prescription is renewed). Absent from older vaults. `@fdv/shared`:
      `PERIODIC_KINDS`, `periodic(type)`.
    - **Changed:** a batch item whose pages propose a periodic kind has no
      `renewals` (0.8.0, S1) — neither by number (an account's, which every
      statement repeats) nor by kind, person and issuer — so no `renewal`
      tag, and it is not Check for that. `duplicate` is unchanged: the same
      file as a document is still `{ of: "document" }`. Adding an item as a
      version (`into_document_id`) is still allowed for any kind.
  - Notes kept on their own (0.9.0, N1, migration 0078). Everything is
    **additive**: a client from before notes lists, reads, finds and
    changes a note as the document with no file it is (tested with the
    phone's clients of v0.5.0-rc.1 and v0.5.11).
    - **New `features`:** `notes`, `true`; absent from older vaults.
    - **`note_name`** (new, optional) on `DocumentView` and `SearchHit`:
      a note with no title, named by its first line of words (80
      characters at most), wherever the reader is given its words — never
      an Only me note's in a list or the first pass of a search; its
      owner's `GET /documents/{id}` names it. A note's `title` is only ever
      what was typed: a client making a note sends `null` for none.
    - **A note is a document** of the built-in kind `note` ("Note",
      category `other`, no details, dates, number or place kept) with no
      version: its words are its `notes`, in the small Markdown it always
      was, kept plain for Everyone and Adults only and sealed under its
      owner's key for Only me, exactly as a document's note. It is made
      with `POST /api/v1/documents` (`type_key: "note"`, `title`,
      `notes`, `visibility`, `owner_member_id` — Only me is the caller's
      own, as for any document), read with `GET /api/v1/documents/{id}`
      and changed with `PATCH`, `If-Match` and all: a save from an older
      copy is `409 conflict` with the note as it is now in `detail`, as
      for any document. It is in `GET /api/v1/documents`, the Documents
      table, search (the sealed pass for its owner's Only me), counts,
      collections, tags, the activity log and the Trash, as any document.
    - **The kind `note`** is `hidden: true`, and listed by `GET
/api/v1/document-types` — with `?all=true` or not — only where a
      note the caller can see uses it, so a client finds it by key; it is
      never proposed for a paper (not by the pages, a folder's name or an
      Inbox item's kinds). `PATCH /api/v1/document-types/note` (and
      archiving or removing it) is `422 note_kind_fixed`.
    - **A note keeps no file:** `POST /api/v1/documents/{id}/versions` on
      a note, `POST /api/v1/capture` with `type_key: "note"`, and filing an
      Inbox item or a request's file as or into a note are `422
note_has_no_file`. Its kind is fixed: `PATCH` with another `type_key`,
      or any document's with `type_key: "note"`, is `422 note_kind_fixed`.
      The database holds both whoever writes (0078).
    - **New route** `GET /api/v1/notes` — `NotesList` `{ items, truncated
}`: the caller's notes, newest first, 500 at most, each a
      `NoteSummary` `{ id, title, preview, visibility, owner_member_id,
tags, updated_at, notes_updated_at, deleted_at }`; `preview` is the
      note's first words as plain text, its owner's Only me notes opened
      for them alone (nobody else's is ever listed). `q` (200 characters
      at most) finds within names and words, whatever the case, the
      marks ("ann first" finds `**Ann** first`) and no-break spaces
      (matched as spaces); `deleted=true` lists
      those in the Trash; `limit` (1 to 500).
    - **A note's link** (`POST /api/v1/documents/{id}/share`): a link to
      view, said or not (`permission: "download"` is `422
note_read_on_the_page`), with no pages drawn (`pages: null`). The
      page's `POST /api/v1/shared/preview` says `note: true` (once there
      is nothing to unlock first: a link with a PIN or a code says nothing
      of what it gives until then); the
      session's item says `note: true`, `content_type: "text/markdown"`,
      `byte_size: 0`, `pages: null`; **new route** `GET
/api/v1/shared/items/{id}/note` gives `SharedNote` `{ id, title,
body, updated_at }` for the note the link gives (any other id `404`),
      an Only me note's words opened for that link alone; the first read
      a session makes is `share.viewed`, once. Its `…/content` is `404
not_found` ("A note has no file") and `…/pages/{n}` `404 no_preview`.
      **A collection's link gives its notes** the same way, to read on the
      page (with `download` too), and never anybody's Only me note but
      the sharer's own: the preview counts them as items it gives
      (`has_file` and `viewable` true), and a collection of nothing but
      notes may be shared (migration 0078 lets a link's documents be notes).
    - **Export:** each note the caller may see is `Notes/<title>.md` (its
      title as a heading, then its words), listed in the indexes with that
      `file`, no `version_no` and no `sha256`. What a Markdown viewer would
      draw as HTML (`<` before a letter, `/`, `!` or `?`; `&` before what
      reads as an entity) is written with a backslash before it, any run
      of the note's own backslashes just before a `<` or `&` doubled first.
    - **What a note may say** (`@fdv/shared` notes.ts): also `# ` and
      `## ` headings (a heading block's new `level`: 1, 2 or 3; a note
      from before has only 3), a `quote` block (`> ` lines), and `strike`
      (`~~words~~`) and `underline` (`++words++`) inline nodes; `~` and
      `>` are escapable. A drawer of notes switches on the new types; an
      older one shows their characters. New: `NOTE_KIND`,
      `notePreview`, `noteMatchWords`, `NOTE_MARK_CHARACTERS`,
      `tidyNoteTree`, `noteTreeToMarkdown` (a tree written out, always
      reading back as nothing but what was written), `NoteSummary`,
      `NotesList`, `SharedNote`, `SharedItem.note`,
      `ShareLinkPreview.note`. `@fdv/client`: `notes`, `linkItemNote`; the
      fake answers `GET /notes`, has the kind, refuses a file on a note,
      and answers a `409` with the document as it is now.

  - Scans read better (0.9.0, R3). No migration and no new route.
    - **Changed answers:** a scanned item's `proposals` come from text laid
      out in the page's rows, as a PDF's own text is, so they may differ
      from before for the same file. A date the worker read only after
      putting OCR's confusions right ("2O26") is proposed below
      `ITEM_SURE` for an expiry; its suggestion carries **`corrected: true`**
      (new on `ItemSuggestion`, absent before 0.9.0), and its item is Check —
      with `expiry_unsure` ("Expiry unsure") for an expiry, or the new tag
      code **`date_corrected`** ("A date read from unclear digits") for an
      issue date. An item whose kind on the card has an optional expiry (a
      will, a logbook, an employment contract, a deed) and whose pages label
      its own expiry label (every such kind is asked, whatever was proposed
      or read) and that has no expiry is Check, with an `expiry_unsure` tag
      whose words are "Expiry on the page, not read" — never Ready; worked
      out for the kind the card has as it is asked, so a kind chosen for it
      by the batch, or changed after, says so too. And one of those kinds
      whose pages read an expiry for the kind they proposed — not offered for
      the card's — is Check with an `expiry_unsure` tag "Expiry on the page,
      read for another kind". `@fdv/shared`: `CORRECTED_DATE_CONFIDENCE`,
      `Proposed.corrected`, `ItemSuggestion.corrected`, the tag code
      `date_corrected`, `expiryLabelKinds`, `MAX_EXPIRY_LABEL_KINDS`,
      `storedExpiryLabels` and `LevelInput.expiryLabels`; the worker seals
      `expiry_labels: [kind keys]` beside a proposal.
    - A version's `process_error` may now say
      `ocr: too slow (N of M scanned pages read; …)` beside `ocr_status`
      `done`: its read passed its deadline, and the pages read before it
      were kept (searchable, and its text as ever). A picture refused for its
      size says `ocr: picture refused (…)`, as before.

  - A checklist finds by title too (0.9.0, the owner's report of 23
    October). No migration and no new route; everything is **additive**.
    - **New on a checklist item** (`ChecklistItem`, in what `POST`, `PUT`
      and `GET /api/v1/collections/{id}/checklist` answer, and in what
      `POST` and `PUT` take): `title_words` (optional; up to 6 strings of
      at most 40 characters each, or null): the words of the line left
      once its person, how many, its years and its form are read. A
      client sends it back as it was given (an item without it is never
      looked for by its title). **New on `ChecklistItemCheck`:** `by_title`
      (`true`, or absent): found by the words of its title.
    - **Changed answers:** an item that names no kind (`problem: "kind"`),
      or whose kind finds nothing at all, is looked for by its
      `title_words` in the titles of the documents the caller may see (by
      the one visibility rule, out of the Trash; the newest 2,000 with a
      title; 20 items of a checklist at most), keeping to its `member_id`,
      `years` and `current`. Found: `understood: true`, `problem: null`,
      `by_title: true`. One, for an item that asks for one (`wanted` 1):
      `summary` "Found by its title: <its title>" and the match ticked (by
      the rules a match always has: never an Only me one in a collection
      others see). Several, or one for an item that asks for more:
      `summary` "Found by its title: N to choose from" (or its title, for
      one), none ticked, `found` 0, and `missing` what its kind says is
      missing (none for a line with no kind). Each such match's `note` is "Found by its
      title" (or the Only me note). None found: the item is answered as
      before. A line whose person is still to choose is never looked for.
    - **Changed reading:** "mansoors passport" (a word that, less its last
      "s", is somebody the caller may choose, and is nobody as it is) and
      "james passport" (a name as it is, before the kind) now give the
      item's `member_id`; "Mansoors documents" is a heading. EAD, EAD card,
      employment authorization/authorisation, work authorization, I-94,
      I94, I-797, I797, advance parole, permanent resident card and PR card
      are read as `visa`, in a checklist and in a folder's name
      (`folder_suggestions`).
    - `@fdv/shared`: `CHECKLIST_BY_TITLE_NOTE`, `CHECKLIST_TITLE_LINES_MAX`,
      `CHECKLIST_TITLE_WORDS_MAX`, `CHECKLIST_TITLE_WORD_MAX`,
      `checklistLooksByTitle`, `US_IMMIGRATION_WORDS`; `checkChecklist` and
      `prepareChecklistDocs` take the titled documents as a last, optional
      argument. The fake looks for a line by its title in every document
      the person may see.
  - The family's time zone (0.9.0, TZ, migration 0080). Everything is
    **additive** but where it says otherwise.
    - **New `features`:** `household_timezone`, `true`; absent from older
      vaults.
    - **New routes:** `GET /api/v1/household/timezone` — `FamilyTimeZone`
      `{ timezone, timezone_source, server_timezone, can_change }`, for every
      role: the zone in effect (an IANA name), whether an owner chose it
      (`"household"`) or it is the server's default (`"server_default"`,
      `FDV_TIMEZONE`, else UTC), that default, and whether the caller may
      change it. `PUT /api/v1/household/timezone` `{ timezone }` — an IANA
      name, or `null` to go back to the server's default; answers the same
      shape. `403 forbidden` to anybody but an owner ("Only an owner can
      change the family’s time zone."); `422 validation_failed` for a name
      the vault does not know.
    - **New fields** on `GET /api/v1/profile` (and the `PUT`'s answer):
      `timezone_source` and `server_timezone`, as above. **Changed answer:**
      `timezone` is the zone in effect — the household's own, else
      `FDV_TIMEZONE` — where it was the household's column, `UTC` unless
      set; a vault whose `FDV_TIMEZONE` is unset answers as before.
    - **`PUT /api/v1/profile`** still takes `timezone`, and now `null` too
      (the server's default). **Changed:** it is an owner's alone — an adult
      sending `timezone` is `403 forbidden` and nothing in the request is
      changed (an adult could set it before; the web never sent it). A
      name not known is `422` as before, with new words.
    - Every moment the API says in words (a lock's end, a guest's, an
      owner change's day, the Trash's "removed for good from", a link's end
      after a restore, the activity log's lines) is on the zone in effect,
      and the activity log has a new line, `household.timezone_changed`
      (`detail: { from, from_source, to, to_source }`), read by whoever
      reads the log.
    - A zone is an IANA name the server lists (`Intl.supportedValuesOf`), or
      `UTC`, and is stored and answered as the server spells it: `europe/london`
      is answered `Europe/London`, `utc` is `UTC`. An abbreviation (`EST`,
      `GMT`) or an offset (`+05:30`) is `422`, where some were taken before.
    - **Changed answers:** a document's `status` (and the Documents table's
      sort and filter by it, search hits, and a checklist's matches) is worked
      out on the household's today, not the server's UTC day: around
      midnight a document may be `expired` an hour or so sooner or later than
      before. The email telling somebody an owner asked to remove their
      document for good names the zone of its times.
    - The new capability `household.timezone` (owners) is in `CAPABILITIES`.
      `@fdv/shared`: `TimeZoneSource`, `FamilyTimeZone`, `effectiveZone`,
      `isTimeZone`, `zoneShortName`, `zoneOffsetWords`, `timeZoneNames`,
      `FALLBACK_TIME_ZONES`, `DEFAULT_TIME_ZONE`; `Profile.timezone_source`,
      `Profile.server_timezone`. `@fdv/client`: `householdTimezone`,
      `setHouseholdTimezone`, and `updateProfile` takes `timezone: null`;
      the fake answers both routes.
  - The vault's reading model (0.9.0, R2): a small local text classifier,
    run by the worker on its proposal thread beside the rules, as one more
    cue for a batch item's kind. It never makes an item Ready. Migration 0079.
    - **New `features.reading_model`**: `true` only while the workers have
      the model's weights loaded: each worker process says what it found as it
      starts and every five minutes after, and only what was said in the last
      fifteen minutes counts — at least one worker, and every one of them
      loaded. Absent from older vaults.
    - **New routes:** `GET /api/v1/household/reading` —
      `{ reading_model, loaded }`: whether the household's batches are read
      with the model (on unless an owner turned it off), and whether the
      worker has the weights loaded (false: the rules read alone, whatever the
      switch says; the same rule as `features.reading_model`); `PUT /api/v1/household/reading` `{ reading_model: boolean }`
      (strict) turns it on or off and answers the same. Both an owner's alone:
      `403 forbidden` for anybody else, `422` for any other body. A change is
      said in the activity log as `household.reading_model_changed`
      (`detail: { reading_model }`), read by the owners. Items read from then
      on are read so; one read already keeps what it was read with.
    - **Changed answers:** an item whose pages the rules found no kind for may
      now have a `type_key` suggested by the model alone — always under
      `ITEM_SURE` (0.78), so its item is Check, with the tag `kind_unsure`
      whose words are "Kind suggested by the vault’s reading model", and its
      dates, number and issuer read for that kind. Where the model reads the
      page as another kind (or none), the rules' kind stands but under sure
      (at most 0.84): Check, with `kind_unsure` "Kind unsure: the vault’s
      reading model reads it as a bill". A kind the model suggested alone
      never stands over the folder's: the folder's is shown (`from: "folder"`)
      with a `clash_folder` tag "The folder says …; the vault’s reading model
      suggests …". The model never proposes a hidden kind, a household's own,
      `other` or a note, and never doubts a household's own kind.
    - **Changed answers (the rules):** a page with a payslip's own pay for
      its period ("Net pay £2,840.00") that names a P60, a P45, a W-2 or a
      1099 — by its name ("Keep your P60 safe") or its title ("Your Form W-2
      for 2025 will be available in January", "Your P60 End of Year
      Certificate will be issued in April") — is no longer ruled out as a
      payslip, and neither a payslip nor a tax form is sure on it: Check. A
      certificate without a payslip's pay ("P60 End of Year Certificate", "Form
      W-2 Wage and Tax Statement") is a tax form, surely, as before.
    - **New on `ItemSuggestion`:** `model: true` on a kind the model suggested
      ("suggested by the vault’s reading model"). Absent before 0.9.0, and on
      anything else. `@fdv/shared`: `Proposed.model` (`alone`, `doubts`) and
      `Proposed.model_kind`, kept by `storedProposal`; `ProposalKind.builtin`;
      `ProposalContext.readingModel`; `kindVetoed`; `proposeOnThread(text, ctx, learned, model)`;
      reading-model.ts (`parseReadingModel`, `readingModelChances`,
      `readingModelFeatures`, `readingModelWords` and their bounds) and
      reading-model-rules.ts (`applyReadingModel`, `modelMayPropose` and the
      thresholds); `ReadingSettings` (with `loaded`); `features.reading_model`.
      `@fdv/client`: `readingSettings`, `setReadingSettings`.
  - No longer needed (0.9.0, migration 0082): a document kept — read,
    found, shared and in its collections as ever — whose expiry says
    nothing any more. Everything is **additive** but where it says
    otherwise.
    - **New `features`:** `no_longer_needed`, `true`; absent from older
      vaults.
    - **New routes:** `POST /api/v1/documents/{id}/no-longer-needed`
      `{ reason?, replaced_by? }` marks it; `DELETE` on the same path marks
      it needed again. Each answers the `DocumentView` and its `ETag`. For
      whoever may change the document: `403 forbidden` to a viewer or a
      guest (before the body is read) and to a teen for one not their own;
      `404` for one the caller cannot see, or in the Trash. `reason` is
      trimmed, at most 200 characters (`422 validation_failed`, `detail:
"reason"`); `replaced_by` is the id of another document the caller can
      see, out of the Trash — any other, or one that is not there, is `422
validation_failed` "That document is not in the vault." with `detail:
"replaced_by"`, the same words either way, so it says nothing of what
      somebody else keeps; itself is `422` too. Each field left out is
      kept as it is, and only `null` (or a blank reason) takes it away: a
      client asking again sends only what the person changed, so a
      replacement it was not shown ("another document") is never wiped.
      Asked again while marked, what is sent changes, and when and by whom
      it was marked stay. `DELETE` on one that is needed already answers it
      as it is.
    - **New field** on `DocumentView`: `no_longer_needed` — null while it
      is needed — `{ at, by_name, reason, has_reason, replaced_by }`: when;
      who, on the activity log's terms (null to a viewer or a guest, and
      for somebody who has left); why — an Only me document's sealed as its
      notes are, given to its owner's own look at it and null in a list,
      `has_reason` saying there is one; and `replaced_by`, `{ id, title }`
      of the document that replaced it, both `null` to a reader who may
      not see that document (somebody else's Only me, one in the Trash, one
      outside a grant): "another document", never its title or its id.
      `null` when nothing was named, or what was is removed for good.
    - **New status value:** `no_longer_needed`, label `No longer needed`,
      whatever its expiry or what it lacks (second only to `superseded`,
      which no vault gives yet). An older client
      shows it by its label, as rule 3 above has always asked; the phone's
      clients (v0.5.0-rc.1, v0.5.11) are run against it. It is last of
      the statuses in a sort by status (`STATUS_ORDER`), and `GET
/api/v1/documents?status=no_longer_needed` (the older list's filter
      and the table's) lists them.
    - **Changed answers:** while a document is marked, nothing reminds of
      it: its scheduled, due and snoozed reminders are resolved as it is
      marked; none is made by an edit of its dates, a change to its kind,
      a new version, a restore or the worker; `GET /api/v1/reminders`
      leaves them out; and it is in no digest, email or push. `POST
/api/v1/reminders` for it is `409 no_longer_needed`, and so is a
      snooze of one of its reminders; Done on one is answered as it is.
      An older phone that kept a reminder from before it was marked and
      snoozes it is told the refusal's words, or its own general error,
      as it shows any refusal it has not heard of; nothing else changes.
      Marked needed again, the reminders the marking resolved are open
      again as their days say — the same ones, so a snooze is kept and one
      already sent is not sent again — its kind's checked against its date
      as it is then (one about a date it no longer holds goes, one missing
      is made), and of them at most one due, the nearest. What was done
      with before it was marked stays done. An open reminder written for
      a document the writer cannot see is refused (`check_violation` in
      the database), marked or not. The activity log has two new lines,
      `document.no_longer_needed` and `document.needed_again` ("marked …
      no longer needed", "marked … needed again"), with no detail; a
      change to the reason is `document.updated` with `fields:
["no_longer_needed"]`. On a batch item, a `renewals` entry for a
      document so marked carries `no_longer_needed: true`; adding the item
      as its new version leaves it marked. In a checklist, a line asking
      for a current or valid document passes one marked by, and a plain
      line's match for one has the note "No longer needed". A household
      export says it too: `no_longer_needed` (`{ since, reason,
replaced_by }`, or null) on each document in `index.json`, a
      `no_longer_needed` column in `index.csv`, after `notes`, and a line in
      `index.html` — its replacement by title only where that is in the same
      export, else "another document", and an Only me reason only in its
      owner's own export.
    - `@fdv/shared`: `NoLongerNeededView`, `NO_LONGER_NEEDED_REASON_MAX`,
      `NO_LONGER_NEEDED_LABEL`, `ANOTHER_DOCUMENT`,
      `CHECKLIST_NO_LONGER_NEEDED_NOTE`; `StatusInput.no_longer_needed`,
      `ChecklistDoc.no_longer_needed`, `BatchRenewal.no_longer_needed`.
      `@fdv/client`: `markNoLongerNeeded`, `markNeededAgain`; the fake
      answers both routes, filters the older list by `status`, and leaves a
      marked document's reminders out of `GET /reminders`.
  - Each version's own details, and a new version's read off its pages
    (0.9.0, migration 0083; the owner's report of 7 Nov 2026). Everything is
    **additive**. What every version shares stays the document's (its
    title, person, kind, who sees it, tags, collections, notes, Essential,
    No longer needed); its dates, number, issuer and kind's details are
    each version's own. The `DocumentView` is still the **current**
    version's, so every list, search, status, reminder, share and export
    reads as before.
    - **New `features`:** `version_details`, `true`; absent from older
      vaults.
    - **New fields** on `VersionView` (in `GET
/api/v1/documents/{id}/versions` only): `details` — `{ issued, expires,
identifier, issued_by, extra, kept_at }`, frozen when a newer version
      replaced it; null for the current version (its details are the
      document's) and for one replaced before 0.9.0 — `details_kept: false`
      says so, and nothing is guessed. An Only me document's `extra` is
      opened only in its owner's own request, as the document's is.
      `details_unconfirmed` — its details were copied from the version
      before and nobody has confirmed them for it. On `DocumentView`:
      `details_unconfirmed`, the same of its newest version.
    - **Changed answers:** a version added after the first (by any client,
      a batch, an upload link, email or a computer) freezes the one it
      replaces and starts `details_unconfirmed: true`.
    - **New field** on `PATCH /api/v1/documents/{id}`: `confirm_details:
true`, sent by an edit card that showed the whole of the document's
      details: what it saves confirms the newest version's details. A
      one-field change (a chip, a tag, a note) leaves them unconfirmed.
      Older vaults refuse the field (`422`): send it only to one with
      `version_details`. `POST /api/v1/documents` takes it and ignores it.
    - **New field** on `GET /api/v1/documents/{id}/suggestions`: `renewal`
      — what the newest version's pages read of `issued`, `expires`,
      `identifier` and `issued_by`, whatever the document holds now; only
      for a version after the first, only for the fields the document has
      a value for (an empty one is in `proposal`, as before). Absent
      otherwise. `@fdv/shared` `renewalOffers(doc, renewal)` says which
      differ, each `{ field, value, was, confidence, cue, weak }` — `weak`
      under `RENEWAL_SURE` (0.8) or read from unclear digits.
    - **New routes** (for whoever may change the document: `403` to a
      viewer or a guest, and to a teen for one not their own):
      - `POST /api/v1/documents/{id}/renewal` `{ version_id, issued?,
expires?, identifier?, issued_by? }` with `If-Match` (the document's
        `etag`; `428 precondition_required` without it): the fields sent
        become the document's — its newest version's — as a renewal, as a
        batch's file added as a new version does (only what differs is
        changed, the reminders made again from the new date; the open ones
        were resolved when the version was added). Answers `{ document,
undo_until }` and the new `ETag`. `409 conflict` when the document
        changed since, `409 version_changed` once `version_id` is not its
        newest (or is its first), `409 renewal_undo_open` while the last
        one may still be undone (a second would lose what its Undo puts
        back): nothing is saved.
      - `POST /api/v1/documents/{id}/renewal/undo` `{ version_id }`: taken
        back by whoever chose them, for `RENEWAL_UNDO_MINUTES` (5) on the
        vault's clock — the fields as they were, its derived reminders each
        as it was (acknowledged, snoozed), the details unconfirmed again.
        Answers the `DocumentView`. `409 renewal_kept` when the document
        changed since or another version was added; `409
renewal_not_undoable` after the time, a second time, or for anybody
        else.
    - Older versions' pages were always served (`/versions/{id}/pages/{n}`,
      `/thumbnail`, `/content`), drawn on demand the first time they are
      asked for, with the step-up an Essential or an Only me document asks
      for every version. Unchanged.
    - A household export's `index.json` gives each document's
      `older_versions` (`[{ version_no, added, details }]`, `details` null
      for one never kept); an Only me one's opened only in its owner's
      export. Backups carry them as every column; a restore seals any Only
      me version's details it finds plain (`private.seal`), and its owner
      is given (and exported) any still plain until then, over the sealed.
      A restore checks 0083's `version_extra_plain_or_sealed` is there.
    - `@fdv/shared`: `VersionDetails`, `RENEWAL_FIELDS`, `RenewalField`,
      `RENEWAL_UNDO_MINUTES`, `RENEWAL_SURE`, `RenewalOffer`,
      `renewalOffers`, `RenewalInput`, `RenewalResult`, `RenewalUndoInput`;
      `DetailSuggestions.renewal`. `@fdv/client`: `applyRenewal`,
      `undoRenewal`; the fake answers both routes and gives `renewal`, and
      the contract checks both against the real API. `@fdv/crypto`: `versionExtraBinding`,
      `sealVersionExtra`, `openVersionExtra`.
  - The local AI reader, off by default (0.9.0, R4, migration 0081).
    Everything is **additive**.
    - **New `features`:** `local_ai` — `true` while a worker has a local AI
      set up in its `.env` (`FDV_LOCAL_AI_URL`, `FDV_LOCAL_AI_MODEL`) and said
      so in the last 15 minutes; absent from older vaults.
    - **Routes** (an owner's; `403 forbidden` to anybody else):
      - `GET /api/v1/household/reading` (R2's) now also answers
        `LocalAiSettingsView` `{ local_ai, local_ai_server }` beside
        `{ reading_model, loaded }`: the household's switch (`false` unless an
        owner turned it on) and the endpoint as the workers found it,
        `{ state: "not_set_up" }` or `{ state: "reachable" | "unreachable" |
"no_model", model, host, checked_at }` — `host` is the URL's host and
        port alone, never its path.
      - `PUT /api/v1/household/reading` takes `{ reading_model?, local_ai? }`
        — either switch or both, at least one, and nothing else: any other key
        (an address, a model) is `422 validation_failed`, so no endpoint can
        be set from a client. `{ reading_model }` alone is answered as before.
        `409 local_ai_unavailable` to turn the local AI on while it is not set
        up (nothing is changed then); off is always taken. Answers the whole
        shape; the activity log has a new line, `household.local_ai_changed`
        (`detail: { local_ai }`), for the owners.
      - Both switches in one `PUT` are set in one transaction: both, or
        neither.
      - **New:** `GET /api/v1/household/reading/notice` — `LocalAiNotice`
        `{ local_ai, host }`, for whoever adds documents (owners, adults,
        teens; `403` to a viewer): whether this household's batches are read
        by the local AI, and on which host and port — said where they add
        papers. Never the model, nor whether it answered.
      - **New:** `POST /api/v1/household/reading/local-ai/test` — `202` and a settings
        check of the new kind `local_ai`, asked after at `GET
/api/v1/settings-checks/{id}` as the others are; done, it has
        `local_ai` (`LocalAiTestResult`: `{ problem, model, host, latency_ms,
words }`, `problem` one of `not_set_up`, `unreachable`, `timeout`,
        `no_model`, `http_error`, `too_big`, or null). One at a time: `429`
        while one is unanswered, for a minute.
    - **New values on a batch item:** a suggestion's `cue` may be `local_ai`,
      with `local_ai: true` (`ItemSuggestion.local_ai`) — suggested by the
      local AI where the card had nothing, at a confidence of 0.6, and never
      Ready: the item is `check` with the new tag `local_ai` ("Suggested by
      the local AI: kind, expiry"). The new tag `clash_local_ai` (`check`)
      says where it reads the paper otherwise than the card ("The local AI
      reads it as a passport"), and `local_ai_without` (`info`, "Read without
      the local AI") an item read without it while the household has it on.
      An item read before, or with it off, is as before.
    - `@fdv/shared`: `local-ai.ts` (`LocalAiSettingsView`, `LocalAiServerView`,
      `LocalAiTestResult`, `localAiTestResult`, `localAiOffer`,
      `localAiPrompt`, `localAiRequestBody`, `readLocalAiReply`,
      `storedLocalAi`, `applyLocalAi`, `LOCAL_AI_*`); `LevelInput.localAi`;
      `SettingsCheckKind` gains `local_ai`; `PROPOSAL_CUES` gains `local_ai`.
      `@fdv/client`: `localAiSettings`, `setLocalAi`, `testLocalAi`, `localAiNotice`;
      `@fdv/shared`: `LocalAiNotice`, `localAiTokens`, `lessonIssuer`.
  - The change of the clocks, decided once (0.9.0, later list). No route
    changes and no migration. **Changed:** `@fdv/shared` `zonedTime(date,
time, timezone)`, which every client turns a family-clock date and time
    into an instant with (a link's end, a request's, a lock's, a guest's
    `endOf` day, `defaultShareEnd`, `shareQuickPicks`, `nextLocalMidnight`),
    reads a time that happens twice (the hour the clocks go back) as the
    **earlier** instant: `zonedTime('2026-10-25', '01:29', 'Europe/London')`
    is `00:29Z`, where it was `01:29Z`. A time that never happens (the hour
    the clocks go forward) moves **forward by the gap** in every zone:
    `('2026-03-29', '01:30', 'Europe/London')` is `01:30Z` (02:30 BST), as
    before, and `('2026-03-08', '02:30', 'America/New_York')` is `07:30Z`
    (03:30 EDT), where it was `06:30Z` (01:30 EST). The vault still takes
    the instant a client sends, unchanged.
  - Filters of several values and of days (0.9.0-dev.26, V1; the phone's
    filter panel). No migration. Everything is **additive**: a filter of one
    value is read as before.
    - **New `features`:** `document_filters`, `true`; absent from older
      vaults, which take one value per filter and no days.
    - **Changed:** `GET /api/v1/documents` takes several comma-separated
      values for `member_id`, `type_key`, `category`, `status` and
      `visibility`: any of them match (`member_id=<a>,<b>`). `member_id`
      may include `none` (nobody's) with a column sort only, as before.
      `tag` stays one value: a tag may hold a comma. At most 50 values per
      filter.
    - **New query fields** on `GET /api/v1/documents` (both list shapes):
      `added_from`, `added_to`, `issued_from`, `issued_to`, `expires_from`
      and `expires_to`. Each is a day, `YYYY-MM-DD`; both ends are included,
      `added` is the day it was made on the database's calendar, and a
      document without that date is in no range. A day that is not one,
      or a `_from` after its `_to`, is `422 validation_failed` with the
      field as `detail`. With a column sort, `total` counts what the
      filters give, as before.
    - **Changed:** `GET /api/v1/search` takes the same: several values for
      `member_id` and `category`, and **new** `type_key`, `status` and
      `visibility` (one or several), and the six days. `member_id=none` is
      refused. The second pass (`GET /api/v1/search/sealed`) keeps to the
      first pass's filters. A status narrows the hits after the search's
      `limit` is applied.
    - `@fdv/shared`: `Capabilities.features.document_filters`;
      `DocumentListParams` gains the six days. `@fdv/client`: the fake
      takes several values and the days on the table (column sorts), and
      on the older list where several values or days are asked for.
  - Reminders set and removed from a client (0.9.0-dev.27, for the phone).
    No route changes and no migration. **New in `@fdv/client`:**
    `createReminder(token, { document_id, fire_at, note?, recurrence? })`
    for `POST /api/v1/reminders` (`201` with the reminder; `409
no_longer_needed` on a document no longer needed) and
    `deleteReminder(token, id)` for `DELETE /api/v1/reminders/{id}` (`204`;
    `404` for any reminder but one somebody set themselves). The fake
    answers both, as the vault does.
  - Several tags, and notes left out (0.9.0-dev.28; the owner's tidy-up of
    11 Nov 2026, for the phone's Documents tab and the web's Documents
    table). No migration. Everything is **additive**: a request made as
    before is answered as before.
    - **New `features`:** `tag_filters` and `notes_apart`, both `true`;
      absent from older vaults.
    - **Changed:** `GET /api/v1/documents` takes `tag` given once for each
      tag (`tag=a&tag=b`): any of them match, whatever their case, as one
      tag always has. A tag is never split at a comma. At most 50.
    - **Changed:** `GET /api/v1/search` takes `tag` too (one or several),
      and its second pass keeps to them.
    - **New query field** on `GET /api/v1/documents` (both list shapes) and
      `GET /api/v1/search`: `notes=exclude`, documents without the notes;
      with a column sort, `total` counts without them. Any other value is
      `422 validation_failed`.
    - `@fdv/shared`: `Capabilities.features.tag_filters` and `notes_apart`;
      `DocumentListParams.tag` may be a list, and gains `notes`.
      `@fdv/client`: a query value that is a list is sent as the field once
      for each; the fake takes several tags and `notes=exclude` on both list
      shapes.
  - Text messages: SMS Gate, and mobile numbers (0.9.0-dev.29; SMS1).
    Migration 0084. Everything is **additive**.
    - **New `features`:** `sms_texts`, `true`; absent from older vaults.
    - **New routes** (owners; `403` to anybody else): `GET`, `PUT` and
      `DELETE /api/v1/sms/settings` and `POST /api/v1/sms/settings/test`.
      `PUT` takes `{ mode: "local" | "cloud" | "private", base_url,
username, password?, country, monthly_cap }` and asks for the step-up
      (`change_sms`); `base_url` is ignored for `cloud`, `https` only for
      `private`, and an address inside the vault's own network is `422
sms_address_refused` for anything but `local`. `password` left out
      keeps the one set, unless the mode, address or username changed (`422
sms_password_needed`); it is never returned (`password: "set" |
"not_set"`). A save that changes how SMS Gate is reached is
      `status: "untested"`. The test takes `{ number }` and answers `{ ok,
state, words, view }` once SMS Gate has sent it, failed it or 20
      seconds have passed; only a passing test makes `status: "ok"` (`ready`).
      Every answer is `cache-control: no-store`.
    - **New route** (anybody signed in): `GET /api/v1/sms/status` →
      `{ ready }`, whether to offer a mobile number.
    - **New routes** (the person themselves, or an owner for anybody; `403`
      otherwise): `GET`, `PUT { number }` and `DELETE
/api/v1/members/{id}/phone`; `POST /api/v1/members/{id}/phone/confirm
{ code }` and `POST /api/v1/members/{id}/phone/resend`. Each answers
      `{ phone: { masked, confirmed, confirmed_at, code_expires_at,
updated_at } | null, sms_ready }`. A number without `+` is read in the
      household's `country`. Errors: `409 sms_not_set_up`, `409
sms_cap_reached`, `503 sms_not_sent`, `422 phone_number_invalid`,
      `422 phone_code_wrong`, `409 phone_code_expired`, `409
phone_code_too_many`, `429 phone_code_limit` (with `Retry-After`),
      `409 phone_confirmed`, `404 phone_none`.
    - **New step-up action:** `change_sms`.
    - **New activity lines:** `sms.settings_saved`, `sms.settings_tested`,
      `sms.settings_removed` (owners); `member.phone_added`,
      `member.phone_confirmed`, `member.phone_removed` (owners, the person
      and whoever did it; the number masked).
    - `@fdv/shared`: `sms.ts` (`SmsSettingsView`, `SmsSettingsInput`,
      `SmsTestResult`, `SmsStatusView`, `MemberPhoneView`, `parsePhone`,
      `maskPhone`, the code and text words and limits), using
      `libphonenumber-js` (MIT); `Capabilities.features.sms_texts`.
      `@fdv/client`: `smsStatus`, `smsSettings`, `setSmsSettings`,
      `removeSmsSettings`, `testSms`, `memberPhone`, `setMemberPhone`,
      `confirmMemberPhone`, `resendMemberPhoneCode`, `removeMemberPhone`; the
      fake answers the status and mobile-number routes, keeping the code it
      texted in `state.phones` and `state.texts`.
  - A share link shown again, to whoever made it (0.9.0-dev.30; the
    owner's decision of 11 Nov 2026). Migration 0084: `share_link` gains
    `link_copy_sealed`, the link's secret and the PIN or the password the
    vault made up, sealed (AES-256-GCM) under
    `deriveKey(master, 'share-link-copies')` with the household and the
    link bound in. One of `MASTER_SEALED`: rotate-master-key and a restore
    of an older backup move it (`resealed.shareLinkCopies`; the command
    says "N share link copies sealed again"). Kept as a link is made by
    `POST /documents/{id}/share` and `POST /collections/{id}/shares`;
    never for a password the sharer typed; cleared when a link is taken
    back. Links made before have none. Everything else is **additive**.
    - **New `features`:** `share_reveal`, `true`; absent from older vaults.
    - **New route:** `POST /api/v1/shares/{id}/reveal` (no body; rate
      limited to 20 a minute; `cache-control: no-store`). For the account
      that made the link alone, after confirming it's them:
      `403 step_up_required` with `action: 'reveal_share'` (any credential).
      Answers `200 { link_token, link_url, pin?, password? }`: `link_url`
      built as the create answer's (`{FDV_PUBLIC_URL}/s#{link_token}`, or
      null), `pin` or `password` only when the vault made one. Refused,
      before any credential is asked for: `404 not_found` for a link the
      caller did not make or cannot see (an owner's included);
      `410 share_ended` for one taken back, past its end or locked by wrong
      tries; `409 share_not_revealable` for one made before 0.9.0-dev.30.
      A paused link, or one opened as often as it allows, is shown.
      Written to the activity log as `share.revealed` (about the document
      or the collection, `detail: { share_id }`), for whoever may see what
      it is to.
    - **New field:** `Share.revealable` on `GET /api/v1/shares` (and on
      the `share` of a create answer, and After a restore's links): `true`
      when the caller made it, a copy was kept, and it has not ended.
    - `@fdv/shared`: `RevealedShare`, `Share.revealable`,
      `Capabilities.features.share_reveal`. `@fdv/client`:
      `revealShare(token, id)`. The fake makes a document's link
      (`POST /documents/{id}/share`), lists, takes back and shows again the
      links it made, as the vault does, without asking to confirm it's you
      (the fake asks nowhere); `FakeShare.shown_once` is a link made before.
  - Notifications by text (0.9.0-dev.31; SMS2). Migration 0086. Everything
    is **additive**: a request made as before is answered as before.
    - **New `features`:** `sms_notifications`, `true`; absent from older
      vaults.
    - **Changed:** `GET` and `PUT /api/v1/notifications/preferences` carry
      `daily_text`, `alerts_text` and `share_opened_text` (booleans, each
      `false` until the person turns it on) and the quiet hours `quiet_from`
      and `quiet_to` (`"HH:MM"` on the family's clock, `"21:00"` and
      `"08:00"` until chosen; they may run past midnight, and the same time
      for both is none). `PUT` takes any of them; one left out stays as it
      was; a time that is not `"HH:MM"` is `422 validation_failed`.
    - Texts go only to the person's own confirmed number, only while `GET
/api/v1/sms/status` says `ready`, and count against the household's
      monthly limit with every other text. The day's reminders: one text
      with a count ("Family Vault: 2 documents need attention today. Open
      the app to see them."). An alert: its headline, chosen by the vault,
      never its subject ("Family Vault: a new device signed in to your
      account."); one about the person's own sign-in comes in their quiet
      hours too. A link opened: "Family Vault: the link you shared for the
      letting agent was opened.", at most once an hour a link. Anything
      else waits for the quiet hours to end. A text asked for that cannot
      go, when nothing else reached the person, comes by email instead.
    - **New `sms_message` kinds** in the owners' log of texts: `reminders`,
      `alert`, `share_opened`.
    - `@fdv/shared`: `Preferences` gains the five optional fields;
      `CLOCK_TIME`, `QUIET_FROM_DEFAULT`, `QUIET_TO_DEFAULT`,
      `inQuietHours`, `quietHoursEnd`, `localMinute`, `remindersText`,
      `ALERT_TEXTS` (`AlertTextKind`) and `shareOpenedText`; `SmsKind` gains
      the three kinds; `Capabilities.features.sms_notifications`.
      `@fdv/client`: no new calls (`preferences` and `updatePreferences`
      carry the new fields); the fake keeps each person's preferences, texts
      and quiet hours among them, and refuses a time that is not `"HH:MM"`.
  - The household, and what each kind usually belongs to (0.9.0-dev.32;
    the owner's decisions of 11 Nov 2026). Migration 0087. **Additive**,
    but for the Utility / bill and the meaning of `member_id=none` (below).
    - **New `features`:** `household_owner`, `true` (one flag for the
      document field, the filter value and the kind's `belongs_to`); absent
      from older vaults.
    - **New field:** `DocumentView.household_owned` (boolean): the
      household's, with `owner_member_id` null. Null with `false` is Not
      sure yet, which alone reads `needs_info` "Needs a person" — a
      household's document no longer does. Also on `SearchHit` (both
      passes).
    - **New input:** `household_owned` on `POST` and `PATCH
/api/v1/documents`, a capture's `metadata`, a batch item's accept and
      `POST /api/v1/incoming/{id}/accept`. `true` clears the person; `true`
      with a person is `422 validation_failed` (`detail: 'household_owned'`);
      `false` makes it Not sure yet unless a person is sent. A person sent
      always clears it. Left out: a new document of a kind whose
      `belongs_to` is `'household'` is the household's unless a person is
      sent, and an edit keeps it as it is — `owner_member_id: null` alone,
      all an older client sends, never turns a household's document into
      Not sure yet. A teen sending `true` is `403 forbidden`.
    - **Filter values:** `member_id=household` (the household's) on `GET
/api/v1/documents` with a column sort and on `GET /api/v1/search`,
      alone or among several. **Changed:** `member_id=none` now means Not
      sure yet — nobody, and not the household's — where it meant every
      document without a person. Search takes `none` now (it was `422`).
      Without a column sort, both are `422` as `none` was.
    - **New field:** `DocumentTypeView.belongs_to`, `'person' |
'household'`; `PATCH /api/v1/document-types/{key}` and `POST
/api/v1/document-types` take it (a built-in's kept for the household in
      its setting). In the kind's ETag only when `'household'`, so a
      person's kind keeps its ETag. Built-ins `'household'`: `utility_bill`,
      `property_deed`, `pet_record`.
    - **Changed built-in:** `utility_bill` no longer expires
      (`expiry_driver: null`, `core.expires.shown: false`); its fields are
      `account`, `amount` (label "Bill amount") and `due_date` (date,
      required), and it reminds from `due_date` (`remind_from`,
      `remind_leads: [7, 1]`; `reminder_leads: []`). Each bill's
      `expires_on` moved to `extra.due_date` (`{ date, precision }`) and its
      derived reminders' `source` to `due_date`, in place. A household that
      switched Expires on for the kind keeps it; one with its own fields for
      it gains `due_date`.
    - **ETags:** every document's ETag changed (the epoch moved, as at
      0025): a write made from a view read before the upgrade is `412`.
    - `@fdv/shared`: `BelongsTo`, `BELONGS_TO`, `belongsTo()`,
      `THE_HOUSEHOLD`, `NOT_SURE_YET`, `HOUSEHOLD_MEMBER_FILTER`,
      `NOBODY_MEMBER_FILTER`, `HOUSEHOLD_OR_PERSON`;
      `DocumentView.household_owned`, `DocumentInput.household_owned`,
      `CaptureMetadata.household_owned`, `SearchHit.household_owned`,
      `DocumentTypeView.belongs_to`, `DocumentTypeInput.belongs_to`,
      `StatusInput.household_owned`; `Capabilities.features.household_owner`.
      A batch item of a household's kind with nobody is no longer "Missing:
      whose it is". `expiryReadInto(kind)`: a date the pages read as an
      expiry goes in the bill's `due_date` (proposals, shapes, the local AI,
      levels and `untouchedAccept` all use it), so a bill's read date still
      fills, levels and teaches as it did. `@fdv/client`'s fake keeps and answers
      `household_owned` and `belongs_to`, honours `member_id=household` and
      `none` on the table, and has the bill as the vault now does.
  - Codes by text (0.9.0-dev.33; SMS3). Migration 0088. **Additive**: a
    request made as before is answered as before, but for a person who
    turned on a code by text (below) — their reset and their sign-in then
    ask for it, whatever the client.
    - **New `features`:** `sms_codes`, `true`; absent from older vaults.
      Whether texts can go now is still `GET /api/v1/sms/status`.
    - **A link's code by text.** `POST /api/v1/documents/{id}/share` and
      `POST /api/v1/collections/{id}/shares` take `second_factor: 'email' |
'sms'` and `recipient_phone` (read in the household's country without
      +). Absent: by email when there is a `code_email`, as before; a
      `recipient_phone` alone is by text. Both ways at once, or `sms`
      without a number, is `422 validation_failed`; a number it cannot read
      `422 phone_number_invalid`; texts not set up `409 sms_not_set_up`.
      `Share.second_factor` (`'email' | 'sms' | null`) says how, and
      `Share.code_to` is the number masked (`•••• •••456`); never the
      number. `ShareLinkPreview.code_by` (`'sms'`) and its `code_to` masked.
      `POST /api/v1/shared/code` texts it (`ShareCodeSent.by: 'sms'`): the
      same `share_code` rows, limits (`429 code_limit`), 10 minutes and 5
      tries; `503 sms_code_unavailable` when the household's texts are not
      set up or this month's are all sent (in the recipient's words), `503
code_not_sent` when SMS Gate did not take it. The number is cleared
      when the link ends, as an address is.
    - **An invitation's code by text.** `POST /api/v1/invitations` and
      `/members/{id}/invite` take `invitee_phone`, an owner's alone (`403`
      for anybody else; `409 sms_not_set_up` and `422
phone_number_invalid` before anything is made).
      `CreatedInvitation.code_texted_to` (masked) when it went, or
      `code_text_problem` (plain words) when it could not: the invitation
      stands either way.
    - **One's own codes:** `GET` and `PUT /api/v1/auth/text-codes`
      (`TextCodeSettings`: `sign_in`, `reset`, `phone` masked,
      `phone_confirmed`, `sms_ready`, `can_turn_on`, `why_not`, `step_up`).
      `PUT` takes `sign_in` and `reset`, after `step_up_required`
      (`change_sign_in`); turning one on without a confirmed number or
      texts is `409 sms_code_unavailable`; an owner turning on `sign_in`
      with neither a passkey nor two-step sign-in `409
sms_code_needs_factor`.
    - **A reset:** `ResetPreview.text_code_to` (masked) when one is asked
      for; `POST /api/v1/password-resets/code` `{ token }` texts it
      (`TextCodeSent`; `409 sms_code_not_offered` otherwise); `POST
/api/v1/password-resets/complete` takes `code` — without it `422
sms_code_required`, wrong `422 sms_code_wrong`, ended `409
sms_code_expired`, tried 5 times `409 sms_code_too_many`. The path
      form `POST /password-resets/{token}` cannot carry one, and is refused
      the same for such a person. Number unconfirmed or texts not working:
      the reset goes on without it and the person's owners are alerted.
    - **Signing in:** `MfaChallenge.methods` (`['totp']`, `['text']` or
      both), `text_to` (masked) and `text_sent` (a text the only second
      step goes as the password is accepted). `POST /api/v1/auth/mfa/text`
      `{ mfa_token }` texts one; `POST /api/v1/auth/mfa` takes `method:
'totp' | 'text'` — left out, the authenticator's, or the text's when
      that is the only second step, so an older client's one code box
      works. A session opened by a text has no `factor_verified_at`. A
      text the only second step that cannot be asked for (number
      unconfirmed, texts not ready) or sent (`sms_not_set_up`,
      `sms_cap_reached`, `sms_not_sent`) answers `Tokens` from the password
      alone (the owner's decision of 12 Nov 2026); past the limit on codes
      it is still an `MfaChallenge` with `text_sent: false`.
    - **Confirming it's you:** `StepUpState.text_to` (masked) for an adult
      or a teen who turned on the sign-in code; `POST
/api/v1/auth/step-up/text` texts one (`409 sms_code_not_offered` for
      anybody else, an owner always); `POST /api/v1/auth/step-up` takes
      `text_code`, which moves `verified_at` only — never a
      FACTOR_STEP_UPS step-up.
    - Limits on every code to one's own number: 3 in 15 minutes and 10 a
      day, a number and an account (`429 sms_code_limit`); past the month's
      cap `409 sms_cap_reached`; SMS Gate not taking it `503 sms_not_sent`.
    - **New `sms_message` kinds:** `share_code`, `invite_code`,
      `reset_code`, `sign_in_code`, `step_up_code`. **New activity:**
      `share.code_not_sent` (a link's, with `to` masked and `reason`), and
      `share.code_sent` says `by`; `auth.text_codes_changed`;
      `auth.text_code_skipped` (`at`: `sign_in` or `reset`, `why`), for the
      owners and the person, with an alert to the owners by email and push
      — never by text (`no_text` on the `alert.send` job).
    - `@fdv/shared`: `TextCodePurpose`, `TextCodeSent`, `TextCodeSettings`,
      `TextCodeSettingsInput`, `SMS_FACTOR_WARNING`,
      `SMS_OWNER_NEEDS_FACTOR`, `shareCodeText`, `inviteCodeText`,
      `textCodeText`, `mayStepUpByText`; the new fields above; `SmsKind`
      gains the five kinds; `Capabilities.features.sms_codes`.
      `@fdv/client`: `signInMfa(token, code, method?)`, `signInTextCode`,
      `stepUpTextCode`, `stepUp` with `text_code`, `textCodeSettings`,
      `setTextCodeSettings`, `sendResetCode`, `completeReset(token,
password, code?)`, `invite` with `invitee_phone`. The fake answers
      each: a texted link's code and an invitation's, one's own settings, a
      sign-in whose second step is a text (its code in
      `state.textCodesOut`), a step-up's code for an adult or a teen, and
      `404 reset_not_valid` for a reset's (it makes none).
  - Sensitive (0.9.0-dev.34; AIR2 of the AI readers plan, the owner's ask
    of 12 Nov 2026). Migration 0090. **Additive**: a request made as before
    is answered as before, with two more fields.
    - **New `features`:** `sensitive_documents`, `true` (one flag for the
      document fields, the inputs, the filter and the kind's
      `sensitive_default`); absent from older vaults.
    - **New fields:** `DocumentView.sensitive` (`true | false | null`: the
      document's own choice; null, as its kind says) and
      `DocumentView.sensitive_effective` (boolean: all said — its own
      choice, else its kind's `sensitive_default` as the household has it
      now, else, with no kind, `true`). Both on `SearchHit` too (both
      passes). A kind's default changed changes `sensitive_effective` of
      every document left on null; nothing is rewritten.
    - **New input:** `sensitive` (`true | false | null`) on `POST` and
      `PATCH /api/v1/documents`, a capture's `metadata`, a batch item's
      accept, `POST /api/v1/incoming/{id}/accept` (with `into_document_id`
      it is `422`, as the other new-document fields are) and a batch's
      `defaults` (`BatchDefaults.sensitive`, filling what an accept leaves
      unsaid). Left out — all an older client can do — an edit keeps what
      the document has, and a new one is as its kind says. A teen sending a
      value that leaves the document not sensitive (`false`, or `null` on a
      kind that is not) where it was is `403 forbidden` (`detail:
'sensitive'`); `false` in a capture or a batch's defaults, the same.
    - **Filter values:** `sensitive=yes`, `no`, or `yes,no` (either) on `GET
/api/v1/documents`, with a column sort or without, and on `GET
/api/v1/search`; anything else is `422` (`detail: 'sensitive'`).
    - **New field:** `DocumentTypeView.sensitive_default` (boolean), per
      household: `PATCH /api/v1/document-types/{key}` and `POST
/api/v1/document-types` take it (a built-in's kept in the household's
      setting; the built-in itself is never written). A new kind starts
      `true`. Not in the kind's ETag (no kind's ETag changed at the
      upgrade); a change to it moves the kind's `updated_at`, so its ETag.
      Built-ins `true`: `passport`, `drivers_licence`, `national_id`,
      `visa`, `birth_certificate`, `marriage_certificate`, `diploma`,
      `will`, `bank_statement`, `investment_statement`,
      `credit_card_statement`, `pay_statement`, `loan`, `tax_return`,
      `tax_form`, `medical_record`, `prescription`; every other `false`.
    - **Activity:** `document.updated` carries `sensitive` (`yes`, `no` or
      `as_kind`) when it changed, and says so ("marked … sensitive", "not
      sensitive", notable); `document_type.updated` carries
      `sensitive_default` when it changed ("made … documents sensitive by
      default", or not, notable).
    - `@fdv/shared`: `sensitiveOf(document, kind)` — the one rule, which
      every client and AIR3's sending rule ask — `SENSITIVE_BY_DEFAULT`,
      `SENSITIVE_FILTER_VALUES`, `SensitiveFilter`, `SENSITIVE_LABEL`,
      `SENSITIVE_BY_DEFAULT_LABEL`, `SENSITIVE_MEANS`, `asItsKindSays(kind)`,
      `TEEN_KEEPS_SENSITIVE`; `DocumentView.sensitive` and
      `.sensitive_effective`, `DocumentInput.sensitive`,
      `CaptureMetadata.sensitive` (in `CAPTURE_FIELDS`), `SearchHit`'s two,
      `BatchDefaults.sensitive`, `DocumentTypeView.sensitive_default`,
      `DocumentTypeInput.sensitive_default`,
      `DocumentListParams.sensitive`;
      `Capabilities.features.sensitive_documents`. `checkCaptureMetadata`
      refuses a teen's `sensitive: false`. `@fdv/client`: no new calls; the
      fake keeps `sensitive` on every way a document is made and edited
      (a teen's refused as the vault refuses it), answers
      `sensitive_effective` by `sensitiveOf`, keeps each kind's
      `sensitive_default` (its built-ins as the release seeds them; a new
      kind `true`) and a batch's default, and filters by `sensitive`.
  - The AI reader set in Settings (0.9.0-dev.36; AIR1). Migration 0089.
    **Additive**: a request made as before is answered as before.
    - **New `features`:** `ai_reader_settings` (`true` unless the operator
      set `FDV_AI_READER_SETTINGS=off`) and `ai_reader_kinds` (the kinds this
      vault reads with: `['ollama']`, until AIR3); both absent from older
      vaults and where the operator keeps the reader out of Settings.
      **Changed:** `local_ai` is `true` there too (as well as while a worker
      has `.env`'s reader), so that every client asks `GET
/api/v1/household/reading/notice` and tells whoever adds papers.
    - **New routes,** an owner's (`403` for anybody else, before the body is
      read):
      - `GET /api/v1/household/reading/ai-reader` — `AiReaderView`:
        `source` (`'settings' | 'env' | 'off'`), `kinds`, `env` (`.env`'s
        reader while it wins: `kind`, `model`, `host`, `runs_at`), `reader`
        (`AiReaderSaved`, or null) and `https_only`. Never the key:
        `api_key: 'set' | 'not_set'` and `api_key_last4` (null for a key
        shorter than 12 characters, which it would show whole).
      - `PUT /api/v1/household/reading/ai-reader` — `AiReaderInput`
        (`kind`, `base_url`, `model`, `timeout_seconds` 5–300,
        `monthly_cap` 1–100000, `api_key` optional: left out keeps the key
        unless the kind or address changed, when it is forgotten; `null`
        forgets it), after `step_up_required` (`change_ai_reader`). Saved,
        `status: 'untested'`; a new kind, address, model or key resets a
        passed Test, a new timeout or cap alone does not.
      - `DELETE /api/v1/household/reading/ai-reader` (step-up
        `change_ai_reader`) — forgotten, key and all; in every state, `.env`
        winning or `FDV_AI_READER_SETTINGS=off` too.
      - `POST /api/v1/household/reading/ai-reader/test` and `…/models` —
        `202` and a `SettingsCheckView` (`kind: 'ai_reader'` or
        `'ai_models'`), answered by the worker at `GET
/api/v1/settings-checks/{id}`: `ai_reader` (a `LocalAiTestResult`
        with `runs_at`) or `ai_models` (`AiReaderModelsResult`: `problem`,
        `models` — names alone — and `words`). A Test that passes marks the
        reader `ok`, and where it runs; only the vault says so. At an
        address no Test has passed at, a failed Test or list says only
        `unreachable` or `bad_reply`, never which way it failed; once one
        has, in detail.
    - **Errors:** `422 validation_failed` (the address not `scheme://host[:port]`
      — a sign-in, path, query or fragment; another scheme; http on the hosted
      edition; a model, timeout or cap out of shape), `422
ai_reader_address_refused` (link-local, "this network", multicast, the
      clouds' metadata addresses; the vault's own services — `postgres`,
      `api`, `web`, `worker`, their compose names and addresses, the API's own
      — loopback aside; on the hosted edition any address inside a network),
      `422 ai_reader_port_refused` (a port not in `FDV_AI_READER_ALLOWED_PORTS`:
      11434, 1234, 8000, 8080, 80 and 443 unless the operator says), `422
ai_reader_kind_not_offered` (`anthropic`, `openai_compatible` for now),
      `409 ai_reader_locked` (`.env` sets the reader), `409
ai_reader_settings_off`, `409 ai_reader_not_saved` (Test or the models
      with none saved), `409 local_ai_unavailable` (the household's switch
      with neither `.env`'s reader nor a saved one whose Test passed).
    - **Changed answers:** `GET` and `PUT /api/v1/household/reading` carry
      `local_ai_reader` (`LocalAiReaderSummary`: `source`, `kind`, `model`,
      `host`, `runs_at`, `ready`, or null); `local_ai: true` may be set once
      a saved reader's Test passed. `local_ai_server` carries `kind` and
      `runs_at`. `GET /api/v1/household/reading/notice` carries `kind` and
      `runs_at` while the local AI reads the household's papers, and names
      the saved reader's host where `.env` sets none. `POST
/api/v1/household/reading/local-ai/test` tests the saved reader where
      `.env` sets none. `LocalAiTestFound.problem` may be `not_saved`,
      `refused` or `bad_reply`; a problem the API does not know is
      `unreachable`, never an answer.
    - **New activity:** `ai_reader.changed` (`kind`, `runs_at`,
      `address_changed`, `model_changed`, `key_changed`, `timeout_seconds`,
      `monthly_cap`; or `removed: true`) and `ai_reader.tested` (`ok`,
      `kind`, `problem`, `runs_at`), for the owners and the person; never
      the address, the key, or anything the reader said. The other owners
      are alerted when the reader changes.
    - `@fdv/shared`: `AI_READER_KINDS`, `AI_READER_KINDS_OFFERED`,
      `AI_READER_PATHS`, `AI_READER_KIND_NAMES`, `AiReaderKind`,
      `AiReaderRunsAt`, `AiReaderStatus`, `AiReaderSource`, `AiReaderSaved`,
      `AiReaderView`, `AiReaderInput`, `AiReaderModelsFound`,
      `AiReaderModelsResult`, `aiReaderAddress`, `aiReaderAddressWords`,
      `aiReaderRunsAtByName`, `aiReaderRunsAtOf`, `aiReaderAddressAllowed`,
      `aiReaderRunsAtWords`, `aiReaderModelsResult`, `isLinkLocalAddress`,
      `LOCAL_AI_PROBLEMS`, `localAiProblemWords`, `LocalAiReaderSummary`;
      the limits `AI_READER_*`; `SettingsCheckKind` gains `ai_reader` and
      `ai_models`; `Capabilities.features.ai_reader_settings` and
      `ai_reader_kinds`. `@fdv/client`: `aiReader`, `setAiReader`,
      `removeAiReader`, `testAiReader`, `aiReaderModels`. The fake says both
      features and answers `GET /household/reading/ai-reader` to an owner
      (`state.aiReader`, none saved unless a test says; `403` to anybody
      else); the phone reads it, and changes nothing.
  - Anthropic and OpenAI-compatible readers, and who may be sent
    (0.9.0-dev.37; AIR3). Migration 0092. **Additive**: a request made as
    before is answered as before.
    - **Changed `features`:** `ai_reader_kinds` is `['ollama', 'anthropic',
'openai_compatible']`. **New:** `ai_reader_send_sensitive` (`true` beside
      `ai_reader_settings`): the switch and the month's count below.
    - **`PUT /api/v1/household/reading/ai-reader`** takes `kind:
'anthropic'` with no `base_url` (`null` or left out; a typed one is `422
validation_failed`) and a key it must have (`422 validation_failed`
      without), its address fixed (`https://api.anthropic.com`) and its
      `runs_at` always `cloud`; and `kind: 'openai_compatible'` with an
      address and `own_network` (boolean, default `false`): `runs_at` is
      `own_network` only when it is `true` and the address is a private one.
      A changed `own_network` waits for a Test. On the hosted edition an
      OpenAI-compatible reader anywhere but `https://api.openai.com` is `422
ai_reader_provider_not_offered`. `422 ai_reader_kind_not_offered` stays
      for any kind a vault does not offer. A new kind or address turns "Also
      send sensitive papers" off (`ai_reader.send_sensitive_changed` with
      `reader_changed: true`, and every owner emailed); so does `DELETE`.
    - **New route,** an owner's: `PUT
/api/v1/household/reading/ai-reader/send-sensitive` — `{ send_sensitive:
boolean }` (`AiReaderSendSensitiveInput`), after `step_up_required`
      (`send_sensitive_papers`); answers `AiReaderView`. On only while the
      household's reader (saved, or `.env`'s) runs as a cloud service, else
      `409 ai_reader_not_cloud`; off always. Each change emails every owner
      and is in the activity log; the same value again changes nothing.
    - **Changed answers:** `AiReaderView` carries `send_sensitive` and
      `month` (`AiReaderMonth`: `month` YYYY-MM on the household's calendar,
      `sent` — papers sent to a cloud reader this month, but those never
      sent — `cap`, `warned`); `AiReaderSaved` carries `own_network`. A
      batch item's sealed AI (`StoredLocalAi`) may be `{ state: 'without',
held: 'sensitive' | 'only_me' | 'cap' }`, and its card's tag
      (`local_ai_without`, unchanged code) says "Read here only: sensitive",
      "… only you can open it" or "… this month's limit reached".
    - **The sending rule** (worker, before every call, and again right
      before the words go): a cloud reader is never sent an Only me paper,
      nor a sensitive one (`sensitiveOf`) unless the household's switch is
      on for that reader (`household.ai_send_sensitive_for`,
      `aiReaderIdentity`: a mismatch — `.env`'s reader taking over, say — is
      off, and `GET` answers `send_sensitive: false`); a batch item whose
      batch names no kind counts as sensitive, and one naming neither kind
      nor visibility is held as Only me; at most the reader's
      `monthly_cap` papers a calendar month (default 500), the owners
      emailed once at 80%. What was sent is kept in `ai_reader_send` (which
      paper, which reader, when, how long; never a word).
    - **New activity:** `ai_reader.send_sensitive_changed`
      (`send_sensitive`, `kind`, `reader_changed`), for the owners and the
      person. `ai_reader.changed` carries `own_network` for an
      OpenAI-compatible reader.
    - `@fdv/shared`: `mayReadWith(paper, reader)`, `AiReaderPaper`,
      `AiReaderSending`, `AiReaderHeldBack`, `AI_READER_HELD_BACK`,
      `AI_READER_HELD_WORDS`, `ANTHROPIC_BASE_URL`, `ANTHROPIC_VERSION`,
      `OPENAI_BASE_URL`, `AI_READER_HOSTED_PROVIDERS`,
      `aiReaderHostedAllows`, `aiReaderRunsAtSaid`, `AI_READER_CAP_WARN_SHARE`,
      `aiReaderCapWarnAt`, `AiReaderMonth`, `aiReaderMonthWords`,
      `aiReaderProvider`, `aiReaderSendSensitiveWarning`, `aiReaderIdentity`,
      `AiReaderSendSensitiveInput`, `LOCAL_AI_TOOL`, `CLOUD_AI_MAX_TOKENS`,
      `anthropicRequestBody`, `openAiRequestBody`; `readLocalAiReply` takes
      the envelope's kind; `AI_READER_PATHS.anthropic` adds `/v1/models`
      (an addition to decision 9's paths, for its list of models).
      `@fdv/client`: `setAiReaderSendSensitive`. The fake says
      `ai_reader_send_sensitive`, answers `send_sensitive` and `month`, and
      takes the switch from an owner (`409 ai_reader_not_cloud` without a
      cloud reader saved; `403` to anybody else).
  - Neutral wording in notifications and email (0.9.0-dev.38; H2).
    Migration 0093. **Additive**: a request made as before is answered as
    before.
    - **New `features`:** `neutral_wording` (`true`).
    - **New routes,** an owner's: `GET` and `PUT
/api/v1/household/neutral-wording` — `{ neutral_wording: 'off' |
'health' | 'sensitive' | 'all' }` (`NeutralWordingView`,
      `NeutralWordingInput`); `'sensitive'` until an owner chooses. `403
forbidden` to anybody else. Each value is a set of documents left
      unnamed: `health` those whose category (their own, else their
      kind's) is `medical`; `sensitive` those `sensitiveOf` says are. A
      `PUT` whose set does not hold the old one (`wordingNeedsStepUp`:
      `health` ↔ `sensitive`, either or `all` to `off`, `all` to either)
      is `403 step_up_required` (`neutral_wording`, any credential) unless
      the session confirmed it lately; to `all`, or from `off`, never asks.
      The same value again changes nothing. `422 validation_failed` for
      anything else in the body.
    - **New routes,** anybody signed in, of their own: `GET` and `PUT
/api/v1/notifications/wording` — `{ neutral_wording: 'household' |
'health' | 'sensitive' | 'all' }` (`MyWordingInput`); answers
      `MyWordingView` (`neutral_wording`, their own; `household`, the
      household's; `in_effect`, the choices that apply — `['all']`,
      `['off']`, or `health` and `sensitive`, one or both). A line is
      neutral when the household's choice or theirs says so, so theirs never
      names what the household's hides. A `PUT` that would name, in what is
      sent to them, a document their old choice left unnamed
      (`myWordingNeedsStepUp`) is `403 step_up_required`
      (`neutral_wording`).
    - **Changed behaviour (worker):** email digests, the Sunday summary,
      the email sent instead of a text, and a browser's push say a
      document left unnamed as `A reminder about a document` with its due
      label alone (no title, note or date words). An Only me document is
      `One of your private documents` on a browser's push too, not only by
      email. Texts and UnifiedPush payloads are unchanged (a count).
    - **New activity:** `household.neutral_wording_changed`
      (`neutral_wording`, `was`), for everybody who reads the log.
    - `@fdv/shared`: `NEUTRAL_WORDINGS`, `NeutralWording`,
      `NEUTRAL_WORDING_DEFAULT`, `MY_WORDINGS`, `MyWording`,
      `HEALTH_CATEGORY`, `NEUTRAL_LINE`, `PRIVATE_LINE`, `PRIVATE_EXAMPLE`,
      `neutralWordingOf`, `myWordingOf`, `WordedDocument`,
      `neutralByRule`, `neutralUnder`, `rulesFor`, `rulesInEffect`,
      `ruleContains`, `rulesContain`, `wordingNeedsStepUp`,
      `myWordingNeedsStepUp`, `wordingExamples`, `WordingExamples`,
      `WORDING_EXAMPLE_DOCUMENTS`, `NEUTRAL_WORDING_WORDS`,
      `MY_WORDING_WORDS`, `rulesWords`, `NeutralWordingView`,
      `NeutralWordingInput`, `MyWordingView`, `MyWordingInput`;
      `Capabilities.features.neutral_wording`. `@fdv/client`:
      `neutralWording`, `setNeutralWording`, `myWording`, `setMyWording`.
      The fake says the feature, keeps the household's choice for an owner
      (`403` to anybody else; no step-up) and each person's own.
  - A share link emailed to its recipient by the vault (0.9.0-dev.39; the
    owner's decision of 13 Nov 2026). Migration 0094. **Additive**: a
    request made as before is answered as before.
    - **New `features`:** `share_link_email` — `true` only when the
      operator's mail server is set (`FDV_SMTP_URL`, A21); the household's
      own mail settings are never used for it. A client offers "Email the
      link" only then, and always beside Copy, never in its place.
    - **New route:** `POST /api/v1/shares/{id}/email` — `{ to, message? }`
      (`ShareEmailInput`), answering `{ sent_to, sent_at, sends_left }`
      (`ShareEmailed`; `sent_to` masked, `j•••@e•••.com`), `cache-control:
no-store`. For the account that made the link alone, while it still
      opens and a sealed copy was kept (`Share.emailable`). `503
email_link_unavailable` without the operator's mail server, asked
      first; `422 validation_failed` for an address `isShareAddress` refuses
      or a message past 300 characters or five lines, or with a web
      address or any dotted website name in it, read after NFKC and with
      hidden characters taken out (`shareLinkMessage`) — both checked
      before any step-up; `404 not_found` for anybody else's link, an
      owner's included; `410 share_ended` for one taken back, run out,
      locked or used up; `409 share_paused` for one paused (after a
      restore, or by its maker's sign-in or limits); `409
share_not_revealable` for one made before the vault kept copies. Within 15 minutes of making it, it
      asks what making it asked (a collection's `share_collection`, a
      document's as opening it asks); later, `403 step_up_required`
      (`email_share`, any credential). At most 3 a link and 20 an account
      in any day, and no household-wide limit: `429 email_link_limit` with
      `Retry-After`. A link removed for good leaves its emails counted
      (their `share_id` set null). `503
email_link_not_sent` when the email cannot be queued (nothing kept).
    - **The email** goes through the operator's mail server as a link's
      code does (`mail.to_address`, sealed on the queue): it names the
      household and who shared it (each made plain by `plainName`: no
      website name, nothing hidden or turned round; left out if nothing is
      left), says "a document" or "a collection of
      documents" — never the title or the collection's name — the sharer's
      message if any (plain text), the link, when it stops working, and that
      a PIN or password comes separately. Never the PIN, the password or a
      code: a link that asks for a code still sends it in an email (or text)
      of its own when it is opened.
    - **New fields on `Share`:** `emailable` (boolean) and `emailed_to`
      (where the reader last had it emailed, masked; `null` for none and
      for anybody else's link).
    - **New activity:** `share_link.emailed` (`share_id`, `to` masked,
      `with_message` when there was one — never the message), about the
      link's document or collection, for whoever may see it; kind `shared`.
    - **New step-up action:** `email_share` ("to email a link you made").
    - **Changed:** `maskEmail` cuts an ending past 12 characters
      (`j•••@e•••.aaaaaaaaaa…`).
    - `@fdv/shared`: `plainName`, `SHARE_LINK_EMAILS`, `SHARE_LINK_EMAIL_MESSAGE_MAX`,
      `SHARE_LINK_EMAIL_UNAVAILABLE`, `SHARE_LINK_EMAIL_NOTE`,
      `shareLinkMessage`, `ShareEmailInput`, `ShareEmailed`;
      `Capabilities.features.share_link_email`. `@fdv/client`:
      `emailShare`. The fake says the feature while `state.operatorMail`,
      keeps each email (`FakeShare.emailed`) and answers as the vault does,
      but with no step-up.
  - A collection's checklist kept with no lines is none (0.9.0-dev.39).
    **Changed answers:** `GET /api/v1/collections/{id}/checklist`, and the
    `PUT` that saved an empty list, answer `saved_at: null` and no items, as
    for a collection with none kept. There is still no `DELETE`: "Clear the
    checklist" saves an empty list. `@fdv/shared`: `checklistKept(c)`, which
    reads an older vault's empty kept list as none too.
  - Collection managers (0.9.0-dev.40; the owner's decision of 13 Nov
    2026). Migration 0095. **Additive**: a request made as before is
    answered as before; only who may make it widened.
    - **New `features`:** `collection_managers` (`true`).
    - **New fields** on every collection (`CollectionView`, so the list,
      a collection, a document's collections and `CollectionDetail`):
      `my_powers` (`CollectionPowers`: `maker`, `manager`, `edit`,
      `change_audience`, `delete`, `choose_managers`, `remove_managers`) —
      what the caller may do now; enable actions by it rather than by
      `mine`. **New clients should offer Delete by `my_powers.delete`:**
      an older web or phone client that works out "nobody may change it"
      for itself from the maker's role may offer an owner Delete on a
      collection a manager may still delete, and is answered `403`; nothing
      is deleted. `managers`
      (`CollectionManager[]`: `member_id`, `display_name`,
      `may_change_audience`, `may_delete`, `may_choose_managers`,
      `added_at`) for owners, adults and teens who see it; `null` for a
      viewer or a guest it is given to. The ETag is unchanged and the same
      for every reader; nothing here counts documents.
    - **New routes:** `GET /api/v1/collections/{id}/managers` — `{ items,
eligible, my_powers }` (`CollectionManagers`; `eligible`, people of the
      family with a sign-in in its audience who are not its maker or a
      manager, only for a caller who may choose managers); the family who
      see it, `403` to a viewer or a guest. `POST
/api/v1/collections/{id}/managers` `{ member_id, may_change_audience?,
may_delete?, may_choose_managers? }` → `201` with the same answer;
      `PATCH /api/v1/collections/{id}/managers/{memberId}` with any of the
      three switches → `200`; `DELETE
/api/v1/collections/{id}/managers/{memberId}` → `204`. Its maker in its
      audience, or a manager with `may_choose_managers`; anybody else in its
      audience `403`, anybody outside it `404`. A manager turning on a
      switch they have not got is `403` ("You can only let a manager do
      what you can do yourself."). Somebody who cannot see it, a viewer, a
      guest, nobody with a sign-in, or anybody for an Only me collection is
      `422 validation_failed` (`detail: member_id`); the maker named is
      `422` too (never a manager, never taken away); one already a manager
      `409 conflict`; one who is not `404`.
    - **Changed rules (A18):** a collection's name and words, its
      documents (add, remove) and its checklist (`POST`, `PUT`,
      `/checklist/add`) are its maker's or any manager's; who it is for, a
      manager's only with `may_change_audience`, never to `only_me`
      (`403`), and never to an audience its maker's role is outside (`422
validation_failed`, "That would leave {maker} unable to see their own
      collection."); `DELETE`, a manager's only with `may_delete`. While its
      maker may not change it (no sign-in, or outside its audience), an
      owner who sees it may `DELETE` its managers (`remove_managers`; never
      add or change one), and may delete it unless a live manager has
      `may_delete`. A manager whose sign-in is locked or paused has no
      power, is not `eligible` (`422` if named) and blocks nothing. Made
      for fewer people, its managers outside the new audience are removed
      in the same transaction (each `collection.manager_removed`, `why:
"audience"`); a manager whose role moves outside it or whose sign-in
      goes is removed by the database, each with
      `collection.manager_removed` (`why: "role"` or `"sign_in"`) in the
      same transaction as the change. Sharing a collection outside the family is
      unchanged: whoever may share and sees it. The refusal for a non-maker
      now reads "Only the person who made this collection, or someone they
      chose to manage it, can change it." `CollectionChecklist.mine` is
      `true` for a manager too (it always meant "may change it"). The
      per-item `hint` is given to managers as well as the maker.
    - **New activity:** `collection.manager_added`,
      `collection.manager_changed` (detail `member_id` and the three
      switches) and `collection.manager_removed` (`member_id`, `why`),
      about the collection, for whoever may see it — the person among
      them. The maker is emailed (an alert, never the collection's name)
      when somebody else makes a person a manager.
    - `@fdv/shared`: `CollectionPowers`, `CollectionManager`,
      `CollectionManagerCandidate`, `CollectionManagers`,
      `CollectionManagerInput`, `COLLECTION_MANAGER_SWITCHES`,
      `COLLECTION_MANAGERS_ALWAYS`, `collectionPowers` (an older vault's
      answer read as before). `@fdv/client`: `collectionManagers`,
      `addCollectionManager`, `updateCollectionManager`,
      `removeCollectionManager`; the fake keeps managers on
      `FakeCollection.managers` with the same rules.
  - What Sensitive protects (0.9.0-dev.41, H1a of the health plan).
    Migration 0096. "Sensitive" is `sensitive_effective` (`sensitiveOf`:
    the document's own choice, else its kind's default as the household
    has it; no kind, sensitive).
    - **New `features`:** `sensitive_protects` (`true`).
    - **Breaking for links to sensitive documents:** `POST
/api/v1/documents/{id}/share` for a sensitive document, and `POST
/api/v1/collections/{id}/shares` with a sensitive document ticked, are
      refused `409 sensitive_confirm` unless the body says
      `confirm_sensitive: true`. Its `message` is the question to ask ("This
      document is sensitive. A link lets somebody outside the family open
      it. Share it anyway?"; for a collection, how many are). It is asked
      once everything else would let the link be made, so a `422` such as
      `nothing_to_share` comes first; the step-up a link asks may come
      before it. Nothing is made. **Older clients** send no flag and show
      the refusal as an error: that is the intended answer, and nothing is
      shared. A document that is not sensitive is shared as before.
    - **The same for a collection that keeps up:** `POST
/api/v1/collections/{id}/items` putting in a sensitive document that a
      link keeping up with the collection would send is `409
sensitive_confirm` ("This collection has a link that keeps up with it,
      …"), and nothing is put in, unless the body says `confirm_sensitive:
true`. With no such link, nothing is asked. A document put in with
      nobody asked — a batch's accept naming `collection_id`, a
      checklist's add, a file sent in through a request — is put in but
      never sent by the link, and `warnings` says so ("“…” is sensitive, so
      the collection's link outside the family doesn't include it.").
    - **Emailing a link** (`POST /api/v1/shares/{id}/email`) asks nothing
      more: the link was asked about as it was made.
    - **A paused link turned back on** (`POST /api/v1/shares/{id}/resume`)
      that gives sensitive documents is `409 sensitive_confirm` unless the
      body says `confirm_sensitive: true` (the route takes an optional
      `{ confirm_sensitive }`); `@fdv/client` `resumeShare(token, id, {
confirm_sensitive })`.
    - **Made sensitive while shared:** `PATCH /api/v1/documents/{id}` that
      makes a document sensitive — its own `sensitive: true`, or a
      `type_key` of a sensitive kind — while live links outside the family
      still give it answers the document with `warnings: [{ code:
"sensitive_still_shared", links: N }]`. The edit is made either way;
      nothing is ended. **New route:** `POST
/api/v1/documents/{id}/stop-sharing` → `{ ended, left_out, kept }`
      (`StopSharing`): each link of the document's own taken back (`share.revoked`,
      as Take it back), each collection's link that gives it made to leave
      it out — its snapshot row for it becomes `left_out`, so it never follows
      again; the rest of the collection still goes (new activity
      `share.left_out`, about the document, with `collection_id` and
      `share_id`, kind `shared`) — and a collection's link the caller cannot
      see kept, and counted. Whoever may share (`document.share`) and can
      see the document; anybody else `403` or `404`. `@fdv/client`
      `stopSharing`. `PATCH /api/v1/document-types/{key}` that turns
      `sensitive_default` on answers the kind with `warnings: [{ code:
"sensitive_still_shared", documents: N }]` — how many of its documents left
      as their kind says are still given by a live link. Nothing is ended.
      `@fdv/shared`: `SensitiveStillShared`, `DocumentView.warnings`,
      `DocumentTypeView.warnings`, `StopSharing`, `stopSharingWords`,
      `sensitiveStillSharedWords`, `kindStillSharedWords`,
      `sensitiveResumeConfirm`.
    - **New fields:** `show_title` on `ShareInput` (a document's link and a
      collection's): `true` shows the title on the page the recipient opens,
      `false` says "A document". Absent: a sensitive document's page says "A
      document", any other's shows its title, as before — worked out as the
      page is read, so a link made before (or a document made sensitive
      since) is covered too. A title left out also leaves out the kind
      (`type_label: null`) and the file's own name (`filename`
      `document.pdf`), on `POST /api/v1/shared/preview`, `/unlock`, `GET
/api/v1/shared/items`, a note's words and a download's
      `content-disposition` (`GET /api/v1/shared/items/{id}/content`), and on
      every legacy route: `GET /api/v1/shared/{token}`, `POST
/api/v1/shared/{token}/open` (`document_type: null`, `filename`) and
      `GET /api/v1/shared/{token}/content`'s `content-disposition`. A file
      downloaded keeps its own details (a PDF's title, a photo's data); a
      link to view gives only the pages. `sensitive` on each
      `CollectionShareItem` of `GET /api/v1/collections/{id}/share-preview`.
    - **Changed answers:**
      - A new document whose visibility nobody said — `POST
/api/v1/documents`, `POST /api/v1/capture`, a batch's accept — starts as
        `private` (Only me) when it is sensitive, it is the uploader's own
        (`owner_member_id` the caller; a teen's always are), and the
        uploader is a teen, or 13 to 17 by their date of birth, or 18 or
        over whose relationship is child, son or daughter (any case; "my"
        or "our" before it). A visibility sent is kept as sent; a parent's
        upload about a teen is the parent's to choose. A child of the family
        is a relationship with the whole word child, son or daughter in it
        ("adopted son", "son (Ali)"), never step-, -in-law or god-; with no
        date of birth, one who signs in as an adult counts as grown.
        `@fdv/shared`:
        `keepsOwnSensitive`, `sensitiveStartingVisibility` — a client that
        always sends a visibility should start its card the same way.
      - `GET /api/v1/search` and `/search/sealed`: a sensitive hit's
        `snippet` is `""` — no words, no `<em>` — and a sensitive note with
        no title has no `note_name` (its first words). Its title is given as
        before, to whoever may open it.
      - `GET /api/v1/audit`: a line about a sensitive document says "a
        sensitive document" where it said its title ("Sarah downloaded a
        sensitive document"), with its `document_id` as before; who sees a
        line is unchanged. `ActivityEvent.object_sensitive` for
        `describeEvent`.
      - `SENSITIVE_MEANS` says what it protects now.
    - Counts are unchanged: a sensitive document is counted, found and
      tagged only for whoever may open it, as every document is.
    - `@fdv/shared`: `SENSITIVE_ONLY_ME_NOTE`, `SENSITIVE_SHARE_CONFIRM`,
      `sensitiveCollectionShareConfirm`, `SENSITIVE_FOLLOW_CONFIRM`,
      `sensitiveNotFollowed`, `SENSITIVE_IN_WORDS`, `UNTITLED_ON_LINK`,
      `SHOW_TITLE_LABEL`, `SHOW_TITLE_SENSITIVE_HINT`, `linkShowsTitle`,
      `isChildRelationship`. `@fdv/client`: `addToCollection` takes `{
confirm_sensitive }`; the fake says the feature, refuses a sensitive
      document's link without the flag, and keeps `show_title`
      (`FakeShare.show_title`).
  - My cabinet (0.9.0-dev.42, C1 of the cabinets plan). Migration 0097.
    Everything here is **additive**.
    - **New `features`:** `cabinets` (`true`).
    - **New routes**, each the caller's own, for anybody signed in (a
      viewer and a guest too); nobody is ever given another's:
      - `GET /api/v1/cabinet` → `CabinetView` `{ layout, version,
updated_at }`: `layout` null and `version` 0 until the first save.
        A layout is `{ arranged_by, cabinets: [{ id, name, hidden, drawers:
[{ id, name, hidden, folders: [{ id, name, hidden, filter }] }] }] }`,
        each list in its order; `arranged_by` one of `ARRANGE_BY` or null.
      - `PUT /api/v1/cabinet` `{ layout, version }` (`CabinetSave`) → the
        same answer, `version` one more. `version` is the one last read (0
        for none yet); another is `409 conflict`, nothing saved. A
        folder's `filter` is GET /documents's own parameters by their own
        names (`CABINET_FILTER_KEYS`: `member_id`, `category`, `type_key`,
        `issued_by`, `tag`, `tag_label`, `notes`, `sensitive`,
        `visibility`, `essential`, `status`, `collection_id`, `location`
        and the `_from`/`_to` days), read by the list's own parser: any
        other key (`sort`, `limit`, `cursor`, `deleted`, …) or a value the
        list refuses is `422 validation_failed`, its `message` naming the
        folder; one over 4 KiB as JSON (in UTF-8 bytes) too; `location` only
        for whoever may filter by it. Sizes (`CABINET_LIMITS`): 50 cabinets,
        200 drawers a cabinet, 300 folders a drawer, 1,000 folders and 1,500
        parts in all, at most 200 folders that ask a `status`, names of 1 to
        80 characters, ids of `[A-Za-z0-9_-]{1,40}` unique in the layout,
        512 KiB in all as UTF-8 JSON. Each refusal has its own code: `422
cabinet_too_big` (sizes, the bytes among them),
        `cabinet_too_many_status_folders`, `cabinet_node_id`,
        `cabinet_name_missing`, `cabinet_name_too_long`. A name the vault
        draws is cut to 80 characters with "…", never refused.
      - `POST /api/v1/cabinet/preview` `{ arrange_by }` →
        `CabinetPreview` `{ layout, counts, documents, left_out }`: a layout
        drawn from what the caller can see (out of the Trash, notes left
        out), not saved. `person_category_year`: a cabinet a person (`The
household`, `Not sure yet` too), a drawer a topic, a folder a year;
        `category_year_person`: a cabinet a topic, a drawer a year, a folder
        a person; `person_kind`: one cabinet, a drawer a person, a folder a
        kind. A year is the date a paper is about: issued, else added.
        `counts` by folder id; `left_out` those with no topic (or kind).
      - `GET /api/v1/cabinet/counts` → `CabinetCounts` `{ version, counts }`:
        each shown folder's count (hidden ones, and those in a hidden
        drawer or cabinet, left out) — exactly the `total` GET /documents
        sorted by a column gives the caller for its `filter`, status worked
        out as there; `null` for one the list would now refuse them. Folders
        that ask a status are read together: the caller's documents once a
        hundred folders, each one's status worked out once.
      - `GET /api/v1/documents/{id}/also-in` → `AlsoIn` `{ items: [{ id,
name, path: [cabinet, drawer, folder] }] }`: the caller's shown folders
        the document is in, by the same rules; `404` for a document they
        may not see; none for one in the Trash.
    - **New list filter:** GET /documents and GET /search take `dated_from`
      and `dated_to` (`YYYY-MM-DD`, both included): the date a paper is
      about, issued else added. Checked as the other days are. "Added" here
      is the day on the family's calendar (the household's time zone, else
      `FDV_TIMEZONE`), as Arrange by draws its years. **Known limitation:**
      the older `added_from`/`added_to` still read the database's calendar
      (UTC unless the server says otherwise), as they always have, so a
      paper added near midnight may fall on a different day for `added_`
      than for `dated_`.
    - **New sort:** `sort=dated` (`DOCUMENT_SORTS`), with `direction`, by the
      same date: a cabinet folder's papers, newest first. It has no column
      of its own on the web; an older vault refuses it (`422`), as any sort
      it does not know.
    - `@fdv/shared`: `ARRANGE_BY`, `ARRANGE_BY_WORDS`, `CABINET_FILTER_KEYS`,
      `CABINET_LIMITS`, `CABINET_NODE_ID`, `CABINET_TOO_BIG`,
      `CABINET_CHANGED`, `FolderFilter`, `Cabinet`, `CabinetDrawer`,
      `CabinetFolder`, `CabinetLayout`, `CabinetView`, `CabinetSave`,
      `CabinetPreview`, `CabinetCounts`, `AlsoIn`, `AlsoInFolder`,
      `layoutSize`, `layoutProblem`, `layoutProblemOf`, `CabinetProblemCode`,
      `CABINET_TOO_MANY_STATUS`, `cabinetName`, `mergeFolderFilters`, `mergedName`,
      `rangeWords`, `categoriesWords`, `folderQuestionWords`, and
      `drawCabinet` (the drawing, shared by the vault and the fake);
      `DocumentListParams.dated_from`/`dated_to`. `@fdv/client`: `cabinet`,
      `saveCabinet`, `previewCabinet`, `cabinetCounts`, `documentAlsoIn`;
      the fake keeps each person's cabinet (`FakeVaultState.cabinets`) and
      counts by its own table.
  - Caregivers and turning 18 (0.9.0-dev.43, H1b of the health plan).
    Migration 0098. Everything here is **additive**.
    - **New `features`:** `caregivers` (`true`).
    - **A new, narrow exception to who sees a document.** A person names a
      caregiver; while the grant is live and kept by its person, the
      caregiver (signed in as an owner or an adult) reads that person's
      Medical papers (the document's own `category` alone — never its kind's,
      so changing a kind widens no grant; 0098 writes its kind's category on
      any older paper that had none — never a note), their Only me ones
      included, out of the Trash. Read-only: every change to the paper, its
      versions or words, a link between papers made or taken away, a
      reminder set, changed or removed, a collection's place for it, a link
      outside the family made or changed, through a grant, is refused — by
      the API (`404`, as for any document the caller may not change) and by
      the database. Nothing else of the
      person's is opened. It is the database's rule (`caregiver_reads`),
      asked by: GET /documents (both lists), GET /documents/{id}, its
      versions, a version's content, pages and thumbnail, GET /search (by
      what is plain: never the words of an Only me file, which stay sealed
      for its owner), GET /documents/counts, GET /cabinet/counts and the
      cabinet's preview, and GET /documents/{id}/also-in. Not by
      notifications, the digest, reminders, exports, the activity log's
      lines about a document, collections, tags, kinds or links. Under the
      reserved `private` protection mode a grant gives no Only me paper.
    - **`DocumentView.caregiver`**: `true` on a document the caller sees only
      as its person's caregiver ("Shared with you as caregiver"); absent on
      every other. Such a document's `notes`, `notes_updated_at` and
      `notes_updated_by_name` are null, `has_notes` false, and its
      `no_longer_needed.has_reason` false (its person's own words), its
      `extra` (the paper's details) given in
      GET /documents/{id} as to its owner. Opening one asks the step-up an
      Only me document asks.
    - **New routes:**
      - `GET /api/v1/caregivers` → `MyCaregivers` `{ about_me, for_others }`:
        the caller's live grants, each a `CaregiverGrantView` `{ id,
person_member_id, person_name, caregiver_member_id, caregiver_name,
granted_at, granted_by_name, confirmed, may_revoke, may_keep,
may_give_up }`.
      - `GET /api/v1/members/{id}/caregivers` → `PersonCaregivers` `{ items,
may_add, candidates }`: for the person, an owner, or a caregiver of
        theirs (given their own grant); `403` for anybody else.
        `candidates` (when `may_add`): of the family, signed in as an owner
        or an adult, not locked, not the person, not named already.
      - `POST /api/v1/members/{id}/caregivers` `{ caregiver_member_id }` →
        `201 CaregiverGrantView`. By the person (an owner, an adult or a
        teen), kept as made; or by an owner for somebody who does not sign
        in as an owner, an adult or a teen, unkept (`confirmed: false`) —
        it reaches none of their Only me papers until they keep it. Naming
        one already named gives that grant (kept, if its person names them).
        `403` for anybody else; `422 caregiver_not_eligible` for a caregiver
        who is not of the family, signed in as an owner or an adult, and not
        locked; `422 validation_failed` for the person themselves.
      - `POST /api/v1/members/{id}/caregivers/{caregiverId}/keep` → the
        grant, kept: the person's alone (`403` otherwise).
      - `POST /api/v1/members/{id}/caregivers/{caregiverId}/revoke` → `204`.
        By the person, the caregiver (giving it up), or an owner for
        somebody who cannot answer for themselves; `404` when there is no
        live grant the caller is given. It takes effect at once.
      - `GET /api/v1/members/{id}/caregiver-views` → `{ items: CaregiverLook[]
}` `{ caregiver_name, document_id, title, sensitive, only_me?, action,
at }`, newest first, at most 200: the person's and the owners' (`403`
        for anybody else, the caregiver included). To an owner each look is
        `only_me: true`, its `document_id` and `title` null: who looked and
        when, never which paper. A look is written by the vault alone. `action` is `opened`, `downloaded` or `previewed`; a look is
        written once a sitting (ten minutes) per paper and action. A
        sensitive paper's `title` is null, as the activity log says it.
      - `GET /api/v1/grown-up/questions` → `{ items: GrownUpQuestionView[] }`
        `{ member_id, display_name, turned_on, papers, asks, title, label }`:
        the caller's own (`asks: 'self'`, while they sign in as an owner or
        an adult) and, for an owner, those of anybody with no sign-in at all
        (`asks: 'in_person'`) or one still a teen's (`asks: 'role_first'`:
        no answer is taken until their role is an adult's); only while there
        are Medical papers the family can see (`papers` counts those in the
        Trash too). The first time the worker's job runs for a household
        (`household.grown_ups_asked_at`, new), everybody already 18 or over
        with such papers is asked once too.
      - `POST /api/v1/members/{id}/grown-up-answer` `{ answer: 'keep' |
'only_me' }` → `{ answer, made_private }`. Once and final: `409
already_answered` after. `only_me` (the person's own answer alone)
        makes each of their Medical papers the family can see Only me, those
        in the Trash too, in one transaction, as any change to Only me does
        (keys rewrapped, words sealed, their own links to them ended,
        others' stopped). An owner answers only for somebody with no sign-in
        at all, and only `keep` (`403 only_the_person`; `403
ask_them_themselves` for somebody with a sign-in); `404` for anybody
        else.
    - **Activity log** actions, about the person (never a document):
      `caregiver.granted`, `caregiver.kept`, `caregiver.revoked`,
      `caregiver.given_up` (for the owners, the person, whoever did it and
      the caregiver), and `grown_up.answered` (the owners, the person and
      whoever answered; never which papers, nor how many).
    - **The worker** asks the turning-18 question in `reminders.tick`, on the
      household's calendar, within a week of the birthday; for somebody
      with no grown-up sign-in, the owners get a reminder (kind
      `turned_18`, delivered in the daily digest without a name, as
      `turned_13`); GET /reminders/people still gives only `turned_13`.
    - `@fdv/shared`: `CAREGIVER_MARK`, `CAREGIVER_READ_ONLY`,
      `CAREGIVER_ROLES`, `mayGiveCare`, `mayNameOwnCaregiver`,
      `GROWN_UP_QUESTION`, `GROWN_UP_EXPLAINED`, `GROWN_UP_ONLY_ME_THEIRS`,
      `GROWN_UP_ANSWERED`, `GROWN_UP_THEIRS_TO_ANSWER`, `TURNED_18_TOLD`,
      `turnedEighteenWords`, `roleFirstWords`,
      `caregiverLookWords`, and the types above. `@fdv/client`:
      `myCaregivers`, `caregiversOf`, `nameCaregiver`, `keepCaregiver`,
      `revokeCaregiver`, `caregiverLooks`, `grownUpQuestions`,
      `answerGrownUp`; the fake keeps grants (`FakeVaultState.caregivers`),
      looks and questions (`grownUp`), but not the reading exception itself.
  - Dividers and pins in My cabinet (0.9.0-dev.44, C2 of the cabinets plan).
    Migration 0099. Everything here is **additive**: a layout saved by an
    older client keeps its folders as they were (year dividers), and an
    older vault has none of it.
    - **New `features`:** `cabinet_dividers` and `cabinet_pins` (`true`).
    - **A folder's `dividers`** (optional, `FolderDividers` `{ years,
ranges: [{ name, from, to }] }`): absent, a folder's papers are grouped
      by the year each is about (issued, else added, as `dated_`), a year of
      four figures each — a paper dated before 1000 or after 9999 is behind
      "Other years"; `years: false` with no ranges, no dividers; with
      `ranges`, the folder's own named date ranges replace the years.
      `from`/`to` are each a day (`YYYY-MM-DD`) or a whole year (`YYYY`),
      years 1000 to 9999, either open (`null`), not both; kept as sent. A
      year as `from` is its 1 January; a year as `to` its 31 December —
      unless another range's `from` is that same year, also as a year (the
      owner's decision of 14 Nov 2026: "Elementary 2014–2020", "Middle
      2020–2023"): the shared year is the later range's, and this one ends
      on 31 December of the year before (`resolvedRanges`). Validation,
      grouping and counts all use those days. PUT /api/v1/cabinet refuses,
      each with its own code (`422`): `cabinet_too_many_dividers` (more than
      20 ranges in a folder), `cabinet_divider_name_missing`,
      `cabinet_divider_name_too_long` (80 characters),
      `cabinet_divider_dates` (neither a day nor a year of 1000 to 9999,
      both ends open, or the start after the end) and
      `cabinet_divider_overlap` — two ranges that share a day once resolved
      (two typed as full dates included) are **refused**, never resolved by
      which comes first, so a paper is behind one divider only; the message
      names both. A paper in no range is behind "Other years"
      (`OTHER_YEARS`).
    - **New routes**, each the caller's own, for anybody signed in; a folder
      is named by its id in the caller's own layout, and one they do not
      have (or have hidden) is `404`:
      - `GET /api/v1/cabinet/folders/{id}` → `FolderContents` `{ folder_id,
version, total, pinned, dividers }`. `pinned`: the papers the caller
        pinned there that they may still open, out of the Trash, newest
        first (`DocumentView`s, at most 200, `caregiver: true` on one read
        through a grant). `dividers`: newest first, each `FolderDivider`
        `{ key, kind, name, from, to, count }` — `kind` `year` (`key`
        `year:2025`; only years with papers), `range` (`key` `range:N`, N its
        place in the folder's own `ranges`; `from`/`to` the days it covers;
        shown empty too), `other` (only with papers; in a folder by year,
        the papers dated outside 1000 to 9999) or `all` (a folder with no
        dividers). Each `count` is what the table counts for the folder's
        question within it, the pinned papers left out; `total` is the
        pinned and every divider's, each paper once — exactly GET
        /cabinet/counts's for the folder; `null`, and no dividers, for a
        question the list would now refuse (its pins are still listed).
      - `GET /api/v1/cabinet/folders/{id}/documents?divider=KEY` (`cursor`,
        `limit` up to 200) → `DocumentPage`: the papers behind one divider,
        newest first by the date each is about, a page at a time, as the
        table lists them (`total`, `collections`); the folder's pinned
        papers are left out. A divider the folder does not have — a year
        outside 1000 to 9999 among them — is `404`.
      - `POST /api/v1/cabinet/folders/{id}/pins` `{ document_ids }` (1 to 200) → `{ pinned }`. A pin is the caller's own arrangement, never a
        change to the paper: anybody signed in may pin a paper they may open
        (a caregiver one a grant gives them; a viewer one they are given),
        into a shown folder of their layout (a hidden one is `404`). Every
        id must be one they may open — else `404`, nothing pinned — and out
        of the Trash (`422 cabinet_pin_in_trash`). Pinning one already
        pinned is nothing new. A folder holds at most 200 pins, a person
        2,000 (`422 cabinet_too_many_pins`); pins of papers they may no
        longer open are let go first. Pins and saves of one person are made
        one at a time.
      - `DELETE /api/v1/cabinet/folders/{id}/pins/{documentId}` → `204`,
        always: the caller's own row is taken away, whatever the paper — one
        they may no longer open included — and the answer says nothing of
        whether there was a pin, or such a paper.
    - **A pin never says more than its person may open.** It is read only
      joined to its paper under the reader's own rules, out of the Trash: a
      paper made Only me by somebody else, kept to the adults from a teen,
      a caregiver's after the grant ends, or in the Trash, shows, counts
      and is "also in" nothing, with nothing said — and comes back if it is
      given back (made the family's again, restored). A paper removed for
      good takes its pins with it (a foreign key); a person's pins go with
      their layout.
    - **Changed (additive):** GET /cabinet/counts counts each folder's live
      pins, each paper once, and gives `pins` (`{ [folderId]: n }`, every
      folder with live pins, hidden ones too: what saving an arrangement
      without them lets go of). GET /documents/{id}/also-in lists folders a
      paper is pinned in too, `AlsoInFolder.pinned: true`. PUT /cabinet
      takes `pins_moved` `[{ from, to }]` (folders merged, in the order
      merged): the pins of a `from` folder the saved layout no longer has
      move to the folder it joined (one it still has is no move: nothing is
      copied); the pins of a folder the saved layout no longer has are let
      go. A folder over 200 pins, or a person over 2,000, is `422
cabinet_too_many_pins`, nothing saved — counting only the pins of
      papers they may still open, out of the Trash, so a refusal never
      tells of a pin they cannot see.
    - **`SearchHit.caregiver`** (`true`): GET /search marks a hit the caller
      finds only as its person's caregiver, as the document lists'
      `DocumentView.caregiver` does (H1b). Worked out from the row; finding
      one writes no caregiver look. Absent on every other hit.
    - **Behaviour fix — `visibility=private` is the caller's own Only me.**
      On GET /documents (both lists), GET /search and a cabinet folder (its
      count and its papers), `visibility=private` now gives only documents
      whose person is the caller (`owner_member_id` = theirs): never
      somebody else's Only me paper they read as its caregiver (H1b), which
      before this appeared under the web's "Only me". Such a paper is still
      listed without the filter, marked `caregiver: true`. Nothing changes
      for anybody who is nobody's caregiver.
    - `@fdv/shared`: `FolderDividers`, `DividerRange`, `DividerMode`,
      `FolderDivider`, `FolderContents`, `CabinetPinsAdd`, `CabinetPinned`,
      `PinsMoved`, `DaySpan`, `DIVIDER_LIMITS`, `DIVIDER_YEARS`,
      `PIN_LIMITS`, `OTHER_YEARS`, `TOO_MANY_PINS`, `PIN_IN_TRASH`,
      `DividerProblemCode`, `dividerMode`, `dividersProblemOf`,
      `resolvedRanges`, `rangesNewestFirst`, `dividerKeyOf`, `daySpanWords`,
      `isDay`, `isDividerEnd` and `schoolStages` (the American school
      stages, from 1 September of the year somebody is five, as full
      dates); `CabinetFolder.dividers`, `CabinetSave.pins_moved`,
      `CabinetCounts.pins`, `SearchHit.caregiver`. `@fdv/client`:
      `cabinetFolder`, `cabinetFolderDocuments`, `pinToFolder`,
      `unpinFromFolder`; the fake groups and pins as the vault does
      (`FakeVaultState.cabinetPins`), the caps, moves and refusals too (it
      has no search, and no caregiver reading).
  - A create made twice is made once (0.9.0-dev.45): an `Idempotency-Key`
    on `POST /api/v1/documents`. Migration 0100. **Additive**: a request
    without the header is answered as before, and an older vault ignores
    it (there a create sent twice is made twice).
    - **New `features`:** `idempotent_create` (`true`).
    - **The header** is optional: 1 to 255 printable ASCII characters
      (`0x20`–`0x7E`; a UUID is usual), sent once. Anything else — empty,
      only spaces, longer, a tab or a character past ASCII, or the header
      sent more than once (counted as it came, never joined into "k1, k2")
      — is `400 invalid_idempotency_key`, before the body is read and
      before anything is made.
    - **A key is the caller's own**: its household, the signed-in account
      as the person it is there, and the key. Another account, or another
      household, sending the same value makes its own document; nothing is
      told between them. An account whose sign-in is later somebody else's
      in the household (removed, and invited again as another person)
      neither replays what it made before nor is held up by those keys.
    - **The first request** claims the key, makes the document and writes
      its id on the key in **one transaction**, with the request's
      fingerprint (a SHA-256 of `POST /api/v1/documents` and the body as
      the vault reads it, its keys in any order). A request the vault
      refuses (a `4xx`: validation, a teen naming somebody else, a viewer)
      keeps no key, so it can be put right and sent again under the same
      key. Its answer is `201` with the document, as without a key.
    - **The same key and body again** (within 24 hours) makes nothing: it
      is answered `201` with `Idempotent-Replayed: true` and the document
      **as it is now**, read with the caller's rules now — exactly what
      `GET /api/v1/documents/{id}` would answer, the Trash included
      (`deleted_at` set). It is a real reading of the document: read
      through a caregiver grant, it writes a look in its person's **Who
      looked**, as GET does.
    - **What it made, no longer the caller's to see** (made Only me by its
      person since, say): `404` with its own code, **`created_not_visible`**
      (and `Idempotent-Replayed: true`), and nothing of it — not its title,
      not its id. The code alone says the first try made it, so a client
      that reads no headers knows to stop sending it. A document removed
      for good takes its keys with it, so a later try under such a key
      makes a new one.
    - **The same key with a different body** is `422
idempotency_key_reused`, and makes nothing.
    - **The same key while the first is still being made**: tries of one
      key take turns on a lock of the key's own. The second waits for the
      first (up to 5 seconds) and is then answered as above, or — if the
      first failed — makes the document itself. Still running after that,
      `409 idempotency_in_progress`, `retriable: true`, `Retry-After: 2`.
      Only a try of that same key holds that lock, so a `409` always means
      an earlier request of the key is on its way. Any other wait — the
      household, the person or the account held a moment by a change to
      them — is waited out as by any create, never a `409`; should the key
      be there and not there twice over (its document removed for good at
      that moment), the answer is `503 busy_try_again`, `retriable: true`,
      `Retry-After: 1`.
    - **Many at once:** each duplicate holds a database connection while it
      waits its turn (up to the 5 seconds), so a client that fires many
      copies of one request at once spends that many connections; send
      one, and repeat it only once its answer is lost.
    - **Expiry:** a key answers for 24 hours from the first request. After
      that the same key is a new request; the worker's daily sweep
      (`uploads.prune`) deletes old keys, in a short transaction of their
      own.
    - **Storage:** `create_idempotency`, its account's alone in the
      database (row-level security as the person signed in; the vault's
      own sweep reads them all). It holds the fingerprint, the document's
      id and the status — no title, words or details. It is kept in a
      backup and comes back with a restore (a key whose document is not in
      the backup is not either), and the restore check holds it to its
      rules.
    - **Covered:** `POST /api/v1/documents`, every create through it — a
      note (`type_key: "note"`) and any document made from its details.
      Uploads (`POST /api/v1/capture`, `POST /api/v1/documents/{id}/versions`,
      a batch's items, a computer's uploads) already take their own
      Idempotency-Key, unchanged.
    - **Shared and client:** `CapabilityFeatures.idempotent_create`.
      `@fdv/client`: `createDocument(token, body, { idempotencyKey })`; the
      fake keeps keys as the vault does (`FakeVaultState.createKeys`): the
      replay, the refusals, `404 created_not_visible` for a document gone,
      24 hours.
  - Health's kinds, their details and reminders (0.9.0-dev.46, H3 of the
    health plan). Migration 0101. **Additive**: nothing an older client
    sends is answered differently, but where "Changed answers" says.
    - **New `features`:** `health_kinds` (`true`).
    - **Nine new built-in kinds**, each `category: "medical"`,
      `default_visibility: "adults"`, `sensitive_default: true`,
      `belongs_to: "person"`: `insurance_card` (Insurer, Member ID as the
      identifier's label, `group_number`; Expires, optional, reminding 30
      and 7 days before), `explanation_of_benefits` (Insurer, Claim number,
      `date_of_service`, `amount_you_owe`; `issuer_noun: "explanation of
benefits"`), `lab_result`, `visit_summary` and `imaging_report`
      (Provider, `date_of_service`), `vaccination_record` (`vaccines`,
      `date_given`, `next_dose_due`, which it reminds from, 30 and 7 days
      before), `advance_directive` and `healthcare_proxy` (Issued called
      "Signed", Issued by hidden, `agent`), `hipaa_authorization` (Provider,
      Signed, `authorized_person`; Expires, optional, 30 days before). The
      library (`GET /document-attributes`) gains `group_number`,
      `amount_you_owe`, `vaccines`, `date_given`, `next_dose_due`, `agent`,
      `authorized_person` and `refill_date`. A household that already kept
      a kind of its own by one of their names (or a close one: "Vaccinations",
      "Living will", "EOB", "HIPAA release"…) has the new built-in `hidden`,
      as 0077 did for payslips; it can show it in Kinds of document.
      `lab_result`, `visit_summary`, `imaging_report` and
      `explanation_of_benefits` are `periodic: true`.
    - **Changed answers:**
      - `medical_record` is labelled **"Medical record"** (was "Medical
        record / immunisation"); its ETag moves.
      - `prescription` gains `refill_date` ("Next refill", a date) and now
        reminds from it (`remind_from: "refill_date"`, `remind_leads:
[7, 1]`), so `reminder_leads` reads `[]` — and, for a prescription
        with no `refill_date`, from its Expires on the same lead times
        (**new `DocumentTypeView.remind_fallback`**: `"expires"` here, null
        for every other kind and for a household that chose its own
        `remind_from`). Its derived reminders say which (`source:
"refill_date"` or `"expires"`). Expires is still shown and still
        required. A household that gave the kind fields of its own gains
        `refill_date` among them; one that chose its own date to remind
        from keeps it, with no fallback. A prescription's reminders made
        before, 7 days before its Expires, are the same reminders after an
        edit while it has no Next refill.
      - A vaccination record's `next_dose_due` and a prescription's
        `refill_date` are the dates their kinds remind from, but answered
        `required: false` (`REMINDING_DATE_OPTIONAL`), unlike every other
        reminding date: a document without one is not `needs_info`, and
        `PATCH /document-types/{key}` neither requires it nor refuses it
        unrequired.
      - A **teen's own vaccination record** starts where their parents can
        see it, where nobody says who: `household` (Everyone, viewers
        included: the owner's decision) for a caller signed in as a teen
        (who cannot see Adults only), else the kind's `adults` — never
        Only me by H1a's rule (`POST /documents`, `POST /capture`, a
        batch's accept). Any other sensitive paper of a teen's own is Only
        me as before; a grown-up child's own vaccination record is Only me
        too (turning 18, H1b, governs their parents' sight), and so is
        anybody's who is 18 or over by their date of birth while still
        signed in as a teen. The teen may make it Only me later (`POST
/documents/{id}/visibility`).
    - **A yearly review:** `POST /api/v1/reminders` takes `review: true`
      on a document of `advance_directive`, `healthcare_proxy` or
      `hipaa_authorization` (any other is `422 validation_failed`, `detail:
"review"`; a `recurrence` other than `annual` with it, `422`, `detail:
"recurrence"`). It is a `manual` reminder, `recurrence: "annual"`,
      `note: "Yearly review"`, `review: true`; one open a document — asked
      again, the open one is answered (`201`). A `fire_at` before today
      is taken as today. Done (`POST /reminders/{id}/acknowledge`) brings
      the next a year on from its day, by the household's calendar, even
      when done early; Snooze is as any reminder's; a new version of the
      document (REM-08) leaves it open; the document moved to a kind a
      review is not for (`PATCH /documents/{id}` `type_key`) resolves it.
      `DELETE /api/v1/reminders/{id}` turns it off — for a review, only by
      whoever set it or an owner (else `403 forbidden`). In the rare case
      the open review vanishes as another is set, the answer is `409
conflict`, `retriable: true`. `ReminderView.review` (`true` for one,
      `false` otherwise; absent from older vaults).
    - **Changed:** `DELETE /api/v1/reminders/{id}`'s `404` says what it
      means ("Only a reminder somebody set by hand can be removed, never
      one made from a date."); who may remove an ordinary one is as
      before.
    - **Behaviour fix — no drift.** A repeating reminder's next instance
      (Done) is counted in whole steps from the day it was first set for
      (`reminder.recur_from`), not from the last one: the 31st and 29
      February no longer creep earlier for good.
    - **`GET /api/v1/reminders?document_id=`** gives that document's
      reminders alone (none for one the caller cannot see; a malformed id
      is `422`). An older vault ignores it: filter by `document_id`.
    - **Behaviour fix — a repeating reminder is sent again.** The digest
      sent a reminder once for good, so a repeating one (`recurrence`,
      a yearly review) done and due again was never in an email again. It
      is now sent once a day it falls due: a reminder snoozed and due again
      on the same occurrence is still not sent twice, and the job run twice
      sends nothing twice. Existing `monthly`, `quarterly` and `every:Nm`
      manual reminders are emailed on every occurrence from now on. The
      ledger's `fire_date` is never before the reminder's own day, so a
      household whose time zone moves west is not sent the same one
      again.
    - **Reading:** cues for each new kind, scored beside every other kind;
      a page is offered as one of them surely only with its own marks and
      none of another's, and only while the general kind it could be
      mistaken for (a medical record, a will, an insurance policy, a
      national ID, a bill) neither has its strongest cue on the page nor
      scores enough to be proposed on what the page says besides the
      health kind's title — else `type_key` at most 0.79: Check. A general
      kind proposed is unsure where a health kind the household keeps has
      its mark and scores as much, unless the general kind's strongest cue
      is there too (a policy schedule that mentions a member ID card stays
      a sure policy).
    - **Hiding:** a household kind hides a new built-in by a name that
      says the paper itself in any category; by a name that could be
      anything ("Imaging", "Vaccinations") only in Medical (or Insurance,
      for the card).
    - **Storage:** `reminder.review` (boolean, default `false`; only a
      manual, annual reminder about a document); `reminder_one_review`,
      one open review a document, which a restore checks;
      `reminder.recur_from` (the day a repeating reminder is counted
      from); `document_type.remind_fallback` and
      `effective_document_type.remind_fallback`.
    - **Shared and client:** `CapabilityFeatures.health_kinds`,
      `ReminderView.review`, `YEARLY_REVIEW_KINDS`, `yearlyReviewOffered`,
      `REVIEW_NOTE`, `REVIEW_LABEL`, `firstReview`, `nextReview`,
      `REMINDING_DATE_OPTIONAL`, `remindingDateOptional`,
      `PARENTS_KEEP_KINDS`, `parentsKeep`, `teenUploader`, `teenOwnStart`,
      `PARENTS_KEEP_NOTE`; `sensitiveStartingVisibility` takes
      `parentsKept`; `nextReminder`'s `after` takes the kind's `key`;
      `effectiveVisibility` and `batchVisibility` read the kind's `key`.
      `@fdv/client`: `reminders(token, state, documentId)`,
      `createReminder({ review })`; the fake has the nine kinds and keeps
      reviews as the vault does. `DocumentTypeView.remind_fallback`;
      `nextOccurrence(anchor, …)` and `nextReview(fireAt, today, anchor?)`
      count from the anchor. The fake's create Idempotency-Key follows the
      vault's order (the body checked, and a role that may not add
      documents refused, before a key is claimed or answered: a refused
      create keeps none), keeps keys by household, account, person and
      key, and times them by `FakeVaultState.now` when a test sets it.
  - Emergency information for each person (0.9.0-dev.47, H4 of the health
    plan). Migration 0102. **Additive**: nothing an older client sends is
    answered differently.
    - **New `features`:** `emergency_info` (`true`).
    - **New routes** (signed in; never cached, `cache-control: no-store`,
      `x-robots-tag: noindex, nofollow`):
      - `GET /api/v1/members/{id}/emergency` — `EmergencyView`: `fields`
        (what was typed: `blood_type`, `allergies`, `medications`,
        `conditions`, `insurance`, `doctors`, `emergency_contacts`,
        `notes`), `date_of_birth`, `audience` (`owners_and_self`,
        `adults` — the default — or `family`), `chosen` (people named
        besides; to whoever chooses and the person, else `[]`),
        `documents` (the person's `advance_directive`, `healthcare_proxy`
        and `insurance_card` documents the caller may open: `{ id, title }`),
        `version`, `updated_at`, `can_edit`, `can_choose`,
        `can_see_links`, `caregiver` (seen only as their caregiver),
        `candidates` (to whoever chooses). `ETag` is the version. Read by
        the person, the owners, an adult when the audience is `adults` or
        `family`, a teen when it is `family`, an adult or a teen named in
        `chosen`, and the person's caregiver with a live grant they kept
        (H1b; signed in as an owner or an adult, standard protection).
        Never a viewer or a guest. Anybody else, and a person who is not
        there or is a guest: `404 not_found`. A page nobody has written is
        answered (version 0) to the person and the owners alone; to anybody
        else it is the same `404`.
      - `PUT /api/v1/members/{id}/emergency` — `{ fields }`, the whole
        page, with `If-Match` the version read (a stale one is `409
conflict`, the version in `detail`; none writes as sent). The
        person (owner, adult or teen) and every owner; `403 forbidden` to
        anybody else who may read it. Nothing different is no change.
        Lists are at most 40 entries, each `{ id, name, note? }` (a
        medication also `dose`; a doctor or a contact `role`, `phone`);
        `blood_type` one of `A+ A- B+ B- AB+ AB- O+ O-` or null.
      - `PUT /api/v1/members/{id}/emergency/audience` — `{ audience,
chosen_member_ids? }`: the person's when they sign in as an owner
        or an adult; an owner's for anybody else (a child, a teen,
        somebody with no sign-in). `403` otherwise; `422` for somebody
        named who does not sign in as an adult or a teen of the family.
      - `GET /api/v1/members/{id}/emergency/links` — `{ items:
EmergencyLink[] }`: the person's clinician's links (each a
        `Share`, with `emergency_fields` and `openings`, each `{ at,
network, user_agent }`: when, the network as `/24` or `/48`, the
        browser — never what was read). The person and the owners; `404`
        to anybody else.
      - `POST /api/v1/members/{id}/emergency/links` — `{ fields,
expires_in_hours? | expires_at?, recipient_label?, with_pin?,
with_password? | password?, code_email? | recipient_phone?,
second_factor?, this_device_only?, max_opens?, show_title? }`: a
        share link of a new kind, to view the ticked parts of the page and
        nothing else (no document), for `expires_in_hours` (default 4,
        1–24) or until `expires_at` (24 hours at most; `422
expiry_out_of_range`). Made by whoever chooses (`403` otherwise),
        once they confirm it's them (`403 step_up_required`, action
        `share_emergency`); `409 emergency_empty` for a page with nothing
        on it. Answered `201 CreatedShare`. It opens through the share
        routes as every link does (`POST /shared/preview`, `/code`,
        `/unlock`, `GET /shared/items`): its factors, ten tries, sessions,
        opens and email (`POST /shares/{id}/email`, which says "some
        information", never what) are every link's.
      - `DELETE /api/v1/members/{id}/emergency/links/{linkId}` — taken
        back, by the person or an owner: `204`.
    - **Changed answers (share routes):** `ShareLinkPreview.kind` and
      `SharedSession.kind` may be `emergency`. Behind a factor (a PIN, a
      password, a code, another browser) the preview of such a link says
      what any withheld link's says: `kind: "document"`, `shared_by: null`,
      no `permission` and no `person_name`. With no factor it says
      `kind: "emergency"` and `person_name` — null unless the sharer chose
      `show_title` — and `shared_by` null too when its maker is its own
      person and `show_title` was not chosen. The session carries
      `emergency`: `{ person_name, date_of_birth, fields, shown,
updated_at }` — only the ticked parts, `items: []`. Such a link is not
      in `GET /shares`, and `DELETE /shares/{id}` does not find it. An
      owner's link for somebody stops when that person signs in as a
      grown-up (theirs to share then). Taking back the audience
      (`PUT …/emergency/audience`) ends the exports of whoever loses sight.
      A restore sets every page back to `owners_and_self` with nobody
      named, and says how many (`emergencyAudiences` in its report).
    - **Activity log:** `emergency.updated` ("updated their emergency
      information") and `emergency.audience_changed`, about the person;
      a clinician's link's `share.*` lines have `object_type: "emergency"`.
      For the owners, the person and whoever did it; never a word of what
      is on the page.
    - **Exports:** `emergency/<name>.json` for each page the requester may
      read, and `people[].emergency` in `index.json`.
    - **Storage:** `member_emergency` (sealed under the identity key, bound
      to its household and person; `audience`, `chosen`, `version`), with
      its own rules for each kind of caller; `share_link.emergency_member_id`
      and `emergency_fields`.
    - **Shared and client:** `emergency.ts` (`EmergencyView`,
      `EmergencyFields`, `EmergencyLink`, `SharedEmergency`,
      `EMERGENCY_FIELD_KEYS`, `EMERGENCY_LINK_DEFAULT_HOURS`,
      `EMERGENCY_LINK_MAX_HOURS`, `canSeeEmergency`, `canEditEmergency`,
      `choosesEmergency`, `emergencyFieldsFor`, `emergencyFilled`,
      `WALLET_CARD_DEFAULT`, `EMERGENCY_NOT_ADVICE`).
      `@fdv/client`: `emergencyOf`, `saveEmergency(token, id, fields,
version)`, `setEmergencyAudience`, `emergencyLinks`,
      `makeEmergencyLink`, `revokeEmergencyLink`; the fake keeps pages and
      links as the vault does (`FakeVaultState.emergency`,
      `emergencyLinks`), and a contract scenario checks both.
  - Several documents as one ZIP (0.9.0-dev.48, DL; FND-05, the owner's asks of
    15 Nov 2026). No migration. **Additive**: new routes only; nothing an
    older client calls is answered differently, but where "Changed answers"
    says.
    - **New `features`:** `zip_download` (`true`).
    - **New routes**, each answering `application/zip`, streamed (no
      `Content-Length`), its name in `Content-Disposition`
      (`filename*=UTF-8''…`), `Cache-Control: private, no-store`; inside
      it `index.html` and `index.csv` (title, kind, person, issued,
      expires, the file's name in the ZIP, and why one is not in it), then
      the files, each named by its title (`safeFileName`: letters, digits,
      `.`, `'`, `-` and spaces kept, the rest `_`; Windows' device names and
      a trailing dot or space never; `Passport (2).pdf` for a second of
      one name, whatever its case):
      - `POST /api/v1/documents/download` `{ document_ids }` (1 to 1000
        UUIDs; the Documents table's ticked rows), signed in;
      - `POST /api/v1/collections/{id}/download`, signed in: what the
        caller is given of the collection, in its order (`404` for a
        collection they may not see);
      - `GET /api/v1/shared/items/download`, inside a link's session
        (`?ids=a,b` for some of what it gives — Download selected; ids it
        does not give are not there, `404 not_found` when none is). The
        index gives only title, kind and file, each title as its sharer
        chose (H1a: a title left out is "A document", its file
        `document.pdf`). `X-Robots-Tag: noindex, nofollow`.
    - **What goes in:** each document only if the caller could download
      it on its own — the reading rule (role, visibility, a viewer's or a
      guest's limits, Only me, a caregiver's grant), its newest version's
      file — never more. One they can see but not download (no file, a
      file removed for good, somebody else's Only me note's words) is a row
      of the index saying why (`ZIP_LEFT_OUT`); one they cannot see is not
      there at all. A **note** goes in as its words, a Markdown file
      (`.md`, as the full export writes it: `noteMarkdown`), its owner's
      own Only me note's opened for them.
    - **Asked first:** a Sensitive document among them, `403
step_up_required` with **new action `download_sensitive`** (any
      credential, five minutes); else an Only me one `open_private_document`
      and an Essential one `open_essential`, as a single download asks.
      Asked once everything else is known, and before anything is written
      down.
    - **Refused:** more than `ZIP_MAX_DOCUMENTS` (200) files, or more than
      `ZIP_MAX_BYTES` (1 GB) of them, is `422 zip_too_large` — its message
      points to Settings → Export for whoever may export; none with a file
      is `422 nothing_to_zip`; none the caller is given, `404 not_found`.
      A link to view is `403 view_only`; a link taken back, expired,
      paused or locked as any of its requests is (`404 link_not_valid`,
      `401 share_session_ended`).
    - **Written down:** each document put in as its single download is —
      `document.downloaded` (a note's with `version_no: null`), a
      caregiver's look (`downloaded`) for its person. On a link, each one
      counts against `max_downloads` once a session, as a file downloaded
      alone does, and writes `share.downloaded`; one this session had is
      free. Downloads running out part-way leave the rest out, each named
      in the index; none left, `403 downloads_used_up`. Never a document's
      words or a file's contents in a log.
    - **New route:** `GET /api/v1/shared/items/{id}/note/download` — a
      note a link to download gives, as a Markdown file (`text/markdown;
charset=utf-8`), counted and written down as a download; `403
view_only` on a link to view, `404` for anything but a note it gives.
    - **Changed answers:** a link's `SharedItem.downloaded` for a note is
      whether this session downloaded it (was always `false`).
    - **Shared and client:** `CapabilityFeatures.zip_download`,
      `ZipSelectionInput`, `ZIP_MAX_DOCUMENTS`, `ZIP_MAX_BYTES`,
      `ZIP_LEFT_OUT`, `zipTooLarge`, `zipFileName`, `safeFileName`,
      `safeExtension`, `zipNames`, `csvCell` and `markdownText` (moved from
      the worker's export, which uses them), `noteMarkdown`. `@fdv/client`:
      `downloadZip(token, { document_ids })`,
      `downloadCollectionZip(token, id)`, `linkItemsZipUrl(ids?)`,
      `linkItemNoteFileUrl(id)`; the fake makes a ZIP (files stored, the
      index) for the first two; `@fdv/client/testing`: `storedZip`,
      `zipEntryNames`.
    - **After its review (still dev.48):**
      - **Tickets, for a browser:** `POST /api/v1/documents/download/ticket`
        `{ document_ids }` and `POST
/api/v1/collections/{id}/download/ticket` answer `201 { url, expires_at
}` once everything the ZIP would refuse or ask has been asked (the same
        `404`, `422` and `403 step_up_required`, as JSON), with nothing
        written down. `GET /api/v1/downloads/{ticket}` (no
        `Authorization`: the ticket is the whole of it) then answers the ZIP,
        made as the session that asked, asked afresh — once, within a
        minute (`DOWNLOAD_TICKET_MS`); after that, or for one never made,
        `404 download_ticket_gone`. `Referrer-Policy: no-referrer`. Tickets
        are kept in the API process's memory alone.
      - **`GET /api/v1/shared/items/download/check`** (`?ids=` as the ZIP's):
        `{ ok: true, documents }`, or what the ZIP would refuse — `403
view_only`, `403 downloads_used_up`, `422 zip_too_large`, `422
nothing_to_zip`, `404` — counting nothing.
      - **A clinician's link (H4)** is `404` on `GET /shared/items/download`,
        its check and `GET /shared/items/{id}/note/download`.
      - **A file not where the files are kept** is left out — the index's
        `ZIP_LEFT_OUT.not_there` — before it is written down or counted;
        one found missing only as the ZIP is written is left out the same
        way, and the rest go on. The index (`index.html`, `index.csv`) is
        now written **last**, after the files; its names are reserved
        (`ZIP_INDEX_FILES`): a document called "index" is "index (2).csv".
        `ZIP_LEFT_OUT.cannot` is gone (nothing produced it).
      - **The documents first, then the log:** every document a ZIP gives
        is held (`FOR KEY SHARE`, by id) before the household's log is,
        and its lines are written last — signed in in one statement
        (`appendAuditMany`), by a link one at a time (each checked against
        the chain's head, 0102).
      - **Names:** `safeFileName` keeps letters, marks and digits of any
        script (`\p{L}\p{M}\p{N}`), in NFC; control and formatting
        characters (a right-to-left override among them) are taken out.
        The full export's names follow it.
      - **Content-Disposition** is RFC 5987 strict (`'`, `(`, `)` and `*`
        escaped too: `attachmentDisposition`, `rfc5987`) for every download:
        a document's file, a link's file, a note, a ZIP, a file sent in.
      - **Shared and client:** `ZipTicket`, `ZipCheck`, `ZIP_INDEX_FILES`,
        `attachmentDisposition`, `rfc5987`; `ZIP_LEFT_OUT.not_there`.
        `@fdv/client`: `downloadZipTicket`, `collectionZipTicket`,
        `downloadTicketUrl`, `linkItemsZipCheck`; the fake keeps tickets.
  - Links and requests changed after they are made, and requests shown
    again (0.9.0-dev.49, LK; the owner's decision of 15 Nov 2026). Migration 0103. **Additive**: new routes and new fields only; nothing an older
    client calls is answered differently.
    - **New `features`:** `link_changes` (`true`).
    - **New routes:**
      - `PATCH /api/v1/shares/{id}` — a link's properties changed by
        whoever made it (`ShareChangeInput`): `recipient_label`,
        `expires_at`, `permission`, `max_opens`, `max_downloads`,
        `show_title`, and `secret` (`none`, `pin`, `password` — a made-up
        one, or the `password` typed). Only what is sent changes; never
        what it is to, its emailed or texted code, nor `this_device_only`
        (`422 validation_failed` for any other field). Answers
        `ChangedShare` (`{ share, changed, pin?, password? }`, `changed`
        naming properties, never values), `Cache-Control: no-store`, and
        `ETag: "<version>"`. `If-Match: "<version>"` is optional; one moved
        on is `409 conflict`. The end is held to the link's longest **from
        when it was made** (`Share.latest_end`: `limits.share_max_days`, 30
        days for a link that keeps up with its collection, 24 hours for a
        clinician's): `422 expiry_out_of_range`, a few minutes past cut to
        it. A limit below what is used already is `422`; a link to view
        takes no `max_downloads`; a clinician's link stays to view; a note's
        stays to view (`422 note_read_on_the_page`); a Word or Excel file
        cannot go to view (`422 view_not_possible`). Making it reach further
        — a later end, view to download, a limit raised or taken away, its
        PIN or password taken away or weakened (password → PIN), its title
        shown — is `403 step_up_required` with **new action
        `change_share`** (any credential); narrowing asks nothing. A new or
        removed PIN or password ends every session opened on the link, and
        the sealed copy is sealed again with the new PIN or made-up password
        (a typed one is never kept), so `POST /shares/{id}/reveal` shows it.
        Narrowing holds for open sessions at once (download → view is `403
view_only` on their next download). The maker alone: `404 not_found`
        for anybody else's, an owner's included; `410 share_ended` for one
        taken back, expired, locked or used up; `409 share_legacy` for one
        made before 0.5.14; `403` for whoever may not share.
      - `POST /api/v1/upload-requests/{id}/reveal` — a request's link shown
        again to whoever asked, as a share link's is: `RevealedUploadRequest`
        (`{ link_token, link_url, password? }`, the password only if the
        vault made it up), `no-store`, after `403 step_up_required`
        (`reveal_share`). `404` for anybody else's; `409
request_not_revealable` for a request made before 0103; `410
request_ended` for one taken back, closed, locked, expired or used up.
      - `PATCH /api/v1/upload-requests/{id}` — a request's properties
        changed by whoever asked (`UploadRequestChangeInput`):
        `recipient_label`, `expires_at`, `max_visits`, `max_files`,
        `max_total_bytes`, `accept_types`, `close_after_submit`, and
        `secret` (`none`, `password`). Never its title, message, things to
        send, who reviews, its hints, its emailed code nor
        `this_device_only`. As `PATCH /shares/{id}`: `ChangedUploadRequest`,
        If-Match, `latest_end`, limits never below what is used, `change_share`
        for a later end, the password taken away, more visits, files or
        room, Word and Excel too, or no longer closing once sent. A new or
        removed password ends the request's sessions.
    - **New fields:** on `Share`, `changeable`, `latest_end`, `show_title`
      and `version`; on `UploadRequestView`, `revealable`, `changeable`,
      `latest_end` and `version`. Each absent from older vaults.
    - **Activity log:** `share.changed` (with `changed`, the new non-secret
      values, `protection` as `none`/`pin`/`password`, and `reaches_further`
      when it did), `upload_request.revealed` and `upload_request.changed`;
      never a link, a PIN or a password.
    - **Storage:** `share_link.version`; `upload_request.version` and
      `link_copy_sealed` (AES-256-GCM under `deriveKey(master,
'upload-request-copies')`, bound to its household and request — a new
      kind in `MASTER_SEALED`, `uploadRequestCopies`, moved by
      `rotate-master-key` and by a restore of an older backup). The
      database lets only a link's or request's maker, signed in, change its
      PIN or password, and only with its version moved on; a copy is sealed
      again only with it, never put on a row that had none; "this browser
      only" and a request's emailed code stay as made.
    - **Shared and client:** `ShareChangeInput`, `ChangedShare`,
      `LinkSecretChange`, `UploadRequestChangeInput`, `ChangedUploadRequest`,
      `RevealedUploadRequest`; `@fdv/crypto`: `sealUploadRequestCopy`,
      `openUploadRequestCopy`, `UPLOAD_REQUEST_COPY_PURPOSE`. `@fdv/client`:
      `changeShare(token, id, body, version?)`, `revealUploadRequest`,
      `changeUploadRequest(token, id, body, version?)`; the fake changes and
      shows them as the vault does (`FakeVaultState.uploadRequestCopies`),
      and a contract scenario checks both.
    - **After its review, and the owner's answers of 16 Nov 2026 (still
      dev.49):**
      - **Sessions:** a link's and a request's `secret_version` (0103) moves
        on with each new or removed PIN or password; every session keeps
        the version it was opened against (`share_session` and
        `upload_session.secret_version`), and one behind is refused at its
        next request (`401 share_session_ended` / `drop_session_ended`) —
        one in use as the change was made included, whose work is undone.
      - **Owners** may `PATCH` other members' links and the requests they
        can see, all but `secret` (`403 share_secret_makers_only`,
        `request_secret_makers_only`, asked before any step-up); widening
        still asks them `change_share`. The database holds it: only the
        maker or an owner, signed in, changes a link's or a request's
        properties, and only the maker its PIN, password or copy. The
        audit line carries `made_by` (the maker's account) when it is not
        the actor. **New field:** `Share.mine`. `Share.changeable` and
        `UploadRequestView.changeable` are `true` for an owner too.
      - **A request's `title` and `message`** may be changed (as making one
        takes them; no step-up), and never go in the log.
      - **New route:** `POST /api/v1/upload-requests/{id}/email` — a
        request's link emailed by the vault, as `POST /shares/{id}/email`
        (`ShareEmailInput` → `ShareEmailed`): whoever asked alone, while
        it opens and has a copy; neutral words that say who asks and when
        it ends, never what it asks for, its password or a code; 3 a
        request and 20 an account a day (`429 email_link_limit`); `email_share`
        after the first 15 minutes; `503 email_link_unavailable` without the
        operator's mail server; `409 request_not_revealable`, `409
request_paused`, `410 request_ended`, `404`. Written down as
        `upload_request.emailed`, masked. **New feature:**
        `upload_request_email`; **new fields** `UploadRequestView.emailable`
        and `emailed_to`. **Storage:** `upload_request_email` (as
        `share_link_email`).
      - **Changed answers:** `Share.show_title` is now what the page shows
        (`linkShowsTitle`), never null; a change compares with it. A
        collection's link switched to view is refused for a Word or Excel
        file in it (`422 view_not_possible`), and any link for a file
        removed for good (`422 file_removed`). A made-up password swapped
        for a typed one asks `change_share` (none < PIN < typed password <
        made-up password). An end that comes to the same once cut to the
        longest changes nothing; an earlier end is let through even past a
        longest lowered since. The `PATCH` routes are limited as `reveal`
        is. A kept copy that will not open is let go (the link is then shown
        once) rather than answering `500`. A link switched to download has
        its pages removed by the worker.
      - **Shared and client:** `UPLOAD_REQUEST_EMAIL_NOTE`; `@fdv/client`
        `emailUploadRequest`; the fake answers owners and the email, and the
        contract scenario changes a request's title and emails it (or is
        told why not).
  - Where the original is, as a place in somebody's cabinet (0.9.0-dev.50,
    C3; the owner's idea 5 of 13 Nov 2026). Migration 0104. **Additive**:
    a new route, new fields and new parameters; nothing an older client
    calls is answered differently, and `physical_location` is as it was.
    - **New `features`:** `original_place` (`true`).
    - **New field:** `DocumentView.original_place` — `{ path: [cabinet,
drawer, folder], folder_id }` or null: Cabinet › Drawer › Folder, the
      names as its setter had them, kept on the document so that every
      reader reads the same line without the setter's layout. `folder_id`
      is the caller's own folder (their layout's id), and null for anybody
      else's or a folder since taken out. Answered on the same terms as
      `physical_location` (5.41): null to a viewer, limited or not, a guest,
      a link and anybody signed out. Absent from older vaults. Shown as one
      line, the place then the words after a middle dot: `whereKeptWords`
      ("Study › Drawer 2 › Tax 2025 · behind the blue divider").
    - **Set and cleared:**
      - `PATCH /api/v1/documents/{id}` takes `original_place: { folder_id }
| null` — one of the caller's **shown** folders (`422
validation_failed`, `detail: 'original_place'`, for any other);
        `403` to whoever may not see where originals are kept. An edit
        only: `POST /documents` and a capture refuse it (unknown key). The
        usual edit rules hold (a teen their own, If-Match, a caregiver
        nothing), and the log line is `document.updated` with `fields:
['original_place']` — never a folder's name.
      - **New route:** `POST /api/v1/documents/original-place` —
        `{ document_ids (1–200), folder_id | null }` → `{ changed,
unchanged, not_yours }`, for whoever may change documents and sees
        where originals are kept (`403` otherwise). Every one must be seen
        and out of the Trash, else `404` and nothing changes. A teen's not
        their own, and a paper read as its person's caregiver, are
        `not_yours` and left as they are. The folder is read first and
        held, then every document in id order, then the household's log
        once, a `document.updated` line (`fields: ['original_place']`) a
        document changed.
    - **The names follow the folder:** a `PUT /cabinet` that renames or
      moves a folder rewrites the names on the documents its setter placed
      there; one that drops the folder lets the reference go (`folder_id`
      null for them too) and keeps the names, as words. Neither is an edit:
      no `updated_at`, ETag or log line moves. Somebody else's Only me
      document keeps the names it had until it is seen again. A person's
      layout removed (a guest removed) lets their references go the same
      way.
    - **Search, the table and folders:** the names are found by search at
      the location's weight, for whoever sees locations and never by
      anybody else (nor do they hide a document with `-`). `GET /documents`
      with a column sort takes `original_place` — the path joined by `" › "`
      (`PLACE_SEPARATOR`), or a cabinet, or a cabinet and drawer, for
      everything inside, whatever the case — and **new sort**
      `original_place` (by the names as one line, blanks last). Both are
      `422` to whoever may not see locations, as `location` is; with an
      older sort, `422` as the table's own. A cabinet folder may ask
      `original_place` too (`CABINET_FILTER_KEYS`). A kind that requires
      where the original is kept has it with a place alone.
    - **After its review (still dev.50):**
      - **`updated_since`** (the older list and the table) now finds a
        document whose place changed since — set, cleared, or its names
        following a rename — though its `updated_at` and ETag did not move:
        it compares `updated_at` or the new `document.place_changed_at`.
        A phone's copy catches up with a renamed folder.
      - **A hidden folder is let go:** one hidden, or in a hidden drawer or
        cabinet, no longer passes its names on; its documents keep the last
        shown names and lose the reference, as for a folder taken out.
      - **Names are kept trimmed** (`PUT /cabinet` answers the layout as
        kept). A new cabinet, drawer or folder name holding `" › "` is `422
validation_failed` (`NAME_HOLDS_SEPARATOR`, `detail: 'node <id>:
name'`); a name kept from before keeps it. A place the database
        refuses is `422` (`detail: 'original_place'`), never `500`.
      - A save holds the documents it rewrites in id order first.
    - **Folder labels** (web): `/folder/{id}` opens the caller's folder by
      its id once signed in (signed out: the usual sign-in, then the
      folder). A label's code holds only that address (`folderLabelUrl`).
    - **Export:** `index.csv` gains `original_place` after
      `physical_location`; `index.html` says both in one cell.
    - **Storage:** `document.original_place` (three names, each 1–200
      characters), `original_place_by` and `original_place_folder` (whose
      layout and which folder, both or neither; a foreign key to
      `cabinet_layout`, set null as the layout goes). The search index
      gains the names at weight D. The trigger `document_original_place_rule`
      lets only somebody signed in who sees locations write a place, only
      ever naming a folder of their own, and nobody else rename one while it
      is its setter's; restore checks it and the two checks
      (`document_original_place_path`, `document_original_place_ref`).
    - **Shared and client:** `OriginalPlace`, `OriginalPlaceInput`,
      `OriginalPlaceBulkInput`, `OriginalPlaceBulkResult`,
      `ORIGINAL_PLACE_MOST`, `PLACE_SEPARATOR`, `placeWords`,
      `whereKeptWords`, `folderLabelUrl`, `PLACE_NOT_IN_CABINET`;
      `DocumentInput.original_place`, `DocumentListParams.original_place`,
      `RequiredValues.original_place`. `@fdv/client`:
      `setOriginalPlace(token, id, folderId | null, etag?)` and
      `setOriginalPlaces(token, body)`; the fake sets, follows, filters and
      sorts them as the vault does, and a contract scenario checks it.
  - Sharing with doctors, formats, backups (0.9.0-dev.51, H5). No
    migration. **Additive**: new routes, fields and upload types; a call
    made as before is answered as before, but for the headers of a file's
    download (below).
    - **New `features`:** `record_formats` and `share_opens` (both `true`).
      **New `limits.backup_retain_days`**: `FDV_BACKUP_RETAIN_DAYS` when the
      API is given it (the compose file gives it the worker's), else `null`.
    - **Health records kept as they are:** `POST /documents` (capture),
      `POST /documents/{id}/versions` and a person's `POST
/batches/{id}/items` now take C-CDA XML (`.xml`, `application/xml` or
      `text/xml`), FHIR JSON (`.json`, `application/json`,
      `application/fhir+json`), DICOM (`.dcm`, `application/dicom`) and ZIP
      (`.zip`, `application/zip`, `application/x-zip-compressed`), kept as
      `application/xml`, `application/json`, `application/dicom` and
      `application/zip` (`RECORD_KINDS`, `STORED_KINDS`). Which one is the
      type sent, or — for none or `application/octet-stream` — the name;
      then the bytes must bear it out: `DICM` at byte 128, a `PK` signature,
      or UTF-8 text from first byte to last that starts `<` (XML) or `{`/`[`
      (JSON), never parsed. Otherwise `415 unsupported_type`
      (`recordRefusedWords`). A file sent as a PDF, photo or Office file is
      never taken for one. A computer's key, the scanner folder, email in
      and request links still refuse them (415, or skipped as before).
      `FDV_MAX_UPLOAD_BYTES` is their limit too.
    - **Never opened:** the worker neither reads, counts, draws nor
      thumbnails one (`ocr_status: 'skipped'`, `preview_state:
'unsupported'`), a batch's item of one is `not_read` at once, and the
      Reading check leaves them out. **New field
      `VersionView.stored_as_is: true`** for one, with `preview_pages: 0`
      from the start; `GET /versions/{id}/pages/{n}` is `404 no_preview`
      (`recordNoPreviewWords`) and queues nothing. Filed from a batch, its
      name keeps its ending (`incomingFileName`).
    - **Downloads:** `GET /versions/{id}/content`, a link's file and an
      Inbox item's file are sent as an attachment with
      `X-Content-Type-Options: nosniff` — XML and JSON as
      `application/octet-stream` (`deliveredType`); the signed-in download
      also with `Content-Security-Policy: default-src 'none'; sandbox`.
      **Changed answer:** the `Content-Type` of an XML or JSON file's
      download (none was taken before). A ZIP download of several documents
      puts them in as they are.
    - **Links to view:** `422 view_not_possible` for a record, document or
      collection, made or changed, with words that say so
      (`viewNotPossibleWords`, `downloadOnlyKind`); Word and Excel as before.
    - **New `GET /api/v1/shares/{id}/opens`** → `ShareOpens` `{ share_id,
recipient_label, open_count, items: [{ at, device }] }`, newest first:
      each `share.opened` line's time and its browser in words (`"Safari on
an iPhone"`), never an address. For the link's maker and an owner who
      sees it in `GET /shares`, and for the person a sensitive document
      belongs to (the H5 choice), whoever made the link; `404 not_found`
      for anybody else, a clinician's link (H4 lists those) included.
    - **New `GET /api/v1/documents/{id}/link-opens`** → `{ items:
DocumentLinkOpening[] }`, every link to one document whose openings
      the caller may see, newest first, each with `created_by_name`, `mine`,
      `permission`, `state`, `expires_at`, `open_count` and `opens`. `404`
      for a document the caller cannot see.
    - **Shared and client:** `sensitiveLinkStart`, `SENSITIVE_SHARE_DAYS`
      and `sensitiveLinkStartWords` (a sensitive document's link starts
      view-only, or download where it can't be shown, for a week — a
      client's default, not the API's: an omitted `permission` is still
      download); `sensitiveBackupsWords`; `WATCH_KEPT_HEALTH`;
      `MAIL_IN_HEALTH_NOTE`; `isRecordFormat`, `claimedRecordFormat`,
      `recordFormatWords`, `RECORD_ACCEPT`, `RECORD_FORMATS_NOTE`.
      `@fdv/client` `shareOpens(token, id)` and `documentLinkOpens(token,
documentId)`; the fake answers both and refuses a record to view, and
      a contract scenario checks them.
    - **After its review (still dev.51):**
      - A file sent with no type, `application/octet-stream` or `text/plain`
        and no record ending is kept as DICOM or ZIP when its bytes are one
        (`recordByBytes`); `text/plain` counts as no type (`saysNothing`),
        so a `.json` or `.xml` sent so is taken; `.ndjson` is not. A zip
        file-type knows as Word or Excel stays one.
      - A record is kept, and downloaded everywhere (signed in, a link, a
        ZIP, the full export), under its name with its format's ending
        (`recordFileName`): `invoice.html` kept as XML is `invoice.xml`.
      - The openings routes include collection links that give the
        document (ticked or followed), for the maker, owners and the
        person alike; the person's links say `paused` as `GET /shares`
        does when the maker's sign-in is paused or limited; and a link to a
        document in the Trash is 404 on both routes. The fake keeps a
        seeded collection link's `items` and answers the same.
  - Bring your tree (0.9.0-dev.52, C4; the owner's idea 6 of 13 Nov 2026).
    Migration 0105. **Additive**: a new route, a new field and a new
    parameter; nothing an older client calls is answered differently.
    - **New `features`:** `source_folders` (`true`).
    - **New field:** `DocumentView.source_folder` — the folders a document
      came from under the folder chosen or watched, joined by `/`, without
      the file's name (`"Taxes/2025"`), or null. Kept as a document is
      filed from a batch's item that had a folder (`BatchItemView.folder`:
      Add many with a folder, the scanner folder's subfolders, a paired
      computer's watched folder) — by `POST …/items/{itemId}/accept` and
      Accept all Ready alike; never by a single add, a request's file, or
      an item added as a new version (`into_document_id`), which leaves the
      document's own as it is. Answered on the same terms as
      `physical_location` (5.41): null to a viewer, limited or not, a guest,
      a link and anybody signed out. Absent from older vaults; documents
      filed before 0.9.0-dev.52 have none.
    - **Forgotten, never written:** `PATCH /api/v1/documents/{id}` takes
      `source_folder: null` alone (any other value is `422
validation_failed`); `403` to whoever may not see where originals are
      kept; the usual edit rules hold (a teen their own, If-Match, a
      caregiver nothing). The log line is `document.updated` with `fields:
['source_folder']`, never the folder. `POST /documents` and a capture
      refuse it (unknown key).
    - **Search, the table and folders:** its words (`/` as a space) are
      found by search at the location's weight, for whoever sees locations
      and never by anybody else. `GET /documents` with a column sort takes
      `source_folder` — that folder exactly, whatever the case, not the
      folders inside it — `422` to whoever may not see locations, and with
      an older sort `422` as the table's own. A cabinet folder may ask it
      (`CABINET_FILTER_KEYS`); a layout asking it is `422` to a viewer.
    - **New route:** `GET /api/v1/cabinet/from-folders` →
      `CabinetFromFolders` `{ version, layout, folders: [{ path, documents
}], added: { cabinets, drawers, folders }, counts, already, left_out }`:
      the caller's cabinet as it is, with a folder added for each folder the
      caller filed papers from (still seen by them, out of the Trash, notes
      left out), each asking `{ source_folder: path, notes: 'exclude' }` —
      **not saved**. They go in a shown cabinet named `"My folders"`
      (`FOLDERS_CABINET`; a new one if there is none), each top folder a
      drawer (a shown one of that name, or a new one) and each folder under
      it a folder named by the rest of its path (`"2025 / Payslips"`;
      papers right in the top folder: a folder of the drawer's name). A
      folder the layout asks for already, shown or hidden, is left as it is
      (`already`); what a cabinet cannot hold is left out (`left_out`);
      nothing else in the layout changes (`addFolderTree`). `counts` are
      the new folders' documents for the caller, every paper from that
      folder they see. Keep it with `PUT /api/v1/cabinet` and its `layout`
      and `version`: a cabinet changed since is `409 conflict`, never
      overwritten. For owners, adults and teens; `403` to a viewer or a
      guest.
    - **Export:** `index.csv` gains `source_folder` after `original_place`;
      `index.html` says it under the document's title ("From the folder
      ‘Taxes/2025’").
    - **Storage:** `document.source_folder` (1–512 characters, no leading,
      trailing or double `/`, no `\`, trimmed: `document_source_folder_path`),
      with an index on its lowered words; the search index gains them at
      weight D. The trigger `document_source_folder_rule` lets only
      somebody signed in who sees locations set it, as a document is made,
      and afterwards only clear it; restore checks the trigger and the check.
    - **Shared and client:** `CabinetFromFolders`, `SourceFolder`,
      `FOLDERS_CABINET`, `addFolderTree`, `compareFolders`, `folderParts`,
      `folderPlace`, `folderTreeWords`; `DocumentInput.source_folder`,
      `DocumentListParams.source_folder`; `folderQuestionWords` says the
      folder. `@fdv/client` `cabinetFromFolders(token)` and
      `forgetSourceFolder(token, id, etag?)`; the fake keeps, filters,
      forgets and draws them as the vault does, and a contract scenario
      checks it.
    - **After its review (still dev.52):**
      - **New field `CabinetCounts.new_folders`**: whether the caller filed
        papers from a folder their cabinet asks for nowhere yet — one cheap
        question, so a page need not draw `from-folders` to offer it. Only
        for whoever sees where originals are kept; absent otherwise.
      - `from-folders` reads at most 2,000 folders; any past them are now
        counted in `left_out` instead of being dropped unsaid. "There
        already" compares the folders as Postgres lowers them, as the
        filter does.
      - A new folder's or drawer's name keeps the end of a long path ("…"
        before it), and is never a sibling's: " (2)", " (3)"… A drawer made
        for one top folder is never another's.
      - **New field `BatchItemView.as_version: true`** on an item accepted as
        a new version of a document (S1): its folder was not kept on a
        document. Absent otherwise.
      - Shared `askedFolders`, `FolderToAdd`, and `addFolderTree`'s `opts.key`.
  - Ended links and requests removed after a while, and requests as a table
    (0.9.0-dev.53, RQ; the owner's ask of 16 Nov 2026). Migration 0106.
    **Additive**, but for one change of what the vault keeps: a request
    that ended with nothing filed from it is no longer removed the next
    night; it is kept with the rest, for the household's time.
    - **New `features`:** `ended_sharing` (`true`).
    - **New routes:** `GET /api/v1/household/ended-sharing` →
      `EndedSharing` `{ remove_after_days: 30 | 90 | 365 | null, can_change
}` for every role signed in (null: never removed); `PUT` the same path
      with `{ remove_after_days }` — an owner's, `403` to anybody else
      (`household.ended_sharing`), `422 validation_failed` for any other
      value. The same again changes nothing; a change is written as
      `household.ended_sharing_changed` (`detail: { days, was }`), shown to
      everybody who reads the log. 90 for every household, new and old.
    - **What goes, each night:** a link outside the family (to a document or
      a collection, never an emergency link) taken back or past its end, and
      a request taken back, closed or past its end, longer ago than the
      household keeps them — counted from the earliest of those moments. A
      paused, used-up or locked one waits until its end has passed too. A
      link waits until its view-only pages' files are deleted; a request
      while any file it brought is waiting or on its way, or a decided
      file's bytes are still to be removed. In batches of 200; the worker's
      log says how many, never which.
    - **What stays:** every line of the activity log — a removed request's
      lines and a removed collection's link's are shown to exactly whom
      they were before (`upload_request_tombstone`, `share_link_tombstone`);
      a file filed from a removed request keeps its row, so `GET
/documents/{id}/versions` still answers `sent_through` ("Sent through a
      request link (Jane, accountant)") to its reviewers; documents,
      versions and the Inbox are untouched. What goes with a link: its
      sessions, codes and pages' rows, and `GET /shares/{id}/opens` with it
      (`404`): the openings stay in the log as `share.opened` lines. What
      goes with a request: its items, sessions, codes and refused files'
      rows. `GET /shares` and `GET /upload-requests` simply no longer list
      them.
    - **Changed:** the nightly incoming sweep no longer removes a request
      past its end with nothing filed from it; the new job does, after the
      household's time (never, when an owner chose Never).
    - **Storage:** `household.ended_sharing_days` (30, 90, 365 or null; the
      trigger `household_ended_sharing_rule` lets only an owner, or the
      vault, change it); `upload_request_tombstone` and
      `share_link_tombstone`, written by the vault alone and never changed
      or removed (`fdv_app` has no update or delete on them); and
      `incoming_file.request_removed_at` and `request_label`, with
      `incoming_file_one_way` letting a filed file have neither request nor
      batch once its request was removed (`incoming_file_request_removed`).
      Restore checks the trigger, the check, both tombstones' rules and that
      they cannot be changed.
    - **Shared and client:** `ENDED_SHARING_DAYS`, `ENDED_SHARING_DEFAULT`,
      `EndedSharing`, `EndedSharingInput`, `EndedSharingDays`,
      `endedSharingChoiceWords`, `endedSharingSpan`, `endedSharingWords`,
      `ENDED_SHARING_KEPT_NOTE`; the role capability
      `household.ended_sharing`. `@fdv/client` `endedSharing(token)` and
      `setEndedSharing(token, days)`; the fake answers both, and a contract
      scenario checks them.
    - **After its review (still dev.53):**
      - `share_link_tombstone` is read as the link was: by anybody signed in
        of the household (it holds no recipient; the log's own rule keeps a
        line through a collection's link from whoever was not told of the
        link, a teen included), and by a restricted viewer only for a
        collection granted (`share_link_tombstone_restricted`). Before, a
        teen was shown a removed collection link's downloads and looks.
      - `household.ended_sharing_from` (the upgrade's, or a restore's of an
        older backup, `now()`; the vault's alone to change): the time counts
        from the later of it and the end, so nothing goes sooner than the
        household's time after upgrading.
      - A household whose turn fails is logged by its id and the error's
        code alone, and the others have theirs (`failed` in the job's
        report).
  - One document's activity (0.9.0-dev.54, DA; the owner's ask of 16 Nov
    2026). Migration 0107. **Additive.**
    - **New `features`:** `document_activity` (`true`).
    - **New route:** `GET /api/v1/documents/{id}/activity` → `{ items:
ActivityLine[], next }`, newest first, paged with `before` and `limit`
      (1–100, 50 unless asked) as `GET /api/v1/audit` is. The lines about
      the document (`object_type` `document`: its edits, looks, downloads,
      its own links' lines, and whatever went through a collection's link
      about it), and the lines of each collection's link written about the
      link's collection — made, opened, a ZIP downloaded, a code sent,
      emailed, taken back — in the stretch it gave the document: from the
      link's `share.created` naming it in `document_ids` (ticked), or from
      its `share.followed`, until its `share.left_out` or the document's
      `collection.item_removed` (a ticked one again from its
      `collection.item_added`). Removed links included, by
      `share_link_tombstone`. A ticked document left out with no
      `share.left_out` (its link ended as it was made Only me or Adults
      only, whose line gives only counts) has none of that link's own
      lines. Each line is shown to exactly whom `GET /audit` shows it; one
      sitting with the document is one line, as there. Unlike `GET /audit`,
      a page reads on until it has `limit` lines or there are none older,
      and `next` is the oldest row of its last line (null at the end): a
      page is never empty with a cursor, and no cursor is a row the reader
      is not shown. For whoever reads the log
      (`audit.read`: `403 forbidden` to a viewer); `404 not_found` for a
      document the caller cannot see (another member's Only me, Adults only
      for a teen, one seen only as a caregiver, one removed for good), `422`
      for an id that is not one. One in the Trash keeps its activity, as
      `GET /documents/{id}` answers it.
    - **Storage:** the index `audit_event_share_idx` on `audit_event
((detail->>'share_id'), id) where object_type = 'collection'`, so a
      collection's link's lines are found by the link without reading the
      household's whole log; and a GIN index on
      `share_link_tombstone.document_ids`.
    - **Changed (the owner's decision of 16 Nov 2026), migration 0108:**
      `ShareView.emailed_to` and `UploadRequestView.emailed_to` are where
      the vault last emailed the link or request, masked, whoever sent it,
      for every reader the link or request is listed to (before, only the
      sender's own sends, null for anybody else). **New fields**
      `ShareView.emailed_by_name` and `UploadRequestView.emailed_by_name`:
      who sent it, by name as the reader is given it; null for none. The
      database reads a `share_link_email` or `upload_request_email` row to
      whoever is given its link or request (`share_link`'s and
      `upload_request`'s own rules), its sender and the vault; a row whose
      link or request was removed for good stays its sender's alone. What is
      written is unchanged, and the daily limits still count each sender's
      own sends alone (`sent_by`). Shared `emailedToWords` and
      `lastEmailedWords`. The fake answers both fields, and the request
      contract scenario checks them.
    - **Fixed:** a collection's link emailed by the vault
      (`share_link.emailed`, about the collection) was shown in `GET
/audit` to nobody, its maker included; it is now shown as the link's
      other lines are (`linkNamed` knows it). A document's link's line is
      unchanged.
    - **Shared and client:** `documentActivityWords` ("About ‘Richa’s
      visa’", "About a sensitive document"), `documentActivityEmptyWords`,
      and `describeEventSpans` (`describeEvents`' lines, each with the
      oldest event it says). `@fdv/client`
      `documentActivity(token, documentId, before?)`; the fake answers it
      (its own lines of a document, `404` for one not seen), and a contract
      scenario checks it.
  - Connected apps: apps, signing, intake and status (0.9.0-dev.55, APP1;
    the owner's ask of 16 Nov 2026). Migration 0109. **Additive.**
    - **New `features`:** `connected_apps` (`true`). **New top-level field**
      `apps_public` (`FDV_PUBLIC_APPS=on`: the app routes and the capability
      document are served on the public-only site too). **New `limits`:**
      `app_daily_files_max` and `app_daily_bytes_max` (`FDV_APP_DAILY_FILES`,
      `FDV_APP_DAILY_BYTES`).
    - **Signed routes** (`/api/v1/apps/*`), taken by a connected app's
      signature alone: RFC 9421, one signature labelled `fdv` over exactly
      `("@method" "@path" "@query" "content-digest")` with `created`,
      `keyid="<app_id>.<key_id>"`, `nonce` (22–64 base64url), `alg="ed25519"`
      and `tag="fdv-app"` (no `expires`, nothing else); `Content-Digest`
      `sha-256` over the exact body, of zero bytes for a GET or a DELETE.
      Checked in this order, each with its code: the headers, and no bearer
      token, cookie or device key (`401 app_signature_required`); the profile
      (`401 signature_malformed`, `detail` says which part); a live key of a
      live app (`401 app_key_unknown`, `401 app_revoked`); on and turned on by
      its person (`403 app_paused`, `403 app_not_approved`, but for `GET
/apps/me`); its address in the app's allow-list (`403
address_not_allowed`); https, as the trusted proxies say, but for a
      vault whose `FDV_BASE_URL` is `http://localhost`, `127.0.0.1` or
      `[::1]` (`403 https_required`); `created` within ±300 s (`401
signature_stale`, `detail` how far off); the signature (`401
signature_invalid`); the nonce, kept for the window once the signature
      verifies (`401 nonce_reused`); its person (`403 member_locked`, `403
member_paused`); the route's scope (`403 scope_not_granted`); 120
      signed requests a minute an app (`429 rate_limited`); the body's digest
      (`400 content_digest_mismatch`, nothing kept). A POST needs
      `Content-Length` (`411 length_required`); a body past
      `max_upload_bytes` + 64 KiB is `413 too_large` before it is read.
      - `GET /api/v1/apps/me`: the connection test — `{ app, state, paused_reason?,
acting_as, vault, scopes, send: { kinds, hints, auto_file: false },
limits, backfill, keys }`.
      - `POST /api/v1/apps/intake` (`documents.send`): multipart, a
        `metadata` part (JSON ≤ 16 KiB: `external_id` and optional `hints`)
        then a `file` part, nothing else. Into the acting member's Inbox, a
        batch an app a household day (`intake_batch.app_id`, `app_day`,
        `app_part`; a second part past 200 files), "From <app>, <date>".
        `201` with the state; `200` and `Idempotent-Replayed: true` for an
        external id sent before with the same bytes; `409
external_id_conflict` with other bytes; `409 upload_in_progress`
        while the first is arriving; a refused or expired id is free again.
        `422 kind_not_allowed` (kept as `refused`), `415 unsupported_type`
        and `413 too_large` (kept as `refused`), `429 app_day_full` with
        `Retry-After` to the household's midnight. Answered once the file's
        bytes are stored and its row committed.
      - `GET /api/v1/apps/intake/{external_id}`, `GET
/api/v1/apps/intake?external_ids=` (≤ 100: `{ items, unknown }`),
        `DELETE /api/v1/apps/intake/{external_id}` (withdrawn; a filed one
        `409 already_decided`). States `waiting`, `filed` (with
        `document_id`, `version_id`, `filed_at`), `refused` (`refusal`),
        `removed` (`removed_reason` `withdrawn`, `declined` or `expired`).
      - `POST /api/v1/apps/keys` (`201 { key_id, keyid, fingerprint,
created_at }`; `409 key_limit`, `409 key_exists`; the owners and its
        person are emailed) and `DELETE /api/v1/apps/keys/{key_id}` (`204`;
        `409 key_in_use` for the key signing it, or the last).
    - **Every other route** answers an app's signature `401
app_signature_not_accepted` (the routes that are not there too).
    - **Family routes** (signed in): `GET /api/v1/connected-apps` (`{ items:
ConnectedAppView[], apps_public, ceilings }`: an owner every app, an
      adult their own, anybody else none); `POST /api/v1/connected-apps`
      (an owner, with a passkey or a code: the new factor-only step-up
      `connect_app` — `403 totp_required_for_owner` without either);
      `PATCH /api/v1/connected-apps/{id}` (an owner; the step-up unless only
      the name changes); `POST …/{id}/approve` (its person, with a passkey or
      a code); `POST …/{id}/pause` (an owner) and `…/resume` (an owner, the
      step-up); `POST …/{id}/keys` (an owner, the step-up) and `DELETE
…/{id}/keys/{keyId}` (an owner; never the last); `DELETE …/{id}`
      (an owner or its person: revoked, kept for the log).
    - **Batch items** an app sent: `ItemSuggestion.from` may be `'app'` (and
      `app: true` where the pages agree); `ItemProposals` gains `title`,
      `extra`, `household` and `app_name`; `ItemTagSuggestion.from` may be
      `'app'` (offered, never ticked); new tags `clash_app`,
      `app_kind_not_allowed` (Check) and `app_said` (info). Treat an unknown
      `from` as a suggestion with no source said.
    - **Activity:** `app.connected`, `app.approved`, `app.changed`,
      `app.key_added`, `app.key_retired`, `app.paused`, `app.resumed`,
      `app.revoked`, `app.sent`, `app.withdrawn`, `app.checked` (one an hour
      an app) and `app.refused_today` (the first refusal of a household day;
      the app keeps the count), to the owners, the person it acts as and
      whoever did it.
    - **Database:** `connected_app`, `connected_app_key`,
      `connected_app_nonce`, `connected_app_intake` (followed from
      `incoming_file` by `connected_app_intake_follows`), with their rules;
      `connected_app_find()` and `connected_apps_revoke_for()`; apps revoked
      as their person's sign-in goes or their role cannot act
      (`connected_apps_leave_with_role`), and by sign out everywhere and an
      owner stopping a password. A restore pauses every app
      (`paused_reason` `restored`) and forgets every nonce; its report says
      `appsPaused`. The worker lets spent nonces go hourly (`apps.sweep`),
      and what was refused or removed after 90 days.
    - **Logs:** the API's log and nginx's access log cut
      `/api/v1/apps/intake/<external_id>`; nginx's now cuts DL's
      `/api/v1/downloads/<ticket>` too, as the API's did.
    - **After its review (still dev.55):**
      - A key the app adds (`POST /apps/keys`) is pending (`pending: true`
        in its answer, in `GET /apps/me`'s `keys` and in `AppKeyView`):
        signing with it is `401 app_key_pending` until an owner, or the
        person the app acts as, confirms it — new route `POST
/api/v1/connected-apps/{id}/keys/{keyId}/confirm`, with a passkey or
        a code. The older key's seven days count from the first use of a
        confirmed newer key. `DELETE /apps/keys/{key_id}` retires only a key
        the app added (`409 key_added_by_owner` otherwise). Every key
        retired emails the owners and the person the app acts as.
      - An owner widening an app that acts as somebody else (a kind added,
        a cap raised, an address let in, a backfill, a wider default
        visibility), adding it a key or confirming one, sends it back to
        `waiting_for_approval`, and the person is emailed; narrowing does
        not.
      - The window is compared to the millisecond, and a nonce is kept a
        second past it. A restore sets `connected_app.signed_after`: a
        signature whose `created` is earlier is `401 signature_stale`
        (`detail` "created before the vault was restored").
      - A refusal is counted on an app, and the day's line written, only
        when the request's signature verifies; codes and order unchanged.
      - Plain http on a localhost vault also needs a loopback socket.
      - `GET /apps/intake?external_ids=` with the parameter twice is `422
validation_failed`.
      - `external_id` may not start with a dot (`^[A-Za-z0-9_:-][A-Za-z0-9._:-]{0,127}$`).
      - The allowed kinds never include an identity, legal or medical kind,
        nor one kept as an Essential (`422 validation_failed`, `detail`
        `allowed_kinds`).
      - The capability document asked through the public-only site
        (`X-FDV-Site: public`, set by its Caddy fragment) names the vault
        "Family Document Vault", never the family.
      - The public-only site, its app fragment and nginx answer `404` to a
        raw path holding `%2f`, `%5c`, `%2e` or a segment starting with a dot.
      - Concurrency: two first sends of an id at once give one `201` and one
        `409 upload_in_progress`; a send taken over by a later one writes
        nothing (`connected_app_intake.attempt`) and is answered `409
upload_in_progress`. A day's reused batch is narrowed to the app's
        default visibility. Hints are let go once filed. The hourly sweep
        lets go a send still arriving after an hour, with its part-sent item.
      - `@fdv/client/apps`: `parseConnectionString` is strict (base64url
        alone, exactly its fields, UUID ids, an https origin or http on
        loopback); `createAppClient` refuses ids that are not UUIDs, and
        `status`/`withdraw` an external id that is not one.
        `api.connectedApps.confirmKey`.
    - **Shared and client:** `packages/shared/src/apps.ts` (scopes, hints and
      `parseAppMetadata`, `appBatchName`, states, views, words);
      `@fdv/client` `api.connectedApps.{list, create, update, approve, pause,
resume, addKey, retireKey, remove}`; and a new entry
      `@fdv/client/apps`: `signRequest()` (Web Crypto Ed25519, the
      contract's worked examples as its test vectors), `createAppClient({
baseUrl, appId, keyId, privateKey, fetch })`, `parseConnectionString`.
      The fake checks signatures for real, and a contract scenario runs on
      both.
  - Connected apps read: grants, list, document, changes and download
    (0.9.0-dev.56, APP2; the owner's ask of 16 Nov 2026). Migration 0110.
    **Additive.**
    - **New `features`:** `connected_app_reads` (`true`).
    - **Scopes:** `documents.read` and `documents.download` may now be
      given (`POST` and `PATCH /api/v1/connected-apps` take `scopes`; left
      out on `POST`, `documents.send` alone, as before). New
      `daily_read_bytes` (1 GB unless set, up to `FDV_APP_DAILY_BYTES`).
      Adding a scope or raising it widens, as APP1's widening does.
    - **New family route:** `PUT /api/v1/connected-apps/{id}/grants` (an
      owner, with a passkey or a code): `{ grants: [{ kind | category,
lookback_months }], confirm_sensitive? }`, every grant the app is to
      have. A category must be one of `financial`, `tax`, `bills`,
      `insurance`, `work`, `property`, `other`; a kind one of theirs that is
      not a note nor kept as an Essential (`422 validation_failed`,
      `detail` naming the grant). A grant covering a kind Sensitive by
      default that is not yet confirmed on it — kind by kind, so a kind made
      Sensitive later, or moved into a granted category, is asked about
      again — is `409 sensitive_confirm` (its `message` the question to ask,
      `detail` the kind keys) until `confirm_sensitive: true`; meanwhile it
      is not read. A category grant never covers a kind kept as an Essential.
      Its `app.changed` line names the grants by key and lookback. A grant more, a longer lookback or a newly
      confirmed one sends an app acting as somebody else back to
      `waiting_for_approval`, and they are emailed. `ConnectedAppView`
      gains `grants` (`{ kind, category, lookback_months,
sensitive_confirmed, sensitive_kinds }`), `daily_read_bytes` and
      `read_today`.
    - **New signed routes:**
      - `GET /api/v1/apps/documents` (`documents.read`): `kind`
        (comma-separated), `category`, `from`, `to` (`YYYY-MM-DD`, on
        `paper_date`), `own`, `limit` (1–100, default 50), `cursor`; newest
        `paper_date` first, then by id: `{ items: AppDocument[], next }`.
        `422 validation_failed` for anything else of these, or one given
        twice.
      - `GET /api/v1/apps/documents/{id}` (`documents.read`): one
        `AppDocument` — `{ id, kind: { key, label, category }, title,
paper_date, issued, expires, due_date, amount: { text, value,
currency }, issuer, account_last4, period, tax_year, status: { value,
label }, version: { id, sha256, byte_size, content_type }, own,
external_id, updated_at }`.
      - `GET /api/v1/apps/changes` (`documents.read`): `{ changes: [{
change: 'changed', at, document } | { change: 'unavailable', at,
document_id }], cursor, more }`; `limit` 1–100 (default 100). Without a
        cursor, everything it may read now, by id, a page at a time, then
        the feed from there. `410 cursor_expired` for a cursor older than
        the 90 days of lines kept, or from before a restore; `422` for one
        it did not give.
      - `GET /api/v1/apps/documents/{id}/content` (`documents.download`):
        the current file, `Content-Disposition: attachment`, `nosniff`, a
        sandbox CSP, `Accept-Ranges: bytes`, `ETag: "<version_id>"`;
        `Range` is `206` (`416 range_not_satisfiable`); `If-None-Match` is
        `304`. Counted against `daily_read_bytes`: `429 app_read_day_full`
        with `Retry-After` to the household's midnight; more than a whole
        day's bytes in one answer is `413 larger_than_daily_read`, not
        retriable (ask in parts, with `Range`). No `HEAD` on the app routes.
      - An app paused, waiting or removed after its request was let in is
        answered `403 app_paused`, `403 app_not_approved` or `401
app_revoked`, never an empty answer.
      - A document it may not read is `404 not_found` on each, the same as
        one that is not there, or an id that is not one.
    - **What it reads:** its own — a document a send of its made (filed
      as a document, not into one that was there:
      `connected_app_intake.made_document`), while its current version is
      one the app sent — and what its
      grants cover, within the lookback on `paper_date` (issued, else a
      `due_date` detail, else the day it was filed); never what its person
      cannot see, Only me (its own included), Essential, the Trash, a note,
      a category but the seven above (the document's and its kind's), nor a
      paper marked Sensitive; a kind Sensitive by default only through a
      confirmed grant (its own need none).
    - **Changed answers:** an intake filed and no longer readable by the app
      is `state: 'unavailable'` (`document_id`, `version_id`, `filed_at`
      null), never why. `GET /apps/me` gains `read: { grants }`, and its
      `limits.read_bytes_per_day` and `read_bytes_today` are the app's own.
    - **Database:** `connected_app_grant`, `connected_app_seen`,
      `connected_app_change`; `connected_app.daily_read_bytes`,
      `read_day`, `read_bytes_today`, `looked_line_at`,
      `changes_pruned_to`. The new actor `connected_app`
      (`app.connected_app_id`): `connected_app_documents(app)` is the rule,
      written once; the `document` and `document_version` rules give such a
      transaction those documents and their current versions alone, and a
      `<table>_no_app` rule on every other table gives it nothing. The
      worker's hourly sweep keeps 90 days of each feed. The restore checks
      every table keeps an app out.
    - **Activity:** `app.read` (one document's details, its line, once an
      hour an app), `app.looked_up` (a list or the feed, once an hour), and
      `document.downloaded` with `detail.app`. `describeEvents` folds an
      app's downloads of one document per sitting, and the files it sent
      within an hour of each other into one line ("sent 12 files").
    - **Shared and client:** `appMayRead` (the API's copy of the rule, held
      to the database's by a test), `lookbackStart`, `AppDocument`,
      `AppChanges`, `ConnectedAppGrantsInput`; `@fdv/client`
      `api.connectedApps.setGrants`, and `createAppClient`'s `list`,
      `document`, `changes` and `download`. The fake reads by the same
      rule and keeps a feed; a contract scenario runs on both.
  - Connected apps: links and deletes (0.9.0-dev.57, APP3; the owner's
    decisions of 16 Nov 2026). Migration 0111. **Additive.**
    - **New `features`:** `connected_app_links` (`true`).
    - **Scopes:** `documents.links` and `documents.delete` may now be
      given. `POST` and `PATCH /api/v1/connected-apps` take `delete_mode`
      (`unlink`, the default, or `trash`) and `links_per_hour` (1–600, 60
      unless set). `trash` instead of `unlink`, or more links an hour,
      widens, as APP1's widening does. `ConnectedAppView` gains
      `delete_mode`, `links_per_hour`, `links_last_hour` and
      `links_opened_week`.
    - **New signed routes:**
      - `POST /api/v1/apps/documents/{id}/links` (`documents.links`):
        `{ mode: 'view' | 'download' }` (`422 validation_failed`
        otherwise), for a document the app may read now (else `404
not_found`). Any link needs `documents.read` too, and a download link
        `documents.download` as well (`403 scope_not_granted`, `detail` the
        scope). `201 { url, mode, open_by,
session_minutes }`; `url` is `<address>/api/v1/app-links/<token>`, the
        token 32 random bytes, base64url, kept only as its SHA-256. A file
        the vault cannot draw (Word, Excel; its pages unsupported or failed)
        is `409 view_unavailable` for a view; more than `links_per_hour` in
        the last hour is `429 app_links_full`, retriable, with
        `Retry-After`.
      - `DELETE /api/v1/apps/documents/{id}` (`documents.delete`): the
        app's own document alone (one a send of its made — never a family
        paper its file was filed into — its current version still one it
        sent, readable now); anything else is `404
not_found`. `200 { document_id, result: 'unlinked' | 'trashed' }` as the
        app's `delete_mode` says. Either way the app lets go: its intake
        reads `unavailable`, and its feed says what the document now is to
        it (`unavailable`, or `changed` with `own: false` while a grant
        covers it). A second delete is `404`.
    - **New browser routes** (no signature, no sign-in; the public routes'
      headers, `PUBLIC_API_HEADERS`):
      - `GET /api/v1/app-links/{token}`: within 2 minutes of minting, once:
        sets `__Secure-fdv_app_link` (32 random bytes, kept hashed; `HttpOnly`,
        `Secure`, `SameSite=Lax`, `Path=/api/v1/app-links/session`, 10
        minutes) and answers `303` to `/a` (view) or
        `/api/v1/app-links/session/file` (download). Used: `303
/a#used`; too late, made up, or no longer readable: `303 /a#ended`.
        20 a minute an address. (Since 0.9.0-dev.68 this is the `POST` to the
        same address; the `GET` is a page that opens nothing: see the top of
        Unreleased.)
      - `GET /api/v1/app-links/session`: `{ app, mode, title, pages: {
state: 'ready' | 'drawing' | 'none', count }, ends_at }`.
      - `GET /api/v1/app-links/session/pages/{n}`: a view's page, a JPEG
        (`404 preview_pending`, retriable, while being drawn; `404
no_preview` past the pages, at most 30).
      - `GET /api/v1/app-links/session/file`: a download's file, the
        version current at minting, `attachment`, `nosniff`, `Range`. Every
        byte counts against the app's `read_bytes_per_day`, as its own
        downloads do; past it, or a file larger than a day's, `303
/a#full`.
      - In a session: from another address than the one it was opened
        from (IPv4 exactly, IPv6 by /64) `403 link_other_address`; over,
        or the document no longer readable, the app paused, removed or its
        scope taken away, `410 link_ended` (the file route answers both
        with `303 /a#elsewhere` and `/a#ended`). 120 a minute an address.
    - **The page `/a`:** the drawn pages, "Opened through Acme Money" across
      the top, never the family's app; the nginx location has the `/s`
      page's headers. With `FDV_PUBLIC_APPS=on` the public-only site serves
      `/api/v1/app-links/*` and `/a` too.
    - **Logs:** `/api/v1/app-links/<token>` is cut in the API's log and
      nginx's access log; the session's own name is kept.
    - **Database:** `connected_app_link` (minted, opened and ended by the
      vault alone; counted by the owners and its person),
      `connected_app.delete_mode` and `links_per_hour`;
      `connected_app_link_find(bytea)` and
      `connected_app_link_session_find(bytea)`. The worker's hourly sweep
      keeps a link 8 days; a restore ends every link and session.
    - **Activity:** a view link opened is `document.viewed` with
      `detail.app` ("Ahmed via Acme Money opened …"), a download link's file
      `document.downloaded` with `detail.app`, both folded per sitting; a
      delete is `app.unlinked` ("… let go of …; it is still in the vault")
      or `document.deleted` with `detail.app` ("… moved … to the Trash").
    - **Shared and client:** `APP_DELETE_MODES`, `APP_LINK_*`,
      `AppLinkMinted`, `AppLinkSession`, `AppDeleted`; `createAppClient`'s
      `link` and `delete`; `api.appLinkSession` and `appLinkPageUrl`. The
      fake mints, opens and deletes by the same rules; a contract scenario
      runs on both.
  - Connected apps file automatically (0.9.0-dev.58, APP4). Migration 0112.
    **Additive.**
    - **Settings:** `POST` and `PATCH /api/v1/connected-apps` take
      `auto_file` (boolean, off unless set), and `backfill` takes
      `auto_file` (boolean, off unless set) for the window alone; a
      `backfill` sent again without it turns it off. Either switched on
      widens, as APP1's widening does (an app acting as another adult waits
      for them again). `ConnectedAppView.auto_file` is now the owner's
      switch, and `backfill` gains `auto_file`; a value not a boolean is
      `422 validation_failed` (`detail` `auto_file` or
      `backfill.auto_file`).
    - **The app's side:** `GET /api/v1/apps/me` says the switch in
      `send.auto_file` and `backfill.auto_file` (they were always `false`).
      An intake's state can go from `waiting` to `filed` with nobody
      looking, as when its person accepts it: the same `document_id`,
      `version_id` and `filed_at`. A file filed so and taken back by its
      person through `POST /batches/{id}/accept-ready/undo` (5 minutes; no
      client offers it yet) is `waiting` again, and never filed
      automatically again.
    - **When it files:** only an item of the app's batch, read by the
      vault, at Ready, with its kind and person proposed by the pages
      themselves (not by a hint, a default, the folder, the uploader's
      rules, the reading model or the local AI alone) and sure; whomever the app
      named is that person (or, for a kind usually the household's with
      nobody named by the pages, the app named nobody but the household);
      no clash, near match or duplicate; the kind allowed for the app and
      never identity, legal or medical, nor usually Essential (such a kind
      is Check, `app_kind_not_allowed`, "Not a kind Acme Money sends"); nothing required missing; the app
      on, turned on, not paused or removed, with `documents.send`, its
      person able to act, and the switch on. `appFilesItself` in
      `@fdv/shared` decides it, beside `levelItem`.
    - **The queue:** the worker sends `apps.file_ready { household_id,
item_id }` (`stately`, keyed by the item) once it has read such an
      item; the API consumes it — the first queue it consumes — on every
      instance, and asks everything again as the app's person in one
      transaction holding the item and the app's row. The worker makes the
      queue; an API started first waits for it.
    - **Database:** `connected_app_intake.auto_file_held`, set by the
      database as an Undo takes a send back.
    - **Visibility:** an untouched filing — automatic, or Accept all Ready —
      now starts a teen's or a grown-up child's own sensitive paper as Only
      me (H1a), as a single accept does where nobody chose; before, Accept
      all Ready filed the card's visibility as it was.
    - **Activity:** `document.created` with `detail.app`, `detail.app_id`
      and `detail.auto: true` reads "Filed automatically from Acme Money: …",
      naming nobody (a sensitive document is never named); its first
      `document.version_added`, carrying the same, is not shown.
    - **Fake vault:** an app's switch and its backfill's are kept and
      said; with one on, a test says what the pages of a file read
      (`readAppFile`) and the fake files it by the same rule, or leaves it
      waiting.
  - The client as a tarball on each GitHub release (0.9.0-dev.59, CL1). No
    change to the API. **Additive.**
    - **Where:** every tag's GitHub release (a pre-release for `-dev` and
      `-rc`) has `fdv-client-<version>.tgz`, `@fdv/client` at the vault's
      version, installed by URL:
      `https://github.com/mansoor/family-documents-vault/releases/download/v<version>/fdv-client-<version>.tgz`.
      Not on npmjs.com or GitHub Packages; no token needed.
    - **What:** ESM only, and `.d.ts`, for `.`, `./apps`, `./testing` (the
      fake vault) and `./testing/contract` (`contractScenarios` and its
      types, moved out of `./testing` in the tarball alone: the workspace's
      `./testing` still has them), sharing one copy of each module; what
      they use of `@fdv/shared` bundled in (its declarations under
      `dist/types/_shared`); MIT, with its README and LICENSE.
      `engines.node` `>=22`; `sideEffects: false`. Dependencies:
      `libphonenumber-js` (the fake vault's); `vitest` (`>=5 <7`) an
      optional peer, imported by `./testing/contract` alone.
    - **Releases:** a tarball once attached is never replaced (apps pin its
      integrity): a re-run whose tarball differs fails. A release is
      _latest_ by the rule `latest` images follow.
    - **The workspace** still uses `packages/client`'s TypeScript source;
      its `package.json` is unchanged. `scripts/client-pack.mjs` builds a
      separate package in `packages/client/dist/package` and fails if
      anything but `packages/client/src` and `packages/shared/src` went in,
      or anything is left to install but what `scripts/mit-packages.mjs`
      allows them (the list `check-mit-boundary.mjs` now reads too).
  - Connected apps: their own sends again, and whose Inbox (0.9.0-dev.60,
    APP5). Migration 0113. **Additive.**
    - **`GET /api/v1/apps/intake/{external_id}/content`** (signed,
      `documents.download`): the exact file the app's send became, by its
      own external id — while that version is still the vault's (its file
      kept), its document out of the Trash and not Only me, its category and
      its kind's still ones an app may ever be given, and the send not let
      go of — whether or not the app may read the document now (filed into
      a family paper as a new version, or a newer family file after it).
      Answered as `GET /apps/documents/{id}/content` is: an attachment,
      nosniff, sandbox CSP, no-store, `ETag` the version's id (`304`),
      `Range` (`206`), counted against `read_bytes_per_day` (`413`, `429`
      as there). Anything else `404 not_found`. Activity:
      `document.downloaded` with `detail.app` and `detail.sent: true`, the
      same line as a download. In the database: under the app actor,
      `document_version` also gives `app_connected_app_sent_versions()`
      (`connected_app_sent_versions(uuid)`, security definer); the API asks
      its own copy, `appMayDownloadSent` in `@fdv/shared`.
    - **Intake state** gains `content_available` (boolean) on every state
      object: whether that route gives the file now (`filed` and
      `unavailable` alike; false otherwise, and always false without
      `documents.download`).
    - **`POST` and `PATCH /api/v1/connected-apps`** take `route_to_person`
      (boolean; on when left out of a create; switched on widens, so an app
      acting as somebody else waits for them again); not a boolean is
      `422 validation_failed` (`route_to_person`). `ConnectedAppView` says
      `route_to_person`. Apps connected before 0113 have it off.
    - **Whose Inbox:** with it on, a send whose `person` hint names (by
      `member_id`, or a `name` matched as before) an owner or an adult of
      the family with a sign-in in this household, neither locked nor
      paused, is that person's upload — in their own batch ("From <app>,
      <date>", one an app a person a household day; `intake_batch_app_day_key`
      is now `(app_id, member_id, app_day, app_part)`), wrapped under their
      key, reviewed and filed as them, and filed automatically as them.
      Anything else, a kind that usually belongs to the household, and an
      app with it off: the app's person's, as before. The app's caps count
      every send. The app is never told; `connected_app_intake` keeps it
      (`inbox_member_id`). The database lets a batch name an app for such a
      person alone (`connected_app_inbox(uuid, uuid)` in
      `intake_batch_app_insert`); the Inbox reads an item's app, kinds and
      hints through `connected_app_items(uuid[])`, which gives somebody
      signed in their own batches' items alone. A withdraw takes the item
      out of the Inbox it is in. `@fdv/db` gains `actAs`: the app's own rows
      are written as its person inside the recipient's transaction (only as
      somebody of the household as they are). A send lands only while the
      app's person is still an owner or adult, neither locked nor paused
      (`403 member_locked` / `member_paused`), and the person it goes to
      neither locked nor paused (else `503 busy`, retriable: sent again, it
      goes where the rule says then); an automatic filing checks the same
      of its person in its own transaction.
    - **Activity:** `app.sent` and `app.withdrawn` name the member whose
      Inbox it was (`object_id`): "… sent a file to Sara's Inbox" when that
      is not the app's person; folded per Inbox. Settings' `counts` count
      the app's person's own Inbox.
    - **Client:** `AppClient.sentFile(externalId, { range, ifNoneMatch })`.
      **Fake vault:** the same routing (`appInboxOf` in `@fdv/shared`, kept
      on the send as `inbox_member_id`, filed automatically as that person)
      and the same re-download rule; a contract scenario runs on both.
  - The client library: keys in the fake vault, no vitest peer, a cause on
    network errors (0.9.0-dev.61, CL2). No change to the API. **Additive**,
    but for the tarball's `package.json`.
    - **Tarball:** `package.json` declares **no `peerDependencies`** (and no
      `peerDependenciesMeta`): the optional `vitest` peer of 0.9.0-dev.59 is
      gone, as pnpm linked it to an app's own vitest and pulled vitest, vite
      and esbuild into its production installs. `./testing/contract` still
      imports `vitest`: an app that uses it keeps `vitest` (`>=5 <7`) in its
      own `devDependencies`. No other entry needs it.
    - **Fake vault, keys:** `POST /api/v1/apps/keys` and `DELETE
/api/v1/apps/keys/{key_id}` (signed), and `POST
/api/v1/connected-apps/{id}/keys`, `POST
/api/v1/connected-apps/{id}/keys/{keyId}/confirm` and `DELETE
/api/v1/connected-apps/{id}/keys/{keyId}`, answered by the vault's rules
      (they were `404`): an app's own key is pending (`401 app_key_pending`
      until an owner, or the person it acts as, confirms it); two live at
      most, pending ones counted (`409 key_limit`); never one live already
      (`409 key_exists`); the app retires only a key it added (`409
key_added_by_owner`), never the one signing nor the last (`409
key_in_use`), an owner any but the last; an older key retires by itself
      seven days after a newer, confirmed one first signs (`retires_at`,
      `first_used_at`); an owner's key, or confirming the app's, for an app
      acting as somebody else asks them again. Keys in `GET /apps/me` and
      Settings say `pending`. A PEM `PUBLIC KEY` is taken as the vault takes
      it. Each check is made in the routes' order (the ids `422`, whose call
      it is `403`, the passkey or code `403`, the key given `422`, the app
      `404`); an adult confirming without a passkey or a code is `403
two_step_required` (`state.adultTwoStep = false`; they have one
      otherwise). A contract scenario holds the fake and the real API to the
      same.
    - **Client:** a request with no answer is a `NetworkError` as before
      (`kind` `offline` or `timeout`), now with what `fetch` threw as its
      standard `cause` and a short `detail` (a code such as `ECONNREFUSED`,
      else its message, never one with an address in it; `cause` is
      `fetch`'s own, unchanged, so log it with care); an app's downloads
      (`download`, `sentFile`) throw
      the same, where before they let `fetch`'s own error through.
  - The client library: the fake vault keeps uploaded bytes exactly
    (0.9.0-dev.62, CL3). No change to the API or to the client's requests.
    **Fix**, in `@fdv/client/testing` alone.
    - **Fake vault, uploads:** a multipart body is split on its boundary in
      bytes (the content type's, else the body's first line), each part's
      header lines alone read as text; a file's bytes are kept as sent, so
      CRLF and dashes inside a file are only bytes, and its size and hash
      are the file's. Before, the body was decoded as UTF-8 and a binary
      file (PNG, JPEG, most PDFs) was stored altered. This holds for
      `POST /api/v1/apps/intake` (its `sha256` and `byte_size`, and the
      `Content-Digest` checked over the raw body as before), `POST
/api/v1/capture`, `POST /api/v1/documents/{id}/versions`, `POST
/api/v1/batches/{id}/items`, `POST /api/v1/device-uploads` and `PUT
/api/v1/members/{id}/photo`. A body given to the fake's `fetch` as a
      stream (a ReadableStream or an async iterable), a Blob, an ArrayBuffer
      or another typed array is read into bytes first; a platform FormData's
      Files are read for their bytes too.
    - **Fake vault, downloads:** a batch item accepted, and a file sent
      through a request and filed, keep their bytes on the version they
      make; `GET /api/v1/versions/{id}/content` is answered (it was `404`)
      with the version's exact bytes as an attachment, under the type the
      vault delivers (ranges and the step-up of an Essential or an Only me
      document are not modelled); a new version's answer carries
      `version_no`, `filename`, `mime` and `byte_size`. An app's download
      and its re-download of a send already gave the stored bytes as they
      were.
    - **Client:** unchanged; `multipartBody` already built its body from
      bytes, each file's bytes as given.
    - A contract scenario, run on the fake and the real API, sends a file of
      every byte value with a boundary lookalike inside: as a capture, a new
      version and a batch item accepted, each downloaded back by
      `api.content`; and by a connected app, its `sha256` the file's,
      downloaded back by the app (`download`), by its re-download of the
      send (`sentFile`) and by the family's `api.content`, bytes and SHA-256
      compared each time.
  - Connected apps authenticate with API keys the vault generates, in place
    of request signing (0.9.0-dev.63, APP6). Migration 0114. **Breaking for
    connected apps.** Nothing changes for a signed-in client.
    - **Breaking: signing is gone.** `/api/v1/apps/*` no longer takes an RFC
      9421 signature: no `Signature-Input`, `Signature` or `Content-Digest`,
      no nonces, no `created` window. An app connected with an Ed25519
      public key before dev.63 stops authenticating at the upgrade, with
      `401 app_key_required`, until an owner generates it an API key:
      migration 0114 drops every public key (`connected_app_key` is made
      anew), the nonces (`connected_app_nonce`) and `connected_app_find(uuid,
uuid)`; there is no window where both work. Everything else of an app
      (its scopes, kinds, grants, caps, sends, feed, links) is kept.
      `connected_app.signed_after` is now `restored_at` (the changes feed's
      epoch, as before).
    - **Breaking: removed routes.** `POST /api/v1/apps/keys` and `DELETE
/api/v1/apps/keys/{key_id}` (an app never adds, renews or retires a key
      of its own; they now answer `401 app_key_not_accepted`, as any route
      not an app's), and `POST
/api/v1/connected-apps/{id}/keys/{keyId}/confirm` (`404`).
    - **How an app authenticates:** `Authorization: Basic
base64(client_id:secret)` on every request. `client_id` is `fdvc_` and
      22 base64url characters (16 random bytes; it names the key, and is no
      secret); `secret` is `fdvs_` and 43 base64url characters (32 random
      bytes), shown once, kept as its SHA-256 and compared in constant time.
      Checked in this order, each with its own code: no Basic header, or a
      bearer token, a device key or a cookie beside it, `401
app_key_required`; an address that sent more than 10 keys that did
      not work this minute, `429 rate_limited` (retriable, `Retry-After`),
      before anything is looked up; an unknown client ID, a wrong secret or
      a value not written as the vault writes them, `401 app_key_invalid`
      (one answer, word for word); the app removed, `401 app_revoked`; the
      key revoked, `401 app_key_revoked`; past its `expires_at`, `401
app_key_expired`; then as before — `403 app_paused`, `403
app_not_approved` (both but for `GET /apps/me`), `403
address_not_allowed`, `403 https_required`, `403 member_locked` /
      `member_paused`, `403 scope_not_granted`, `429 rate_limited`. Basic
      authentication on any route not an app's is `401 app_key_not_accepted`
      (was `app_signature_not_accepted`). Gone codes: `app_signature_required`,
      `signature_malformed`, `app_key_unknown`, `app_key_pending`,
      `signature_stale`, `signature_invalid`, `nonce_reused`,
      `content_digest_mismatch`, `app_signature_not_accepted`.
    - **Each key has its own permissions:** a request is allowed a route only
      when both the key's `permissions` and the app's `scopes` hold its scope,
      as they are when it arrives (`403 scope_not_granted`).
    - **`GET /api/v1/apps/me`:** `scopes` is now what this request may do
      (the app's scopes the key has too); **`keys` is gone**, and **`key`**
      describes the key making the call: `{ client_id, name, permissions,
created_at, expires_at, last_used_at }`, `expires_at` `null` for a key
      that never expires. Never the secret or its hash, never the app's
      other keys.
    - **`POST /api/v1/connected-apps/{id}/keys`** (an owner, with a passkey
      or a code) now generates a key: `{ name?, permissions, expires_in_days
}` — `permissions` some of the app's scopes, at least one;
      `expires_in_days` 1 to 3650, or `null` for never — and answers `201`
      `{ key, client_id, secret, connection_string,
connection_string_with_secret }`, `Cache-Control: no-store`. `422
validation_failed` with `detail` `name`, `permissions` or
      `expires_in_days`; `409 key_limit` past two live keys (not revoked,
      not expired). An app acting as somebody else waits for them to turn it
      on again, as before. **`DELETE /api/v1/connected-apps/{id}/keys/{keyId}`**
      revokes one: now an owner's **with a passkey or a code**; `204`, again
      `204`; its last live key too (was `409 key_in_use`). The owners and the
      app's person are emailed.
    - **`POST /api/v1/connected-apps`** no longer takes `public_key` (`422`
      if sent) and makes no key: the app has `keys: []` and
      `connection_string: ""` until an owner generates one.
    - **`ConnectedAppView.keys`:** every key of the app, oldest first, `{ id,
client_id, name, permissions, created_at, expires_at, last_used_at,
revoked_at, state }` with `state` `live`, `expired` or `revoked` (was
      the live keys' `key_id`, `fingerprint`, `added_by`, `pending`,
      `first_used_at`, `retires_at`).
    - **Connection string:** `fdvapp2.` and base64url of `{ url, client_id,
instance_id }`, and `secret` in the one the owner copies with it (was
      `fdvapp1.` with `app_id`, `key_id` and `fingerprint`).
    - **New `features.connected_app_keys`** (`true`).
    - **Expiry notices:** the worker's hourly sweep tells the owners, once,
      14 days before a key expires (a key made to last longer than that),
      and once when it has: an email and an activity line each
      (`app.key_expiring`, `app.key_expired`). Activity: `app.key_added` is
      now "… generated an API key for …", `app.key_retired` "… revoked an
      API key of …"; `app.key_confirmed` is gone.
    - **Logs:** errors cut a `Basic` value of 16 base64 characters or more
      (or one decoding to a client ID) and an `fdvs_…` secret; nginx's
      access log no longer names `$remote_user` (a Basic header's would be
      the client ID).
    - **Only an app's Basic is an app key:** Basic whose decoded user part
      starts `fdvc_`. Any other Basic value (a proxy's own login in front of
      the vault) passes untouched: an ordinary route answers as without it,
      an app route `401 app_key_required`.
    - **The failed-authentication limit** counts only guesses (an unknown
      client ID, a wrong secret, a malformed `fdvc_` value), by address, an
      IPv6 one by its /64; `app_key_revoked`, `app_key_expired`,
      `app_revoked` and the rest are never counted.
    - **The own rule (behaviour change):** a document an app's send made
      (`made_document`, filed, not let go of) stays readable by that app —
      list, document, changes, download, links — while it is in the vault,
      out of the Trash, not Only me and of a category an app may be given,
      whatever newer versions the family or another app added since; `own`
      and `external_id` (the making send) stay. Before, a newer version made
      it `unavailable`. The feed says `changed` with the newer version; the
      send's state stays `filed`. In the database:
      `connected_app_documents(uuid)` no longer asks that the current version
      be the app's. **Deletes are unchanged**: `DELETE
/api/v1/apps/documents/{id}` takes only a document whose current version
      is one of the app's sends (`404` otherwise). The app's exact file is
      only ever by its own id, `GET
/api/v1/apps/intake/{external_id}/content`.
    - **Links and keys:** `connected_app_link.key_id` (0114) remembers the
      key a link was minted with; revoked or expired, an unopened link opens
      as ended and an open session is `410 link_ended` at its next request.
      A session's scopes are the app's and that key's. Links minted before
      0114 are removed by it.
    - **Re-approval:** generating a key whose permissions are a subset of a
      live key's no longer sends an app acting as somebody else back to
      `waiting_for_approval`; a wider key still does.
    - **Restore:** every `connected_app_key` is revoked (`revoked_reason`
      `restore`, `revoked_by` null); `AppKeyView.revoked_reason` (`owner`,
      `app_removed`, `restore`) says why a key was revoked. The trigger keeps
      who revoked a key, and why, as they were.
    - **Client:** `createAppClient` throws for a `url` that is not https, or
      plain http to this machine (`vaultOriginProblem`).
    - **Client:** `createAppClient({ url, clientId, secret, fetch?, now? })`
      sends the key on every request; `parseConnectionString` reads
      `fdvapp2.` (an `fdvapp1.` string is refused, saying to generate an API
      key); `AppClient.signed()` is now `request()`; `signRequest` and the
      signer, `addKey` and `retireKey` are gone. Family side:
      `connectedApps.generateKey(token, id, body)` and `revokeKey(token,
id, keyId)`; `addKey`, `confirmKey` and `retireKey` are gone. **Fake
      vault:** generates, revokes and expires keys by the same rules
      (`vault.expireAppKey(clientId)` for a test), Basic checks in the same
      order, per-key permissions; contract scenarios hold both vaults to the
      same.
  - A connected app's allow-list takes host names (0.9.0-dev.64, APP7).
    Migration 0115. **Additive.**
    - **Family side:** `ip_allow` in `POST /api/v1/connected-apps` and
      `PATCH /api/v1/connected-apps/{id}` takes host names as well as
      addresses and networks: ten entries at most, all told, five of them
      names. A name is letters, digits and hyphens in dot-separated labels
      (at least two), an international one turned to punycode; no wildcard,
      port, scheme or path, and nothing that reads as an address (`1.2.3`).
      Anything else is `422 validation_failed` with `detail: "ip_allow"`, as
      before. Entries may now be up to 260 characters (were 64).
    - **`ConnectedAppView.ip_allow`** lists the addresses and networks, as
      the vault writes them, then the names, lower case, in punycode,
      without a trailing dot. In the database the names are
      `connected_app.ip_allow_names text[]`; `ip_allow` stays `cidr[]`. Its
      check `connected_app_ip_allow_names` holds each element to one name as
      the vault writes it (labels without a hyphen at either end, a letter
      in the last label, 253 characters at most), five names, ten entries.
    - **`/api/v1/apps/*`:** a request is from an allowed address when it is
      within one of the networks, or is one of the A or AAAA addresses a
      name resolves to now (an IPv6 address exactly; an IPv4-mapped IPv6
      address matches its IPv4 one). Names are resolved with a two-second
      limit and cached for their TTL, five minutes at most; a failure for 30
      seconds. A name that cannot be resolved, with no answer of the last
      hour kept, lets nothing in: `403 address_not_allowed`, as for any
      other address. Loopback and unspecified addresses (127.0.0.0/8,
      0.0.0.0, ::1, ::) in an answer are ignored. Names already cached are
      checked first, and the first name that matches answers without waiting
      for another's lookup. No reverse lookups.
    - **Re-approval:** a name the list did not have widens it, as a wider
      network does: an app acting as somebody else waits for them again.
    - **Restore:** the names come back as data;
      `connected_app_ip_allow_names` is among the checks a restore requires.
    - **Fake vault:** unchanged. It does not model the allow-list (addresses
      are the real vault's to test) and answers `ip_allow: []`.
  - A connected app acts as itself (0.9.0-dev.65, APP8). Migration 0116.
    **Additive** for an app's own requests; one **type change** for the
    family side (marked).
    - **`GET /api/v1/apps/me`** gains `acts_as`: `"app"` (it acts as
      itself) or `"person"` (as one person of the family). Nothing more is
      said of whom. `acting_as.name` stays the person's name for `"person"`;
      for `"app"` it is the app's own name.
    - **Family side, `POST /api/v1/connected-apps`:** new optional `acts_as`
      (`"app"` | `"person"`) and `reviewer_member_id`; `member_id` is now
      optional. Left out, an app acts as itself, reviewed by the owner
      connecting it, and is `active` at once. A `member_id` without
      `acts_as` still means a person (as before APP8). `"app"` with a
      `member_id`, or `"person"` with a `reviewer_member_id`, is `422
validation_failed` with that `detail`; a reviewer who is not an owner
      or an adult of the family with a sign-in is `422` with `detail:
"reviewer_member_id"`.
    - **`PATCH /api/v1/connected-apps/{id}`** takes `acts_as`, `member_id`
      and `reviewer_member_id` too (step-up as any change). To a person who
      is not the owner asking: `waiting_for_approval`, and they are emailed,
      as connecting an app to them is. To itself, or to the owner asking:
      on. A new reviewer needs no approval and is emailed once.
    - **`ConnectedAppView`** gains `acts_as`, `reviewer_member_id`,
      `reviewer_name` and `reviewer_needed` (it acts as itself and nobody
      can review what it sends now). **Type change:** `member_id` and
      `member_name` are `null` for an app acting as itself.
    - **`POST /api/v1/apps/intake`, acting as itself:** a send the routing
      (APP5) does not send to the person it is about goes to the reviewer's
      Inbox, as their own upload (their batch, their member key). While the
      app has no reviewer, or its reviewer is locked, paused, no longer an
      owner or adult, or not of the family, such a send is `503 busy`
      (`retriable`, `Retry-After: 1`) and nothing is kept; the owners are told
      once (an email and an `app.reviewer_needed` line) until a reviewer is
      chosen or takes a send. Routed sends are unchanged. An app acting as
      itself is never refused for a person's lock or pause
      (`member_locked`, `member_paused`): its own state and its key are what
      it is asked.
    - **Reads:** an app acting as itself reads by its grants and its own
      documents alone, as an app acting as an adult would (Everyone and
      Adults only, never Only me); `connected_app_documents` and
      `connected_app_sent_versions` ask a person's role only of an app
      acting as one.
    - **Activity:** an app acting as itself's lines carry `detail.as_itself`
      and name the app alone, with no actor: "Acme Money sent a file to
      Sara Khan's Inbox", "… opened …", "… downloaded …", "… looked up
      documents", "Filed automatically from Acme Money: …".
      `app.connected` says "…, acting as itself"; new `app.reviewer_needed`
      (owners).
    - **Versions:** `VersionView.uploaded_by_app: true` for a version a
      connected app acting as itself added (filed from an Inbox, or
      automatically); `uploaded_by_name` is then the app's name. In the
      database `document_version.uploaded_by_app` (the app; `uploaded_by`
      null then), held by `document_version_uploaded_by_one` and the insert
      rule `document_version_by_app`; the app's name is read through
      `connected_app_names(uuid[])`.
    - **Database:** `connected_app.acts_as` (`'person'` for every app there
      before; `'app'` the default from now), `account_id` and `member_id`
      nullable (`connected_app_acts_as_person`), `reviewer_member_id`
      (`on delete set null`), `reviewer_told_at`;
      `connected_app_intake.member_id` nullable (an app acting as itself's
      sends are the vault's to keep) and following whom the app acts as
      (`connected_app_person_moves`); `connected_apps_leave_with_role`
      revokes only apps acting as that person and lets a reviewer go;
      `connected_app_inbox` lets an app acting as itself fill its
      reviewer's Inbox; `connected_app_items` returns `by_app`.
    - **What an owner set up ends with them:** when an account leaves the
      household, drops below owner, is signed out everywhere or is stopped
      (`owner_stopped`, a reset's `stop_now`), every app acting as itself
      it connected (`created_by`) is revoked (`app.revoked` with
      `detail.creator`), and every live API key it generated
      (`connected_app_key.created_by`) for another app acting as itself is
      revoked with the new `revoked_reason: "creator"` (`app.key_retired`);
      the other owners are emailed once. `connected_apps_revoke_for` now
      answers `(id, member_id, name, client_id)`, a row per key with its
      `client_id`. Apps acting as a person are revoked as before.
    - **Send-time attribution:** `connected_app_intake.as_itself` records
      whether a send was the app's own; `by_app` and the version's uploader
      follow it, not what the app acts as by filing time. A send let in
      before whom the app acts as changed, landing after, is `503 busy`.
      The send's rows move to a new person only once they approve.
    - **Database guards:** `connected_app_reviewer_check` (a reviewer is an
      owner or adult of the family with a sign-in, when chosen);
      `document_version_uploader_fixed` (who added a version never
      changes); `document_version_by_app` asks for a waiting item of that
      app's, sent as itself, with the same bytes, in the filer's own Inbox.
    - **Worker:** the hourly sweep tells the owners once (the same
      `reviewer_told_at` mark, `app.reviewer_needed` and an email) of an
      app acting as itself whose reviewer is locked, paused, below adult or
      without a sign-in.
    - **Restore:** the new checks, triggers and the insert rule are among
      what a restore requires.
    - **Client:** the types above. **Fake vault:** the same rules (itself
      by default, the reviewer's Inbox, `503 busy` and the owners' line
      once, the version's uploader, the activity lines); a contract scenario
      holds both vaults to them.

## Deprecations in effect

- `CabinetLayout.arranged_by` and `POST /api/v1/cabinet/preview`'s `arrange_by`
  (since 0.9.0-dev.90; removed in 0.13.0). Levels replace the three ways to
  arrange a cabinet: read `levels`, and send `levels`.
- `GET /api/v1/shared/{token}`, `POST /api/v1/shared/{token}/open` and
  `GET /api/v1/shared/{token}/content` (since 0.5.14; removed in 0.9.0).
  They answer only links made before 0.5.14, the last of which lapses
  within 90 days of that release. Use `POST /api/v1/shared/preview`,
  `POST /api/v1/shared/unlock` and `GET /api/v1/shared/items` instead.
- `GET /api/v1/password-resets/{token}`, `POST /api/v1/password-resets/{token}`,
  `GET /api/v1/invitations/{token}` and
  `POST /api/v1/invitations/{token}/accept` (since 0.5.17; removed in
  0.9.0). Use `POST /api/v1/password-resets/lookup` and `/complete`, and
  `POST /api/v1/invitations/lookup` and `/accept`, with the token in the
  body.
