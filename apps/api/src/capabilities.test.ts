import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createPool } from '@fdv/db';
import { testAdminUrl } from '@fdv/db/testing';
import { meetsMinimum, parseVersion, type Capabilities } from '@fdv/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildCapabilities, MIN_CLIENT_VERSION } from './capabilities.js';
import { PHONE_APPS } from './phone-apps.js';
import { createHarness, type Harness } from './test-harness.js';
import { serverVersion } from './version.js';

const config = {
  serverVersion: '0.4.4',
  edition: 'self_hosted' as const,
  displayName: 'Our family vault',
  maxUploadBytes: 100 * 1024 * 1024,
  setupRequired: true,
  pushEnabled: false,
  instanceId: null,
};

describe('buildCapabilities', () => {
  it('reports the contract identifiers and configuration verbatim', () => {
    const caps = buildCapabilities(config);
    expect(caps.product).toBe('family-document-vault');
    expect(caps.api_version).toBe(1);
    expect(caps.server_version).toBe('0.4.4');
    expect(caps.edition).toBe('self_hosted');
    expect(caps.branding.display_name).toBe('Our family vault');
    expect(caps.limits.max_upload_bytes).toBe(104857600);
  });

  it('advertises what has shipped, and only that', () => {
    // A feature flips to true in the iteration that ships it: never before,
    // so a client is not told about something the server cannot do, and
    // not long after, so a client that hides what is not offered does not
    // hide something that is. Until 0.4.4, push and share links said false
    // although both had shipped (2.3 and 3.3).
    const caps = buildCapabilities(config);
    expect(caps.features).toEqual({
      passkeys: true,
      private_mode: false,
      email_ingest: false,
      push: false,
      share_links: true,
      bulk_import: false,
      multi_household: false,
      // 0.4.8: uploads are reserve-then-commit on their key (4.3).
      idempotent_capture: true,
      // 0.4.9: the card's details travel with the capture (4.3b).
      capture_metadata: true,
      // 0.4.10: who issued a document, first-class (4.3c).
      issued_by: true,
      // 0.4.12: the vault draws each version's pages (4.7).
      page_previews: true,
      // 0.4.13: a phone may keep the Essentials (4.9).
      offline_essentials: true,
      // 0.4.14: the phone app's notifications through UnifiedPush — as push is (4.13).
      unified_push: false,
      // 0.5.11: kinds of document of the household's own, and the editor (5.11, 5.12).
      custom_types: true,
      // 0.5.12: collections of documents (5.14).
      collections: true,
      // 0.5.15: reminders from any date, on the server (5.16a); switched on
      // with the web's editor for them (5.16b, 0.5.16).
      reminder_dates: true,
      // 0.5.19: people's photos (5.17c).
      member_photos: true,
      // 5.18: a link until a date and time, to view or to download, so many opens.
      share_options: true,
      // 5.19: a collection shared outside, as ticked, checked on every request.
      collection_shares: true,
      // 5.20: a password and one browser only; one counter of ten.
      share_second_factor: true,
      // 5.20: an emailed code, only with the operator's mail server (A21).
      share_email_code: false,
      // 0.9.0: a link emailed to its recipient, only with the operator's mail server.
      share_link_email: false,
      // 5.24: an owner removes a document in the Trash for good.
      remove_for_good: true,
      // 5.25: a person's details changed; the owner's view of a sign-in (A54).
      member_edit: true,
      // 5.21 and 5.23: asking somebody outside to send documents, and
      // looking at what they sent before it is filed.
      upload_requests: true,
      // 5.26: people's identity details, sealed, and who sees them (A34).
      member_identity: true,
      // 5.28: an owner locks and unlocks a sign-in; a restore pauses the rest.
      member_admin: true,
      // 5.30: an owner signs somebody out everywhere; a role change says what it did.
      sign_out_everywhere: true,
      // 5.33: an owner limits what a viewer can see; an invitation carries it.
      access_restrictions: true,
      // 5.34: someone outside the family, with a sign-in that ends (D4, A28).
      guests: true,
      // 5.37: what a document's pages propose, each with a confidence (A44).
      detail_suggestions: true,
      // R2: GET /documents sorted by a column, filtered and paged.
      document_table: true,
      batches: true,
      batch_proposals: true,
      batch_review: true,
      batch_learning: true,
      batch_versions: true,
      // S3: the scanner folder, only while the worker has it ready.
      watch_folder: false,
      // S2: an item's folder, and what its names suggest.
      folder_suggestions: true,
      device_uploads: true,
      // T1 (0.9.0): detail tags and the label filter; rename, merge and delete.
      tag_details: true,
      tag_management: true,
      // R0: the Reading check, an owner's.
      reading_check: true,
      // R2: the vault's reading model — only while the worker has its weights (the R2 review).
      reading_model: false,
      // R4: the local AI — only while a worker has one set up and said so lately.
      local_ai: false,
      // C1 (0.9.0): a collection from a checklist.
      collection_checklist: true,
      // 0.9.0: collection managers.
      collection_managers: true,
      // N1 (0.9.0): notes kept on their own.
      notes: true,
      // TZ (0.9.0): the family's time zone.
      household_timezone: true,
      // 0.9.0: a document kept, but no longer needed.
      no_longer_needed: true,
      version_details: true,
      document_filters: true,
      tag_filters: true,
      notes_apart: true,
      // SMS1 (0.9.0): texts through the household's own SMS Gate, once set up.
      sms_texts: true,
      share_reveal: true,
      // SMS2 (0.9.0): reminders, alerts and a link opened, by text, as each person asks.
      sms_notifications: true,
      // 0.9.0: the household as a document's owner, and each kind's belongs_to.
      household_owner: true,
      // SMS3 (0.9.0): codes by text, only ever in addition.
      sms_codes: true,
      // 0.9.0 (AIR2): Sensitive, per kind and per document.
      sensitive_documents: true,
      // 0.9.0 (H2): neutral wording, the household's and each person's.
      neutral_wording: true,
      // 0.9.0 (H1a): what Sensitive protects.
      sensitive_protects: true,
      // 0.9.0 (C1): My cabinet.
      cabinets: true,
      // 0.9.0 (C2): dividers and pins.
      cabinet_dividers: true,
      cabinet_pins: true,
      // 0.9.0-dev.90: cabinet levels.
      cabinet_levels: true,
      // 0.9.0-dev.91: Who issued it as a level.
      cabinet_issuer: true,
      // 0.9.0-dev.92: several values in each filter.
      multi_filters: true,
      // 0.9.0 (H1b): caregivers, and turning 18.
      caregivers: true,
      // 0.9.0-dev.45: an Idempotency-Key on POST /documents.
      idempotent_create: true,
      // 0.9.0 (H3): Health's kinds and a yearly review.
      health_kinds: true,
      // 0.9.0 (H4): emergency information, a wallet card, a clinician's link.
      emergency_info: true,
      // 0.9.0 (DL): several documents as one ZIP.
      zip_download: true,
      // 0.9.0 (LK): links and requests changed, requests shown again.
      link_changes: true,
      upload_request_email: false,
      // 0.9.0-dev.69: links and requests texted; a PIN for a request.
      link_texts: true,
      upload_request_pin: true,
      // 0.9.0 (C3): where the original is, as a place in a cabinet.
      original_place: true,
      // 0.9.0 (H5): health records kept as they are; who opened a link, when.
      record_formats: true,
      share_opens: true,
      // 0.9.0 (C4): the folder a paper came from, and a cabinet drawn from them.
      source_folders: true,
      // 0.9.0 (RQ): ended links and requests removed after a while.
      ended_sharing: true,
      // 0.9.0 (DA): one document's activity.
      document_activity: true,
      // 0.9.0 (APP1): connected apps; (APP6) with API keys.
      connected_app_keys: true,
      // 0.9.0-dev.72: short-lived access tokens.
      connected_app_tokens: true,
      connected_app_links: true,
      connected_app_reads: true,
      connected_apps: true,
      // 0.9.0-dev.76: an off-site copy of the nightly backups.
      backup_offsite: true,
      // 0.9.0-dev.78: Settings → System health.
      security_health: true,
      // 0.9.0-dev.82: the activity log as CSV.
      activity_export: true,
      // 0.9.0-dev.86: Lock.
      session_lock: true,
      // 0.9.0-dev.87: and by itself after a while away.
      auto_lock: true,
      // Notes that ask, and their switches (said from 0.9.0-dev.88).
      notes_confirm: true,
      // Password rules an owner sets.
      password_rules: true,
      // The documents somebody opened most recently (0.9.0-dev.102).
      recently_opened: true,
      // The tags used most recently (0.9.0-dev.103).
      recent_tags: true,
      // Recovery codes and security questions (0.9.0-dev.104).
      recovery_codes: true,
      security_questions: true,
      // A paper's renewal under way (0.9.0-dev.105).
      renewal_under_way: true,
      // The table sorted by category (0.9.0-dev.106).
      category_sort: true,
    });
    // Never on the hosted edition, whose operator keeps the backups.
    expect(buildCapabilities({ ...config, edition: 'hosted' }).features).not.toHaveProperty(
      'backup_offsite',
    );
    expect(buildCapabilities({ ...config, watchFolder: true }).features.watch_folder).toBe(true);
    expect(buildCapabilities({ ...config, readingModel: true }).features.reading_model).toBe(true);
    expect(buildCapabilities({ ...config, localAi: true }).features.local_ai).toBe(true);
    // AIR1 (0.9.0): the AI reader set in Settings, and the kinds it reads
    // with — only while the operator has not kept it out.
    const air1 = buildCapabilities({ ...config, aiReaderSettings: true }).features;
    expect(air1.ai_reader_settings).toBe(true);
    // AIR3: all three kinds, and who may be sent to a cloud one.
    expect(air1.ai_reader_kinds).toEqual(['ollama', 'anthropic', 'openai_compatible']);
    expect(air1.ai_reader_send_sensitive).toBe(true);
    expect(caps.features).not.toHaveProperty('ai_reader_send_sensitive');
    expect(caps.features).not.toHaveProperty('ai_reader_settings');
    // S4: email in, reserved as email_ingest since 1.0, only while the worker
    // has a mailbox set up and checked it lately.
    expect(buildCapabilities({ ...config, mailIn: true }).features.email_ingest).toBe(true);
    // The old share routes answer only links made before 0.5.14, and go
    // four minor releases on (5.16, A25). A reset's and an invitation's
    // token in a path go with them: the body forms took over in 5.17.
    expect(caps.deprecations).toEqual([
      { field: 'GET /api/v1/shared/{token}', removed_in: '0.9.0' },
      { field: 'POST /api/v1/shared/{token}/open', removed_in: '0.9.0' },
      { field: 'GET /api/v1/shared/{token}/content', removed_in: '0.9.0' },
      { field: 'GET /api/v1/password-resets/{token}', removed_in: '0.9.0' },
      { field: 'POST /api/v1/password-resets/{token}', removed_in: '0.9.0' },
      { field: 'GET /api/v1/invitations/{token}', removed_in: '0.9.0' },
      { field: 'POST /api/v1/invitations/{token}/accept', removed_in: '0.9.0' },
      // A cabinet's three ways to arrange it, now levels (0.9.0-dev.90).
      { field: 'CabinetLayout.arranged_by', removed_in: '0.13.0' },
      { field: 'POST /api/v1/cabinet/preview arrange_by', removed_in: '0.13.0' },
    ]);
  });

  it("a link is emailed only with the operator's mail server (0.9.0, A21)", () => {
    expect(buildCapabilities(config).features.share_link_email).toBe(false);
    expect(buildCapabilities({ ...config, operatorMail: false }).features.share_link_email).toBe(
      false,
    );
    expect(buildCapabilities({ ...config, operatorMail: true }).features.share_link_email).toBe(
      true,
    );
  });

  it("an emailed code is offered only with the operator's mail server (5.20, A21)", () => {
    expect(buildCapabilities(config).features.share_email_code).toBe(false);
    expect(buildCapabilities({ ...config, operatorMail: false }).features.share_email_code).toBe(
      false,
    );
    expect(buildCapabilities({ ...config, operatorMail: true }).features.share_email_code).toBe(
      true,
    );
  });

  it('push is reported only when the vault has Web Push keys', () => {
    expect(buildCapabilities({ ...config, pushEnabled: false }).features.push).toBe(false);
    expect(buildCapabilities({ ...config, pushEnabled: true }).features.push).toBe(true);
  });

  it('names the installation when it knows it, and says nothing otherwise', () => {
    const id = randomUUID();
    expect(buildCapabilities({ ...config, instanceId: id }).instance_id).toBe(id);
    expect('instance_id' in buildCapabilities(config)).toBe(false);
  });

  it('self-hosted limits are unlimited', () => {
    const caps = buildCapabilities(config);
    expect(caps.limits.max_members).toBeNull();
    expect(caps.limits.max_storage_bytes).toBeNull();
  });

  it('says the longest a share link may last, so a client offers only what the vault takes (5.18 review)', () => {
    expect(buildCapabilities(config).limits.share_max_days).toBe(90);
    expect(buildCapabilities({ ...config, shareMaxDays: 3 }).limits.share_max_days).toBe(3);
  });

  it('says how long backups are kept only when it was told (0.9.0, H5)', () => {
    expect(buildCapabilities(config).limits.backup_retain_days).toBeNull();
    expect(buildCapabilities({ ...config, backupRetainDays: 30 }).limits.backup_retain_days).toBe(
      30,
    );
  });

  it('says whether apps can reach it from the internet, and the ceilings of their day (0.9.0, APP1)', () => {
    const caps = buildCapabilities(config);
    expect(caps.apps_public).toBe(false);
    expect(caps.limits.app_daily_files_max).toBe(1000);
    expect(caps.limits.app_daily_bytes_max).toBe(5 * 1024 ** 3);
    const set = buildCapabilities({
      ...config,
      appsPublic: true,
      appDailyFiles: 50,
      appDailyBytes: 10 * 1024 ** 2,
    });
    expect(set.apps_public).toBe(true);
    expect(set.limits.app_daily_files_max).toBe(50);
    expect(set.limits.app_daily_bytes_max).toBe(10 * 1024 ** 2);
  });

  it('the minimum client version is the oldest phone app the vault works with (phone-apps.json)', () => {
    expect(() => parseVersion(MIN_CLIENT_VERSION)).not.toThrow();
    expect(buildCapabilities(config).min_client_version).toBe(MIN_CLIENT_VERSION);
    expect(PHONE_APPS.map((a) => a.app)).toContain(MIN_CLIENT_VERSION);
  });
});

describe('the version a server reports', () => {
  it('is the release in the root package.json, and a real one', async () => {
    const root = JSON.parse(
      await readFile(new URL('../../../package.json', import.meta.url), 'utf8'),
    ) as { version: string };
    const v = await serverVersion();
    expect(v).toBe(root.version);
    expect(() => parseVersion(v)).not.toThrow();
    // Never again the 0.0.1 every server said until 0.4.4.
    expect(meetsMinimum(v, '0.4.4')).toBe(true);
  });
});

describe.skipIf(!testAdminUrl())('the capability document, served', () => {
  let a: Harness;
  let b: Harness;
  let c: Harness;
  const caps = async (h: Harness) =>
    (await h.app.inject({ url: '/api/v1/capabilities' })).json<Capabilities>();

  beforeAll(async () => {
    a = await createHarness();
    b = await createHarness();
    c = await createHarness();
  }, 90_000);
  // Three databases to drop, while the rest of the suite runs: more than
  // the default 10 s under load, which failed CI-like runs now and then.
  afterAll(async () => {
    await a.close();
    await b.close();
    await c.close();
  }, 60_000);

  it('carries the installation id: the same every time, different for another vault', async () => {
    const first = await caps(a);
    const again = await caps(a);
    expect(first.instance_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(again.instance_id).toBe(first.instance_id);
    expect((await caps(b)).instance_id).not.toBe(first.instance_id);
  });

  it('share links are on; push follows the Web Push keys', async () => {
    const got = await caps(a);
    expect(got.features.share_links).toBe(true);
    expect(typeof got.features.push).toBe('boolean');
  });

  it('a vault whose id cannot be read still answers, and asks again next time', async () => {
    // As a database loaded from a dump without its grants would be.
    const admin = createPool(c.adminUrl, 1);
    try {
      await admin.query('revoke select on instance from fdv_app');
      const res = await c.app.inject({ url: '/api/v1/capabilities' });
      expect(res.statusCode).toBe(200);
      expect('instance_id' in res.json<Capabilities>()).toBe(false);

      await admin.query('grant select on instance to fdv_app');
      expect((await caps(c)).instance_id).toMatch(/^[0-9a-f-]{36}$/);
    } finally {
      await admin.end();
    }
  });

  it('the application role can read the installation id but never change it', async () => {
    const changed = await a.db
      .updateTable('instance')
      .set({ instance_id: randomUUID() })
      .execute()
      .then(
        () => 'changed',
        (err: Error) => err.message,
      );
    expect(changed).toMatch(/permission denied/);
  });
});
