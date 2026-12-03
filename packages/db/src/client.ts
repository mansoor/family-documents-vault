import {
  Kysely,
  PostgresDialect,
  sql,
  type ColumnType,
  type Generated,
  type GeneratedAlways,
} from 'kysely';
import type { SmsKind } from '@fdv/shared';
import pg from 'pg';

/**
 * The database schema as seen by Kysely. Tables are added by the iteration
 * that creates them, so this interface always matches the latest migration.
 */

// Kysely does not unwrap a ColumnType nested inside Generated<>, so the
// generated variants are spelled out.
type Timestamp = ColumnType<Date, Date | string, Date | string>;
type GeneratedTimestamp = ColumnType<Date, Date | string | undefined, Date | string>;
type GeneratedJson = ColumnType<unknown, string | undefined, string>;

export type Role = 'owner' | 'adult' | 'teen' | 'viewer';
/** Of the family, or a guest from outside it (0056, 5.34): fixed once the person is made. */
export type MemberKind = 'family' | 'guest';
export type Visibility = 'household' | 'adults' | 'private';
/** Whom a kind's documents usually belong to (0087). */
export type BelongsTo = 'person' | 'household';
export type DatePrecision = 'day' | 'month' | 'year';
/** Who a collection of documents is for (0036). */
export type CollectionAudience = 'everyone' | 'teens' | 'adults' | 'only_me';
/** Where a version's page previews are (0027). */
export type PreviewState = 'none' | 'queued' | 'ready' | 'unsupported' | 'failed';
/** Who reads other people's shared identity details (0050, A34). */
export type IdentityAudience = 'owners_and_self' | 'adults' | 'family';
/** The two parts of a person's identity details (0050). */
export type IdentityPart = 'shared' | 'only_me';
/** Where a person's photo is (0040): on its way, made, or refused. */
export type MemberPhotoState = 'processing' | 'ready' | 'failed';
/** What an attribute holds (0031). */
export type AttributeKind =
  'text' | 'long_text' | 'date' | 'year' | 'number' | 'money' | 'choice' | 'yes_no';
type DateOnly = ColumnType<string, string | null, string | null>;

export interface Schema {
  schema_migration: { version: number; name: string; applied_at: Timestamp };

  household: {
    id: Generated<string>;
    name: string;
    active_vault_id: string | null;
    protection_mode: Generated<'standard' | 'private'>;
    /**
     * When the vault's job first asked everybody already 18 or over about
     * their medical papers (0098, H1b): the one-off catch-up; null until it has.
     */
    grown_ups_asked_at: ColumnType<
      Date | null,
      Date | string | null | undefined,
      Date | string | null
    >;
    plan: Generated<string>;
    plan_state: Generated<'active' | 'read_only' | 'export_only'>;
    plan_state_since: Timestamp | null;
    settings: GeneratedJson;
    /**
     * The household's own time zone, an IANA name, when an owner chose one
     * (0009; 0080, TZ): null leaves it to the server's default
     * (FDV_TIMEZONE, else UTC). Read it through `householdZone`, never alone.
     */
    timezone: string | null;
    created_at: GeneratedTimestamp;
    deleted_at: Timestamp | null;
    /**
     * Who reads other people's shared identity details (0050, A34): the
     * owners and each person, all adults too, or the teens as well. Set
     * narrower at once; wider only once its notice has run out
     * (`notice_request`), which the database holds to.
     */
    identity_audience: Generated<IdentityAudience>;
    /**
     * "Only me documents can be shared outside the family" (0061, 5.41): on
     * unless an owner turned it off; off, no link serves one.
     */
    only_me_shareable: Generated<boolean>;
    /** The vault's reading model on or off for the household (0079, 0.9.0 R2): an owner's. */
    reading_model: Generated<boolean>;
    /**
     * The local AI reader on or off for the household (0081, 0.9.0 R4): off
     * unless an owner turned it on; an owner's alone.
     */
    local_ai: Generated<boolean>;
    /**
     * "Also send sensitive papers" to a cloud AI reader (0092, AIR3): an
     * owner's, off unless one turns it on. Never reaches an Only me paper.
     */
    ai_send_sensitive: Generated<boolean>;
    /**
     * Which reader it was turned on for (0092, the AIR3 review, S3):
     * `aiReaderIdentity`. Another reader, and the switch counts as off.
     */
    ai_send_sensitive_for: ColumnType<string | null, string | null | undefined, string | null>;
    /**
     * Neutral wording in notifications and email (0093, 0.9.0 H2): an
     * owner's. Sensitive documents only unless an owner chose otherwise;
     * also Off, Health documents only, All documents.
     */
    neutral_wording: Generated<'off' | 'health' | 'sensitive' | 'all'>;
    /**
     * After how many minutes with nobody using it a browser's session locks
     * by itself (0128): 5, 10, 15, 30 or 60, or null for Off; 15 unless an
     * owner chose otherwise. An owner's alone (household_auto_lock_rule).
     */
    auto_lock_minutes: ColumnType<number | null, number | null | undefined, number | null>;
    /**
     * How long a link outside the family and a request to send documents
     * are kept once they have ended for good (0106, RQ): 30, 90 or 365
     * days, or null for never. 90 unless an owner chose otherwise.
     */
    ended_sharing_days: ColumnType<number | null, number | null | undefined, number | null>;
    /**
     * When the keeping began (0106): the upgrade, a restore of a backup from
     * before it, or the household's making. A link or request is removed
     * only once its time has passed since both its end and this.
     */
    ended_sharing_from: GeneratedTimestamp;
    /**
     * Whether every adult must have two-step sign-in (0120, 0.9.0): on for
     * households made since, off for those before. Owners always must. An
     * owner's to change.
     */
    require_two_step_adults: Generated<boolean>;
    /**
     * Whether security questions may stand in for a lost second step (0134,
     * 0.9.0-dev.104): on unless an owner turns it off. An owner's to change.
     */
    security_questions: Generated<boolean>;
    /**
     * The household's password rules (0130), asked whenever a sign-in
     * password is set: at least so many characters (10 to 64, 10 unless an
     * owner chose more); common and easily guessed passwords refused (on
     * unless an owner turned it off); an uppercase letter, a lowercase
     * letter, a number, a symbol (each off unless an owner turned it on). An
     * owner's alone (household_password_rules_rule).
     */
    password_min_length: Generated<number>;
    password_refuse_common: Generated<boolean>;
    password_needs_upper: Generated<boolean>;
    password_needs_lower: Generated<boolean>;
    password_needs_number: Generated<boolean>;
    password_needs_symbol: Generated<boolean>;
  };

  member: {
    id: Generated<string>;
    household_id: string;
    display_name: string;
    date_of_birth: DateOnly | null;
    relationship: string | null;
    is_deceased: Generated<boolean>;
    colour: Generated<number>;
    created_at: GeneratedTimestamp;
    /** The account whose sign-in was taken away, so it can be given back (0019). */
    former_account_id: Generated<string | null>;
    /**
     * That sign-in's lock, or a restore's pause, as it was when the sign-in
     * was taken away (0059, the Phase 5 exit's review): given back with it,
     * so neither is lifted by taking a sign-in away and giving it back.
     */
    former_suspended_at: Timestamp | null;
    former_suspended_by: string | null;
    former_suspended_until: Timestamp | null;
    former_suspend_reason: 'locked' | 'restored' | null;
    former_suspend_note: string | null;
    /**
     * Moved on by one with every change to the name, date of birth,
     * relationship or passing (0046): the database's to keep, never set.
     */
    version: Generated<number>;
    /** When those last changed, and by whom: null until they do (0046). */
    updated_at: ColumnType<Date | null, Date | string | null | undefined, Date | string | null>;
    updated_by: Generated<string | null>;
    /**
     * Of the family, or a guest from outside it (0056, 5.34): never changed
     * once made. A guest owns no document, has no member key and no identity
     * details, and is always restricted.
     */
    kind: Generated<MemberKind>;
  };

  /**
   * A person's identity details (0050): a shared part and an Only me part,
   * each sealed under a fresh data key bound to its household, person and
   * part, the key wrapped under the identity key (shared) or the person's
   * member key (Only me). `filled` names fields, never values. The version,
   * when and by whom are the database's to keep. Only me rows are the
   * person's alone, whoever else asks.
   */
  member_identity: {
    household_id: string;
    member_id: string;
    part: IdentityPart;
    sealed: Buffer;
    dek_wrapped: Buffer;
    wrapped_by_scope: string;
    filled: ColumnType<string[], string[] | undefined, string[]>;
    version: Generated<number>;
    updated_at: GeneratedTimestamp;
    updated_by: Generated<string | null>;
  };

  /**
   * A person's emergency information (0102, 0.9.0, H4): one sealed record
   * a person, under the household's identity key, bound to its household
   * and person. Who reads it is its own `audience` and `chosen` (the
   * person and the owners always; a live caregiver too); the person and
   * the owners write it. The version, when and by whom are the database's.
   */
  member_emergency: {
    household_id: string;
    member_id: string;
    sealed: Buffer;
    dek_wrapped: Buffer;
    wrapped_by_scope: string;
    audience: ColumnType<
      'owners_and_self' | 'adults' | 'family',
      'owners_and_self' | 'adults' | 'family' | undefined,
      'owners_and_self' | 'adults' | 'family'
    >;
    chosen: ColumnType<string[], string[] | undefined, string[]>;
    version: Generated<number>;
    updated_at: GeneratedTimestamp;
    updated_by: Generated<string | null>;
  };

  /**
   * Something done only after the people it touches were told (0050): today
   * a wider identity audience, whose `subject` is the audience it widens to.
   * Asked now, ending once: completed once `notice_until` has passed, or
   * withdrawn. Never removed.
   */
  notice_request: {
    id: Generated<string>;
    household_id: string;
    kind: 'identity_audience';
    subject: string;
    requested_by: string | null;
    requested_at: GeneratedTimestamp;
    notice_until: Timestamp;
    completed_at: Timestamp | null;
    withdrawn_at: Timestamp | null;
  };

  /**
   * A person's photo (0040): one ready 512-pixel square per person, sealed
   * under the household key, and at most one on its way or refused. The
   * upload's columns are set only while it is on its way.
   */
  member_photo: {
    id: Generated<string>;
    household_id: string;
    member_id: string;
    state: ColumnType<MemberPhotoState, MemberPhotoState | undefined, MemberPhotoState>;
    /** The part chosen, as fractions of the upright picture; null for the middle. */
    crop: ColumnType<unknown, string | null | undefined, string | null>;
    sealed: Buffer | null;
    source_key: string | null;
    source_vault_id: string | null;
    source_key_wrapped: Buffer | null;
    created_by: string | null;
    created_at: GeneratedTimestamp;
    ready_at: Timestamp | null;
  };

  account: {
    id: Generated<string>;
    email: string;
    password_hash: string | null;
    totp_secret: Buffer | null;
    totp_confirmed_at: Timestamp | null;
    created_at: GeneratedTimestamp;
    disabled_at: Timestamp | null;
    /**
     * When a link an owner was handed for this sign-in was last spent (0052):
     * every password change and reset after it takes away each passkey and
     * two-step sign-in added since.
     */
    handover_spent_at: Timestamp | null;
    /**
     * When the password was last changed with change(), not a reset (0052):
     * two-step sign-in turned on after it is kept by a reset.
     */
    password_changed_at: Timestamp | null;
    /**
     * Whether a code by text is asked for at sign-in and when they confirm
     * it's them (0088, SMS3): only ever beside a password, and never an
     * owner's only second factor. Theirs alone to change.
     */
    sign_in_text: Generated<boolean>;
    /** Whether a reset of their password also asks for a code by text (0088, SMS3). */
    reset_text: Generated<boolean>;
    /**
     * The time step of the last code from an authenticator app taken (0122):
     * one at or before it is refused. Null until one is, and again whenever
     * a new authenticator is set up.
     */
    totp_last_step: number | null;
    /**
     * When a recovery code or the security questions last stood in for the
     * second step (0134, 0.9.0-dev.104): every second step was taken away,
     * and the person's sessions may only set one up again, and make new
     * recovery codes, until they do. Null otherwise. The vault's to write.
     */
    recovered_at: Timestamp | null;
    /** The session a sign-in's recovery opened: the one that may finish setting up (0134). */
    recovered_session: string | null;
  };

  /**
   * Failed sign-ins (0122): per account, per known device, per address
   * with no account, per session; and an account's notices. By an HMAC,
   * never an address or an id itself. Not tenant data: no row-level
   * security.
   */
  sign_in_failure: {
    subject: Buffer;
    failures: Generated<number>;
    window_started_at: GeneratedTimestamp;
    inflight: Generated<number>;
    inflight_at: Timestamp | null;
    second_step: Generated<boolean>;
    last_failed_at: GeneratedTimestamp;
    throttled_until: Timestamp | null;
    audited: Generated<number>;
    audited_since: GeneratedTimestamp;
    incident_told: Generated<boolean>;
    owners_told: Generated<boolean>;
  };

  account_household: {
    account_id: string;
    household_id: string;
    member_id: string;
    role: Role;
    joined_at: GeneratedTimestamp;
    /**
     * Their sign-in locked by an owner, or paused after a restore (0051):
     * since when, by whom (null for the vault itself), until when (a lock
     * alone; null until an owner unlocks it), why, and the owner's note. In
     * effect while `suspension_in_effect(suspended_at, suspended_until)`:
     * a lock past its end is over, whoever reads it.
     */
    suspended_at: Timestamp | null;
    suspended_by: string | null;
    suspended_until: Timestamp | null;
    suspend_reason: 'locked' | 'restored' | null;
    suspend_note: string | null;
    /**
     * A guest's sign-in ends then (0056, 5.34, A28): within a year, renewed
     * by an owner. Null for everybody of the family, always set for a guest.
     */
    access_expires_at: ColumnType<
      Date | null,
      Date | string | null | undefined,
      Date | string | null
    >;
    /**
     * Their own time for the vault to lock itself in a browser (0128),
     * shorter than the household's; null, as the household says. Theirs
     * alone to change (account_household_auto_lock_rule).
     */
    auto_lock_minutes: ColumnType<number | null, number | null | undefined, number | null>;
  };

  credential: {
    id: Generated<string>;
    account_id: string;
    kind: 'passkey' | 'totp' | 'recovery_share';
    public_key: Buffer | null;
    credential_id: Buffer | null;
    sign_count: number | null;
    label: string | null;
    created_at: GeneratedTimestamp;
    last_used_at: Timestamp | null;
    transports: Generated<string[]>;
    backed_up: boolean | null;
    aaguid: string | null;
    /**
     * A passkey that has asked for a PIN, a fingerprint or a face (0120,
     * 0.9.0): every one made since, and one made before once it has been
     * used with one. Only such a passkey is a factor of two-step sign-in.
     */
    user_verified: Generated<boolean>;
  };

  password_reset: {
    id: Generated<string>;
    account_id: string;
    token_hash: Buffer;
    /** `owner` since 0052: an owner started it (5.29). */
    issued_by: 'self' | 'operator' | 'owner';
    created_at: GeneratedTimestamp;
    expires_at: Timestamp;
    used_at: Timestamp | null;
    ip: string | null;
    /** An owner's: the household whose owner made it (0052). */
    household_id: string | null;
    /** An owner's: who made it; null once their account is gone (0052). */
    issued_by_account: string | null;
    /**
     * An owner said the person lost their phone (0134, 0.9.0-dev.104): the
     * link asks for no code by text. Never the person's own link.
     */
    skip_text: Generated<boolean>;
    /** An owner's, made to be handed over rather than mailed (0052, path 2). */
    handover: Generated<boolean>;
    /** When the person saw that an owner made one for them (0052). */
    told_at: Timestamp | null;
  };

  webauthn_challenge: {
    id: Generated<string>;
    challenge: Buffer;
    purpose: 'register' | 'authenticate';
    account_id: string | null;
    created_at: GeneratedTimestamp;
    expires_at: Timestamp;
    used_at: Timestamp | null;
  };

  session: {
    id: Generated<string>;
    account_id: string;
    household_id: string;
    refresh_hash: Buffer;
    prev_refresh_hash: Buffer | null;
    user_agent: string | null;
    ip: string | null;
    created_at: GeneratedTimestamp;
    last_used_at: GeneratedTimestamp;
    expires_at: Timestamp;
    revoked_at: Timestamp | null;
    revoked_reason: string | null;
    verified_at: Timestamp | null;
    /**
     * When it last saw a passkey or a code from an authenticator app (0046):
     * the owner's powers over other people's sign-ins ask this, never the
     * password (A54).
     */
    factor_verified_at: Timestamp | null;
    /**
     * When the session was locked (0126): it answers `423 session_locked`
     * but on the few routes that unlock it, until a credential is given.
     */
    locked_at: Timestamp | null;
    /**
     * A browser's session (0128): signed in by the vault's own page, its
     * refresh token in a cookie, with no app installation. Only such a
     * session locks by itself after a while away.
     */
    in_browser: Generated<boolean>;
    /** When it was last used (0128): not counting what a browser asked by itself. */
    last_active_at: GeneratedTimestamp;
    /** The app installation that signed in (X-FDV-Installation); null for a browser. */
    installation_id: string | null;
    /** When the refresh token was last replaced. */
    rotated_at: Timestamp | null;
    /** When the one replay allowed since the last rotation was spent. */
    grace_used_at: Timestamp | null;
    /** 180 days from the sign-in: no refresh goes past it. */
    absolute_expires_at: GeneratedTimestamp;
    /** Tokens a grace replay touched: presented again, they end the session. */
    grace_hashes: ColumnType<Buffer[], Buffer[] | undefined, Buffer[]>;
    /** Essentials this phone may keep (0028): when granted, until when, and Only me too. */
    offline_granted_at: Timestamp | null;
    offline_expires_at: Timestamp | null;
    offline_include_private: Generated<boolean>;
  };

  household_profile: {
    household_id: string;
    owns_home: boolean | null;
    rents_home: boolean | null;
    vehicle_count: number | null;
    has_pets: boolean | null;
    has_business: boolean | null;
    country: string | null;
    answered_at: Timestamp | null;
    extra: GeneratedJson;
  };

  invitation: {
    id: Generated<string>;
    household_id: string;
    member_id: string;
    email: string;
    role: Role;
    token_hash: Buffer;
    code_hash: string;
    invited_by: string;
    attempts: Generated<number>;
    created_at: GeneratedTimestamp;
    expires_at: Timestamp;
    accepted_at: Timestamp | null;
    accepted_by: string | null;
    revoked_at: Timestamp | null;
    revoked_by: string | null;
    /**
     * A viewer's limits, applied as the invitation is accepted (0055, 5.33):
     * written as JSON text, read back as the object. Null for none.
     */
    restriction: ColumnType<unknown, string | null | undefined, string | null>;
    /** A guest's invitation (0056, 5.34): always a viewer's, limited, with an end. */
    kind: Generated<MemberKind>;
    /** When the guest's sign-in will end, once accepted; null for the family's. */
    access_expires_at: ColumnType<
      Date | null,
      Date | string | null | undefined,
      Date | string | null
    >;
  };

  private_notice: {
    household_id: string;
    document_id: string;
    member_id: string;
    shown_at: GeneratedTimestamp;
  };

  share_link: {
    id: Generated<string>;
    household_id: string;
    /** The one document it gives; null for a link to a collection (0042). */
    document_id: string | null;
    /** The collection it gives, as ticked (share_link_item); null for a document's (0042). */
    collection_id: ColumnType<string | null, string | null | undefined, never>;
    /**
     * A collection's link that also gives what is put in the collection
     * later, for the whole of its audience (0042, A19): 30 days at most.
     */
    follow_collection: ColumnType<boolean, boolean | undefined, never>;
    /** The collection's audience as a following link was made (0042): what follows must fit it. */
    follow_audience: ColumnType<
      'everyone' | 'teens' | 'adults' | null,
      'everyone' | 'teens' | 'adults' | null | undefined,
      never
    >;
    /** A collection's link ended with its collection: made Only me, or deleted (0042). */
    revoked_why: 'collection_only_me' | 'collection_deleted' | null;
    token_hash: Buffer;
    pin_hash: string | null;
    recipient_label: string | null;
    created_by: string;
    created_at: GeneratedTimestamp;
    expires_at: Timestamp;
    revoked_at: Timestamp | null;
    revoked_by: string | null;
    open_count: Generated<number>;
    last_opened_at: Timestamp | null;
    /** When its maker was last told it was opened (0086, SMS2): at most once an hour. */
    opened_texted_at: Timestamp | null;
    attempts: Generated<number>;
    /**
     * Which routes open it (0037): `legacy`, a link made before 5.16, on the
     * old /shared/{token} routes only; `v2`, every link since, on the new
     * ones only. A link keeps the flow it was made with.
     */
    flow: Generated<'legacy' | 'v2'>;
    /**
     * Paused, and why: a restore (0037), for an owner to turn back on; or,
     * since 0061, the household's rule against sharing Only me documents
     * outside the family, until an owner turns that back on.
     */
    paused_at: Timestamp | null;
    paused_reason: 'restored' | 'only_me_not_shared' | null;
    /**
     * What it gives (0041): `view`, the pages the vault drew for it and never
     * the file; `download`, the file. Every link made before 0041 downloads,
     * and a legacy one can be nothing else.
     */
    permission: Generated<'view' | 'download'>;
    /** How many Opens may work (0041), against `open_count`; null for no limit. v2 only. */
    max_opens: number | null;
    /** How many downloads (0041), each document once a session; null for no limit. v2 only. */
    max_downloads: number | null;
    downloads_used: Generated<number>;
    /**
     * What `pin_hash` is the hash of (0043): a PIN, a password the sharer
     * typed, or one the vault made up (`generated`: hashed and checked in its
     * canonical form, lowercase without dashes or spaces). Passwords are v2
     * only. Null with a hash is a PIN, as every link before 0043 had.
     */
    secret_kind: ColumnType<
      'pin' | 'password' | 'generated' | null,
      'pin' | 'password' | 'generated' | null | undefined,
      // Its maker may replace a PIN or a password since 0103.
      'pin' | 'password' | 'generated' | null
    >;
    /**
     * Where an emailed code goes (0043, v2 only): the address the sharer
     * typed, sent to through the operator's mail server alone. Cleared, and
     * only then, when the link has ended.
     */
    code_email: ColumnType<string | null, string | null | undefined, null>;
    /**
     * Where a texted code goes (0088, v2 only): the number the sharer typed,
     * as E.164, beside `code_email` and never with it. Shown only masked;
     * cleared, as the address is, when the link has ended.
     */
    code_phone: ColumnType<string | null, string | null | undefined, null>;
    /** The first browser to open it is the only one it opens in (0043, v2 only). */
    this_device_only: ColumnType<boolean, boolean | undefined, never>;
    /** That browser: SHA-256 of the link and its device cookie, set once (0043). */
    device_hash: ColumnType<Buffer | null, never, Buffer>;
    /**
     * What was handed over as it was made, sealed (0084): its secret, and
     * the PIN or the password the vault made up, under
     * deriveKey(master, 'share-link-copies') with the household and the
     * link bound in (MASTER_SEALED). Shown again to its maker alone, after
     * confirming it's them. Null for a link made before, and once taken
     * back. Set as it is made; since 0103 sealed again by its maker alone,
     * with a new PIN or password, into a copy that is there.
     */
    link_copy_sealed: ColumnType<Buffer | null, Buffer | null | undefined, Buffer | null>;
    /**
     * Whether its page shows the document's title (0096, 0.9.0, H1a): the
     * sharer's choice; null as each document is now — not a sensitive
     * one's (linkShowsTitle). Set as it is made; its maker may change it
     * since 0103.
     */
    show_title: ColumnType<boolean | null, boolean | null | undefined, boolean | null>;
    /** Moved on by each change its maker makes (0103): the ETag of PATCH /shares/{id}. */
    version: Generated<number>;
    /** Moved on as its PIN or password is replaced or taken away (0103): older sessions end. */
    secret_version: Generated<number>;
    /**
     * The person whose emergency information it gives (0102, 0.9.0, H4);
     * null for a document's or a collection's link. Set as it is made.
     */
    emergency_member_id: ColumnType<string | null, string | null | undefined, never>;
    /** The parts of their page the sharer ticked (0102): set with it, never after. */
    emergency_fields: ColumnType<string[] | null, string[] | null | undefined, never>;
  };

  /**
   * An emailed code (0043): its HMAC under the server's key (never the code),
   * 10 minutes, 5 tries, used once. The family never reads these; a link its
   * own, the vault every one.
   */
  share_code: {
    id: string;
    household_id: string;
    share_id: string;
    flow: Generated<'v2'>;
    code_hash: Buffer;
    sent_at: GeneratedTimestamp;
    expires_at: Timestamp;
    attempts: Generated<number>;
    used_at: Timestamp | null;
  };

  /**
   * A link emailed to its recipient (0094, 0.9.0): where it went, masked —
   * never the address, nor any message sent with it. Its sender's own, and
   * the vault's; written once. `share_id` null once the link is removed for
   * good: the row stays, to be counted.
   */
  share_link_email: {
    id: Generated<string>;
    household_id: string;
    share_id: string | null;
    flow: Generated<'v2'>;
    sent_by: string;
    to_masked: string;
    with_message: Generated<boolean>;
    sent_at: GeneratedTimestamp;
    /** By email, or (0117) by text through the household's text messages; or a text not sent. */
    way: Generated<'email' | 'sms' | 'sms_not_sent'>;
  };

  /**
   * A request's link emailed to its recipient by the vault (0103, LK), as a
   * share link's is: where, masked, never the address nor any message. Its
   * sender's own, and the vault's; written once.
   */
  upload_request_email: {
    id: Generated<string>;
    household_id: string;
    request_id: string | null;
    sent_by: string;
    to_masked: string;
    with_message: Generated<boolean>;
    sent_at: GeneratedTimestamp;
    /** By email, or (0117) by text through the household's text messages; or a text not sent. */
    way: Generated<'email' | 'sms' | 'sms_not_sent'>;
  };

  /**
   * What a collection's link was made with (0042): the documents its sharer
   * ticked, in the collection's order. Checked again on every request.
   */
  share_link_item: {
    share_id: string;
    household_id: string;
    collection_id: string;
    document_id: string;
    position: number;
    /**
     * Ticked as the link was made; followed, decided as it was put in the
     * collection later; left out, in it as the link was made and not
     * ticked, so that it never follows (0042, the 5.19 review).
     */
    kind: ColumnType<
      'ticked' | 'followed' | 'left_out',
      'ticked' | 'followed' | 'left_out' | undefined,
      never
    >;
  };

  /**
   * A view-only link's pages that the worker's last try could not draw, a
   * version at a time, and when (0042; 0041 kept one on the link): said to
   * both ends as failed, and asked for again an hour later. A document's
   * link and each document of a collection's link alike.
   */
  share_page_failure: {
    household_id: string;
    share_id: string;
    permission: Generated<'view'>;
    document_id: string;
    version_id: string;
    failed_at: GeneratedTimestamp;
  };

  /**
   * What one session has had of a document (0041): its download, or its
   * first look at a view-only link's pages. Counted, and written down, once.
   */
  share_session_use: {
    household_id: string;
    session_id: string;
    share_id: string;
    document_id: string;
    kind: 'viewed' | 'downloaded';
    used_at: GeneratedTimestamp;
  };

  /**
   * A view-only link's own pages (0041): drawn by the worker from the
   * version's previews with whom the link is for across each, and encrypted
   * under the version's file key at `storage_key`.
   */
  share_page: {
    household_id: string;
    share_id: string;
    permission: Generated<'view'>;
    document_id: string;
    version_id: string;
    n: number;
    storage_key: string;
    created_at: GeneratedTimestamp;
  };

  /**
   * A v2 link opened in one browser (0037): the cookie's SHA-256, never the
   * cookie. It lasts 30 minutes from its last use, and ends at the earlier
   * of 4 hours and its link's end (`expires_at`).
   */
  share_session: {
    id: Generated<string>;
    household_id: string;
    share_id: string;
    flow: Generated<'v2'>;
    cookie_hash: Buffer;
    device_hash: Buffer | null;
    /** What opened it: the link alone (null), its PIN or password, an emailed code, or both (0043). */
    verified_by: 'pin' | 'password' | 'code' | 'pin+code' | 'password+code' | null;
    created_at: GeneratedTimestamp;
    last_seen_at: GeneratedTimestamp;
    expires_at: Timestamp;
    /** Cut to its /24 or /48 (A24). */
    ip: string | null;
    user_agent: string | null;
    /** Its link's secret version as it was opened (0103): refused once that moves on. */
    secret_version: Generated<number>;
  };

  /**
   * Somebody outside the family asked to send documents in (0044): a
   * write-only link with an end, caps, the types it takes and who reviews
   * what comes in; optionally a password, a visit limit, an emailed code,
   * this device only, and closing once sent.
   */
  upload_request: {
    id: Generated<string>;
    household_id: string;
    created_by: string;
    requester_member_id: string;
    title: string;
    message: string | null;
    recipient_label: string | null;
    /** Where an emailed code goes; cleared when the request ends. */
    recipient_email: string | null;
    token_hash: Buffer;
    /** The password, as Argon2id. */
    secret_hash: string | null;
    /**
     * What the password is (0048): `generated`, made up by the vault and
     * hashed and checked in its canonical form (lower case, no dashes or
     * spaces); `password`, typed, checked exactly; null, none, or one made
     * before 0048, checked as typed; `pin` (0117), four digits the vault
     * made up, checked as typed.
     */
    secret_kind: 'pin' | 'password' | 'generated' | null;
    email_code: Generated<boolean>;
    this_device_only: Generated<boolean>;
    device_hash: Buffer | null;
    created_at: GeneratedTimestamp;
    expires_at: Timestamp;
    max_visits: number | null;
    visits_used: Generated<number>;
    max_files: Generated<number>;
    files_used: Generated<number>;
    max_total_bytes: ColumnType<string | number, number | undefined, string | number>;
    bytes_used: ColumnType<string | number, number | undefined, string | number>;
    accept_types: Generated<'standard' | 'office'>;
    review_by: Generated<'me' | 'adults'>;
    suggested_member_id: string | null;
    suggested_type_key: string | null;
    close_after_submit: Generated<boolean>;
    attempts: Generated<number>;
    paused_at: Timestamp | null;
    paused_reason: 'restored' | null;
    revoked_at: Timestamp | null;
    revoked_by: string | null;
    closed_at: Timestamp | null;
    closed_reason: 'submitted' | 'requester_lost_right' | null;
    /**
     * When its files were moved to the owners from a requester who can no
     * longer review (0047): from then on the owners' alone.
     */
    moved_to_owners_at: Timestamp | null;
    /** Moved on by each change its requester makes (0103): the ETag of PATCH /upload-requests/{id}. */
    version: Generated<number>;
    /** Moved on as its password is replaced or taken away (0103): older sessions end. */
    secret_version: Generated<number>;
    /**
     * What was handed over as it was made, sealed (0103): its link's secret,
     * and the password the vault made up, under
     * deriveKey(master, 'upload-request-copies') with the household and the
     * request bound in (MASTER_SEALED). Shown again to whoever asked alone,
     * after confirming it's them. Null for a request made before, and once
     * taken back.
     */
    link_copy_sealed: ColumnType<Buffer | null, Buffer | null | undefined, Buffer | null>;
  };

  /** What a request asks for, by name (0044): "W-2", "1099". */
  upload_request_item: {
    id: Generated<string>;
    household_id: string;
    request_id: string;
    position: number;
    label: string;
  };

  /** An upload link opened in one browser (0044): the cookie's SHA-256, never the cookie. */
  upload_session: {
    id: Generated<string>;
    household_id: string;
    request_id: string;
    cookie_hash: Buffer;
    verified_by: ColumnType<string[], string[] | undefined, string[]>;
    created_at: GeneratedTimestamp;
    last_seen_at: GeneratedTimestamp;
    expires_at: Timestamp;
    ip: string | null;
    user_agent: string | null;
    /** Its request's secret version as it was opened (0103): refused once that moves on. */
    secret_version: Generated<number>;
  };

  /** An emailed code for an upload link (0044): an HMAC under the server's key. */
  upload_code: {
    id: Generated<string>;
    household_id: string;
    request_id: string;
    code_hash: Buffer;
    sent_at: GeneratedTimestamp;
    expires_at: Timestamp;
    attempts: Generated<number>;
    used_at: Timestamp | null;
  };

  /**
   * A file sent through a request (0044), held apart from the documents
   * until it is reviewed (5.23), encrypted under the reviewer's key.
   */
  incoming_file: {
    id: Generated<string>;
    household_id: string;
    /** The request it was sent through; null for a batch's item (0062), which names its batch. */
    request_id: string | null;
    /** The batch it is an item of (0062, Phase 6 I1): its uploader's alone until accepted. */
    batch_id: string | null;
    /** A batch's item, read for its details (I2): `waiting` until then; null for a file sent in. */
    read_state: 'waiting' | 'reading' | 'read' | 'failed' | null;
    /** What I2 proposes from its pages, sealed under the item's own key; gone once it is decided. */
    proposals_sealed: Buffer | null;
    /** Its words, read by the worker (I2, 0063), sealed under the item's own key; gone once decided. */
    text_sealed: Buffer | null;
    /** Why its pages were not read, while `read_state` is `failed` (0063). */
    read_failure:
      'blank' | 'password' | 'unreadable' | 'too_slow' | 'not_read' | 'not_reachable' | null;
    /** When the worker took it to read (0063): a read taken long ago is taken again. */
    read_started_at: Date | null;
    /** How many times it was taken to read (0063): a few that could not finish, and it is not read. */
    read_attempts: Generated<number>;
    /** After a read that could not finish, when it may be taken again (0063). */
    read_not_before: Date | null;
    /** Reads the vault itself could not finish (storage, a key, the thread): how many (0063). */
    read_waits: Generated<number>;
    /** And since when: a day of them, and it is given up as not reachable (0063). */
    read_waited_since: Date | null;
    /** Accepted by Accept all Ready (I3, 0064): until when its uploader may take it back into the queue. */
    undo_until: Date | null;
    /** Filed as a new version of a document that was there before (0067, S1): an Undo takes back the version alone. */
    as_version: Generated<boolean>;
    /** What that accept changed on the document, sealed under the item's own key, for an Undo (0067). */
    prior_sealed: Buffer | null;
    /**
     * Where a batch's item came from under the folder it was added from, without the
     * file's name (0071, S2): sealed under the item's own key, set where its row is made;
     * kept as it is filed, gone as it is removed.
     */
    folder_sealed: Buffer | null;
    /** A batch's item: the uploader's Idempotency-Key for it, so a re-send is answered, not made twice. */
    idempotency_key: string | null;
    review_by: 'me' | 'adults';
    requester_member_id: string;
    item_id: string | null;
    session_id: string | null;
    state: ColumnType<
      'uploading' | 'received' | 'accepted' | 'rejected',
      'uploading' | 'received' | 'accepted' | 'rejected' | undefined,
      'uploading' | 'received' | 'accepted' | 'rejected'
    >;
    /** Its name as sent; null once it is refused (0047), which keeps no name. */
    original_name: string | null;
    mime: string | null;
    byte_size: ColumnType<string | number | null, number | null | undefined, number | null>;
    /** The room it holds while it arrives, against the caps (incoming_room()). */
    reserved_bytes: ColumnType<string | number, number | undefined, number>;
    sha256: Buffer | null;
    cipher_bytes: ColumnType<string | number | null, number | null | undefined, number | null>;
    cipher_sha256: Buffer | null;
    storage_key: string;
    vault_id: string;
    file_key_wrapped: Buffer;
    wrapped_by_scope: string;
    scope: 'adults' | 'member';
    sender_note: string | null;
    scan_state: Generated<'pending' | 'unscanned' | 'clean' | 'infected'>;
    created_at: GeneratedTimestamp;
    received_at: Timestamp | null;
    submitted_at: Timestamp | null;
    decided_by: string | null;
    decided_at: Timestamp | null;
    document_id: string | null;
    version_id: string | null;
    /** Its review previews (0047): drawn by the worker once it is no longer pending a scan. */
    preview_state: Generated<'none' | 'drawing' | 'ready' | 'unsupported' | 'failed'>;
    /** When its drawing began: one job at a time, and one that died is taken over after an hour. */
    preview_requested_at: Timestamp | null;
    preview_pages: number | null;
    /** A decided file's object, and its previews, gone (0047). */
    object_removed_at: Timestamp | null;
    /** Moved to the owners from a requester who can no longer review (0047). */
    owners_only: Generated<boolean>;
    /** When its reviewers were told it is waiting (0047): told once. */
    told_at: Timestamp | null;
    /**
     * An email's attachment (0069, S4): a keyed hash of its mail's
     * Message-ID and its SHA-256, found again whatever the mailbox's UIDs.
     */
    mail_key: string | null;
    /** From an email whose sender the mailbox's check could not vouch for (0069): said on its card. */
    sender_unverified: Generated<boolean>;
    /**
     * A filed file whose request was removed once it had ended (0106, RQ):
     * when, and whom the request was for, in the family's words. Its
     * `request_id`, item and session are null then.
     */
    request_removed_at: Timestamp | null;
    request_label: string | null;
  };

  /**
   * Many documents at once (0062, Phase 6 I1): a batch, its uploader's
   * alone, with defaults that fill only what is blank, and an end 30 days
   * after it was made. Its items are incoming files (`batch_id`).
   */
  intake_batch: {
    id: Generated<string>;
    household_id: string;
    created_by: string;
    member_id: string;
    name: string | null;
    default_owner_member_id: string | null;
    default_type_key: string | null;
    default_visibility: Visibility | null;
    default_physical_location: string | null;
    default_collection_id: string | null;
    default_tags: ColumnType<string[], string[] | undefined, string[]>;
    default_essential: Generated<boolean>;
    /** Sensitive, for what an accept leaves unsaid (0090): null, as each kind says. */
    default_sensitive: ColumnType<boolean | null, boolean | null | undefined, boolean | null>;
    created_at: GeneratedTimestamp;
    ends_at: Timestamp;
    /**
     * A scanner's batch (0068, S3): the day it is for, on the household's
     * calendar (YYYY-MM-DD), one a person a day. Set by the vault alone;
     * null for a batch somebody made.
     */
    watch_day: ColumnType<string | null, string | null | undefined, string | null>;
    /**
     * An email batch (0069, S4): the day it is for, on the household's
     * calendar, one a person a day. Set by the vault alone.
     */
    mail_day: ColumnType<string | null, string | null | undefined, string | null>;
    /** A computer's batch for a day (0070, D1): which computer, and which day; fixed once made. */
    device_id: Generated<string | null>;
    /** A day: kept as the database's date, read as a string (YYYY-MM-DD). */
    device_day: ColumnType<string | null, string | null | undefined, never>;
    /** A connected app's batch for a day (0109, APP1): which app, which day, which part. */
    app_id: Generated<string | null>;
    app_day: ColumnType<string | null, string | null | undefined, never>;
    app_part: ColumnType<number | null, number | null | undefined, never>;
  };

  /**
   * A connected app (0109, 0.9.0 APP1): an owner's, acting as one adult;
   * revoked once and never removed.
   */
  connected_app: {
    id: Generated<string>;
    household_id: string;
    name: string;
    /**
     * Whom it acts as (0116, APP8): itself (`app`), or one person
     * (`person`), whose sign-in and member these are; null for itself.
     */
    acts_as: ColumnType<'app' | 'person', 'app' | 'person' | undefined, 'app' | 'person'>;
    account_id: string | null;
    member_id: string | null;
    /** Who reviews what nothing routes, for an app acting as itself (0116, APP8). */
    reviewer_member_id: ColumnType<string | null, string | null | undefined, string | null>;
    /** When the owners were told it needs another reviewer (0116, APP8). */
    reviewer_told_at: ColumnType<
      Date | null,
      Date | string | null | undefined,
      Date | string | null
    >;
    created_by: string | null;
    approval: ColumnType<'waiting' | 'approved', 'waiting' | 'approved' | undefined>;
    approved_at: Timestamp | null;
    scopes: ColumnType<string[], string[] | undefined, string[]>;
    allowed_kinds: ColumnType<string[], string[] | undefined, string[]>;
    default_visibility: Visibility | null;
    auto_file: Generated<boolean>;
    daily_files: Generated<number>;
    /** A bigint, read as a string. */
    daily_bytes: ColumnType<string, string | number | undefined, string | number>;
    backfill_until: Timestamp | null;
    backfill_files: number | null;
    backfill_bytes: ColumnType<
      string | null,
      string | number | null | undefined,
      string | number | null
    >;
    backfill_auto_file: Generated<boolean>;
    /** Addresses and networks, kept as cidr; read with ::text[]. */
    ip_allow: ColumnType<string[], string[] | undefined, string[]>;
    /** Host names (0115, APP7): checked against what they resolve to as requests come. */
    ip_allow_names: ColumnType<string[], string[] | undefined, string[]>;
    paused_reason: 'owner' | 'restored' | null;
    revoked_at: Timestamp | null;
    revoked_by: string | null;
    revoked_reason:
      'owner' | 'member' | 'sign_in_removed' | 'cannot_act' | 'signed_out' | 'owner_stopped' | null;
    last_used_at: Timestamp | null;
    use_day: ColumnType<string | null, string | null | undefined, string | null>;
    files_today: Generated<number>;
    bytes_today: ColumnType<string, string | number | undefined, string | number>;
    refused_on: ColumnType<string | null, string | null | undefined, string | null>;
    refused_today: Generated<number>;
    last_refusal: string | null;
    checked_line_at: Timestamp | null;
    /**
     * A restore's moment (0109 as signed_after; renamed in 0114): the epoch
     * of its changes feed, so a cursor from before a restore is too old.
     */
    restored_at: Timestamp | null;
    created_at: GeneratedTimestamp;
    /** Bytes a day it may download (0110, APP2): a bigint, read as a string. */
    daily_read_bytes: ColumnType<string, string | number | undefined, string | number>;
    /** What it downloaded today, on the household's calendar (0110). */
    read_day: ColumnType<string | null, string | null | undefined, string | null>;
    read_bytes_today: ColumnType<string, string | number | undefined, string | number>;
    /** The last "looked up documents" line (0110). */
    looked_line_at: Timestamp | null;
    /** Its feed's lines up to here are gone (0110): a bigint, read as a string. */
    changes_pruned_to: ColumnType<string, string | number | undefined, string | number>;
    /** What a delete does (0111, APP3): let go of it, or move it to the Trash. */
    delete_mode: ColumnType<'unlink' | 'trash', 'unlink' | 'trash' | undefined, 'unlink' | 'trash'>;
    /** Links it may mint an hour (0111, APP3). */
    links_per_hour: Generated<number>;
    /** Each paper to the Inbox of the person it is about (0113, APP5): on for new apps. */
    route_to_person: Generated<boolean>;
  };

  /** A kind or a category an app may read, and how far back (0110, APP2). */
  connected_app_grant: {
    id: Generated<string>;
    household_id: string;
    app_id: string;
    kind_key: string | null;
    category: string | null;
    lookback_months: number;
    /** The kinds Sensitive by default an owner confirmed it may read, by key. */
    sensitive_kinds: ColumnType<string[], string[] | undefined, string[]>;
    sensitive_confirmed_at: Timestamp | null;
    sensitive_confirmed_by: string | null;
    created_at: GeneratedTimestamp;
  };

  /** What an app was last told of a document it could read (0110, APP2): the vault's alone. */
  connected_app_seen: {
    household_id: string;
    app_id: string;
    document_id: string;
    fingerprint: Buffer;
    available: boolean;
    changed_at: GeneratedTimestamp;
  };

  /** An app's changes feed (0110, APP2): the vault's alone. */
  connected_app_change: {
    /** A bigint, read as a string. */
    seq: GeneratedAlways<string>;
    household_id: string;
    app_id: string;
    document_id: string;
    change: 'changed' | 'unavailable';
    at: GeneratedTimestamp;
  };

  /** A link an app minted for its user's browser (0111, APP3): the vault's alone. */
  connected_app_link: {
    id: Generated<string>;
    household_id: string;
    app_id: string;
    /** The API key it was minted with (0114, APP6). */
    key_id: string;
    document_id: string;
    version_id: string;
    mode: 'view' | 'download';
    /** SHA-256 of the token; the token itself is never kept. */
    token_hash: Buffer;
    created_at: GeneratedTimestamp;
    open_by: Timestamp;
    opened_at: Timestamp | null;
    /** SHA-256 of the session's cookie, once opened. */
    session_hash: Buffer | null;
    session_until: Timestamp | null;
    first_address: string | null;
  };

  /**
   * An app's API key (0114, APP6): generated by an owner, shown once; the
   * SHA-256 of its secret alone is kept. Two live at most an app.
   */
  connected_app_key: {
    id: Generated<string>;
    household_id: string;
    app_id: string;
    client_id: string;
    secret_hash: Buffer;
    name: string | null;
    permissions: string[];
    created_by: string | null;
    created_at: GeneratedTimestamp;
    /** null: it never expires. */
    expires_at: Timestamp | null;
    last_used_at: Timestamp | null;
    revoked_at: Timestamp | null;
    revoked_by: string | null;
    revoked_reason: 'owner' | 'app_removed' | 'restore' | 'creator' | null;
    /** The owners told it expires within 14 days, and that it has expired: once each. */
    warned_at: Timestamp | null;
    expired_told_at: Timestamp | null;
  };

  /**
   * An access token an app traded its key for (0119, 0.9.0-dev.72): minutes
   * long, bound to its key; the SHA-256 of the token alone is kept. The
   * vault's alone.
   */
  connected_app_token: {
    id: Generated<string>;
    household_id: string;
    app_id: string;
    key_id: string;
    token_hash: Buffer;
    created_at: GeneratedTimestamp;
    expires_at: Timestamp;
  };

  /** A network a key was used from (0119): an IPv4 /24 or an IPv6 /64. The vault's alone. */
  connected_app_key_network: {
    key_id: string;
    household_id: string;
    network: string;
    first_seen_at: GeneratedTimestamp;
    last_seen_at: GeneratedTimestamp;
    /** The owners were emailed of it: once a key a day at most. */
    told_at: Timestamp | null;
  };

  /** An app's requests on a household day, and what is usual for it (0119). The vault's alone. */
  connected_app_day: {
    app_id: string;
    household_id: string;
    /** YYYY-MM-DD. */
    day: ColumnType<string, string, string>;
    requests: Generated<number>;
    /** The median of the seven days before; null with no day before to go by. */
    usual: number | null;
    told_at: Timestamp | null;
  };

  /** What an app sent, by its external id (0109, APP1): its person's, and the vault's. */
  connected_app_intake: {
    id: Generated<string>;
    household_id: string;
    app_id: string;
    /** The app's person; null for a send of an app acting as itself (0116, APP8). */
    member_id: string | null;
    /** Sent as the app itself (0116, APP8): a file of it filed names the app. */
    as_itself: Generated<boolean>;
    external_id: string;
    state: 'arriving' | 'waiting' | 'filed' | 'refused' | 'removed';
    removed_reason: 'withdrawn' | 'declined' | 'expired' | null;
    refusal: 'kind_not_allowed' | 'unsupported_type' | 'too_large' | null;
    sha256: Buffer | null;
    byte_size: ColumnType<
      string | null,
      string | number | null | undefined,
      string | number | null
    >;
    incoming_file_id: string | null;
    document_id: string | null;
    version_id: string | null;
    hints_sealed: Buffer | null;
    created_at: GeneratedTimestamp;
    started_at: GeneratedTimestamp;
    /** The send that holds it while it arrives. */
    attempt: string | null;
    received_at: Timestamp | null;
    decided_at: Timestamp | null;
    unlinked_at: Timestamp | null;
    /**
     * Filed as a document of its own, not into one that was there (0110,
     * APP2): only such a document can be the app's own.
     */
    made_document: Generated<boolean>;
    /** Taken back by an Undo once filed (0112, APP4): never filed automatically again. */
    auto_file_held: Generated<boolean>;
    /** Whose Inbox it went to (0113, APP5); null for a send from before, the app's person's. */
    inbox_member_id: string | null;
  };

  /**
   * A computer that sends scans (0070, 0.8.0 D1): its person's, its key
   * kept as its SHA-256, revoked once and never removed.
   */
  upload_device: {
    id: Generated<string>;
    household_id: string;
    account_id: string;
    member_id: string;
    name: string;
    platform: 'windows' | 'macos' | 'linux' | 'other';
    key_hash: Buffer;
    created_at: GeneratedTimestamp;
    last_used_at: Timestamp | null;
    revoked_at: Timestamp | null;
    revoked_by: string | null;
    revoked_reason:
      | 'member'
      | 'owner'
      | 'sign_in_removed'
      | 'cannot_add'
      | 'signed_out'
      | 'owner_stopped'
      | 'password_changed'
      | 'restored'
      | null;
  };

  /** A one-time code for pairing a computer (0070, D1): ten minutes, five tries, one a person. */
  device_pairing: {
    id: Generated<string>;
    household_id: string;
    account_id: string;
    member_id: string;
    handle_hash: Buffer;
    code_hash: Buffer;
    created_at: GeneratedTimestamp;
    expires_at: Timestamp;
    attempts: Generated<number>;
  };

  /**
   * A version filed through review (0074, 0.9.0 R0): written by the
   * database as an incoming file is accepted, kept after the file's row
   * goes. The vault's; an owner reads those of documents they can see.
   */
  review_filing: {
    version_id: string;
    household_id: string;
    document_id: string;
    filed_by: string | null;
    filed_at: GeneratedTimestamp;
    source: 'batch' | 'inbox';
    /** What the person confirmed: kind, person, expiry, issued, number, issuer. */
    confirmed: Generated<string[]>;
    /** The activity log's last line when it was filed (a bigint, read as a string). */
    filed_audit_id: ColumnType<string, string | number | undefined, string | number>;
  };

  /** A Reading check (0074, R0): an owner's, numbers only. */
  reading_check: {
    id: Generated<string>;
    household_id: string;
    requested_by: string | null;
    member_id: string | null;
    n: number;
    include_edited: Generated<boolean>;
    state: Generated<'waiting' | 'running' | 'done' | 'cancelled' | 'failed'>;
    failure: 'stopped' | 'restored' | null;
    total: Generated<number>;
    done: Generated<number>;
    created_at: GeneratedTimestamp;
    started_at: Timestamp | null;
    finished_at: Timestamp | null;
    server_version: string | null;
    rules_hash: string | null;
    /** Numbers only (reading_numbers_only). */
    summary: ColumnType<unknown, string | null | undefined, string | null>;
    /** The worker's: trouble had, and until when a run holds it. */
    errors: Generated<number>;
    lease_until: Timestamp | null;
  };

  /** What a check has done, then its misses, sealed for the owner who asked (0074): theirs alone. */
  reading_check_sealed: {
    check_id: string;
    household_id: string;
    member_id: string;
    wrapped_by_scope: string;
    work_sealed: Buffer | null;
    misses_sealed: Buffer | null;
    expires_at: Timestamp;
  };

  /** A person's rule, learned from their corrections (0065, Phase 6 I4): theirs alone. */
  intake_rule: {
    id: Generated<string>;
    household_id: string;
    member_id: string;
    issuer_key: string;
    type_key: string | null;
    person_id: string | null;
    confirmed: Generated<number>;
    contradicted: Generated<number>;
    /** A day: kept as the database's date, read as a string (YYYY-MM-DD). */
    last_used: ColumnType<string, string | undefined, string>;
  };

  /** Each item read and accepted, for the count and an Undo (0065, I4): its person's alone. */
  intake_outcome: {
    household_id: string;
    member_id: string;
    item_id: string;
    unchanged: boolean;
    accepted_at: GeneratedTimestamp;
    confirmed_rules: ColumnType<string[], string[] | undefined, string[]>;
    contradicted_rules: ColumnType<string[], string[] | undefined, string[]>;
    /** The rules its accept removed, as they were (JSON), for an Undo to put back. */
    removed_rules: ColumnType<unknown, string | undefined, string>;
    /** What its accept taught a shape (0075, R1), sealed under its person's key; null for nothing. */
    shape_taught: Buffer | null;
  };

  /** A sender's paper shape, learned from a person's papers (0075, 0.9.0 R1): theirs alone, sealed. */
  intake_shape: {
    id: Generated<string>;
    household_id: string;
    member_id: string;
    /** { v: 1, issuer, words, lessons } (@fdv/shared shapes.ts), under the member's key. */
    shape_sealed: Buffer;
    /** A day: kept as the database's date, read as a string (YYYY-MM-DD). */
    last_used: ColumnType<string, string | undefined, string>;
  };

  owner_change_request: {
    id: Generated<string>;
    household_id: string;
    target_account: string;
    requested_by: string;
    action: 'promote' | 'demote';
    requested_at: GeneratedTimestamp;
    opens_at: Timestamp;
    lapses_at: Timestamp;
    /** Recorded once it has lapsed (0022), so a lapsed request is not live. */
    lapsed_at: Timestamp | null;
    refused_at: Timestamp | null;
    completed_at: Timestamp | null;
    completed_by: string | null;
    /** Ended without a refusal (0023): withdrawn, its subject stepped down, or a restore. */
    withdrawn_at: Timestamp | null;
    withdrawn_by: string | null;
    withdrawn_why: 'withdrawn' | 'stepped_down' | 'restored' | null;
  };

  known_device: {
    id: Generated<string>;
    account_id: string;
    household_id: string;
    fingerprint: Buffer;
    label: string;
    first_seen_at: GeneratedTimestamp;
    last_seen_at: GeneratedTimestamp;
  };

  scope_key: {
    id: Generated<string>;
    household_id: string;
    /** 'identity' (0049): what wraps the data keys of people's shared identity details. */
    kind: 'household' | 'adults' | 'member' | 'identity';
    member_id: string | null;
    key_wrapped: Buffer;
    key_wrapped_cred: Buffer | null;
    kdf_params: ColumnType<unknown, string | null, string | null> | null;
    created_at: GeneratedTimestamp;
    rotated_at: Timestamp | null;
  };

  vault: {
    id: Generated<string>;
    household_id: string;
    kind: 'local' | 's3';
    provider: string | null;
    label: string;
    endpoint: string | null;
    bucket: string | null;
    region: string | null;
    prefix: string | null;
    path_style: Generated<boolean>;
    credentials_encrypted: Buffer | null;
    role: Generated<'primary' | 'mirror' | 'migration_target'>;
    status: Generated<'untested' | 'ok' | 'failed'>;
    last_verified_at: Timestamp | null;
    last_error: string | null;
    created_at: GeneratedTimestamp;
  };

  document_type: {
    key: string;
    label: string;
    category: string;
    locale: string | null;
    fields: ColumnType<unknown, string, string>;
    expiry_driver: string | null;
    reminder_leads: number[];
    usually_essential: boolean;
    default_visibility: Visibility;
    sort_order: number;
    pack_version: number;
    /** This type's word for who issued it; null reads "Issued by" (0025). */
    issued_by_label: string | null;
    /** Whose type it is: null for a built-in, which every household reads (0031). */
    household_id: string | null;
    archived_at: Timestamp | null;
    created_by: string | null;
    updated_at: GeneratedTimestamp;
    /** The fixed fields, each shown, required and labelled (0031). */
    core: GeneratedJson;
    /** "Bank statement" for 'Bank / investment statement' (0031). */
    short_label: string | null;
    /** The noun after its issuer in a name: "Barclays statement" (0031). */
    issuer_noun: string | null;
    /**
     * Deleted while documents its deleter could not see still used it
     * (0035): kept only as the name of those documents.
     */
    deleted_at: Timestamp | null;
    /**
     * The date it reminds from (0038): 'expires', or one of its own date
     * fields' keys, with 1 to 8 lead times in reminder_leads; null, none.
     */
    remind_from: ColumnType<string | null, string | null | undefined, string | null>;
    /** The date to fall back on when a document has none of remind_from (0101, H3). */
    remind_fallback: ColumnType<string | null, string | null | undefined, string | null>;
    /** Whom its documents usually belong to (0087): a person, or the household. */
    belongs_to: ColumnType<BelongsTo, BelongsTo | undefined, BelongsTo>;
    /**
     * Sensitive by default (0090): the release's default for a built-in
     * (a household's own choice is in document_type_setting); a household's
     * own kind's, which starts On.
     */
    sensitive_default: ColumnType<boolean, boolean | undefined, boolean>;
  };

  /** A household's changes to a built-in type; null keeps the built-in's own (0031). */
  document_type_setting: {
    household_id: string;
    type_key: string;
    hidden: Generated<boolean>;
    core: GeneratedJson;
    fields: ColumnType<unknown, string | null | undefined, string | null>;
    reminder_leads: number[] | null;
    default_visibility: Visibility | null;
    usually_essential: boolean | null;
    updated_at: GeneratedTimestamp;
    updated_by: string | null;
    /** As the built-in (null), 'none', 'expires' or a date field's key (0038). */
    remind_from: ColumnType<string | null, string | null | undefined, string | null>;
    /** As the built-in (null), or whom this household's documents of it usually belong to (0087). */
    belongs_to: ColumnType<BelongsTo | null, BelongsTo | null | undefined, BelongsTo | null>;
    /** As the built-in (null), or whether this household's documents of it are sensitive by default (0090). */
    sensitive_default: ColumnType<boolean | null, boolean | null | undefined, boolean | null>;
  };

  /** The fields a type can ask for: built-in (no household) or a household's own (0031). */
  document_attribute: {
    id: Generated<string>;
    household_id: string | null;
    key: string;
    label: string;
    kind: AttributeKind;
    choices: string[] | null;
  };

  /**
   * A household's types as they are in effect: the built-ins with its
   * settings applied, and its own (0031). A view, read with the caller's
   * own rights; never written.
   */
  effective_document_type: {
    key: string;
    household_id: string | null;
    builtin: boolean;
    label: string;
    category: string;
    locale: string | null;
    fields: unknown;
    expiry_driver: string | null;
    reminder_leads: number[];
    usually_essential: boolean;
    default_visibility: Visibility;
    sort_order: number;
    pack_version: number;
    core: unknown;
    issued_by_label: string | null;
    short_label: string | null;
    issuer_noun: string | null;
    /** Hidden by the household, archived, or deleted (0035). */
    hidden: boolean;
    archived_at: Date | null;
    updated_at: Date;
    /** Deleted, kept for the documents that use it (0035); see document_type. */
    deleted_at: Date | null;
    /**
     * The date it reminds from while it shows that date and has lead times
     * (0038): 'expires' or a date field's key; null, no reminders. Its lead
     * times are remind_leads; reminder_leads is [] while a detail reminds.
     */
    remind_from: string | null;
    remind_leads: number[];
    /** Whom its documents usually belong to, as the household has it (0087). */
    belongs_to: BelongsTo;
    /** Sensitive by default, as the household has it (0090). */
    sensitive_default: boolean;
    /**
     * The date it reminds from when a document has none of `remind_from`
     * (0101, H3: a prescription's Expires when it has no Next refill), on
     * the same lead times; null for every other kind, and for a household
     * that chose its own date to remind from.
     */
    remind_fallback: string | null;
  };

  document: {
    id: Generated<string>;
    household_id: string;
    type_key: string | null;
    title: string | null;
    owner_member_id: string | null;
    /**
     * The household's (0087): never with a person, and a person chosen
     * clears it. Neither is Not sure yet.
     */
    household_owned: Generated<boolean>;
    /**
     * Sensitive (0090): null as its kind says (`sensitive_default`),
     * true or false its own. Worked out by `sensitiveOf` (@fdv/shared).
     */
    sensitive: ColumnType<boolean | null, boolean | null | undefined, boolean | null>;
    category: string | null;
    visibility: Generated<Visibility>;
    issued_on: DateOnly | null;
    issued_precision: DatePrecision | null;
    expires_on: DateOnly | null;
    expires_precision: DatePrecision | null;
    identifier: string | null;
    /** Who issued it (0025). */
    issued_by: string | null;
    /**
     * Its issuer key (0129, 0.9.0-dev.91): `issued_by` as `issuerKey`
     * (@fdv/shared) compares it, written by the vault with it; null with
     * none. What the household's "Same as" list (issuer_alias) names.
     */
    issuer_key: ColumnType<string | null, string | null | undefined, string | null>;
    physical_location: string | null;
    /**
     * Where the original is, as a place in somebody's cabinet (0104, C3):
     * the cabinet's, drawer's and folder's names; and, while the folder is
     * still in its person's layout, whose layout and which folder. The
     * names follow a rename there; the reference goes as the folder does.
     */
    original_place: ColumnType<string[] | null, string[] | null | undefined, string[] | null>;
    original_place_by: ColumnType<string | null, string | null | undefined, string | null>;
    original_place_folder: ColumnType<string | null, string | null | undefined, string | null>;
    /**
     * The folder it came from (0105, C4): "Taxes/2025", as the batch item it
     * was filed from kept it — set as it is made, forgotten (null) after,
     * never changed. Seen as `physical_location` is.
     */
    source_folder: ColumnType<string | null, string | null | undefined, string | null>;
    /** When the place last changed, an edit or not (0104): what `updated_since` asks beside updated_at. */
    place_changed_at: ColumnType<
      Date | null,
      Date | string | null | undefined,
      Date | string | null
    >;
    is_essential: Generated<boolean>;
    tags: Generated<string[]>;
    notes: string | null;
    extra: GeneratedJson;
    /**
     * An Only me document's notes and details, sealed under its owner's
     * member key (0033); its plain `notes` and `extra` are then empty.
     */
    notes_sealed: Buffer | null;
    extra_sealed: Buffer | null;
    /** Which of those details have a value, by key: what its status needs. */
    sealed_details: Generated<string[]>;
    status_cache: string | null;
    search_tsv: GeneratedAlways<string>;
    /** Each tag as it is compared, in the order of `tags`; the labels of its detail tags (0073). */
    tag_keys: GeneratedAlways<string[]>;
    tag_labels: GeneratedAlways<string[]>;
    created_at: GeneratedTimestamp;
    created_by: string | null;
    updated_at: GeneratedTimestamp;
    updated_by: string | null;
    deleted_at: Timestamp | null;
    /**
     * An owner asked to remove it for good, and when (0045): whoever filed
     * it, and the other owners, were told then. Only in the Trash; Bring it
     * back clears both. Somebody else's is removed 24 hours after.
     */
    purge_requested_at: ColumnType<
      Date | null,
      Date | string | null | undefined,
      Date | string | null
    >;
    purge_requested_by: ColumnType<string | null, string | null | undefined, string | null>;
    /**
     * When its note's words last changed, and whose sign-in changed them
     * (0057, 5.35): set by the API only when the words change. Somebody
     * signed in stamps as themselves, now; the database refuses otherwise.
     */
    notes_updated_at: ColumnType<
      Date | null,
      Date | string | null | undefined,
      Date | string | null
    >;
    notes_updated_by: ColumnType<string | null, string | null | undefined, string | null>;
    /**
     * No longer needed (0082, 0.9.0): when, and whose sign-in marked it —
     * as themselves, now, and only whoever may change it. While it is, it
     * has no open reminder and its status says so. Why, plain, or sealed on
     * an Only me document; and what replaced it, a document its marker
     * could see.
     */
    no_longer_needed_at: ColumnType<
      Date | null,
      Date | string | null | undefined,
      Date | string | null
    >;
    no_longer_needed_by: ColumnType<string | null, string | null | undefined, string | null>;
    no_longer_needed_reason: ColumnType<string | null, string | null | undefined, string | null>;
    no_longer_needed_reason_sealed: ColumnType<
      Buffer | null,
      Buffer | null | undefined,
      Buffer | null
    >;
    replaced_by: ColumnType<string | null, string | null | undefined, string | null>;
    /**
     * Renewal under way (0135, 0.9.0-dev.105): the day the new one is
     * expected, and when and whose sign-in marked it — as themselves, now,
     * and only whoever may change it. While it is, its status is Renewing
     * and its reminders made from its dates are held.
     */
    renewal_expected_on: DateOnly | null;
    renewal_marked_at: ColumnType<
      Date | null,
      Date | string | null | undefined,
      Date | string | null
    >;
    renewal_marked_by: ColumnType<string | null, string | null | undefined, string | null>;
  };

  /**
   * What a document removed for good leaves behind (0045): who could see it,
   * and the collections' links whose snapshot named it, so the activity log
   * shows its lines to them and nobody else. Never changed or removed.
   */
  document_tombstone: {
    id: string;
    household_id: string;
    visibility: Visibility;
    owner_member_id: string | null;
    link_ids: ColumnType<string[], string[] | undefined, never>;
    removed_at: GeneratedTimestamp;
  };

  /**
   * What a request to send documents removed once it had ended (0106, RQ)
   * leaves behind: whom its lines in the activity log are for. Written by
   * the vault, never changed or removed.
   */
  upload_request_tombstone: {
    id: string;
    household_id: string;
    requester_member_id: string;
    review_by: 'me' | 'adults';
    moved_to_owners_at: Timestamp | null;
    removed_at: GeneratedTimestamp;
  };

  /**
   * What a collection's link removed once it had ended (0106, RQ) leaves
   * behind: who made it, its collection, and the documents it was made with
   * or followed, for the activity log. Written by the vault, never changed
   * or removed.
   */
  share_link_tombstone: {
    id: string;
    household_id: string;
    created_by: string;
    collection_id: string;
    document_ids: ColumnType<string[], string[] | undefined, never>;
    removed_at: GeneratedTimestamp;
  };

  /**
   * An object a document removed for good owned, still to be deleted from
   * storage (0045): written with the removal, gone with its object.
   */
  purge_leftover: {
    id: Generated<string>;
    household_id: string;
    vault_id: string;
    object_key: string;
    removed_document: string;
    created_at: GeneratedTimestamp;
    tries: Generated<number>;
    last_error: string | null;
  };

  document_version: {
    id: Generated<string>;
    household_id: string;
    document_id: string;
    version_no: number;
    filename: string;
    mime: string;
    byte_size: ColumnType<string | number, number, number>;
    sha256: Buffer;
    cipher_bytes: ColumnType<string | number, number, number>;
    cipher_sha256: Buffer;
    storage_key: string;
    vault_id: string;
    file_key_wrapped: Buffer;
    wrapped_by_scope: string;
    page_count: number | null;
    ocr_status: Generated<'pending' | 'done' | 'failed' | 'skipped'>;
    thumbnail_key: string | null;
    /** Pages the vault has drawn (0027): how many, and where they are. */
    preview_pages: number | null;
    preview_state: Generated<PreviewState>;
    preview_requested_at: Timestamp | null;
    processed_at: Timestamp | null;
    process_error: string | null;
    uploaded_by: string | null;
    /**
     * The connected app that added it, when it acted as itself (0116,
     * APP8): `uploaded_by` is null then.
     */
    uploaded_by_app: ColumnType<string | null, string | null | undefined, string | null>;
    uploaded_at: GeneratedTimestamp;
    /**
     * Its file was not where it is kept when a restore looked (0045): removed
     * for good after the backup was made. Its record is back; its file is not.
     */
    file_removed_at: ColumnType<
      Date | null,
      Date | string | null | undefined,
      Date | string | null
    >;
    /**
     * This version's own details (0083, 0.9.0), frozen when a newer version
     * replaced it; null (and the rest empty) for the current version, whose
     * details are the document's, and for one replaced before 0.9.0.
     */
    details_kept_at: Timestamp | null;
    issued_on: DateOnly | null;
    issued_precision: DatePrecision | null;
    expires_on: DateOnly | null;
    expires_precision: DatePrecision | null;
    identifier: string | null;
    issued_by: string | null;
    extra: GeneratedJson;
    /** An Only me document's version's details, sealed under its owner's key. */
    extra_sealed: Buffer | null;
    /** Its details are still the version before's, not yet confirmed for it. */
    details_unconfirmed: Generated<boolean>;
    /** What "Use these" changed, for its Undo, and until when (0083). */
    renewal_prior: ColumnType<unknown, string | null | undefined, string | null>;
    renewal_undo_until: Timestamp | null;
  };

  document_text: {
    version_id: string;
    household_id: string;
    document_id: string;
    content: string;
    tsv: GeneratedAlways<string>;
    created_at: GeneratedTimestamp;
  };

  document_text_sealed: {
    version_id: string;
    household_id: string;
    document_id: string;
    content_cipher: Buffer;
    created_at: GeneratedTimestamp;
  };

  upload_idempotency: {
    idempotency_key: string;
    household_id: string;
    /** Null while a capture is pending: its document is made at the commit. */
    document_id: string | null;
    version_id: string | null;
    created_at: GeneratedTimestamp;
    account_id: string | null;
    state: ColumnType<'pending' | 'done', 'pending' | 'done' | undefined, 'pending' | 'done'>;
    request_kind: 'capture' | 'version';
    claim_nonce: string | null;
    claimed_at: GeneratedTimestamp;
    temp_key: string | null;
    temp_vault_id: string | null;
  };

  document_link: {
    household_id: string;
    a: string;
    b: string;
    created_at: GeneratedTimestamp;
  };

  /**
   * A collection of documents (0036): who it is for, and the member who made it —
   * the one who changes it, and the one an Only me collection is for. Marked
   * deleted, never removed.
   */
  doc_collection: {
    id: Generated<string>;
    household_id: string;
    name: string;
    description: string | null;
    audience: CollectionAudience;
    owner_member_id: string | null;
    created_by: string | null;
    created_at: GeneratedTimestamp;
    /** Its name, words and audience: never its items. */
    updated_at: GeneratedTimestamp;
    deleted_at: Timestamp | null;
  };

  /**
   * A collection's checklist (0077, 0.9.0 C1): the items its maker saved,
   * as @fdv/shared's checklist.ts keeps them. The collection's audience's,
   * of the family alone (never a viewer, a guest or a link); its maker's to
   * write.
   */
  collection_checklist: {
    collection_id: string;
    household_id: string;
    items: GeneratedJson;
    updated_at: GeneratedTimestamp;
    updated_by: string | null;
  };

  /**
   * A collection's managers (0095, 0.9.0): people of the family its maker
   * chose to manage it with them, each with what they may do besides
   * putting documents in, the checklist, its name and words. Never its
   * maker; somebody in its audience now; written by its maker or a manager
   * who may choose managers.
   */
  doc_collection_manager: {
    collection_id: string;
    household_id: string;
    member_id: string;
    may_change_audience: Generated<boolean>;
    may_delete: Generated<boolean>;
    may_choose_managers: Generated<boolean>;
    added_by: string | null;
    added_at: GeneratedTimestamp;
  };

  /** A document in a collection, in the order they were put there. */
  doc_collection_item: {
    collection_id: string;
    document_id: string;
    household_id: string;
    added_by: string | null;
    added_at: GeneratedTimestamp;
    position: number;
  };

  /**
   * What a restricted viewer may see (0054, 5.32): keyed on the person, so
   * it outlives their sign-in. Who made it, when it changed and who confirmed
   * it are the database's to write (access_restriction_guard).
   */
  access_restriction: {
    member_id: string;
    household_id: string;
    include_adults_only: Generated<boolean>;
    include_no_person_docs: Generated<boolean>;
    expires_at: Timestamp | null;
    /** It names people, or kinds, at all: none of them left means none (R532-01). */
    limits_people: Generated<boolean>;
    limits_types: Generated<boolean>;
    created_by: Generated<string | null>;
    created_at: GeneratedTimestamp;
    updated_at: GeneratedTimestamp;
    updated_by: Generated<string | null>;
    /** Set to anything to confirm: the database writes now, and who. */
    private_confirmed_at: Timestamp | null;
    private_confirmed_by: Generated<string | null>;
    /** Their sign-in was given back, or their role changed: confirm again. */
    reconfirm_since: Timestamp | null;
  };

  /** The people whose documents a restriction gives. */
  access_restriction_member: {
    restricted_member_id: string;
    household_id: string;
    member_id: string;
  };

  /** The kinds of document a restriction gives. */
  access_restriction_type: {
    restricted_member_id: string;
    household_id: string;
    type_key: string;
  };

  /** The collections a restriction gives (only one for Everyone counts). */
  access_restriction_collection: {
    restricted_member_id: string;
    household_id: string;
    collection_id: string;
  };

  export: {
    id: Generated<string>;
    household_id: string;
    requested_by: string;
    state: Generated<'queued' | 'running' | 'done' | 'failed'>;
    document_count: number | null;
    byte_size: ColumnType<string | number, number | null, number | null> | null;
    storage_key: string | null;
    vault_id: string | null;
    file_key_wrapped: Buffer | null;
    wrapped_by_scope: string | null;
    error: string | null;
    created_at: GeneratedTimestamp;
    finished_at: Timestamp | null;
    expires_at: Timestamp | null;
  };

  reminder: {
    id: Generated<string>;
    household_id: string;
    /** The document it is about; null for one about a person (0066). */
    document_id: string | null;
    /**
     * The person a `turned_13` reminder (0066), or a `turned_18` one (0098),
     * is about: the owners' alone; null otherwise.
     */
    member_id: ColumnType<string | null, string | null | undefined, string | null>;
    kind: 'derived' | 'manual' | 'turned_13' | 'turned_18';
    fire_at: ColumnType<string, string, string>;
    lead_days: number | null;
    /** A derived reminder's date: 'expires' or a date field's key; null for a manual one (0038). */
    source: ColumnType<string | null, string | null | undefined, string | null>;
    note: string | null;
    recurrence: string | null;
    /**
     * A yearly review (0101, H3): somebody's own reminder repeating every
     * year to look the paper over again. At most one open a document.
     */
    review: Generated<boolean>;
    /**
     * The question on the day a renewal under way is expected (0135): the
     * document's own reminder, at most one open a document.
     */
    renewal: Generated<boolean>;
    /**
     * Made from a date, and waiting while its document's renewal is under
     * way (0135): resolved, and given back as it was when it is stopped.
     */
    held: Generated<boolean>;
    /** The day a repeating reminder is counted from (0101); null, its fire_at. */
    recur_from: ColumnType<string | null, string | null | undefined, string | null>;
    channel: Generated<string[]>;
    status: Generated<'scheduled' | 'due' | 'snoozed' | 'acknowledged' | 'resolved'>;
    snoozed_until: ColumnType<string, string | null, string | null> | null;
    acknowledged_by: string | null;
    acknowledged_at: Timestamp | null;
    created_by: string | null;
    created_at: GeneratedTimestamp;
  };

  reminder_delivery: {
    reminder_id: string;
    household_id: string;
    fire_date: ColumnType<string, string, string>;
    channel: string;
    delivered_at: GeneratedTimestamp;
  };

  notification_digest: {
    household_id: string;
    local_date: ColumnType<string, string, string>;
    kind: Generated<'daily' | 'catch_up' | 'weekly'>;
    item_count: number;
    channels: Generated<string[]>;
    sent_at: GeneratedTimestamp;
  };

  instance: {
    singleton: Generated<boolean>;
    instance_id: Generated<string>;
    created_at: GeneratedTimestamp;
  };

  /**
   * The local AI reader as each worker last found it (0081, 0.9.0 R4): the
   * model and host the operator set, and whether it answered. The
   * installation's, a row a worker process; written by the owning role alone.
   */
  local_ai_state: {
    /** The worker process: its host and process id. */
    worker: string;
    model: string;
    host: string;
    state: 'reachable' | 'unreachable' | 'no_model';
    checked_at: GeneratedTimestamp;
    /** The kind of reader (0089, AIR1): .env's is Ollama. */
    kind: Generated<'ollama' | 'anthropic' | 'openai_compatible'>;
    /** Where the worker last found it runs (0089, AIR1); null, not known. */
    runs_at: 'own_network' | 'cloud' | null;
  };

  /**
   * The scanner folder as the worker last found it (0068, S3): the
   * installation's, one row. Written by the owning role alone.
   */
  watch_dir: {
    singleton: Generated<boolean>;
    dir: string | null;
    state: 'off' | 'ready' | 'missing' | 'not_a_folder' | 'not_writable' | 'refused';
    checked_at: GeneratedTimestamp;
    /** FDV_WATCH_ROOTS (and FDV_WATCH_DIR) as the worker has them; the vault's own folders (0076, O1). */
    roots: Generated<string[]>;
    own_dirs: Generated<string[]>;
    /** FDV_WATCH_ROOTS refused: `/`, or holding one of the vault's own (the O1 review, M4). */
    refused_roots: Generated<string[]>;
  };

  /** Whether the worker has the vault's reading model (0079, the R2 review): the worker's to write. */
  reading_model_state: {
    /** The worker process: its host and process id. */
    worker: string;
    state: 'loaded' | 'missing' | 'corrupt';
    checked_at: GeneratedTimestamp;
  };

  /**
   * A household's scanner folder (0068, S3): on or off, and whose Inbox it
   * fills; why the worker has paused it, and when it last added a file.
   * An owner's alone.
   */
  watch_folder: {
    household_id: string;
    enabled: Generated<boolean>;
    member_id: string | null;
    updated_by: string | null;
    updated_at: GeneratedTimestamp;
    paused_reason:
      | 'removed'
      | 'no_sign_in'
      | 'cannot_add'
      | 'locked'
      | 'restored'
      | 'sealed'
      | 'no_storage'
      | 'day_full'
      | null;
    paused_at: Timestamp | null;
    last_added_at: Timestamp | null;
    /** Files stored that the worker could not then delete from the folder. */
    stuck_files: Generated<number>;
    /** The folder an owner chose (null: FDV_WATCH_DIR), and how many days scans are kept (0076, O1). */
    dir: string | null;
    keep_days: Generated<number>;
    /** What the worker last found of the folder chosen, which, and when: the worker's. */
    dir_state: 'ready' | 'missing' | 'not_a_folder' | 'not_writable' | 'refused' | null;
    dir_seen: string | null;
    dir_checked_at: Timestamp | null;
    /** A processed/ there the vault did not make; scans kept in a folder it may no longer use (the O1 review). */
    processed_foreign: Generated<boolean>;
    kept_left: Generated<number>;
    kept_changed: Generated<number>;
    kept_untracked: Generated<number>;
    kept_reconcile: Generated<boolean>;
  };

  /** Each scan the vault kept in a scanner folder's processed/ (the O1 review, M2): the only files it deletes there. */
  watch_kept: {
    id: Generated<string>;
    household_id: string;
    dir: string;
    rel: string;
    file_id: string;
    /** Its birth time (ns) where the file system gives one; null where not (the O1 re-check). */
    born: string | null;
    kept_at: GeneratedTimestamp;
  };

  /**
   * "A scanned file couldn't be added" (0068, S3), and "An email couldn't be
   * added" (0069, S4): its person's alone.
   */
  watch_notice: {
    id: Generated<string>;
    household_id: string;
    member_id: string;
    /** The scanner folder's, or an email's (0069). */
    source: Generated<'scanner' | 'email'>;
    /** The file's name; for an email, the attachment's, or null for the mail as a whole (0069). */
    file_name: string | null;
    reason:
      | 'unsupported'
      | 'too_large'
      | 'unreadable'
      | 'empty'
      | 'linked'
      | 'message_too_large'
      | 'nothing_to_add'
      | 'skipped';
    /** An email's attachments not added, by why: how many of each (F5). */
    skipped: Record<string, number> | null;
    /** It could not be moved to rejected/ either. */
    left_in_place: Generated<boolean>;
    /** A keyed hash of the file's place, size and time (an email's: its mail and part): one note each. */
    file_key: string;
    created_at: GeneratedTimestamp;
  };

  /**
   * The household mailbox as the worker last had it (0069, S4): the
   * installation's, one row. Written by the owning role alone. Never its
   * password: only whether one is set.
   */
  mail_in_server: {
    singleton: Generated<boolean>;
    configured: boolean;
    address: string | null;
    folder: string | null;
    after: Generated<'move' | 'delete'>;
    sender_check: Generated<boolean>;
    /** How mail is filed, as the server allows (F10); null until the worker has signed in. */
    filing: 'move' | 'delete' | 'leave' | null;
    poll_seconds: number;
    checked_at: GeneratedTimestamp;
    /** Households' own mailboxes with a password set, as the worker counted (0076, O1). */
    mailboxes: Generated<number>;
    /** What a mailbox set up in Settings may be: its ports, and an address inside the network (the O1 review, M3). */
    allowed_ports: Generated<number[]>;
    allow_private: Generated<boolean>;
  };

  /**
   * A household's email in (0069, S4): on or off; and what the worker says
   * of it. An owner's alone.
   */
  mail_in: {
    household_id: string;
    enabled: Generated<boolean>;
    updated_by: string | null;
    updated_at: GeneratedTimestamp;
    last_checked_at: Timestamp | null;
    last_error:
      | 'login_failed'
      | 'unreachable'
      | 'certificate'
      | 'no_folder'
      | 'not_filed'
      | 'sealed'
      | 'no_storage'
      | 'unreadable'
      | 'password_sealed'
      | 'address_refused'
      | null;
    last_error_at: Timestamp | null;
    last_added_at: Timestamp | null;
    unknown_senders: Generated<number>;
    unverified: Generated<number>;
    waiting: Generated<number>;
    /** How the household's own mailbox's mail is filed, as its server allows (0076, O1). */
    filing: 'move' | 'delete' | 'leave' | null;
  };

  /**
   * The household mailbox as an owner set it up (0076, O1): it overrides
   * FDV_MAIL_IN_*. Its app password sealed under a master-derived key,
   * never returned. An owner's alone.
   */
  mail_in_mailbox: {
    household_id: string;
    host: string;
    port: Generated<number>;
    username: string;
    password_encrypted: Buffer | null;
    folder: Generated<string>;
    after: Generated<'move' | 'delete'>;
    authserv_id: string | null;
    poll_seconds: Generated<number>;
    updated_by: string | null;
    updated_at: GeneratedTimestamp;
  };

  /** A Verify, a folder browsed or a Test of the mailbox (0076, O1): asked by an owner, answered by the worker. */
  settings_check: {
    id: Generated<string>;
    household_id: string;
    /**
     * `local_ai`: Test the local AI (0081, R4); `ai_reader` and `ai_models`:
     * Test the reader saved in Settings, and its list of models (0089, AIR1).
     */
    kind: 'folder' | 'browse' | 'mailbox' | 'local_ai' | 'ai_reader' | 'ai_models';
    path: string | null;
    requested_by: string | null;
    requested_at: GeneratedTimestamp;
    done_at: Timestamp | null;
    result: Record<string, unknown> | null;
  };

  /**
   * Somebody's sign-in address, confirmed for email in by a code sent from
   * it (0069, S4): theirs alone.
   */
  mail_in_address: {
    household_id: string;
    member_id: string;
    /** The address confirmed: confirmed only while it is still their sign-in's. */
    email: string | null;
    confirmed_at: Timestamp | null;
    /** A code (a SHA-256, or an HMAC for one emailed), which kind, and until when (F1). */
    code_hash: Buffer | null;
    code_kind: 'send' | 'enter' | null;
    code_expires_at: Timestamp | null;
    code_attempts: Generated<number>;
    code_sent_at: Timestamp | null;
    codes_sent: Generated<number>;
    codes_since: Timestamp | null;
    /** What the worker left in the mailbox from this address, and the newest of it. */
    held_unverified: Generated<number>;
    held_unconfirmed: Generated<number>;
    held_last_at: Timestamp | null;
    updated_at: GeneratedTimestamp;
  };

  /** A mail dealt with but left in place, by a keyed hash (0069, F10): the vault's alone. */
  mail_in_done: {
    household_id: string;
    mail_key: string;
    done_at: GeneratedTimestamp;
  };

  device: {
    id: Generated<string>;
    household_id: string;
    account_id: string;
    kind: Generated<'web_push' | 'unified_push' | 'apns' | 'fcm'>;
    endpoint: string;
    p256dh: string | null;
    auth: string | null;
    label: string | null;
    user_agent: string | null;
    created_at: GeneratedTimestamp;
    last_used_at: Timestamp | null;
    failed_at: Timestamp | null;
    fail_reason: string | null;
    /** The sign-in that turned it on; pushes stop when it ends (0020). */
    session_id: Generated<string | null>;
    /** The app installation that registered it (0029). */
    installation_id: Generated<string | null>;
    /** Transient failures in a row; the tenth marks it failed (0029). */
    consecutive_failures: Generated<number>;
  };

  smtp_settings: {
    household_id: string;
    provider: string | null;
    host: string;
    port: Generated<number>;
    secure: Generated<boolean>;
    username: string | null;
    password_encrypted: Buffer | null;
    from_name: Generated<string>;
    from_email: string;
    status: Generated<'untested' | 'ok' | 'failed'>;
    last_verified_at: Timestamp | null;
    last_error: string | null;
    updated_at: GeneratedTimestamp;
  };

  /**
   * A person's own cabinet (0097, 0.9.0, C1): their layout of cabinets,
   * drawers and folders, each folder a saved filter of GET /documents.
   * Theirs alone; `version` counts each save.
   */
  cabinet_layout: {
    household_id: string;
    member_id: string;
    layout: ColumnType<unknown, string, string>;
    version: Generated<number>;
    updated_at: GeneratedTimestamp;
  };

  /**
   * A paper pinned into one of a person's own folders by hand (0099, 0.9.0,
   * C2): theirs alone, gone with the paper or their layout. Shown only
   * while they may still open the paper.
   */
  cabinet_pin: {
    household_id: string;
    member_id: string;
    folder_id: string;
    document_id: string;
    pinned_at: GeneratedTimestamp;
  };

  /**
   * A document somebody opened, and when they last did (0132,
   * 0.9.0-dev.102): theirs alone, the newest 50 kept, gone with the paper or
   * with them. Listed only while they may still open the paper.
   */
  document_recent_open: {
    household_id: string;
    member_id: string;
    document_id: string;
    opened_at: GeneratedTimestamp;
  };

  /**
   * When a tag was last put on a document (0133, 0.9.0-dev.103): written
   * by the database alone, as tags change; read only beside the documents
   * the reader can see, for the tags they used most recently.
   */
  document_tag_use: {
    household_id: string;
    document_id: string;
    tag_key: string;
    used_at: GeneratedTimestamp;
  };

  /**
   * The household's "Same as" list (0129, 0.9.0-dev.91): an issuer key said
   * to be the same issuer as another, one level only. Read by the household,
   * written by owners and adults.
   */
  issuer_alias: {
    household_id: string;
    from_key: string;
    to_key: string;
    /** The keys it followed before a join moved it, the nearest first: what a separation puts back. */
    path: ColumnType<string[], string[] | undefined, string[]>;
    created_by: string | null;
    created_at: GeneratedTimestamp;
  };

  /** Two issuer keys said to be separate (0129): never suggested as one again. */
  issuer_apart: {
    household_id: string;
    a_key: string;
    b_key: string;
    created_by: string | null;
    created_at: GeneratedTimestamp;
  };

  /**
   * An Idempotency-Key sent with POST /documents (0100, 0.9.0-dev.45): what
   * the first request was (a hash) and the document it made, its account's
   * alone, for 24 hours. Written in the transaction that makes the document.
   */
  create_idempotency: {
    household_id: string;
    account_id: string;
    member_id: string;
    idempotency_key: string;
    request_fingerprint: string;
    /** Null only inside the transaction that is making it. */
    document_id: string | null;
    status: ColumnType<number, number | undefined, number>;
    created_at: GeneratedTimestamp;
  };

  /**
   * A caregiver for somebody's medical papers (0098, 0.9.0, H1b): while it
   * is live and kept by its person, the caregiver reads that person's
   * Medical papers, their Only me ones included, and writes none of them
   * (`caregiver_reads`). The person, the caregiver and the owners are given
   * it.
   */
  caregiver_grant: {
    id: Generated<string>;
    household_id: string;
    person_member_id: string;
    caregiver_member_id: string;
    granted_by: string | null;
    granted_at: GeneratedTimestamp;
    person_confirmed_at: ColumnType<
      Date | null,
      Date | string | null | undefined,
      Date | string | null
    >;
    revoked_at: ColumnType<Date | null, Date | string | null | undefined, Date | string | null>;
    revoked_by: ColumnType<string | null, string | null | undefined, string | null>;
  };

  /**
   * A caregiver's look at a paper a grant gave them (0098): written by
   * `record_caregiver_view` alone, and given to the person it was about.
   */
  caregiver_view: {
    id: Generated<string>;
    household_id: string;
    grant_id: string;
    person_member_id: string;
    caregiver_member_id: string;
    document_id: string;
    action: 'opened' | 'downloaded' | 'previewed';
    at: GeneratedTimestamp;
  };

  /**
   * The one question somebody is asked as they turn 18 with Medical papers
   * the family can see (0098, H1b): keep them as they are, or make them
   * Only me. Asked by the vault, answered once.
   */
  grown_up_question: {
    household_id: string;
    member_id: string;
    turned_on: ColumnType<string, string, string>;
    asked_at: GeneratedTimestamp;
    answered_at: ColumnType<Date | null, Date | string | null | undefined, Date | string | null>;
    answer: ColumnType<
      'keep' | 'only_me' | null,
      'keep' | 'only_me' | null | undefined,
      'keep' | 'only_me' | null
    >;
    answered_by: ColumnType<string | null, string | null | undefined, string | null>;
    made_private: ColumnType<number, number | undefined, number>;
  };

  notification_preference: {
    account_id: string;
    household_id: string;
    daily_push: Generated<boolean>;
    daily_email: Generated<boolean>;
    weekly_email: Generated<boolean>;
    /** Notifications by text (0086, SMS2): each off until turned on. */
    daily_text: Generated<boolean>;
    alerts_text: Generated<boolean>;
    share_opened_text: Generated<boolean>;
    /** Quiet hours on the family's clock, as Postgres gives a time: "21:00:00". */
    quiet_from: Generated<string>;
    quiet_to: Generated<string>;
    /**
     * Their own wording for what is sent to them (0093, H2): null as the
     * household says, else one more choice beside it (the union).
     */
    neutral_wording: ColumnType<
      'health' | 'sensitive' | 'all' | null,
      'health' | 'sensitive' | 'all' | null | undefined,
      'health' | 'sensitive' | 'all' | null
    >;
  };

  suggestion_rule: {
    key: string;
    condition: ColumnType<unknown, string, string>;
    suggests_type: string;
    scope: 'household' | 'per_member';
    quantity: ColumnType<unknown, string, string>;
    noun: string;
    why: string;
    sort_order: Generated<number>;
    enabled: Generated<boolean>;
  };

  suggestion_dismissal: {
    household_id: string;
    rule_key: string;
    member_id: string | null;
    dismissed_at: Generated<Date>;
    dismissed_by: string | null;
  };

  /** Events a phone reported, each received once per account (0028). */
  client_event_receipt: {
    household_id: string;
    account_id: string;
    event_id: string;
    received_at: GeneratedTimestamp;
  };

  /** A session's phone has kept this version (0028): the vault's own record. */
  offline_fill: {
    household_id: string;
    session_id: string;
    version_id: string;
    filled_at: GeneratedTimestamp;
  };

  audit_event: {
    id: Generated<number>;
    household_id: string;
    actor_account_id: string | null;
    actor_label: string | null;
    action: string;
    object_type: string | null;
    object_id: string | null;
    detail: GeneratedJson;
    ip: string | null;
    at: GeneratedTimestamp;
    prev_hash: Buffer | null;
    hash: Buffer;
  };

  /**
   * How the vault reaches the household's SMS Gate (0084, 0.9.0 SMS1): its
   * password sealed under a master-derived key, never returned. An owner's
   * alone; whether a test passed is the vault's word.
   */
  sms_settings: {
    household_id: string;
    /** Who sends the texts (0118, 0.9.0-dev.71). */
    provider: Generated<'sms_gate' | 'twilio'>;
    /** SMS Gate's; null for Twilio (0118). */
    mode: 'local' | 'cloud' | 'private' | null;
    base_url: string | null;
    username: string | null;
    password_encrypted: Buffer | null;
    /** Twilio's (0118): the Auth Token sealed as SMS Gate's password is. */
    twilio_account_sid: string | null;
    twilio_from: string | null;
    twilio_messaging_service_sid: string | null;
    twilio_token_encrypted: Buffer | null;
    country: Generated<string>;
    monthly_cap: Generated<number>;
    status: Generated<'untested' | 'ok' | 'failed'>;
    last_verified_at: Timestamp | null;
    last_error: string | null;
    updated_by: string | null;
    updated_at: GeneratedTimestamp;
  };

  /**
   * The household's AI reader, set in Settings (0089, 0.9.0 AIR1): its API
   * key sealed under a master-derived key, never returned. An owner's alone;
   * whether a Test passed, and where it found it runs, are the vault's word.
   */
  ai_reader: {
    household_id: string;
    kind: 'ollama' | 'anthropic' | 'openai_compatible';
    base_url: string | null;
    model: string;
    timeout_seconds: Generated<number>;
    runs_at: 'own_network' | 'cloud';
    api_key_encrypted: Buffer | null;
    api_key_last4: string | null;
    monthly_cap: Generated<number>;
    status: Generated<'untested' | 'ok' | 'failed'>;
    last_tested_at: Timestamp | null;
    last_problem: string | null;
    /** The hosted edition's rule, stamped as it was saved (AIR1 review, S1). */
    https_only: Generated<boolean>;
    /** A Test has passed at this kind and address (AIR1 review, S2): the vault's word. */
    address_proven: Generated<boolean>;
    /**
     * The owner's word that an OpenAI-compatible reader is on the
     * household's own network (0092, AIR3, decision 2): it counts as one only
     * at a private address too.
     */
    own_network: Generated<boolean>;
    updated_by: string | null;
    updated_at: GeneratedTimestamp;
  };

  /**
   * One row for each paper an AI reader was asked about (0092, AIR3,
   * decision 11): which reader, which paper, when and how long — never a
   * word. What the monthly cap counts. The owners' to read, the vault's to write.
   */
  ai_reader_send: {
    id: Generated<string>;
    household_id: string;
    kind: 'ollama' | 'anthropic' | 'openai_compatible';
    runs_at: 'own_network' | 'cloud';
    incoming_file_id: string | null;
    document_id: string | null;
    purpose: 'item' | 'check';
    sent_at: GeneratedTimestamp;
    ms: number | null;
    outcome: 'read' | 'without' | 'not_sent' | null;
  };

  /** The month an 80% email went to the owners (0092, AIR3): one a household a month. */
  ai_reader_cap_warning: {
    household_id: string;
    /** The first day of the month on the household's calendar, as the database's date. */
    month: ColumnType<string, string, never>;
    warned_at: GeneratedTimestamp;
  };

  /**
   * The bucket the nightly backups are copied to (0123): an owner's alone.
   * Its secret sealed (MASTER_SEALED); whether a test passed, and what
   * became of each copy, the vault's to say.
   */
  backup_offsite: {
    household_id: string;
    endpoint: string | null;
    region: string | null;
    bucket: string;
    prefix: string | null;
    path_style: Generated<boolean>;
    access_key_id: string;
    secret_encrypted: Buffer | null;
    retain_count: Generated<number>;
    enabled: Generated<boolean>;
    enabled_at: Timestamp | null;
    status: Generated<'untested' | 'ok' | 'failed'>;
    last_tested_at: Timestamp | null;
    test_problem: string | null;
    /** Whether the key may delete there, as the last test found; null until one passed. */
    can_delete: boolean | null;
    last_attempt_at: Timestamp | null;
    last_copy_at: Timestamp | null;
    last_copy_object: string | null;
    last_copy_bytes: ColumnType<string | null, number | string | null, number | string | null>;
    last_result: 'ok' | 'failed' | null;
    last_problem: string | null;
    alerted_at: Timestamp | null;
    updated_by: string | null;
    updated_at: GeneratedTimestamp;
  };

  /** Somebody's mobile number, as E.164, and when its code confirmed it (0084): theirs and the owners'. */
  member_phone: {
    member_id: string;
    household_id: string;
    number: string;
    confirmed_at: Timestamp | null;
    updated_by: string | null;
    updated_at: GeneratedTimestamp;
  };

  /** A code texted to confirm a number (0084): its HMAC, never the code. The vault's alone. */
  phone_code: {
    id: string;
    household_id: string;
    member_id: string;
    number: string;
    code_hash: Buffer;
    sent_at: GeneratedTimestamp;
    expires_at: Timestamp;
    attempts: Generated<number>;
    used_at: Timestamp | null;
  };

  /**
   * A code texted to somebody's own confirmed number (0088, SMS3), for a
   * reset, a sign-in or a step-up: its HMAC, never the code. The vault's alone.
   */
  sms_code: {
    id: string;
    household_id: string;
    account_id: string;
    member_id: string;
    purpose: 'reset' | 'sign_in' | 'step_up';
    number: string;
    code_hash: Buffer;
    sent_at: GeneratedTimestamp;
    expires_at: Timestamp;
    attempts: Generated<number>;
    used_at: Timestamp | null;
  };

  /**
   * A person's recovery codes (0134, 0.9.0-dev.104): each an Argon2id hash,
   * never the code, used once. The vault's alone.
   */
  recovery_code: {
    id: Generated<string>;
    household_id: string;
    account_id: string;
    member_id: string;
    code_hash: Buffer;
    made_at: GeneratedTimestamp;
    used_at: Timestamp | null;
  };

  /**
   * A person's security questions and their answers (0134, 0.9.0-dev.104):
   * the answers as Argon2id hashes of their normalised words, and the wrong
   * tries counted. The vault's alone.
   */
  security_answer: {
    account_id: string;
    household_id: string;
    member_id: string;
    questions: ColumnType<unknown, string, string>;
    answer_hashes: string[];
    set_at: GeneratedTimestamp;
    tries: Generated<number>;
    tries_since: Timestamp | null;
    refused_until: Timestamp | null;
  };

  /** Each text the vault asked SMS Gate to send (0084): never its words. The owners' to read. */
  sms_message: {
    id: Generated<string>;
    household_id: string;
    member_id: string | null;
    number_tail: string;
    kind: SmsKind;
    provider_id: string | null;
    state: Generated<'pending' | 'processed' | 'sent' | 'delivered' | 'failed' | 'not_sent'>;
    error: string | null;
    created_at: GeneratedTimestamp;
    updated_at: GeneratedTimestamp;
  };
}

export type Db = Kysely<Schema>;

// A `date` column is a calendar day, not an instant: keep it as the
// 'YYYY-MM-DD' string Postgres sends rather than a local-midnight Date
// that shifts by the machine's time-zone offset. (OID 1082 = date.)
pg.types.setTypeParser(1082, (v: string) => v);

export function createPool(connectionString: string, max = 10): pg.Pool {
  const pool = new pg.Pool({ connectionString, max });
  // An idle connection the server ends — a restart, a failover, a database
  // dropped with force (a restore drill's) — is an 'error' on the pool.
  // Unheard, it is an uncaught exception that takes the process down; the
  // pool has already let the connection go and opens another when asked.
  pool.on('error', (err) => {
    console.warn(`[db] an idle connection was ended: ${err.message}`);
  });
  return pool;
}

export function createDb(pool: pg.Pool): Db {
  return new Kysely<Schema>({ dialect: new PostgresDialect({ pool }) });
}

/**
 * Who a transaction is for. The database is told, and its policies (0030)
 * answer each kind of caller differently in the document tables:
 * - `account`: somebody signed in, as the member and role they hold —
 *   what the application's rules allow;
 * - `system`: the vault itself — the worker's jobs, and the few lookups
 *   that must happen before any caller is known — everything;
 * - `link`: whoever holds a share link, once the link is found — its one
 *   document, or what it gives of its collection (5.19), while the link is
 *   live; of the household's other tables, only what its page names;
 * - `upload`: whoever holds an upload request's link — its own request,
 *   and the files of its own session (0044);
 * - `anonymous`: a caller not yet known — a sign-in page, an invitation,
 *   a reset — nothing.
 *
 * A transaction that names nobody is given nothing.
 */
export type Actor =
  /**
   * `sessionId`, when known, is the session asking (0052's app_session()):
   * a write that waited for a reset or a lock ending it gains nothing.
   */
  | { kind: 'account'; accountId: string; memberId: string; role: Role; sessionId?: string }
  | { kind: 'system' }
  | { kind: 'link'; shareId: string }
  /**
   * Whoever holds an upload request's link (0044): its own request, and,
   * once an Open has given it one, its own session, whose files alone it
   * reaches.
   */
  | { kind: 'upload'; requestId: string; sessionId?: string }
  /**
   * A connected app reading (0110, APP2): the documents it may read now and
   * their current files, and nothing at all of any other table.
   */
  | { kind: 'connected_app'; appId: string }
  | { kind: 'anonymous' };

/**
 * Anybody but the vault itself. Only `withSystem` acts as the vault, so the
 * calls that do can be counted (5.6's allow-list) and none slips through
 * `withScope` (5.5 review).
 */
export type CallerActor = Exclude<Actor, { kind: 'system' }>;

/** A caller not yet known. */
export const ANONYMOUS: CallerActor = Object.freeze({ kind: 'anonymous' });

/**
 * The tenant context for a transaction. Row-level-security policies read
 * `app.household_id`. `app.account_id` also lets an account see its own
 * memberships before a household is chosen: an account actor sets it for
 * itself, and `accountId` sets it for a caller that is not one yet
 * (sign-in, a reset).
 *
 * The actor is required, so a transaction cannot forget to say who it is for.
 */
export interface Scope {
  householdId?: string;
  accountId?: string;
  actor: CallerActor;
}

/** What the database is told about somebody signed in. */
export interface ScopePrincipal {
  householdId: string;
  accountId: string;
  memberId: string;
  role: Role;
  /** The session asking, when there is one: told to the database too (0052). */
  sessionId?: string;
}

/**
 * Runs `fn` inside a transaction with the scope settings applied for its
 * duration. `set_config(..., true)` is transaction-local, so nothing leaks
 * to the next borrower of the pooled connection.
 *
 * Every setting is written, empty when it does not apply: a value somebody
 * set on the connection itself cannot show through.
 */
export function withScope<T>(db: Db, scope: Scope, fn: (trx: Db) => Promise<T>): Promise<T> {
  // Its type already keeps the vault itself out; this keeps a cast
  // (`{ kind: 'system' } as never`) from bringing it back in.
  if ((scope.actor as Actor).kind === 'system') {
    return Promise.reject(new Error('only withSystem acts as the vault itself'));
  }
  return inScope(db, scope, fn);
}

/** The one place any actor, the vault included, reaches the settings. */
async function inScope<T>(
  db: Db,
  scope: { householdId?: string; accountId?: string; actor: Actor },
  fn: (trx: Db) => Promise<T>,
): Promise<T> {
  const { actor } = scope;
  const account = actor.kind === 'account' ? actor : null;
  return db.transaction().execute(async (trx) => {
    await sql`select
      set_config('app.household_id', ${scope.householdId ?? ''}, true),
      set_config('app.actor', ${actor.kind}, true),
      set_config('app.account_id', ${account?.accountId ?? scope.accountId ?? ''}, true),
      set_config('app.member_id', ${account?.memberId ?? ''}, true),
      set_config('app.role', ${account?.role ?? ''}, true),
      set_config('app.share_id', ${actor.kind === 'link' ? actor.shareId : ''}, true),
      set_config('app.upload_request_id', ${actor.kind === 'upload' ? actor.requestId : ''}, true),
      set_config('app.upload_session_id', ${actor.kind === 'upload' ? (actor.sessionId ?? '') : ''}, true),
      set_config('app.session_id', ${account?.sessionId ?? ''}, true),
      set_config('app.connected_app_id', ${actor.kind === 'connected_app' ? actor.appId : ''}, true)
    `.execute(trx);
    return fn(trx);
  });
}

/** Somebody signed in, in their own household, as the member and role they hold. */
export function withPrincipal<T>(
  db: Db,
  principal: ScopePrincipal,
  fn: (trx: Db) => Promise<T>,
): Promise<T> {
  const { householdId, accountId, memberId, role, sessionId } = principal;
  return withScope(
    db,
    {
      householdId,
      actor: { kind: 'account', accountId, memberId, role, ...(sessionId ? { sessionId } : {}) },
    },
    fn,
  );
}

/**
 * The vault itself, in one household: the worker's jobs, and the lookups
 * that must happen before a caller is known. Whatever runs here answers to
 * no member's limits, so the API calls it only where it must.
 */
export function withSystem<T>(
  db: Db,
  householdId: string,
  fn: (trx: Db) => Promise<T>,
): Promise<T> {
  return inScope(db, { householdId, actor: { kind: 'system' } }, fn);
}

/**
 * Reads as somebody signed in, inside a transaction of the vault's own
 * (5.32): what the database gives that person — their restriction applied —
 * and nothing more. The worker builds each person's digest this way, so
 * nothing it sends them comes from outside what they may see.
 *
 * Only for reading. It runs in a savepoint that is always rolled back: the
 * settings go back to what they were (the vault's), and anything `fn` wrote
 * is undone with them. The household stays the transaction's own.
 */
export async function readAs<T>(
  trx: Db,
  who: Omit<ScopePrincipal, 'householdId'>,
  fn: (trx: Db) => Promise<T>,
): Promise<T> {
  // Only from the vault's own: anybody else would be reading as somebody
  // they are not.
  const { rows } = await sql<{ actor: string | null }>`
    select nullif(current_setting('app.actor', true), '') as actor`.execute(trx);
  if (rows[0]?.actor !== 'system') {
    throw new Error('readAs is only for a transaction of the vault itself');
  }
  await sql`savepoint fdv_read_as`.execute(trx);
  try {
    // Marked, so that a test listening for every scope opened can tell this
    // narrowing inside the vault's own transaction from a scope of its own.
    await sql`select /* fdv:read-as */
      set_config('app.actor', 'account', true),
      set_config('app.account_id', ${who.accountId}, true),
      set_config('app.member_id', ${who.memberId}, true),
      set_config('app.role', ${who.role}, true),
      set_config('app.share_id', '', true),
      set_config('app.upload_request_id', '', true),
      set_config('app.upload_session_id', '', true),
      set_config('app.session_id', ${who.sessionId ?? ''}, true),
      set_config('app.connected_app_id', '', true)
    `.execute(trx);
    return await fn(trx);
  } finally {
    await sql`rollback to savepoint fdv_read_as`.execute(trx);
    await sql`release savepoint fdv_read_as`.execute(trx);
  }
}

/**
 * Acts as another person of the same household for a part of a transaction
 * of somebody signed in (0.9.0, APP5): what a connected app sends to the
 * Inbox of the person it is about is that person's own upload, in their own
 * transaction, while the app's own rows — its caps, the send's state, the
 * activity log's line — are written as the app's person, in the same
 * transaction, so both land or neither does. Each is given exactly what the
 * database gives that person; nobody is given more than they would alone.
 *
 * In a savepoint: the settings go back to the transaction's own afterwards,
 * whatever `fn` did; what `fn` wrote is kept when it succeeds, and undone
 * with the settings when it throws. Only from a transaction of somebody
 * signed in, never the vault's; the household stays the transaction's own.
 */
export async function actAs<T>(
  trx: Db,
  who: Omit<ScopePrincipal, 'householdId'>,
  fn: (trx: Db) => Promise<T>,
): Promise<T> {
  const { rows } = await sql<{
    actor: string | null;
    account: string;
    member: string;
    role: string;
    session: string;
  }>`select /* fdv:act-as */ nullif(current_setting('app.actor', true), '') as actor,
            coalesce(current_setting('app.account_id', true), '') as account,
            coalesce(current_setting('app.member_id', true), '') as member,
            coalesce(current_setting('app.role', true), '') as role,
            coalesce(current_setting('app.session_id', true), '') as session`.execute(trx);
  const was = rows[0];
  if (was?.actor !== 'account') {
    throw new Error('actAs is only for a transaction of somebody signed in');
  }
  if (was.account === who.accountId && was.member === who.memberId && was.role === who.role) {
    return fn(trx);
  }
  // Somebody of this household, as they are: their sign-in here, that
  // member, that role — never anybody the code only names.
  const { rows: here } = await sql<{ one: number }>`
    select /* fdv:act-as */ 1 as one
      from account_household
     where household_id = nullif(current_setting('app.household_id', true), '')::uuid
       and account_id = ${who.accountId}::uuid
       and member_id = ${who.memberId}::uuid
       and role::text = ${who.role}`.execute(trx);
  if (here.length === 0) {
    throw new Error('actAs is only for somebody of this household, as they are');
  }
  await sql`savepoint fdv_act_as`.execute(trx);
  try {
    await sql`select /* fdv:act-as */
      set_config('app.account_id', ${who.accountId}, true),
      set_config('app.member_id', ${who.memberId}, true),
      set_config('app.role', ${who.role}, true),
      set_config('app.session_id', ${who.sessionId ?? ''}, true)
    `.execute(trx);
    const out = await fn(trx);
    await sql`select /* fdv:act-as */
      set_config('app.account_id', ${was.account}, true),
      set_config('app.member_id', ${was.member}, true),
      set_config('app.role', ${was.role}, true),
      set_config('app.session_id', ${was.session}, true)
    `.execute(trx);
    await sql`release savepoint fdv_act_as`.execute(trx);
    return out;
  } catch (err) {
    // Undone, the settings with it: the transaction is its own person's again.
    await sql`rollback to savepoint fdv_act_as`.execute(trx).catch(() => undefined);
    await sql`release savepoint fdv_act_as`.execute(trx).catch(() => undefined);
    throw err;
  }
}

/**
 * The vault itself, for a part of a transaction of somebody signed in
 * (0.9.0, APP8): a connected app acting as itself has no person, so its own
 * rows — its row held and its caps counted, what became of a send, its
 * line in the activity log — are the vault's to write on its behalf, inside
 * the transaction of the person whose Inbox its file goes to, so both land
 * or neither does. That person's own writes stay theirs.
 *
 * In a savepoint, as `actAs`: the settings go back to the transaction's own
 * afterwards; what `fn` wrote is kept when it succeeds, and undone with the
 * settings when it throws. Only from a transaction of somebody signed in.
 */
export async function actAsVault<T>(trx: Db, fn: (trx: Db) => Promise<T>): Promise<T> {
  const { rows } = await sql<{
    actor: string | null;
    account: string;
    member: string;
    role: string;
    session: string;
  }>`select /* fdv:act-as-vault */ nullif(current_setting('app.actor', true), '') as actor,
            coalesce(current_setting('app.account_id', true), '') as account,
            coalesce(current_setting('app.member_id', true), '') as member,
            coalesce(current_setting('app.role', true), '') as role,
            coalesce(current_setting('app.session_id', true), '') as session`.execute(trx);
  const was = rows[0];
  if (was?.actor !== 'account') {
    throw new Error('actAsVault is only for a transaction of somebody signed in');
  }
  await sql`savepoint fdv_act_as_vault`.execute(trx);
  try {
    await sql`select /* fdv:act-as-vault */
      set_config('app.actor', 'system', true),
      set_config('app.account_id', '', true),
      set_config('app.member_id', '', true),
      set_config('app.role', '', true),
      set_config('app.session_id', '', true)
    `.execute(trx);
    const out = await fn(trx);
    await sql`select /* fdv:act-as-vault */
      set_config('app.actor', 'account', true),
      set_config('app.account_id', ${was.account}, true),
      set_config('app.member_id', ${was.member}, true),
      set_config('app.role', ${was.role}, true),
      set_config('app.session_id', ${was.session}, true)
    `.execute(trx);
    await sql`release savepoint fdv_act_as_vault`.execute(trx);
    return out;
  } catch (err) {
    await sql`rollback to savepoint fdv_act_as_vault`.execute(trx).catch(() => undefined);
    await sql`release savepoint fdv_act_as_vault`.execute(trx).catch(() => undefined);
    throw err;
  }
}

/**
 * Reads as a connected app, inside a transaction of the vault's own (0110,
 * APP2): what the database gives that app — the documents it may read now
 * and their current files — and nothing else. Every document an app is
 * answered with is read so, under the database's own rule; what the vault
 * then writes (its feed, the activity log) is written as itself, in the same
 * transaction, once this has rolled back.
 *
 * `zone` is the household's calendar, as the API has it: the lookback of a
 * grant counts from its today.
 *
 * Only for reading, in a savepoint that is always rolled back, as `readAs`.
 */
export async function readAsApp<T>(
  trx: Db,
  appId: string,
  zone: string,
  fn: (trx: Db) => Promise<T>,
): Promise<T> {
  const { rows } = await sql<{ actor: string | null }>`
    select nullif(current_setting('app.actor', true), '') as actor`.execute(trx);
  if (rows[0]?.actor !== 'system') {
    throw new Error('readAsApp is only for a transaction of the vault itself');
  }
  await sql`savepoint fdv_read_as_app`.execute(trx);
  try {
    await sql`select /* fdv:read-as-app */
      set_config('app.actor', 'connected_app', true),
      set_config('app.connected_app_id', ${appId}, true),
      set_config('app.zone', ${zone}, true),
      set_config('app.account_id', '', true),
      set_config('app.member_id', '', true),
      set_config('app.role', '', true),
      set_config('app.share_id', '', true),
      set_config('app.upload_request_id', '', true),
      set_config('app.upload_session_id', '', true),
      set_config('app.session_id', '', true)
    `.execute(trx);
    return await fn(trx);
  } finally {
    await sql`rollback to savepoint fdv_read_as_app`.execute(trx);
    await sql`release savepoint fdv_read_as_app`.execute(trx);
  }
}
