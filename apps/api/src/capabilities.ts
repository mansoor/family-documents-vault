import {
  AI_READER_KINDS_OFFERED,
  API_VERSION,
  APP_CEILING_DAILY_BYTES,
  APP_CEILING_DAILY_FILES,
  GUEST_MAX_DAYS,
  PRODUCT_ID,
  type Capabilities,
  type Edition,
} from '@fdv/shared';
import { MIN_CLIENT_VERSION } from './phone-apps.js';

export interface CapabilityConfig {
  serverVersion: string;
  edition: Edition;
  displayName: string;
  maxUploadBytes: number;
  setupRequired: boolean;
  /** Web Push keys are configured, so the vault can notify devices. */
  pushEnabled: boolean;
  /** This installation's identifier (migration 0021); null before it exists. */
  instanceId: string | null;
  /** FDV_SHARE_MAX_DAYS: the longest a share link may last (5.18). 90 when not said. */
  shareMaxDays?: number;
  /** FDV_SMTP_URL is set: the operator's mail server, which alone sends a link's code (5.20, A21). */
  operatorMail?: boolean;
  /** The scanner folder (S3): set, there and writable, and said so lately by the worker. */
  watchFolder?: boolean;
  /** The worker has the reading model's weights loaded (0.9.0, R2). */
  readingModel?: boolean;
  /** Email in (S4): the household mailbox set up, and checked by the worker in its last two polls. */
  mailIn?: boolean;
  /** The local AI reader (0.9.0, R4): a worker has one set up in .env, and said so lately. */
  localAi?: boolean;
  /** The AI reader set in Settings (0.9.0, AIR1): FDV_AI_READER_SETTINGS is not off. */
  aiReaderSettings?: boolean;
  /** FDV_BACKUP_RETAIN_DAYS, when the API was given it (0.9.0, H5). */
  backupRetainDays?: number;
  /** FDV_PUBLIC_APPS=on: the app routes are on the public-only site too (0.9.0, APP1). */
  appsPublic?: boolean;
  /** FDV_APP_DAILY_FILES and FDV_APP_DAILY_BYTES: the ceilings of an app's day (APP1). */
  appDailyFiles?: number;
  appDailyBytes?: number;
}

/**
 * The oldest phone app this vault works with, from phone-apps.json (the
 * one place it is written). A phone below it is told to update: by
 * `negotiate` on the capability document, and by 426 app_update_required
 * on any other call (phone-apps.ts).
 */
export { MIN_CLIENT_VERSION };

/**
 * What is going, and in which release (docs/api-changelog.md: four minor
 * releases' notice). The old share routes answer only links made before
 * 0.5.14, the last of which lapses within 90 days (A25); by 0.9.0 they
 * would answer nothing. A reset's and an invitation's token travel in a
 * body since 5.17; the path forms serve the links made before it — an hour
 * for a reset, thirty days at most for an invitation — and go in 0.9.0 too.
 */
export const DEPRECATIONS: Capabilities['deprecations'] = [
  { field: 'GET /api/v1/shared/{token}', removed_in: '0.9.0' },
  { field: 'POST /api/v1/shared/{token}/open', removed_in: '0.9.0' },
  { field: 'GET /api/v1/shared/{token}/content', removed_in: '0.9.0' },
  { field: 'GET /api/v1/password-resets/{token}', removed_in: '0.9.0' },
  { field: 'POST /api/v1/password-resets/{token}', removed_in: '0.9.0' },
  { field: 'GET /api/v1/invitations/{token}', removed_in: '0.9.0' },
  { field: 'POST /api/v1/invitations/{token}/accept', removed_in: '0.9.0' },
  // A cabinet's three ways to arrange it (0.9.0-dev.90): levels replace
  // them. Older apps still read `arranged_by` (always null now) and the
  // preview still takes `arrange_by` for its levels.
  { field: 'CabinetLayout.arranged_by', removed_in: '0.13.0' },
  { field: 'POST /api/v1/cabinet/preview arrange_by', removed_in: '0.13.0' },
];

/**
 * Builds the capability document from server configuration.
 *
 * Every feature starts `false` and is switched on by the iteration that ships
 * it, so a client can never be told about something the server cannot do —
 * and is switched on when it ships, so a client that hides what is not
 * offered does not hide something that is. Until 0.4.4 `push` and
 * `share_links` said false long after both had shipped.
 */
export function buildCapabilities(config: CapabilityConfig): Capabilities {
  return {
    product: PRODUCT_ID,
    server_version: config.serverVersion,
    api_version: API_VERSION,
    min_client_version: MIN_CLIENT_VERSION,
    edition: config.edition,
    protection_mode: 'standard',
    setup_required: config.setupRequired,
    features: {
      passkeys: true,
      private_mode: false,
      // Email in (0.8.0, S4): the household mailbox set up on the worker,
      // and checked in its last two polls. Reserved since 1.0 for this.
      email_ingest: config.mailIn === true,
      // "This vault can send Web Push": the same fact as push-key's `enabled`.
      push: config.pushEnabled,
      share_links: true,
      bulk_import: false,
      multi_household: false,
      idempotent_capture: true,
      capture_metadata: true,
      issued_by: true,
      page_previews: true,
      offline_essentials: true,
      unified_push: config.pushEnabled,
      // 0.5.11: the household's own kinds of document, and the web's editor for them.
      custom_types: true,
      // 0.5.12: collections of documents, each reader given what they may see (5.14).
      collections: true,
      // 0.5.15: a kind reminds from any date it shows (5.16a); said since
      // 0.5.16, when the web's editor for it shipped (5.16b).
      reminder_dates: true,
      // 0.5.19: people's photos, made by the worker; the family sees
      // everyone's, a viewer only their own (5.17c).
      member_photos: true,
      // 5.18: a link until a date and time, to view or to download, so many opens.
      share_options: true,
      // 5.19: a collection shared outside, as its sharer ticked it, checked on every request.
      collection_shares: true,
      // 5.20: a password, and one browser only, on any link; one counter of ten.
      share_second_factor: true,
      // 5.20: an emailed code, through the operator's mail server alone (A21).
      share_email_code: config.operatorMail === true,
      // 0.9.0 (the owner's decision of 13 Nov 2026): a link emailed to its
      // recipient by the vault, through the operator's mail server alone (A21).
      share_link_email: config.operatorMail === true,
      // 5.24: an owner removes a document in the Trash for good (D1).
      remove_for_good: true,
      // 5.25: a person's details changed, made to the version seen; the
      // owner's view of a sign-in, for an owner with two-step sign-in (A54).
      member_edit: true,
      // 5.21 and 5.23: asking somebody outside to send documents, and
      // looking at what they sent before it is filed.
      upload_requests: true,
      // 5.26: people's identity details, sealed; who sees them, wider only
      // after 72 hours' notice (A34).
      member_identity: true,
      // 5.28: an owner locks somebody's sign-in, and unlocks it (A51, A54);
      // after a restore every sign-in but the owners' waits for an owner.
      member_admin: true,
      // 5.30: an owner signs somebody out everywhere, a co-owner too (A53);
      // a role change says what else it did.
      sign_out_everywhere: true,
      // 5.33: an owner limits what a viewer can see (A56-A59), and an
      // invitation for a viewer carries its limits (A27).
      access_restrictions: true,
      // 5.34: someone outside the family with a sign-in of their own: a
      // viewer, always limited, ending within a year (D4, A28).
      guests: true,
      // 5.37: what a document's pages propose for its empty fields, each
      // with a confidence, offered to whoever may change it (A44).
      detail_suggestions: true,
      // R2: GET /documents sorted by a column, filtered and paged: the Documents table.
      document_table: true,
      // I1: many documents at once, each its uploader's alone until accepted.
      batches: true,
      // I2: each item read and proposed for, levelled and tagged, for its uploader.
      batch_proposals: true,
      // I3: Accept all Ready, and its Undo; a batch's levels counted.
      batch_review: true,
      // I4: each person's rules learned from their corrections, and the count.
      batch_learning: true,
      // S1 (0.8.0): an item's near matches, and adding it as a new version of one.
      batch_versions: true,
      // 0.8.0 (S3): a watched folder for network scanners, only while the
      // folder is set, there and writable.
      watch_folder: config.watchFolder === true,
      // 0.8.0 (S2): an item's folder, kept sealed, and what its names suggest.
      folder_suggestions: true,
      // D1 (0.8.0): a computer paired with a one-time code sends scans with
      // an upload-only key, into its person's own uploads.
      device_uploads: true,
      // 0.9.0 (T1): detail tags, tags whatever their case, the label filter;
      // and tags renamed, merged and deleted across the caller's documents.
      tag_details: true,
      tag_management: true,
      // R0 (0.9.0): the Reading check, an owner's measure of the reader on
      // the family's own papers, numbers only.
      reading_check: true,
      // 0.9.0 (R2): the vault's reading model, and its switch for owners —
      // only while the worker has its weights loaded (the R2 review).
      reading_model: config.readingModel === true,
      // 0.9.0 (R4): the local AI reader — only while a worker has one set
      // up in .env and said so lately; each household's owners turn it on.
      local_ai: config.localAi === true,
      // 0.9.0 (C1): a collection from a checklist, read, matched and kept.
      collection_checklist: true,
      // 0.9.0: a collection's maker chooses who else manages it, and what each may do.
      collection_managers: true,
      // 0.9.0 (N1): notes kept on their own, a document with no file.
      notes: true,
      // 0.9.0 (TZ): the family's time zone, set in Settings or by FDV_TIMEZONE.
      household_timezone: true,
      // 0.9.0: a document kept, but no longer needed: its expiry silent.
      no_longer_needed: true,
      // 0.9.0: each version's own details, and a renewal's read from its pages.
      version_details: true,
      // 0.9.0 (V1): filters of several values and of dates, on the list and on search.
      document_filters: true,
      // 0.9.0 (the owner's tidy-up of 11 Nov 2026): several tags, and notes left out.
      tag_filters: true,
      notes_apart: true,
      // 0.9.0 (SMS1): texts through the household's own SMS Gate, once an
      // owner has set it up and a test passed (GET /sms/status says so), and
      // each person's mobile number, confirmed by a code.
      sms_texts: true,
      // 0.9.0 (the owner's decision of 11 Nov 2026): a link shown again, to its maker.
      share_reveal: true,
      // 0.9.0 (SMS2): the day's reminders, the alerts and a link opened, by
      // text, each as the person asks in their preferences, in their own
      // quiet hours.
      sms_notifications: true,
      // 0.9.0 (the owner's decisions of 11 Nov 2026): the household as a
      // document's owner, and whom each kind usually belongs to.
      household_owner: true,
      // 0.9.0 (SMS3): codes by text — a link's, an invitation's, and to one's
      // own number at a reset, a sign-in and a step-up — only ever in addition.
      sms_codes: true,
      // 0.9.0 (AIR2, the owner's ask of 12 Nov 2026): Sensitive, each kind's
      // default per household and each document's own choice.
      sensitive_documents: true,
      // 0.9.0 (H2): neutral wording in notifications and email — the
      // household's choice, an owner's, and each person's own beside it.
      neutral_wording: true,
      // 0.9.0 (H1a): what Sensitive protects — Only me from the start for a
      // teen's or a grown-up child's own, asked before it's shared, kept out
      // of snippets, the activity log's words and a link's page.
      sensitive_protects: true,
      // 0.9.0 (C1): each person's own cabinet, its folders saved filters of the list.
      cabinets: true,
      // 0.9.0 (C2): dividers in a folder, and papers pinned into one by hand.
      cabinet_dividers: true,
      cabinet_pins: true,
      // 0.9.0-dev.90: a cabinet arranged by levels you choose, and per cabinet.
      cabinet_levels: true,
      // 0.9.0-dev.91: Who issued it as a level, and the household's "Same as" list.
      cabinet_issuer: true,
      // 0.9.0-dev.92: several values in each filter, on the list, search and the activity export.
      multi_filters: true,
      // 0.9.0 (H1b): caregivers for somebody's medical papers, and turning 18.
      caregivers: true,
      // 0.9.0-dev.45: POST /documents takes an Idempotency-Key.
      idempotent_create: true,
      // 0.9.0 (H3): Health's kinds, their details, and a yearly review.
      health_kinds: true,
      // 0.9.0 (H4): each person's emergency information, a wallet card and
      // a clinician's link that lasts hours.
      emergency_info: true,
      // 0.9.0 (DL): several documents as one ZIP, signed in and by a link.
      zip_download: true,
      // 0.9.0 (LK): links and requests changed after they are made, and
      // requests shown again.
      link_changes: true,
      // 0.9.0 (LK, 16 Nov 2026): a request's link emailed by the vault, as
      // a share link's is: with the operator's mail server alone.
      upload_request_email: config.operatorMail === true,
      // 0.9.0-dev.69 (18 Nov 2026): a link or a request texted to whoever it
      // is for, through the household's text messages; and a PIN for a request.
      link_texts: true,
      upload_request_pin: true,
      // 0.9.0 (C3): where the original is, as a folder of somebody's cabinet.
      original_place: true,
      // 0.9.0 (H5): health records kept as they are (XML, JSON, DICOM,
      // ZIP), never opened; and who opened a link, when.
      record_formats: true,
      share_opens: true,
      // 0.9.0 (C4): the folder a paper came from, kept, and drawn into a cabinet.
      source_folders: true,
      // 0.9.0 (RQ): ended links and requests removed after the household's
      // time for keeping them (90 days unless an owner chose otherwise).
      ended_sharing: true,
      // 0.9.0 (DA): one document's activity, links that gave it included.
      document_activity: true,
      // 0.9.0 (APP1): connected apps, sending into their person's Inbox.
      connected_apps: true,
      // 0.9.0 (APP2): an app reads its own and what its read grants cover:
      // a list, one document, a changes feed and a download.
      connected_app_reads: true,
      // 0.9.0 (APP3): a link its user's browser opens once, for a session
      // of ten minutes; and deleting what it sent, as an owner chose.
      connected_app_links: true,
      // 0.9.0-dev.63 (APP6): an app authenticates with an API key an owner
      // generated, as HTTP Basic; request signing is gone.
      connected_app_keys: true,
      // 0.9.0-dev.72: an app trades its key for a short-lived access token
      // (POST /api/v1/apps/token) and calls with Bearer; Basic deprecated.
      connected_app_tokens: true,
      // 0.9.0-dev.76: an off-site copy of the nightly backups, set in
      // Settings → Backups; never on the hosted edition, whose operator
      // keeps the backups.
      ...(config.edition === 'hosted' ? {} : { backup_offsite: true }),
      // 0.9.0-dev.78: Settings → System health, an owner's.
      security_health: true,
      // 0.9.0-dev.82: the activity log as CSV (GET /audit/export).
      activity_export: true,
      // 0.9.0-dev.86: Lock — a session locked by POST /auth/lock, kept by the vault.
      session_lock: true,
      // 0.9.0-dev.87: a browser's session locks by itself after a while away.
      auto_lock: true,
      // 0.9.0-dev.87: Only me and Essential notes ask "Confirm it's you"
      // before their words, and a note's Essential and sensitive switches
      // exist (said from 0.9.0-dev.88, for the phone app to ask by).
      notes_confirm: true,
      // Password rules an owner sets in Settings → Security, held to
      // wherever a sign-in password is set (400 password_rules).
      password_rules: true,
      // 0.9.0-dev.102: the documents somebody opened most recently, theirs
      // alone (GET and POST /me/recently-opened).
      recently_opened: true,
      // 0.9.0-dev.103: the tags put on a document most recently first, of
      // those the caller can see (GET /tags?sort=recent).
      recent_tags: true,
      // 0.9.0-dev.104: recovery codes and security questions stand in for a
      // lost second step; a code by text that can't go refuses the sign-in.
      recovery_codes: true,
      security_questions: true,
      // 0.9.0-dev.105: a paper's renewal under way — Renewing, its dates'
      // reminders held, and one question on the day the new one is expected.
      renewal_under_way: true,
      // 0.9.0-dev.106: the Documents table's Category column — GET
      // /documents?sort=category, by the category's name.
      category_sort: true,
      // 0.9.0 (AIR1): the AI reader set in Settings → Reading, unless the
      // operator keeps it out (FDV_AI_READER_SETTINGS=off); and the kinds
      // of reader this vault reads with — Ollama, Anthropic and an
      // OpenAI-compatible server since AIR3, with who may be sent to a
      // cloud one (the sensitive switch) and the month's count.
      ...(config.aiReaderSettings === true
        ? {
            ai_reader_settings: true,
            ai_reader_kinds: [...AI_READER_KINDS_OFFERED],
            ai_reader_send_sensitive: true,
          }
        : {}),
    },
    limits: {
      max_upload_bytes: config.maxUploadBytes,
      max_members: null,
      max_storage_bytes: null,
      // 5.18 review: a client offers only ends the vault will take.
      share_max_days: config.shareMaxDays ?? 90,
      // 5.34 (A28): a guest's sign-in ends within this many days.
      guest_max_days: GUEST_MAX_DAYS,
      // 0.9.0 (H5): how long the nightly backups are kept, when the API
      // was told (FDV_BACKUP_RETAIN_DAYS); null, "until they age out".
      backup_retain_days: config.backupRetainDays ?? null,
      // 0.9.0 (APP1): the ceilings an owner may set an app's day up to.
      app_daily_files_max: config.appDailyFiles ?? APP_CEILING_DAILY_FILES,
      app_daily_bytes_max: config.appDailyBytes ?? APP_CEILING_DAILY_BYTES,
    },
    deprecations: DEPRECATIONS,
    branding: { display_name: config.displayName },
    ...(config.instanceId ? { instance_id: config.instanceId } : {}),
    // 0.9.0 (APP1): whether an app on the internet can reach this vault.
    apps_public: config.appsPublic === true,
  };
}
