import {
  CATEGORY_LABELS,
  addMonths,
  apartPair,
  issuerGroupsOf,
  issuerRoot,
  aliasMap,
  joinAliases,
  leavingKey,
  separateAliases,
  type AliasRow,
  NO_ISSUER,
  sameAsSuggestions,
  storedIssuerKey,
  type IssuerGroups,
  type AppLinkSession,
  type AppKeyView,
  type ConnectedAppView,
  type SharedEmergency,
  type ShareOpening,
  type DocumentLinkOpening,
  type EmergencyFields,
  type EmergencyLink,
  type EmergencyView,
  type CaregiverGrantView,
  type CaregiverLook,
  type GrownUpQuestionView,
  type MyCaregivers,
  type PersonCaregivers,
  type CabinetLayout,
  type CabinetFromFolders,
  type CabinetPreview,
  type CabinetView,
  dividerKeyOf,
  dividerAsks,
  paperBehind,
  redrawCabinet,
  RedrawRefused,
  cabinetSize,
  drawnCabinets,
  structureProblem,
  shortName,
  type CabinetGroup,
  type CabinetPreviewAsk,
  shownDividers,
  type PinsMoved,
  sensitiveOf,
  SENSITIVE_FOLLOW_CONFIRM,
  SENSITIVE_SHARE_CONFIRM,
  sensitiveCollectionShareConfirm,
  checkItem,
  checklistMissing,
  itemAgain,
  readChecklist,
  savedItem,
  type ChecklistContext,
  type ChecklistDoc,
  type ChecklistItem,
  can,
  canChangeDetails,
  canEditIdentity,
  canonicalZone,
  canSee,
  canSeeIdentity,
  IDENTITY_EDIT_REFUSAL,
  IDENTITY_TOO_LONG,
  ONLY_ME_KEEP_REFUSED,
  identityAudienceRank,
  identityChanges,
  identityFilled,
  maskIdentity,
  mergeIdentityWrite,
  revealIdentity,
  type DetailSuggestions,
  type IdentityAudience,
  type IdentityAudienceView,
  type IdentityFields,
  type IdentityPart,
  type OwnLinkToEnd,
  type IdentityPartView,
  type Visibility,
  canSeeCollection,
  collectionItemHint,
  collectionShareItem,
  COLLECTION_SHARE_REASONS,
  inCollectionAudience,
  guestEndProblem,
  childBirthday,
  localToday,
  oldEnoughToSignIn,
  TOO_YOUNG,
  LOCK_MAX_DAYS,
  LOCK_NOTE_MAX,
  maskEmail,
  nextReminder,
  remindingDateOptional,
  REVIEW_NOTE,
  yearlyReviewOffered,
  resetCommand,
  reminderOf,
  restrictionSummary,
  roleChangeEffects,
  dropFileName,
  uploadRequestTypes,
  type AccessGrant,
  type DocumentTypeView,
  type MemberAccess,
  type MemberAccount,
  type MyRestriction,
  type OwnerResetResult,
  type ReminderProblem,
  type ResetNotice,
  type Role,
  type SmsMode,
  type Preferences,
  type SmsSettingsView,
  type OffsiteView,
  type SecurityHealthView,
  type OffsiteTestResult,
  type AiReaderView,
  type SmsState,
  type MfaChallenge,
  type TextCodeSettings,
  isDocumentSort,
  LOCATION_SORT_REFUSAL,
  seesLocation,
  statusRank,
  type DocumentSort,
  type BatchDefaults,
  type BatchItemView,
  type BatchLearning,
  type ActivityKind,
  type DevicePairingCode,
  type PairedDevice,
  normaliseTag,
  normaliseTags,
  tagDetail,
  tagKey,
  tagsProblem,
  noteFirstWords,
  NOTE_KIND,
  noteMatchWords,
  notePreview,
  wordingNeedsStepUp,
  myWordingNeedsStepUp,
  rulesInEffect,
  passwordRulesWeaker,
  type MyWording,
  type NeutralWording,
  type PasswordRules,
} from '@fdv/shared';
import { sha256Of } from './batch-upload.js';
import { vi } from 'vitest';

/**
 * An in-memory stand-in for the API, good enough to drive the screens.
 * Each test starts from `fresh()` and can tweak the state before rendering.
 */

/** Where a text went (0.9.0-dev.69), as the vault says it: the number's last three digits. */
const maskedNumber = (typed: string) => `•••• •••${typed.replace(/\D/g, '').slice(-3)}`;

/** What a link made here asks for besides itself (5.20), as the vault says it. */
function factorsOf(b: {
  with_pin?: boolean;
  with_password?: boolean;
  password?: string;
  code_email?: string;
  second_factor?: 'email' | 'sms';
  recipient_phone?: string;
  this_device_only?: boolean;
}) {
  // A code by text (SMS3): to the number typed, shown masked.
  const texted = b.second_factor === 'sms' && b.recipient_phone;
  return {
    protection: [
      ...(b.with_pin ? ['pin'] : b.with_password || b.password ? ['password'] : []),
      ...(b.code_email || texted ? ['code'] : []),
    ],
    code_to: texted
      ? `•••• •••${(b.recipient_phone ?? '').replace(/\D/g, '').slice(-3)}`
      : b.code_email
        ? maskEmail(b.code_email)
        : null,
    second_factor: texted ? ('sms' as const) : b.code_email ? ('email' as const) : null,
    this_device_only: b.this_device_only === true,
  };
}

/**
 * The request the page at /drop opens (5.22), as the vault keeps it: what
 * Open asks for, what it takes, and what this browser has sent.
 */
export interface FakeDrop {
  /** False once it is taken back, closed, past its end or locked: link_not_valid. */
  valid: boolean;
  /** Opened as many times as it allows. */
  usedUp?: boolean;
  /** Bound to another browser (this device only). */
  otherDevice?: boolean;
  /** A PIN in a password's place (0.9.0-dev.69): `pin` on Open. */
  pin?: string | null;
  password?: string | null;
  code?: string | null;
  codeTo?: string;
  codesSent?: number;
  thisDevice?: boolean;
  /** Wrong tries left before it locks; left out, plenty. */
  triesLeft?: number;
  title?: string;
  message?: string | null;
  items: Array<{ id: string; label: string }>;
  accept?: 'standard' | 'office';
  maxFiles?: number;
  maxBytes?: number;
  /** The vault's limit for one file. */
  maxFileBytes?: number;
  expiresAt?: string;
  /** This browser has it open: its cookie names a session that is live. */
  session: boolean;
  /**
   * Which session the browser's cookie names. Each Open makes another under
   * the same cookie name (5.21), so a second Open in one browser leaves the
   * first one's files where nothing can reach them.
   */
  sessionNo?: number;
  opens: number;
  /**
   * Every file in, of every session (all count against the request's room);
   * a session lists, removes and sends only its own, until Finish sends them.
   * A file with no session is the current one's.
   */
  files: Array<{
    id: string;
    name: string;
    content_type: string;
    byte_size: number;
    item_id: string | null;
    session?: number;
    submitted?: boolean;
  }>;
  /** Answer the next this-many calls with 503 busy. */
  busy?: number;
  /** The next this-many GET /drop/session never answer: the connection drops. */
  sessionDrops?: number;
  /** And the next this-many answer 503 busy. */
  sessionBusy?: number;
  /**
   * The browser's cookie under this request's name holds another request's
   * session: a vault before the 5.22 review's N522S-2 answered it as that one.
   */
  foreignSession?: boolean;
  /** What Finish sent. */
  finished?: { note: string | null; files: number };
  closeAfter?: boolean;
}

/** The request's id the page at /drop is given at Open. */
export const DROP_REQUEST_ID = '6f1c2b3a-9d8e-4c7b-8a6f-5e4d3c2b1a10';

export function freshDrop(over: Partial<FakeDrop> = {}): FakeDrop {
  return {
    valid: true,
    items: [
      { id: 'item-w2', label: 'W-2' },
      { id: 'item-1099', label: '1099' },
    ],
    message: 'Everything for the 2025 return, please.\nThe 1099s by Friday.',
    session: false,
    opens: 0,
    files: [],
    ...over,
  };
}

/** A collection of documents as the vault keeps it (0.5.12). The signed-in member is "me". */
export interface FakeCollection {
  id: string;
  name: string;
  description: string | null;
  audience: 'everyone' | 'teens' | 'adults' | 'only_me';
  owner_member_id: string | null;
  etag: string;
  /** The documents in it, by id, in the order they were put there. */
  items: string[];
  /** Shared outside by a link that still works (5.19); left out, it is not. */
  shared_outside?: { with: string[]; following: boolean } | null;
  /** Its checklist (0.9.0, C1), as its maker kept it. */
  checklist?: { items: ChecklistItem[]; saved_at: string } | null;
  /** Who manages it besides its maker (0.9.0): members of `state.members` ("me" among them). */
  managers?: Array<{
    member_id: string;
    may_change_audience: boolean;
    may_delete: boolean;
    may_choose_managers: boolean;
  }>;
}

export interface FakeState {
  /**
   * The documents this person opened, newest first (0.9.0-dev.102): GET
   * /me/recently-opened answers those in `documents`, out of the Trash; a
   * POST puts one first, as the vault does.
   */
  recentlyOpened?: string[];
  /** Emergency information (0.9.0, H4): said when a test asks. */
  emergency?: boolean;
  /** GET /members/{id}/emergency, by person: none is a 404, as the vault answers anybody not given it. */
  emergencyOf?: Record<string, EmergencyView>;
  /** GET /members/{id}/emergency/links, by person. */
  emergencyLinksOf?: Record<string, EmergencyLink[]>;
  /** What PUT /members/{id}/emergency was sent, and with which If-Match. */
  emergencyWrites?: Array<{ member: string; fields: EmergencyFields; ifMatch: string | null }>;
  /** What POST /members/{id}/emergency/links was sent. */
  emergencyLinksMade?: Array<{ member: string; body: Record<string, unknown> }>;
  /** Caregivers and turning 18 (0.9.0, H1b): said when a test asks. */
  caregivers?: boolean;
  /** Health's kinds and a yearly review (0.9.0, H3): said when a test asks. */
  healthKinds?: boolean;
  /**
   * Several as one ZIP (0.9.0, DL): said when a test asks. Each ask is kept
   * in `zipAsks`; with `zipSensitive`, one is refused `step_up_required`
   * (`download_sensitive`) while `stepUpNeeded`.
   */
  zipDownload?: boolean;
  zipSensitive?: boolean;
  zipAsks?: Array<{ path: string; document_ids?: string[] }>;
  /** GET /members/{id}/caregivers, by person: none is a 403, as the vault refuses anybody else. */
  caregiversOf?: Record<string, PersonCaregivers>;
  /** GET /caregivers. */
  myCaregivers?: MyCaregivers;
  /** GET /members/{me}/caregiver-views. */
  caregiverLooks?: CaregiverLook[];
  /** GET /grown-up/questions. */
  grownUp?: GrownUpQuestionView[];
  /** My cabinet (0.9.0, C1): said when a test asks. */
  cabinets?: boolean;
  /** Where the original is, as a place in a cabinet (0.9.0, C3): said when a test asks. */
  originalPlace?: boolean;
  /**
   * The folder a paper came from (0.9.0, C4): `features.source_folders`,
   * said when a test gives this; GET /cabinet/from-folders answers it.
   */
  fromFolders?: CabinetFromFolders;
  /**
   * Who opened a link, when (0.9.0, H5): `features.share_opens` and
   * `record_formats`, said when a test gives this; GET /shares/{id}/opens
   * answers each link's from here (by its id; left out, none), and GET
   * /documents/{id}/link-opens answers `docLinkOpens[id]`.
   */
  linkOpenings?: Record<string, ShareOpening[]>;
  docLinkOpens?: Record<string, DocumentLinkOpening[]>;
  /**
   * How long ended links and requests are kept (0.9.0, RQ):
   * `features.ended_sharing`, said when a test gives this; GET and PUT
   * /household/ended-sharing answer it, and PUT is recorded in `saves`.
   */
  endedSharing?: { days: 30 | 90 | 365 | null; saves?: unknown[] };
  /** Setup answers that the first owner must set up two-step sign-in first (0.9.0). */
  twoStepSetupAtSetup?: boolean;
  /**
   * The sign-in may only set up two-step sign-in (0.9.0): a password sign-in
   * says so, and everything but /me, step-up, passkeys and an authenticator
   * app's routes answers `403 two_step_setup_required`, until a code is confirmed.
   */
  twoStepSetupPending?: boolean;
  /**
   * Lock (0.9.0-dev.86): `features.session_lock`, said when a test gives it;
   * POST /auth/lock sets `locked`, and while it is set every call but the
   * lock screen's answers `423 session_locked`; POST /auth/unlock takes the
   * password `correct horse battery` or the code `123456` (`654320`: a code
   * used already). Each unlock asked for, as sent, in `unlocks`.
   */
  sessionLock?: boolean;
  locked?: boolean;
  unlocks?: unknown[];
  /**
   * Lock by itself after a while away (0.9.0-dev.87): `features.auto_lock`
   * and GET /me's `auto_lock_minutes`, said when a test gives a time (null,
   * Off); the household's time and one's own for Settings; each POST
   * /auth/lock's body as sent, in `lockBodies`; each POST /auth/still-here
   * counted in `stillHere`; and each request's background header, in `calls`.
   */
  autoLockMinutes?: number | null;
  /** A note's changes answered without its words where it asks (0.9.0-dev.87), as a restore's is. */
  withholdNoteWords?: boolean;
  autoLockHousehold?: number | null;
  autoLockMine?: number | null;
  lockBodies?: unknown[];
  stillHere?: number;
  /**
   * Why (0.9.0): `confirm` when a passkey or a code is set up and this
   * sign-in has not given it; `recovered` (0.9.0-dev.104) after a recovery
   * code or the security questions stood in.
   */
  twoStepReason?: 'enrol' | 'confirm' | 'recovered';
  /**
   * Getting back in (0.9.0-dev.104), said when a test gives it:
   * `features.recovery_codes` and `security_questions`; what a sign-in's
   * challenge offers in place of the second step (`ways`); a sign-in whose
   * code by text can't be sent (`textDown`: `409 text_code_unavailable`);
   * and the person's codes. The recovery code that works is "abcde-fghjk",
   * and the answers "Biscuit", "Paper round" and "Red Racer".
   */
  recovery?: {
    ways: Array<'recovery_code' | 'security_questions'>;
    textDown?: boolean;
    remaining?: number;
    madeAt?: string | null;
    secondStep?: boolean;
    madeCalls?: number;
    /** Making codes fails this many times first. */
    failMake?: number;
  };
  /** A password sign-in answers that the second step is the owner's passkey (0.9.0). */
  passkeySecondStep?: boolean;
  /**
   * The household's password rules: `features.password_rules`, GET and PUT
   * /household/password-rules, and a reset link's look, said when a test
   * gives them. Each PUT as sent, in `passwordRulesSaves`; one looser than
   * they were asks to confirm it's you while `stepUpNeeded`.
   */
  passwordRules?: PasswordRules;
  passwordRulesSaves?: unknown[];
  /**
   * A new sign-in password refused as the vault refuses it (`400
   * password_rules`), with these words: changing one, a reset, an
   * invitation accepted and setup.
   */
  passwordRefusal?: string;
  /** Whether every adult must have two-step sign-in (0.9.0): on unless a test says. */
  twoStepAdults?: boolean;
  /** Each PUT /household/two-step, as sent. */
  twoStepAdultSaves?: unknown[];
  /** limits.backup_retain_days (0.9.0, H5): left out, not said. */
  backupDays?: number | null;
  /** Each POST /documents/original-place, as sent. */
  placeAsks?: Array<{ document_ids: string[]; folder_id: string | null }>;
  /** The signed-in person's cabinet, as GET /cabinet gives it. */
  cabinet?: CabinetView;
  /**
   * What POST /cabinet/preview draws (0.9.0-dev.90): given, for a test of a
   * drawing too big to make from a few papers; else drawn from the papers,
   * as the vault draws it.
   */
  cabinetPreview?: (ask: CabinetPreviewAsk) => CabinetPreview | null;
  /**
   * The household's "Same as" list of issuers (0.9.0-dev.91), from → to,
   * and the pairs said to be separate, as the vault keeps them.
   */
  issuerAliases?: AliasRow[];
  issuerApart?: Array<[string, string]>;
  /** Each POST /issuers/same and /issuers/separate, as sent. */
  issuerChanges?: Array<{ how: 'same' | 'separate'; from: string; to: string }>;
  /** Each POST /cabinet/preview, as sent. */
  cabinetPreviewAsks?: CabinetPreviewAsk[];
  /** How many parts the vault has drawn: each new one's id. */
  cabinetDrawn?: number;
  /** Each PUT /cabinet, as sent. */
  cabinetSaves?: Array<{ layout: CabinetLayout; version: number; pins_moved?: PinsMoved[] }>;
  /** The signed-in person's pins (0.9.0, C2): which paper in which folder. */
  cabinetPins?: Array<{ folder_id: string; document_id: string }>;
  /** Each pin and unpin, as sent. */
  pinCalls?: Array<{ method: string; folder: string; ids: string[] }>;
  /** Each POST and DELETE of /documents/{id}/no-longer-needed (0.9.0), as sent. */
  unneededCalls?: Array<{ method: string; id: string; body: unknown }>;
  /** Refuse them so, to see what the dialog says. */
  unneededRefusal?: { status: number; code: string; message: string };
  /** Each POST and DELETE of /documents/{id}/renewal-under-way (0.9.0-dev.105), as sent. */
  underWayCalls?: Array<{ method: string; id: string; body: unknown }>;
  setupRequired: boolean;
  displayName: string;
  members: Array<Record<string, unknown>>;
  invitations: Array<Record<string, unknown> & { id: string }>;
  ownerChanges: Array<Record<string, unknown> & { id: string }>;
  shares: Array<Record<string, unknown> & { id: string }>;
  /**
   * What a link its maker may see again shows (0.9.0), by link id: the link,
   * and its PIN or password. One not here, though `revealable`, is answered
   * as a link made before the vault kept copies.
   */
  /** Each link the vault was asked to email (0.9.0): which, to whom, and the message. */
  linkEmails?: { share_id: string; to: string; message: string | null }[];
  /** Each request the vault was asked to email (16 Nov 2026): which, to whom, and the message. */
  requestEmails?: { request_id: string; to: string; message: string | null }[];
  /**
   * Each link, and each request, the vault was asked to text (0.9.0-dev.69):
   * which, and the number as typed. Texts go while `sms.view.ready`; a
   * number with fewer than 7 digits is refused (`phone_number_invalid`).
   */
  linkTexts?: { share_id: string; to: string }[];
  requestTexts?: { request_id: string; to: string }[];
  /** An older vault, with texts but not link texts (0.9.0-dev.69): false. */
  linkTextsOffered?: boolean;
  /** An older vault, whose requests ask for a password only (0.9.0-dev.69): false. */
  uploadRequestPin?: boolean;
  revealedShares?: Record<
    string,
    { link_token: string; link_url: string | null; pin?: string; password?: string }
  >;
  /**
   * What a request its maker may see again shows (0.9.0, LK), by request id.
   * One not here, though `revealable`, is answered as made before the vault
   * kept copies.
   */
  revealedRequests?: Record<
    string,
    { link_token: string; link_url: string | null; pin?: string; password?: string }
  >;
  activity: Array<{
    id: number;
    at: string;
    text: string;
    notable: boolean;
    document_id: string | null;
    /** Who did it, where the words name them; and what sort of thing (R4). */
    actor_member_id?: string | null;
    kind?: ActivityKind;
  }>;
  /** Answer GET /audit in pages of this many lines, with `next` (R4). */
  activityPage?: number;
  /**
   * One document's activity (0.9.0, DA): `features.document_activity`, said
   * when a test gives this; GET /documents/{id}/activity answers the lines
   * given for that id, paged as GET /audit is, and 404 for an id not here.
   */
  documentActivity?: Record<string, FakeState['activity']>;
  /**
   * The activity log as CSV (0.9.0-dev.82): `features.activity_export`,
   * said when a test gives this; GET /audit/export answers it as the file,
   * and each query it was asked with is kept in `activityCsvAsks`.
   */
  activityCsv?: string;
  activityCsvAsks?: string[];
  /** True: every document has had its "only you can open this" moment already. */
  privateNoticeShown: boolean;
  /**
   * The documents that have had it, each once, as the vault records it for
   * each document and person (private_notice); kept by the fake as it says it.
   */
  privateNoticesShown?: string[];
  /**
   * How many links somebody else made stop with each document made Only me,
   * by its id, as the vault counts them for each document (5.41): its
   * `others`. Left out, none.
   */
  othersLinksOf?: Record<string, number>;
  /**
   * 5.22: requests to send documents, as GET /upload-requests gives them
   * (UploadRequestView), newest first. Left out, none.
   */
  uploadRequests?: Array<Record<string, unknown> & { id: string }>;
  /** CreatedUploadRequest.link_url: the public-only site's link, when the vault has one. */
  dropLinkUrl?: string | null;
  /** The request the page at /drop opens (5.22); left out, a plain one that works. */
  drop?: FakeDrop;
  /** The password last set through either password route. */
  passwordChanged: string | null;
  /** The address the forgotten-password form was submitted with. */
  forgotFor: string | null;
  resetValid: boolean;
  resetByOperator: boolean;
  /** Set to require a PIN on the shared-document page. */
  sharePin: string | null;
  shareValid: boolean;
  /** Opens counted by /api/v1/shared/unlock (5.16), and whether this browser has one open. */
  shareOpens: number;
  shareSession: boolean;
  /** CreatedShare.link_url: the vault's FDV_PUBLIC_URL link, when it has one (5.16). */
  shareLinkUrl?: string | null;
  /**
   * The link the page at /s opens (5.18): to view or to download, how many
   * opens it has left (null: no limit; 0: used up), how many downloads, and
   * its pages when it is for viewing. Left out: to download, no limits.
   */
  sharePermission?: 'view' | 'download';
  shareOpensLeft?: number | null;
  shareDownloadsLeft?: number | null;
  sharePages?: {
    state: 'drawing' | 'ready' | 'failed';
    shown: number | null;
    total: number | null;
  };
  /** The newest version's kind of file, as GET /documents/{id}/versions says: a PDF when left out. */
  versionMime?: string;
  /** limits.share_max_days in the capability document (5.18 review); left out, not said. */
  shareMaxDays?: number;
  /** Whether this session has downloaded the shared document already (SharedItem.downloaded). */
  shareDownloaded?: boolean;
  /**
   * 5.20: `features.share_second_factor` (left out: said) and
   * `features.share_email_code` — the operator's mail server is set (left
   * out: not). And the link the page at /s opens: its password instead of a
   * PIN, the code it emails (to `shareCodeTo`, masked), whether it is for
   * one device, and whether this browser is another.
   */
  shareSecondFactor?: boolean;
  operatorMail?: boolean;
  sharePassword?: string | null;
  shareCode?: string | null;
  shareCodeTo?: string;
  /** The link's code comes by text (SMS3): the page is told `code_by: 'sms'`. */
  shareCodeByText?: boolean;
  /**
   * Codes by text (0.9.0, SMS3), with `sms` (whose `view.ready` says
   * whether texts go): `features.sms_codes`; the person's own settings
   * (GET and PUT /auth/text-codes), where a step-up's code would go
   * (`stepUpTextTo`), a sign-in that asks for a texted code
   * (`signInByText`: its MfaChallenge), and a reset's (`resetTextTo`).
   * Every texted code is 654321.
   */
  smsCodes?: boolean;
  textCodes?: TextCodeSettings;
  stepUpTextTo?: string | null;
  signInByText?: MfaChallenge;
  resetTextTo?: string | null;
  shareCodesSent?: number;
  /** The vault refuses the address a code would go to (validation_failed on code_email). */
  refuseCodeEmail?: boolean;
  shareDeviceOnly?: boolean;
  shareOtherDevice?: boolean;
  /** How many times /api/v1/shared/items was asked. */
  shareItemsAsked?: number;
  /** Answer the next this-many asks of /api/v1/shared/items with a 503. */
  shareItemsFailing?: number;
  documents: Array<Record<string, unknown>>;
  /**
   * Notes kept on their own (0.9.0, N1): `features.notes` when true, and
   * GET /notes, POST /documents for a note, and a link's note answered.
   * Left out, a vault from before them.
   */
  notes?: boolean;
  /** The link the page at /s opens is to a note (0.9.0, N1): its words. */
  shareNote?: { id: string; title: string; body: string };
  /** Hold a document's DELETE until this settles (5.1). */
  holdDelete?: Promise<void>;
  /**
   * Hold any request until the promise this gives for it settles (5.4): a
   * slow vault, for what happens on screen meanwhile. Undefined answers
   * at once.
   */
  hold?: (method: string, path: string) => Promise<void> | undefined;
  /**
   * A file sent on the page at /drop (5.22): its answer held until this
   * settles — after every byte has gone, or, with `dropCommitFirst`, with
   * the vault holding the file already while the browser still shows it
   * going (the 5.22 review's Stop pressed too late).
   */
  holdAnswer?: () => Promise<void> | undefined;
  dropCommitFirst?: boolean;
  /** The vault keeps the file, and its answer never reaches the browser (N522W-1). */
  dropAnswerLost?: boolean;
  /** The connection drops before the vault has the file. */
  dropConnectionLost?: boolean;
  /** Every byte goes, and then the connection, before the vault keeps it. */
  dropLostAfterBytes?: boolean;
  /** Answer GET /documents in pages of this many, with a cursor (5.1). */
  pageSize?: number;
  /**
   * Refuse a request as the vault would, by method and path (R2: one of many
   * documents an action is taken on, refused): the refusal, or undefined.
   */
  refuseWith?: (
    method: string,
    path: string,
  ) => { status: number; code: string; message: string; retryAfter?: number } | undefined;
  types: Array<Record<string, unknown>>;
  /** GET /document-attributes: the library a type's fields come from (0.5.6). */
  attributes?: Array<Record<string, unknown>>;
  /** GET /document-types/{key}/impact, by key; a kind not here has no documents (5.12). */
  impact?: Record<string, Record<string, unknown>>;
  /**
   * `features.reminder_dates` (0.5.16): a kind reminds from any date it
   * shows. Left out, the vault says it has them, as every vault since.
   */
  reminderDates?: boolean;
  /**
   * The reminders the vault holds, as GET /reminders gives them
   * (ReminderView): `due` ones by `?state=due`, `scheduled` and `snoozed`
   * ones by `?state=upcoming`. Left out, there are none.
   */
  reminders?: Array<Record<string, unknown>>;
  /**
   * The owners' reminders that somebody turned 13 (after 0.7.0), as GET
   * /reminders/people gives them (PersonReminderView): an owner is answered
   * them, anybody else 403. Dismissing one takes it away. Left out, none.
   */
  personReminders?: Array<Record<string, unknown> & { id: string }>;
  /**
   * The scanner folder (S3), as GET /watch-folder gives it to an owner
   * (WatchFolderView); `available` says /capabilities' watch_folder too. A
   * PUT sets `enabled` and `member_id` (409 while it is not available).
   * Left out, no folder: GET answers it unknown, and it is not offered.
   */
  watchFolder?: Record<string, unknown> & { available: boolean };
  /** "A scanned file couldn't be added", the reader's own (WatchNoticeView); left out, none. */
  watchNotices?: Array<Record<string, unknown> & { id: string }>;
  /**
   * The Reading check (0.9.0, R0), as GET /reading-checks gives them to an
   * owner (ReadingCheckView), newest first; and how many documents filed
   * through review they can see. POST adds one waiting (409 while one waits
   * or runs), cancel and DELETE as the vault; GET /reading-checks/{id}
   * answers `readingMisses[id]` to the check's own owner. Left out, the
   * feature is not said.
   */
  readingChecks?: Array<Record<string, unknown> & { id: string; state: string; mine: boolean }>;
  readingFiled?: number;
  /**
   * The household's reading model (0.9.0, R2), as GET /household/reading
   * gives it to an owner; PUT changes it (403 for anybody else). Left out,
   * the feature is not said.
   */
  readingModel?: boolean;
  /** Whether the worker has the model's weights loaded (the R2 review); left out, it has. */
  readingModelLoaded?: boolean;
  readingMisses?: Record<string, Array<Record<string, unknown>>>;
  /**
   * Email in (S4), as GET /mail-in gives it to an owner (MailInView);
   * `available` says /capabilities' mail_in too. A PUT sets `enabled` (409
   * while it is not available). Left out, no mailbox: GET answers it
   * unknown, and it is not offered.
   */
  mailIn?: Record<string, unknown> & { available: boolean; enabled: boolean };
  /**
   * The reader's own (MailInMine), as GET /mail-in/me gives it; left out,
   * `on` as mailIn says, from 'you@example.test', not confirmed. A viewer
   * is refused. POST /mail-in/me/code answers `mailInCode`.
   */
  mailInMine?: Record<string, unknown>;
  mailInCode?: string;
  /** The code POST /mail-in/me/confirm takes (one emailed to the reader); left out, K7QM-3XRP. */
  mailInEmailedCode?: string;
  /**
   * What the worker answers from Settings (0.9.0, O1), by kind, as GET
   * /settings-checks/{id} gives it once done: a Verify's (WatchVerifyResult)
   * by path, a browse's folders by path, a Test of the mailbox's
   * (MailInTestResult). Asked for, a check waits `checkWaits` looks (1 by
   * default) before it is answered; one with no answer here stays waiting.
   */
  verifyAnswers?: Record<string, Record<string, unknown>>;
  browseAnswers?: Record<string, string[]>;
  mailboxTestAnswer?: Record<string, unknown>;
  /** Test the local AI's answer (LocalAiTestResult, 0.9.0 R4). */
  localAiTestAnswer?: Record<string, unknown>;
  /**
   * The local AI (0.9.0, R4), as GET /household/reading gives it to an owner
   * (LocalAiSettingsView); a PUT sets `local_ai` (409 while it is not set
   * up), and anything but the switch is refused (422). Left out, the
   * feature is not said.
   */
  localAi?: { local_ai: boolean; local_ai_server: Record<string, unknown> };
  /** The bodies PUT /household/reading was sent, in order. */
  localAiPuts?: Array<Record<string, unknown>>;
  /**
   * The AI reader set in Settings (0.9.0, AIR1), as GET
   * /household/reading/ai-reader gives it to an owner (AiReaderView): said
   * as `features.ai_reader_settings` when given. A PUT saves it untested
   * (its key never kept, only its last four), DELETE forgets it; Test and
   * the models are asked of the worker (`aiReaderTestAnswer`,
   * `aiModelsAnswer`), and a Test that passes marks it ok.
   */
  aiReader?: AiReaderView;
  /** The bodies the AI reader was saved with, in order. */
  aiReaderSaves?: Array<Record<string, unknown>>;
  aiReaderTestAnswer?: Record<string, unknown>;
  aiModelsAnswer?: Record<string, unknown>;
  checkWaits?: number;
  /** What was asked of the worker, in order: kind and path. */
  checksAsked?: Array<{ kind: string; path: string | null }>;
  /** The bodies the mailbox was saved with (PUT /mail-in/mailbox), in order. */
  mailboxSaves?: Array<Record<string, unknown>>;
  /** The household as whose a document is, and whom a kind belongs to (0.9.0): said when true. */
  householdOwner?: boolean;
  /** Sensitive, per kind and per document (0.9.0, AIR2): said when true. */
  sensitive?: boolean;
  /**
   * What Sensitive protects (0.9.0, H1a): said when true. A sensitive
   * document's link, or a collection's with one ticked, is refused `409
   * sensitive_confirm` without `confirm_sensitive`; each link's body is kept
   * in `shareBodies`.
   */
  sensitiveProtects?: boolean;
  /** The bodies links were made with (H1a), in order. */
  shareBodies?: Array<Record<string, unknown>>;
  /** The bodies of POST /collections/{id}/items (H1a), in order. */
  collectionAdds?: Array<Record<string, unknown>>;
  /** Documents a collection's link that keeps up with it would send (H1a): asked about first. */
  followingSensitive?: string[];
  /**
   * Live links outside the family still giving a document, by id (H1a): an
   * edit that makes it sensitive says so (`sensitive_still_shared`), and
   * POST /documents/{id}/stop-sharing answers `stopSharing`.
   */
  liveLinks?: Record<string, number>;
  stopSharing?: { ended: number; left_out: number; kept: number };
  /** A kind made sensitive by default while its documents are shared (H1a): how many. */
  kindStillShared?: number;
  /** Paused links, by id, that give sensitive documents (H1a): turned back on only when asked. */
  resumeSensitive?: string[];
  /**
   * Text messages (0.9.0, SMS1): said when a test gives them. `settings` is
   * what GET /sms/settings answers (null: not set up); `test` what a test
   * answers, its view following; `phones` each person's number by member
   * id, with the code the fake texted it; `saves` the bodies PUT was sent.
   */
  sms?: {
    view: SmsSettingsView;
    test?: { ok: boolean; state: SmsState; words: string };
    phones?: Record<string, { masked: string; confirmed: boolean; code: string }>;
    saves?: Array<Record<string, unknown>>;
    tested?: string[];
  };
  /**
   * Settings → Backups (0.9.0-dev.76): said when a test gives it. `view` is
   * what GET /backups/offsite answers; `test` what the next test answers;
   * `saves` the bodies PUT was sent, `turned` each PUT …/enabled.
   */
  offsite?: {
    view: OffsiteView;
    test?: Omit<OffsiteTestResult, 'view'>;
    /** Whether the key a test finds may delete (true unless said). */
    canDelete?: boolean;
    saves?: Array<Record<string, unknown>>;
    turned?: boolean[];
  };
  /** Settings → System health (0.9.0-dev.78): said when a test gives it, what GET answers. */
  health?: SecurityHealthView;
  /** An older vault, with text messages but not notifications by them (SMS2): false. */
  smsNotifications?: boolean;
  /**
   * What GET /notifications/preferences answers, and what each PUT changes
   * (SMS2: texts and quiet hours too); `preferenceSaves` the bodies sent.
   * Left out, the vault's defaults.
   */
  preferences?: Preferences;
  preferenceSaves?: Array<Partial<Preferences>>;
  /**
   * The household's time zone, as GET /profile gives it: reminders fall due
   * on its calendar. Left out, 'UTC', the vault's default.
   */
  timezone?: string;
  /**
   * Whether `timezone` is an owner's choice or the server's default (0.9.0,
   * TZ), and that default (FDV_TIMEZONE): left out, the default, UTC.
   */
  timezoneSource?: 'household' | 'server_default';
  serverTimezone?: string;
  /** What PUT /household/timezone was sent, in order (0.9.0, TZ). */
  timezoneSaves?: Array<string | null>;
  /** GET /profile is answered only once this settles: a slow vault (the TZ review). */
  holdProfile?: Promise<void>;
  /** GET /profile answered 500, as a vault that fails to (the TZ review). */
  failProfile?: boolean;
  /** When a note saved here was written (5.35); left out, 26 Sept 2026, 10:05 UTC. */
  noteSavedAt?: string;
  /** Whether the household answered the wizard's questions, as GET /suggestions says; left out, yes. */
  profileAnswered?: boolean;
  /** The household's answers as GET /profile gives them (5.35); left out, none. */
  profile?: Record<string, unknown>;
  suggestions: Array<Record<string, unknown>>;
  /** Hits the second pass (FND-08) returns; matched on the snippet text. */
  sealed: Array<Record<string, unknown>>;
  passkeys: Array<{
    id: string;
    label: string | null;
    created_at: string;
    last_used_at: string | null;
    backed_up: boolean | null;
    transports: string[];
  }>;
  lastQuery?: string;
  /** True until a credential has been presented again (SEC-17). */
  stepUpNeeded: boolean;
  /** When an owner's request to remove for good is said to be made (5.24); left out, now. */
  purgeAskedAt?: string;
  /**
   * The owner's view of a sign-in (5.25): whether the signed-in owner has
   * two-step sign-in (left out: they do; false: a password alone, refused
   * the card, A54), each person's card by member id, and whether the card
   * asks for a passkey or a code first (a password does not do).
   */
  twoStep?: boolean;
  accounts?: Record<string, MemberAccount>;
  /**
   * A restricted viewer's restriction in a sentence, by member (5.32): what
   * "After a restore" shows beside a paused sign-in.
   */
  restrictions?: Record<string, string>;
  accountStepUp?: boolean;
  /**
   * `features.member_admin` (5.28): an owner locks and unlocks a sign-in,
   * and turns one a restore paused back on. Left out, the vault says so; a
   * card then says whether it is locked (`suspension`, null when not) and
   * how long a phone keeps its offline copies (`max_offline_days`, 90 when
   * the card does not say). False: a vault from before, whose cards say
   * neither, and whose After a restore lists no sign-ins.
   */
  memberAdmin?: boolean;
  /**
   * A password reset an owner starts (5.29): each POST
   * /members/{id}/password-reset that arrived, and the way it went — the
   * card's `reset_path` (a test sets it), or `resetGoes` when a test says the
   * vault found otherwise as it was done.
   */
  resetsStarted?: Array<{ id: string; body: unknown }>;
  resetGoes?: OwnerResetResult['path'];
  /** GET /me's `reset_notice` (5.29): an owner made a link to hand over for me. */
  resetNotice?: ResetNotice | null;
  /** GET /me's `handover_since` (5.29): when such a link was last used. */
  handoverSince?: string | null;
  /** Who made the reset link the page at /reset shows (5.29); left out, `resetByOperator` says. */
  resetIssuedBy?: 'self' | 'operator' | 'owner';
  /**
   * `features.sign_out_everywhere` (5.30): an owner signs somebody out
   * everywhere. Left out, the vault says so; false, a vault from before.
   */
  signOutEverywhere?: boolean;
  /** Every PATCH /members/{id} that arrived: whose, what, and the If-Match. */
  memberEdits?: Array<{ id: string; body: unknown; ifMatch: string | null }>;
  /**
   * The passport's pages as the vault drew them (0.4.12): how many, or a
   * kind it cannot draw; and how many more times a page is still "being
   * made" before it is ready.
   */
  pagesDrawn: number | 'unsupported';
  pagesPending: number;
  /** The passport's real length, which can be more than is drawn. */
  pageCount: number;
  /**
   * Refresh tokens rotate, and a spent one presented again ends the
   * session — as the real server does. Until 0.4.3 this fake handed back
   * the same token for ever, which is why no test ever caught the web app
   * refreshing twice at once and signing somebody out.
   */
  refreshToken: string;
  spentRefresh: string | null;
  sessionEnded: boolean;
  refreshCalls: number;
  /**
   * How each refresh came (0.9.0): with the cookie the vault set, as the
   * browser holds it (`state.refreshToken`), or with a token in the body —
   * one an older version kept in localStorage.
   */
  refreshesBy?: Array<'cookie' | 'body'>;
  /** The devices signed in, as GET /auth/sessions lists them; none unless a test says. */
  sessions?: Array<{
    id: string;
    current: boolean;
    user_agent: string | null;
    ip: string | null;
    created_at: string;
    last_used_at: string;
    label?: string;
  }>;
  /** Every request but the capability document fails, as if offline. */
  offline: boolean;
  /** False when the link has expired, been used or been revoked. */
  invitationValid: boolean;
  calls: Array<{ method: string; url: string; body?: unknown; headers?: Record<string, string> }>;
  /** Captures that fail as if the connection went, before the next succeeds. */
  captureFailures?: number;
  /** Captures that are stored, and then their answer is lost on the way back. */
  captureAnswersLost?: number;
  /** Upload keys that made a document, for GET /uploads/{key}. */
  uploads?: Record<string, string>;
  /** Every capture that arrived: its form fields in order, and its details. */
  captures?: Array<{ fields: string[]; metadata: Record<string, unknown> | null }>;
  /**
   * Collections of documents (5.15), kept as the vault keeps them (0.5.12).
   * Given, the vault has collections (`features.collections`); left out, it is a vault
   * from before them, and every collection route is unanswered.
   */
  collections?: FakeCollection[];
  /** Answer GET /collections/{id} in pages of this many, with a cursor. */
  collectionPageSize?: number;
  /**
   * A collection from a checklist (0.9.0, C1): `features.collection_checklist`
   * unless false; `unavailable`, every list is answered 503 as one the vault
   * could not read in time; and each POST .../checklist/add, as it came.
   */
  collectionChecklist?: boolean;
  /**
   * Collection managers (0.9.0, `features.collection_managers`): given with
   * collections unless false; each call to /collections/{id}/managers kept.
   */
  collectionManagers?: boolean;
  managerCalls?: Array<{ method: string; path: string; body: unknown }>;
  checklistUnavailable?: boolean;
  /** Answer a checklist kept with no lines as kept, as a vault before 0.9.0-dev.39 did. */
  checklistEmptyKept?: boolean;
  checklistAdds?: string[][];
  /**
   * People's photos (5.17c): how many GET /members a photo on its way waits
   * for before it is made (1: the next), whether the vault refuses it
   * instead, and every photo sent — its form's fields, in order, and its crop.
   */
  photoReadyAfter?: number;
  photoRefused?: boolean;
  photoUploads?: Array<{
    member: string;
    fields: string[];
    crop: Record<string, number> | null;
  }>;
  /**
   * `features.collection_shares` (5.19): a collection can be shared outside.
   * Left out, the vault says so when it has collections.
   */
  collectionShares?: boolean;
  /**
   * The link the page at /s opens is to a collection (5.19): its name, and
   * the documents it gives now. Left out, it is to one document.
   */
  shareCollection?: {
    name: string | null;
    /** A note among them (0.9.0, DL): `note`, with its words. */
    items: Array<{
      id: string;
      title: string;
      filename: string;
      note?: boolean;
      body?: string;
      /** Its size, as the page is told it: 1 KB unless a test says. */
      byte_size?: number;
    }>;
  };
  /**
   * GET /shared/items/download/check (DL review): each ask kept, by its
   * query; answered with this refusal while a test sets one.
   */
  shareZipChecks?: string[];
  shareZipRefuse?: { status: number; code: string; message: string };
  /** Refuse the signed-in ZIP's ticket so (DL review): `nothing_to_zip`, say. */
  zipRefuse?: { status: number; code: string; message: string };
  /** A link to a person's emergency information (0.9.0, H4): what its session shows. */
  shareEmergency?: SharedEmergency;
  /**
   * Files sent through a request, waiting to be looked at (5.23), as GET
   * /incoming gives them (IncomingFileView). Given, the vault says it has
   * upload requests (`features.upload_requests`); filing one makes a
   * document here, refusing one takes it away.
   */
  incoming?: Array<Record<string, unknown>>;
  /**
   * GET /documents/{id}/issuer-suggestions, by document id: who its pages
   * say issued it. A document not here answers 'unavailable'.
   */
  issuerSuggestions?: Record<
    string,
    {
      state: 'ready' | 'pending' | 'unavailable';
      items: Array<{ value: string; source: 'known' | 'page' }>;
    }
  >;
  /**
   * GET /documents/{id}/suggestions, by document id (5.37): what its pages
   * propose. Given, the vault says it suggests (`features.detail_suggestions`);
   * a document not here answers 'unavailable'. A field the document has a
   * value for by then is left out, as the vault leaves it.
   */
  detailSuggestions?: Record<string, DetailSuggestions>;
  /**
   * A document's older versions (0.9.0), by document id, newest first: listed
   * after its current one by GET /documents/{id}/versions, each with its own
   * details as the vault keeps them.
   */
  olderVersions?: Record<string, Array<Record<string, unknown>>>;
  /** POST /documents/{id}/renewal and …/undo as they were asked (0.9.0). */
  renewalCalls?: Array<{ path: string; body: unknown; etag: string | null }>;
  /** What the vault answers them instead, when a test says. */
  renewalRefusal?: { status: number; code: string; message: string };
  undoRenewalRefusal?: { status: number; code: string; message: string };
  /**
   * People's identity details (5.27, over 5.26's API), by member id: each
   * part's fields, as the vault keeps them sealed, and its version. Given,
   * the vault says it keeps them (`features.member_identity`). The one
   * signed in is "me"; another person's Only me part is not there for them.
   */
  identities?: Record<
    string,
    Partial<Record<IdentityPart, { fields: IdentityFields; version: number }>>
  >;
  /**
   * A sign-in given back comes back still locked, or still paused after a
   * restore (0059): the vault's answer says so.
   */
  signInKept?: 'locked' | 'restored';
  /**
   * Whether the household's Only me documents can be shared outside the
   * family (5.41); left out, on.
   */
  onlyMeShareable?: boolean;
  /**
   * Neutral wording in notifications and email (0.9.0, H2): said in
   * capabilities when a test gives it — the household's choice, and this
   * person's own. `saves` the bodies of each PUT, household's and theirs.
   * A household choice that names more asks a step-up while `stepUpNeeded`.
   */
  wording?: {
    household: NeutralWording;
    mine: MyWording;
    saves?: Array<{ to: 'household' | 'mine'; body: unknown }>;
  };
  /**
   * The signed-in person's own links that would still send a document they
   * make Only me (5.41): the vault asks which way first (409
   * links_choice_needed).
   */
  ownLinks?: OwnLinkToEnd[];
  /**
   * Each document's own such links, by its id, as the vault keeps them (R2:
   * many made Only me at once, some with links and some without). Where
   * given, a document's own are asked about, and `ownLinks` is not.
   */
  ownLinksOf?: Record<string, OwnLinkToEnd[]>;
  /** Who reads other people's shared identity details (A34); left out, the narrowest. */
  identityAudience?: IdentityAudience;
  /** A wider audience waiting its 72 hours. */
  identityPending?: IdentityAudienceView['pending'];
  /**
   * A PUT is refused as too long (422), as the vault refuses a part over
   * 128 KiB: every one, or only that part's.
   */
  identityTooLong?: boolean | IdentityPart;
  /** People with a sign-in who cannot sign in to be told of a wider audience: 409. */
  cannotBeTold?: string[];
  /**
   * `features.access_restrictions` (5.33): an owner limits what a viewer can
   * see. Left out, the vault says so; false, a vault from before.
   */
  accessRestrictions?: boolean;
  /** GET /me's `restriction` (5.33): what an owner limited me to. */
  myRestriction?: MyRestriction | null;
  /**
   * 5.34: GET /me's `kind` and `access_expires_at` (left out: of the
   * family), and the people outside the family, as GET /members?kind=guest
   * answers an owner. Each renewal (POST /members/{id}/renew) arrives in
   * `renewals`.
   */
  myKind?: 'family' | 'guest';
  myAccessEnd?: string | null;
  guests?: Array<Record<string, unknown> & { id: string }>;
  renewals?: Array<{ member_id: string; access_expires_at: string }>;
  /** What an invitation link's preview says over the usual one (5.34: a guest's). */
  invitationPreview?: Record<string, unknown>;
  /** Whom DELETE /members/{id}/sessions signed out everywhere, in order. */
  signedOut?: string[];
  /** People who keep Only me documents (5.33): limiting them asks the owner first. */
  keepsPrivate?: string[];
  /** Every PUT and DELETE /members/{id}/access that arrived, in order (5.33). */
  accessWrites?: Array<{ id: string; method: string; body: unknown }>;
  /** What putting documents in a collection says of who else will see them (5.33). */
  collectionWarnings?: string[];
  /**
   * Many documents at once (I1): the signed-in person's batches, as GET
   * /batches gives them, with their items (BatchItemView, `removed` once
   * removed). Given, the vault has batches (`features.batches`). A file
   * sent arrives as an item, its SHA-256 worked out; one named in
   * `batchRefuse` is refused as the vault would refuse it.
   */
  batches?: FakeBatch[];
  batchRefuse?: Record<string, { status: number; code: string; message: string }>;
  /** False: a vault from before the review queue (I3), with no Accept all Ready. */
  batchReview?: boolean;
  /** False: a vault from before 0.8.0 (S1), which adds no item as a new version of a document. */
  batchVersions?: boolean;
  /** False: a vault from before 0.8.0 (S2), which keeps no folder and refuses `relative_path`. */
  folderSuggestions?: boolean;
  /** Every item accept that arrived, with what it sent (I3: the card's body, untouched or not). */
  batchAccepts?: Array<{ item: string; body: Record<string, unknown> }>;
  /** An item whose accept is refused, as the vault would refuse it (I3: the error stays on the card). */
  acceptRefuse?: Record<string, { status: number; code: string; message: string }>;
  /** Every Accept all Ready that arrived (I3), and each Undo. */
  acceptReadyCalls?: Array<{ batch: string; item_ids?: string[] }>;
  undoCalls?: Array<{ batch: string; item_ids: string[] }>;
  /** An item Accept all Ready names as failed, with why (I3). */
  acceptReadyRefuse?: Record<string, { code: string; message: string }>;
  /** An item Undo keeps, with why (I3). */
  undoRefuse?: Record<string, { reason: string; message: string }>;
  /**
   * What the vault learned from the signed-in person's corrections (I4), as
   * GET /batches/learned answers it. Given, the vault learns
   * (`features.batch_learning`); DELETE empties it, and is counted.
   */
  learned?: BatchLearning;
  /** How many times Forget all arrived (I4). */
  forgotten?: number;
  /** GET /batches/learned refused, as the vault would refuse it (I4). */
  learnedRefuse?: { status: number; code: string; message: string };
  /** The vault's most for one file (`limits.max_upload_bytes`). */
  maxUploadBytes?: number;
  /** How many files sent by XMLHttpRequest were stopped part way (I1 review: a sign-out stops one). */
  xhrStopped?: number;
  /** How long an access token lasts, in seconds; 30 or less, every call refreshes it. */
  accessSeconds?: number;
  /** Whose session a refresh answers with: another tab signed in as somebody else (W535-07). */
  refreshMember?: string;
  /**
   * Computers that send scans (0.8.0, D1), as GET /paired-devices gives
   * them to an owner (`mine` for the signed-in person's own). Given, the
   * vault pairs them (`features.device_uploads`); DELETE revokes one.
   */
  computers?: PairedDevice[];
  /**
   * Connected apps (0.9.0, APP1), each as an owner sees it (`member_id`
   * 'me' is the signed-in person's own): given, the vault has them
   * (`features.connected_apps`). An adult is listed only theirs, with
   * `counts`; an owner every one, each with its `counts` — the app's totals
   * (0.9.0-dev.68). Connecting, a change that is
   * more than a new name, turning one on or back on, and adding a key ask
   * for a passkey or a code (`connect_app`) while `stepUpNeeded`.
   */
  connectedApps?: ConnectedAppView[];
  /** The operator published the app routes on the public-only site (FDV_PUBLIC_APPS). */
  appsPublic?: boolean;
  /**
   * A connected app's link opened in this browser (0.9.0, APP3): what the
   * `/a` page is shown, or, unsaid, `410 link_ended`; `'elsewhere'` is
   * `403 link_other_address`.
   */
  appLink?: AppLinkSession | 'elsewhere';
  /** Answer the next this-many asks of the link's session with a 503. */
  appLinkFailures?: number;
  /**
   * Tags you can use (0.9.0, T1): said when a test gives it — Settings →
   * Tags, rename, merge and delete (`features.tag_management`).
   */
  tagManagement?: boolean;
  /**
   * When each tag was put on each document (0.9.0-dev.103), by document id
   * and the tag as compared: a count that only goes up. Stamped before and
   * after every request, as the vault's database stamps them as tags
   * change; GET /tags?sort=recent lists the newest first.
   */
  tagUses?: Record<string, Record<string, number>>;
  tagUseTick?: number;
  /**
   * How many of a tag's documents the signed-in person may not change (a
   * teen's of the family's), by tag: GET /tags's `changeable` is the rest,
   * and a rename or a delete keeps it on them.
   */
  tagsNotMine?: Record<string, number>;
  /** Each rename and delete of a tag asked for (T1), as sent. */
  tagChanges?: Array<{ path: string; body: Record<string, unknown> }>;
  /** What POST /device-pairings answers: its code, and where the uploader comes from. */
  pairing?: Partial<DevicePairingCode>;
  /** How many codes were asked for. */
  pairings?: number;
  /** How many times a code was ended as its dialog closed. */
  pairingsEnded?: number;
  /** Computers paired by the app while a code is shown: added to the list as it is next asked. */
  pairedMeanwhile?: PairedDevice[];
}

/** A batch as the fake keeps it (I1): its items, removed ones marked so. */
export interface FakeBatch {
  id: string;
  name: string | null;
  created_at: string;
  ends_at: string;
  defaults: BatchDefaults;
  items: Array<
    BatchItemView & {
      removed?: boolean;
      key?: string;
      undo_until?: string;
      /** Added as a new version (S1): what the document held before, for an Undo. */
      prior?: { versions: number; identifier: unknown; issued: unknown; expires: unknown };
    }
  >;
}

/** What has to be said the first time a document is Only me (SEC-19), as the vault says it. */
export const PRIVATE_NOTICE_BODY =
  'Nobody can open it after you, unless you leave a key. Leaving a key with someone you trust is not built yet; when it is, this document will be on the list.';

export const TOKENS = {
  access_token: 'a.b.c',
  expires_in: 900,
  refresh_token: 'hh.secret',
  refresh_expires_in: 1,
  household_id: 'hh',
  member_id: 'me',
  role: 'owner',
  scopes_unlocked: ['household', 'adults', 'member'],
};

export const ME = {
  id: 'me',
  display_name: 'Mansoor Seikh',
  date_of_birth: null,
  relationship: null,
  is_deceased: false,
  colour: 0,
  has_account: true,
  role: 'owner',
  is_me: true,
  document_count: 1,
  photo: null,
  photo_status: null,
  can_change_photo: true,
};

export const PASSPORT = {
  id: 'doc-1',
  type_key: 'passport',
  title: "Mansoor's passport",
  owner_member_id: 'me',
  category: 'identity',
  visibility: 'household',
  issued: { date: '2021-03-14', precision: 'day' },
  expires: { date: '2031-03-31', precision: 'month' },
  identifier: '563914782',
  physical_location: 'Bedroom safe, top shelf',
  is_essential: true,
  tags: ['travel'],
  notes: null,
  extra: {},
  status: { value: 'active', label: 'Valid for 4 years 6 months' },
  versions: 1,
  latest_version_id: 'v-1',
  created_at: '2026-09-20T09:14:00Z',
  updated_at: '2026-09-20T09:14:00Z',
  deleted_at: null,
  // Filed by whoever is signed in (A72: a teen changes who sees only these).
  filed_by_me: true,
  etag: '"abc"',
};

/** A type named for who issued it: "Barclays statement, September 2026" (0.4.10). */
export const BANK_STATEMENT = {
  key: 'bank_statement',
  label: 'Bank / investment statement',
  category: 'financial',
  fields: [],
  expiry_driver: null,
  reminder_leads: [],
  usually_essential: false,
  default_visibility: 'adults',
  issued_by_label: 'Institution',
};

export const TYPES = [
  {
    key: 'passport',
    label: 'Passport',
    category: 'identity',
    fields: [],
    expiry_driver: 'expires_on',
    reminder_leads: [270, 180],
    usually_essential: true,
    default_visibility: 'household',
    issued_by_label: 'Issuing country',
  },
  {
    key: 'birth_certificate',
    label: 'Birth certificate',
    category: 'identity',
    fields: [],
    expiry_driver: null,
    reminder_leads: [],
    usually_essential: true,
    default_visibility: 'household',
    issued_by_label: null,
  },
  BANK_STATEMENT,
];

/** A statement from Barclays, for September 2026. */
export const STATEMENT = {
  ...PASSPORT,
  id: 'doc-2',
  type_key: 'bank_statement',
  title: 'Barclays statement, September 2026',
  category: 'financial',
  visibility: 'adults',
  issued: { date: '2026-09-30', precision: 'month' },
  expires: null,
  identifier: null,
  issued_by: 'Barclays',
  physical_location: null,
  is_essential: false,
  tags: [],
  status: { value: 'valid', label: 'Filed' },
  latest_version_id: 'v-2',
  etag: '"statement"',
};

/** A passkey already enrolled on some device. */
export const PASSKEY = {
  id: 'pk-1',
  label: "Mansoor's phone",
  created_at: '2026-09-20T09:14:00Z',
  last_used_at: null,
  backed_up: true,
  transports: ['internal'],
};

/** A hit that only the owner's own session can see. */
export const SEALED_HIT = {
  document_id: 'doc-sealed',
  title: 'Notes to myself',
  type_key: null,
  category: null,
  owner_member_id: 'me',
  status: { value: 'active', label: 'Filed' },
  snippet: 'Ask about the <em>estate</em> agent in March',
  matched_in: 'content',
  rank: 0,
};

/** A child in the household: the person a per-member suggestion is about. */
export const AISHA = {
  ...ME,
  id: 'm-0',
  display_name: 'Aisha',
  date_of_birth: '2016-04-02',
  is_me: false,
  has_account: false,
  role: null,
  colour: 1,
  document_count: 0,
};

/** A missing-document suggestion, as GET /suggestions returns it. */
export const MISSING_BIRTH_CERTIFICATE = {
  key: 'minor_needs_birth_certificate:m-0',
  rule_key: 'minor_needs_birth_certificate',
  member_id: 'm-0',
  member_name: 'Aisha',
  type_key: 'birth_certificate',
  type_label: 'Birth certificate',
  title: 'No birth certificate for Aisha',
  why: 'Schools, passports and benefits all ask for it.',
  missing: 1,
  dismissed: false,
};

export function fresh(over: Partial<FakeState> = {}): FakeState {
  return {
    setupRequired: false,
    refreshToken: 'hh.secret',
    spentRefresh: null,
    sessionEnded: false,
    refreshCalls: 0,
    offline: false,
    displayName: 'The Seikh family',
    members: [ME],
    invitations: [],
    ownerChanges: [],
    shares: [],
    activity: [],
    privateNoticeShown: false,
    passwordChanged: null,
    forgotFor: null,
    resetValid: true,
    resetByOperator: false,
    sharePin: null,
    shareValid: true,
    shareOpens: 0,
    shareSession: false,
    documents: [PASSPORT],
    types: TYPES,
    suggestions: [],
    sealed: [],
    passkeys: [],
    stepUpNeeded: false,
    pagesDrawn: 2,
    pagesPending: 0,
    pageCount: 2,
    invitationValid: true,
    calls: [],
    ...over,
  };
}

/** A person as GET /members answers one since 5.25: their version, and whether the reader may change them. */
function withDetails(m: Record<string, unknown>) {
  return {
    ...m,
    version: (m.version as number | undefined) ?? 1,
    can_edit:
      (m.can_edit as boolean | undefined) ??
      canChangeDetails(
        { role: storedRole() as Role, memberId: 'me' },
        {
          id: String(m.id),
          role: (m.role as 'owner' | 'adult' | 'teen' | 'viewer' | null) ?? null,
        },
      ),
  };
}

export function installFakeApi(state: FakeState) {
  const json = (body: unknown, status = 200) => Promise.resolve(Response.json(body, { status }));
  /** What was asked of the worker (O1), by id, and how often its answer was asked for. */
  const checks = new Map<string, { kind: string; path: string | null; looks: number }>();
  const refuse = (status: number, code: string, message: string, more: object = {}) =>
    json({ error: { code, message, retriable: false, request_id: 'r', ...more } }, status);
  /**
   * A link or a request texted (0.9.0-dev.69), as the vault answers it: the
   * household's texts set up, confirming it's you while `stepUpNeeded`, a
   * number that can be one; then where it went, masked, kept on the item.
   * A refusal comes back as the answer itself, to return.
   */
  const textALink = (item: Record<string, unknown>, b: { to: string }) => {
    if (state.sms?.view.ready !== true) {
      return refuse(
        409,
        'sms_not_set_up',
        'Text messages aren’t set up for this household, so the vault can’t text it.',
      );
    }
    if (state.stepUpNeeded) {
      return refuse(403, 'step_up_required', 'Please confirm it is you to text a link you made.', {
        action: 'email_share',
      });
    }
    if (b.to.replace(/\D/g, '').length < 7) {
      return refuse(
        422,
        'phone_number_invalid',
        'That doesn’t look like a mobile number. Type it with its country code, such as +44 7700 900123.',
        { detail: 'to' },
      );
    }
    const sentTo = maskedNumber(b.to);
    // Listed with where it went, for whoever sees it, as an email is.
    Object.assign(item, { texted_to: sentTo, texted_by_name: null });
    return { sent_to: sentTo, sent_at: new Date().toISOString(), sends_left: 2 };
  };
  /** SEC-17, as the vault asks it, saying what the credential is for. */
  const stepUp = (action: 'open_private_document' | 'open_essential' | 'widen_type_visibility') =>
    refuse(
      403,
      'step_up_required',
      `Please confirm it is you ${
        {
          open_private_document: 'to open a document only you can see',
          open_essential: 'to open an Essential document',
          widen_type_visibility: 'to let more people see a kind of document',
        }[action]
      }.`,
      { action },
    );
  /**
   * The signed-in person's own links that would still send a document made
   * Only me (5.41): that document's own, where a test gives each its own
   * (`ownLinksOf`), as the vault keeps them; else the one list.
   */
  const ownLinksTo = (id: unknown): OwnLinkToEnd[] =>
    state.ownLinksOf ? (state.ownLinksOf[String(id)] ?? []) : (state.ownLinks ?? []);
  const leaveOwnLinks = (id: unknown, left: OwnLinkToEnd[]) => {
    if (state.ownLinksOf) state.ownLinksOf[String(id)] = left;
    else state.ownLinks = left;
  };
  /** What opening a document asks for: "only me" first, then Essentials. */
  const askedToOpen = (doc: Record<string, unknown> | undefined) =>
    doc?.visibility === 'private'
      ? ('open_private_document' as const)
      : doc?.is_essential
        ? ('open_essential' as const)
        : null;
  /**
   * What taking a check away asks for (5.4): out of "only me", what opening
   * it asks; Essential turned off, what opening an Essential asks.
   */
  const askedToLoosen = (
    doc: Record<string, unknown> | undefined,
    change: { visibility?: unknown; is_essential?: unknown },
  ) =>
    change.visibility !== undefined &&
    change.visibility !== 'private' &&
    doc?.visibility === 'private'
      ? ('open_private_document' as const)
      : change.is_essential === false && doc?.is_essential
        ? ('open_essential' as const)
        : null;
  const fn = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = init?.method ?? 'GET';
    const path = url.split('?')[0] ?? url;
    const query = new URLSearchParams(url.split('?')[1] ?? '');
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined;
    state.calls.push({ method, url, body, headers: init?.headers as Record<string, string> });
    const held = state.hold?.(method, path);
    const answer = () => {
      stampTags();
      const r = respond(url, method, path, query, body, init);
      stampTags();
      return r;
    };
    return held ? held.then(answer) : answer();
  });
  /** Each tag put on a document since the last look stamped, each taken off forgotten (0.9.0-dev.103). */
  const stampTags = () => {
    const uses = (state.tagUses ??= {});
    const tick = (state.tagUseTick ?? 0) + 1;
    let used = false;
    for (const d of state.documents) {
      const keys = new Set(
        ((d.tags as string[] | undefined) ?? []).map(tagKey).filter((k) => k !== ''),
      );
      const had = (uses[d.id as string] ??= {});
      for (const k of Object.keys(had)) if (!keys.has(k)) delete had[k];
      for (const k of keys) {
        if (had[k] === undefined) {
          had[k] = tick;
          used = true;
        }
      }
    }
    if (used) state.tagUseTick = tick;
  };

  const respond = (
    url: string,
    method: string,
    path: string,
    query: URLSearchParams,
    body: unknown,
    init?: RequestInit,
  ): Promise<Response> => {
    if (state.offline && path !== '/api/v1/capabilities') {
      return Promise.reject(new TypeError('Failed to fetch'));
    }
    // Several as one ZIP (0.9.0, DL): the ticked rows, or a collection.
    // Since the DL review the web asks for a ticket, and follows it as a link.
    const zipOfCollection = /^\/api\/v1\/collections\/([^/]+)\/download(\/ticket)?$/.exec(path);
    if (
      (path === '/api/v1/documents/download' ||
        path === '/api/v1/documents/download/ticket' ||
        zipOfCollection) &&
      method === 'POST'
    ) {
      if (state.zipRefuse) {
        return refuse(state.zipRefuse.status, state.zipRefuse.code, state.zipRefuse.message);
      }
      if (state.zipSensitive && state.stepUpNeeded) {
        return refuse(
          403,
          'step_up_required',
          'Please confirm it is you to download sensitive documents.',
          {
            action: 'download_sensitive',
          },
        );
      }
      const ids = (body as { document_ids?: string[] } | undefined)?.document_ids;
      (state.zipAsks ??= []).push({ path, ...(ids ? { document_ids: ids } : {}) });
      if (path.endsWith('/ticket')) {
        return json(
          {
            url: `/api/v1/downloads/ticket-${state.zipAsks.length}`,
            expires_at: '2026-11-15T10:01:00Z',
          },
          201,
        );
      }
      const name = zipOfCollection ? 'Trip 2026-11-15.zip' : 'Family documents 2026-11-15.zip';
      return Promise.resolve(
        new Response('PK', {
          status: 200,
          headers: {
            'content-type': 'application/zip',
            'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
          },
        }),
      );
    }
    const refused = state.refuseWith?.(method, path);
    if (refused) {
      // Asked to wait (a 429, a 503): how long, as the vault says it.
      if (refused.retryAfter !== undefined) {
        return Promise.resolve(
          Response.json(
            {
              error: {
                code: refused.code,
                message: refused.message,
                retriable: true,
                request_id: 'r',
              },
            },
            { status: refused.status, headers: { 'retry-after': String(refused.retryAfter) } },
          ),
        );
      }
      return refuse(refused.status, refused.code, refused.message);
    }
    // Lock (0.9.0-dev.86): as the vault keeps it, every call but the lock
    // screen's answers 423 while it is locked.
    if (path === '/api/v1/auth/lock' && method === 'POST') {
      state.locked = true;
      (state.lockBodies ??= []).push(body ?? null);
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    if (path === '/api/v1/auth/still-here' && method === 'POST' && !state.locked) {
      state.stillHere = (state.stillHere ?? 0) + 1;
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    // When the vault locks itself (0.9.0-dev.87), as Settings reads and changes it.
    if (path === '/api/v1/household/auto-lock' || path === '/api/v1/me/auto-lock') {
      const view = () => {
        const household = state.autoLockHousehold === undefined ? 15 : state.autoLockHousehold;
        const mine = state.autoLockMine ?? null;
        return {
          household,
          mine,
          in_effect:
            household === null ? mine : mine === null ? household : Math.min(mine, household),
          can_change: storedRole() === 'owner',
        };
      };
      if (method === 'PUT') {
        const to = (body as { minutes: number | null }).minutes;
        if (path === '/api/v1/household/auto-lock') state.autoLockHousehold = to;
        else state.autoLockMine = to;
      }
      return json(view());
    }
    if (path === '/api/v1/auth/unlock' && method === 'POST') {
      const b = (body ?? {}) as { password?: string; code?: string };
      (state.unlocks ??= []).push(b);
      if (b.code === '654320') {
        return refuse(
          401,
          'invalid_credentials',
          'That code was used already. Wait for the next one from your authenticator app, and type that.',
          { reason: 'code_used' },
        );
      }
      if (b.password !== 'correct horse battery' && b.code !== '123456') {
        return refuse(401, 'invalid_credentials', "That didn't match. Try again.");
      }
      state.locked = false;
      return json({ verified_at: new Date().toISOString(), expires_in: 300 });
    }
    if (
      state.locked &&
      ![
        '/api/v1/capabilities',
        '/api/v1/auth/refresh',
        '/api/v1/me',
        '/api/v1/auth/logout',
        '/api/v1/auth/step-up/text',
        '/api/v1/auth/passkey/challenge',
      ].includes(path) &&
      !(path === '/api/v1/auth/step-up' && method === 'GET')
    ) {
      return refuse(423, 'session_locked', 'The vault is locked. Confirm it’s you to unlock it.');
    }
    if (path === '/api/v1/capabilities') {
      return json({
        product: 'family-document-vault',
        server_version: '0.1.5',
        api_version: 1,
        min_client_version: '0.0.1',
        edition: 'self_hosted',
        protection_mode: 'standard',
        setup_required: state.setupRequired,
        features: {
          passkeys: true,
          custom_types: true,
          // R2: GET /documents sorted by a column, filtered and paged.
          document_table: true,
          // The family's time zone (0.9.0, TZ).
          household_timezone: true,
          no_longer_needed: true,
          ...(state.notes ? { notes: true } : {}),
          ...(state.collections ? { collections: true } : {}),
          ...(state.collections && state.collectionChecklist !== false
            ? { collection_checklist: true }
            : {}),
          ...(state.collections && state.collectionManagers !== false
            ? { collection_managers: true }
            : {}),
          ...(state.collections && state.collectionShares !== false
            ? { collection_shares: true }
            : {}),
          reminder_dates: state.reminderDates ?? true,
          share_options: true,
          share_second_factor: state.shareSecondFactor ?? true,
          share_email_code: state.operatorMail === true,
          share_link_email: state.operatorMail === true,
          upload_request_email: state.operatorMail === true,
          // A link or a request texted by the vault (0.9.0-dev.69): with texts.
          ...(state.sms && state.linkTextsOffered !== false ? { link_texts: true } : {}),
          // A request's PIN (0.9.0-dev.69): unless a test is an older vault.
          ...(state.uploadRequestPin !== false ? { upload_request_pin: true } : {}),
          member_edit: true,
          ...(state.memberAdmin !== false ? { member_admin: true } : {}),
          ...(state.signOutEverywhere !== false ? { sign_out_everywhere: true } : {}),
          ...(state.incoming ? { upload_requests: true } : {}),
          ...(state.identities ? { member_identity: true } : {}),
          ...(state.accessRestrictions !== false ? { access_restrictions: true } : {}),
          // Someone outside the family (5.34): said when a test gives guests.
          ...(state.guests ? { guests: true } : {}),
          // What the pages propose (5.37): said when a test gives some.
          ...(state.detailSuggestions ? { detail_suggestions: true } : {}),
          // Many documents at once (I1): said when a test gives batches.
          ...(state.batches ? { batches: true } : {}),
          // The review queue (I3): said unless a test is an older vault.
          ...(state.batches && state.batchReview !== false ? { batch_review: true } : {}),
          // Duplicates as versions (S1): said unless a test is an older vault.
          ...(state.batches && state.batchVersions !== false ? { batch_versions: true } : {}),
          // Folder names → suggested details (S2): said unless a test is an older vault.
          ...(state.batches && state.folderSuggestions !== false
            ? { folder_suggestions: true }
            : {}),
          // Learning from corrections (I4): said when a test gives what was learned.
          ...(state.learned ? { batch_learning: true } : {}),
          // The scanner folder (S3): said while a test's folder is ready.
          ...(state.watchFolder?.available ? { watch_folder: true } : {}),
          // Email in (S4): said while a test's mailbox is ready.
          ...(state.mailIn?.available ? { email_ingest: true } : {}),
          // Text messages (0.9.0, SMS1): said when a test gives them.
          ...(state.sms ? { sms_texts: true } : {}),
          // Settings → Backups (0.9.0-dev.76): said when a test gives it.
          ...(state.offsite ? { backup_offsite: true } : {}),
          // Settings → System health (0.9.0-dev.78): said when a test gives it.
          ...(state.health ? { security_health: true } : {}),
          // Notifications by text (0.9.0, SMS2): with them, unless a test is an older vault.
          ...(state.sms && state.smsNotifications !== false ? { sms_notifications: true } : {}),
          // Codes by text (0.9.0, SMS3): said when a test gives them.
          ...(state.sms && state.smsCodes ? { sms_codes: true } : {}),
          // The household as whose a document is (0.9.0): said when a test asks.
          ...(state.householdOwner ? { household_owner: true } : {}),
          // Sensitive (0.9.0, AIR2): said when a test asks.
          ...(state.sensitive ? { sensitive_documents: true } : {}),
          // What Sensitive protects (0.9.0, H1a): said when a test asks.
          ...(state.sensitiveProtects ? { sensitive_protects: true } : {}),
          // My cabinet (0.9.0, C1): said when a test asks.
          // And Who issued it as a level (0.9.0-dev.91).
          ...(state.cabinets
            ? { cabinets: true, cabinet_dividers: true, cabinet_pins: true, cabinet_issuer: true }
            : {}),
          // Places in a cabinet (0.9.0, C3): said when a test asks.
          ...(state.originalPlace ? { original_place: true } : {}),
          // The folder a paper came from (0.9.0, C4): said when a test asks.
          ...(state.fromFolders ? { source_folders: true } : {}),
          // Ended links and requests removed after a while (0.9.0, RQ).
          ...(state.endedSharing ? { ended_sharing: true } : {}),
          // One document's activity (0.9.0, DA): said when a test gives it.
          ...(state.documentActivity ? { document_activity: true } : {}),
          // The activity log as CSV (0.9.0-dev.82): said when a test gives it.
          ...(state.activityCsv !== undefined ? { activity_export: true } : {}),
          // Lock (0.9.0-dev.86): said when a test gives it.
          ...(state.sessionLock ? { session_lock: true } : {}),
          ...(state.autoLockMinutes !== undefined ? { auto_lock: true } : {}),
          // Password rules an owner sets: said when a test gives them.
          ...(state.passwordRules ? { password_rules: true } : {}),
          // The documents somebody opened most recently (0.9.0-dev.102).
          recently_opened: true,
          // The tags used most recently (0.9.0-dev.103).
          recent_tags: true,
          // Recovery codes and security questions (0.9.0-dev.104): said when a test gives them.
          ...(state.recovery ? { recovery_codes: true, security_questions: true } : {}),
          // A paper's renewal under way (0.9.0-dev.105).
          renewal_under_way: true,
          // The table sorted by category (0.9.0-dev.106).
          category_sort: true,
          // Who opened a link; health records kept as they are (0.9.0, H5).
          ...(state.linkOpenings ? { share_opens: true, record_formats: true } : {}),
          // Caregivers and turning 18 (0.9.0, H1b): said when a test asks.
          ...(state.caregivers ? { caregivers: true } : {}),
          // Emergency information (0.9.0, H4): said when a test asks.
          ...(state.emergency ? { emergency_info: true } : {}),
          // Health's kinds and a yearly review (0.9.0, H3): said when a test asks.
          ...(state.healthKinds ? { health_kinds: true } : {}),
          // Several as one ZIP (0.9.0, DL): said when a test asks.
          ...(state.zipDownload ? { zip_download: true } : {}),
          // Neutral wording (0.9.0, H2): said when a test gives it.
          ...(state.wording ? { neutral_wording: true } : {}),
          // A computer that sends scans (0.8.0, D1): said when a test gives computers.
          ...(state.computers ? { device_uploads: true } : {}),
          // Connected apps (0.9.0, APP1): said when a test gives some.
          ...(state.connectedApps ? { connected_apps: true } : {}),
          // Tags you can use (0.9.0, T1): said when a test gives them.
          ...(state.tagManagement ? { tag_details: true, tag_management: true } : {}),
          // The Reading check (0.9.0, R0): said when a test gives checks.
          ...(state.readingChecks ? { reading_check: true } : {}),
          // The vault's reading model (0.9.0, R2): said when a test gives it.
          ...(state.readingModel !== undefined && state.readingModelLoaded !== false
            ? { reading_model: true }
            : {}),
          // The local AI (0.9.0, R4): said while it is set up.
          ...(state.localAi && state.localAi.local_ai_server.state !== 'not_set_up'
            ? { local_ai: true }
            : {}),
          // The AI reader set in Settings (0.9.0, AIR1): said when a test gives it.
          ...(state.aiReader && state.aiReader.source !== 'off'
            ? {
                ai_reader_settings: true,
                ai_reader_kinds: state.aiReader.kinds,
                ai_reader_send_sensitive: true,
              }
            : {}),
        },
        limits: {
          ...(state.shareMaxDays ? { share_max_days: state.shareMaxDays } : {}),
          ...(state.maxUploadBytes ? { max_upload_bytes: state.maxUploadBytes } : {}),
          ...(state.backupDays !== undefined ? { backup_retain_days: state.backupDays } : {}),
        },
        deprecations: [],
        branding: { display_name: state.displayName },
      });
    }
    if (path === '/api/v1/setup' && method === 'POST') {
      // The setup code (0.9.0): any here, but never none.
      if (!(body as { setup_token?: string }).setup_token) {
        return refuse(403, 'setup_token_invalid', 'Enter the setup code.');
      }
      if (state.passwordRefusal) return refuse(400, 'password_rules', state.passwordRefusal);
      state.setupRequired = false;
      state.displayName = (body as { household_name: string }).household_name;
      // The first owner sets up two-step sign-in first, when a test says so.
      return json(
        state.twoStepSetupAtSetup ? { ...TOKENS, two_step_setup_required: true } : TOKENS,
        201,
      );
    }
    // A sign-in whose code by text can't be sent (0.9.0-dev.104): refused,
    // with the interim token for a stand-in.
    if (path === '/api/v1/auth/password' && state.recovery?.textDown) {
      return json(
        {
          error: {
            code: 'text_code_unavailable',
            message:
              'We couldn’t send your code by text. Use a recovery code or your security questions, or ask an owner to send you a password reset.',
            mfa_token: 'mfa',
            recovery: state.recovery.ways,
            retriable: false,
            request_id: 'test',
          },
        },
        409,
      );
    }
    // A sign-in whose second step is a texted code (SMS3).
    if (path === '/api/v1/auth/password' && state.signInByText) {
      return json({
        ...state.signInByText,
        ...(state.recovery ? { recovery: state.recovery.ways } : {}),
      });
    }
    // What stands in for the second step (0.9.0-dev.104).
    if (path === '/api/v1/auth/mfa/recovery-code' && method === 'POST') {
      const typed = String((body as { code?: string }).code ?? '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
      if (typed !== 'abcdefghjk') {
        return refuse(
          401,
          'recovery_code_wrong',
          'That recovery code isn’t right, or it was used already.',
        );
      }
      state.refreshToken = TOKENS.refresh_token;
      state.twoStepSetupPending = true;
      state.twoStepReason = 'recovered';
      return json({ ...TOKENS, two_step_setup_required: true });
    }
    if (path === '/api/v1/auth/mfa/questions' && method === 'POST') {
      return json({
        questions: [
          'What was the name of your first pet?',
          'What was your first job?',
          'What was my first bike called?',
        ],
      });
    }
    if (path === '/api/v1/auth/mfa/answers' && method === 'POST') {
      const given = (body as { answers?: string[] }).answers ?? [];
      if (given.join('|') !== 'Biscuit|Paper round|Red Racer') {
        return refuse(
          401,
          'security_answers_wrong',
          'Those answers aren’t all right. 4 tries left before your security questions are refused for a day.',
        );
      }
      state.refreshToken = TOKENS.refresh_token;
      state.twoStepSetupPending = true;
      state.twoStepReason = 'recovered';
      return json({ ...TOKENS, two_step_setup_required: true });
    }
    if (path === '/api/v1/auth/security-questions' && state.recovery) {
      const r = state.recovery as NonNullable<FakeState['recovery']> & {
        questions?: Array<{ key: string; text: string }>;
      };
      if (method === 'PUT') {
        const given = (body as { questions: Array<{ key: string; text?: string }> }).questions;
        r.questions = given.map((q) => ({ key: q.key, text: q.text ?? `The ${q.key} question` }));
      }
      if (method === 'DELETE') delete r.questions;
      return json({
        set: r.questions !== undefined,
        questions: r.questions ?? [],
        set_at: r.questions ? new Date().toISOString() : null,
        offered: true,
        refused_until: null,
      });
    }
    if (path === '/api/v1/household/security-questions' && state.recovery) {
      return json({ on: true, can_change: true });
    }
    if (path === '/api/v1/auth/recovery-codes' && state.recovery) {
      const r = state.recovery;
      if (method === 'POST') {
        if ((r.failMake ?? 0) > 0) {
          r.failMake = (r.failMake ?? 0) - 1;
          return refuse(503, 'busy', 'The vault was busy just then. Try again.');
        }
        r.madeCalls = (r.madeCalls ?? 0) + 1;
        r.remaining = 10;
        r.madeAt = new Date().toISOString();
        state.twoStepSetupPending = false;
        return json(
          {
            remaining: 10,
            made_at: r.madeAt,
            low: false,
            second_step: true,
            codes: Array.from({ length: 10 }, (_, i) => `code${i}-abcde`),
          },
          201,
        );
      }
      const remaining = r.remaining ?? 0;
      return json({
        remaining,
        made_at: r.madeAt ?? null,
        low: (r.madeAt ?? null) !== null && remaining <= 2,
        second_step: r.secondStep ?? state.twoStep === true,
      });
    }
    if (path === '/api/v1/auth/mfa/text' && method === 'POST') {
      return json({
        sent_to: state.signInByText?.text_to ?? '•••• •••404',
        expires_at: new Date(Date.now() + 6e5).toISOString(),
      });
    }
    if (path === '/api/v1/auth/mfa' && method === 'POST') {
      if ((body as { code?: string }).code !== '654321') {
        return refuse(422, 'sms_code_wrong', 'That code isn’t right. 4 tries left.');
      }
      state.refreshToken = TOKENS.refresh_token;
      state.spentRefresh = null;
      state.sessionEnded = false;
      return json(TOKENS);
    }
    // One's own codes by text (SMS3), as the vault keeps them.
    if (path === '/api/v1/auth/text-codes' && state.smsCodes) {
      const now: TextCodeSettings = state.textCodes ?? {
        sign_in: false,
        reset: false,
        phone: '•••• •••202',
        phone_confirmed: true,
        sms_ready: true,
        can_turn_on: true,
        why_not: null,
        step_up: true,
      };
      if (method === 'PUT') {
        const b = body as { sign_in?: boolean; reset?: boolean };
        state.textCodes = { ...now, ...b };
        return json(state.textCodes);
      }
      return json(now);
    }
    if (path === '/api/v1/auth/step-up/text' && method === 'POST') {
      if (!state.stepUpTextTo) {
        return refuse(409, 'sms_code_not_offered', 'A code by text isn’t offered here.');
      }
      return json({
        sent_to: state.stepUpTextTo,
        expires_at: new Date(Date.now() + 6e5).toISOString(),
      });
    }
    if (path === '/api/v1/password-resets/code' && method === 'POST') {
      return json({
        sent_to: state.resetTextTo ?? '•••• •••202',
        expires_at: new Date(Date.now() + 6e5).toISOString(),
      });
    }
    if (path === '/api/v1/auth/password') {
      state.refreshToken = TOKENS.refresh_token;
      state.spentRefresh = null;
      state.sessionEnded = false;
      // An owner whose factor is a passkey (0.9.0): the passkey is the second step.
      if (state.passkeySecondStep) {
        return json({ mfa_required: true, mfa_token: 'mfa', methods: ['passkey'] });
      }
      // A sign-in that must set up two-step sign-in first (0.9.0).
      return json(
        state.twoStepSetupPending ? { ...TOKENS, two_step_setup_required: true } : TOKENS,
      );
    }
    // Setting up an authenticator app (SEC-03): the code is 123456.
    if (path === '/api/v1/auth/totp/enrol' && method === 'POST') {
      return json({
        secret: 'JBSWY3DPEHPK3PXP',
        otpauth_url: 'otpauth://totp/Vault:m%40example.test?secret=JBSWY3DPEHPK3PXP',
      });
    }
    if (path === '/api/v1/auth/totp/confirm' && method === 'POST') {
      if ((body as { code?: string }).code !== '123456') {
        return refuse(422, 'totp_invalid', "That code didn't match. Try the current one.");
      }
      state.twoStep = true;
      state.twoStepSetupPending = false;
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    // Until it is set up, nothing else answers that sign-in (0.9.0).
    if (
      state.twoStepSetupPending &&
      path !== '/api/v1/me' &&
      path !== '/api/v1/auth/logout' &&
      !path.startsWith('/api/v1/auth/step-up') &&
      !path.startsWith('/api/v1/auth/passkeys') &&
      path !== '/api/v1/auth/text-codes' &&
      path !== '/api/v1/auth/recovery-codes' &&
      path !== '/api/v1/auth/refresh' &&
      path !== '/api/v1/capabilities'
    ) {
      return refuse(
        403,
        'two_step_setup_required',
        'Owners must set up two-step sign-in before going on: a code from an authenticator app, or a passkey.',
      );
    }
    if (path === '/api/v1/auth/refresh') {
      state.refreshCalls++;
      // A browser's refresh token is the cookie the vault set (0.9.0): the
      // last it gave, which the browser sends back; or, once, one an older
      // version kept, in the body.
      const kept = (body as { refresh_token?: string } | undefined)?.refresh_token;
      const cookie =
        (init?.headers as Record<string, string> | undefined)?.['x-fdv-refresh'] === 'cookie';
      (state.refreshesBy ??= []).push(kept ? 'body' : 'cookie');
      const presented = kept || (cookie ? state.refreshToken : '');
      if (presented === state.spentRefresh) state.sessionEnded = true;
      if (state.sessionEnded || presented !== state.refreshToken) {
        return json(
          {
            error: {
              code: 'session_ended',
              message: 'That session has ended. Sign in again.',
              retriable: false,
              request_id: 'r',
            },
          },
          401,
        );
      }
      state.spentRefresh = presented;
      state.refreshToken = `hh.secret.${state.refreshCalls}`;
      // The real server decides the role from the session, not the client,
      // so refreshing must not hand back a role the test did not sign in as.
      return json({
        ...TOKENS,
        // Asked for as a cookie: set there, and none in the body.
        refresh_token: cookie ? '' : state.refreshToken,
        role: storedRole(),
        ...(state.accessSeconds !== undefined ? { expires_in: state.accessSeconds } : {}),
        ...(state.refreshMember ? { member_id: state.refreshMember } : {}),
      });
    }
    if (path === '/api/v1/me')
      return json({
        account_id: 'a',
        household_id: 'hh',
        member_id: 'me',
        role: storedRole(),
        totp_enabled: state.twoStep !== false,
        totp_required: state.twoStep === false && storedRole() === 'owner',
        two_step_setup_required: state.twoStepSetupPending === true,
        two_step_reason: state.twoStepSetupPending ? (state.twoStepReason ?? 'enrol') : null,
        reset_notice: state.resetNotice ?? null,
        handover_since: state.handoverSince ?? null,
        restriction: state.myRestriction ?? null,
        kind: state.myKind ?? 'family',
        access_expires_at: state.myAccessEnd ?? null,
        locked: state.locked === true,
        ...(state.autoLockMinutes !== undefined
          ? { auto_lock_minutes: state.autoLockMinutes }
          : {}),
      });
    // The documents this person opened most recently (0.9.0-dev.102).
    if (path === '/api/v1/me/recently-opened') {
      const ids = state.recentlyOpened ?? [];
      if (method === 'POST') {
        const id = (body as { document_id?: string }).document_id as string;
        const doc = state.documents.find((d) => d.id === id);
        if (!doc) return refuse(404, 'not_found', 'Not found.');
        if (!doc.deleted_at && doc.type_key !== 'note') {
          state.recentlyOpened = [id, ...ids.filter((x) => x !== id)];
        }
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      const limit = Number(query.get('limit') ?? 5);
      const items = ids
        .map((id) => state.documents.find((d) => d.id === id))
        .filter((d): d is (typeof state.documents)[number] => d !== undefined && !d.deleted_at)
        .slice(0, limit)
        .map(listed);
      return json({ items });
    }
    if (path === '/api/v1/me/reset-notice' && method === 'DELETE') {
      state.resetNotice = null;
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    // Signing out (0.9.0: with the access token, or with the cookie alone):
    // done, whether or not there was anything to end.
    if (path === '/api/v1/auth/logout' && method === 'POST') {
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    if (path === '/api/v1/auth/sessions') return json({ items: state.sessions ?? [] });
    // Every other device signed out (0.9.0), once it's confirmed to be them.
    if (path === '/api/v1/auth/sessions/sign-out-others' && method === 'POST') {
      if (state.stepUpNeeded) {
        return refuse(
          403,
          'step_up_required',
          'Please confirm it is you to sign out your other devices.',
          {
            action: 'sign_out_others',
          },
        );
      }
      const all = state.sessions ?? [];
      state.sessions = all.filter((s) => s.current);
      return json({ ended: all.length - state.sessions.length });
    }
    if (path === '/api/v1/auth/passkeys' && method === 'GET')
      return json({ items: state.passkeys });
    if (path.startsWith('/api/v1/auth/passkeys/') && method === 'DELETE') {
      const id = path.slice('/api/v1/auth/passkeys/'.length);
      state.passkeys = state.passkeys.filter((k) => k.id !== id);
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    // A computer that sends scans (0.8.0, D1), as the vault answers.
    if (path === '/api/v1/device-pairings' && method === 'POST' && state.computers) {
      if (!can(storedRole() as Role, 'document.add')) {
        return refuse(
          403,
          'forbidden',
          'Viewers can open and download documents, but not add them.',
        );
      }
      if (state.stepUpNeeded) {
        return refuse(
          403,
          'step_up_required',
          'Please confirm it is you to change how you sign in.',
          {
            action: 'change_sign_in',
          },
        );
      }
      state.pairings = (state.pairings ?? 0) + 1;
      return json(
        {
          code: 'KX7P-3M9Q',
          expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
          vault_address: 'https://vault.example.test',
          download_url: null,
          ...state.pairing,
        },
        201,
      );
    }
    if (path === '/api/v1/device-pairings' && method === 'DELETE' && state.computers) {
      state.pairingsEnded = (state.pairingsEnded ?? 0) + 1;
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    if (path === '/api/v1/paired-devices' && method === 'GET' && state.computers) {
      if (state.pairedMeanwhile && state.pairings) {
        state.computers = [...state.pairedMeanwhile, ...state.computers];
        delete state.pairedMeanwhile;
      }
      const owner = storedRole() === 'owner';
      return json({ items: state.computers.filter((d) => owner || d.mine) });
    }
    const computerAt = /^\/api\/v1\/paired-devices\/([^/]+)$/.exec(path);
    if (computerAt && method === 'DELETE' && state.computers) {
      const owner = storedRole() === 'owner';
      const d = state.computers.find((x) => x.id === computerAt[1] && (owner || x.mine));
      if (!d) return refuse(404, 'not_found', 'That computer is not here.');
      state.computers = state.computers.filter((x) => x !== d);
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    // Connected apps (0.9.0, APP1), as the vault answers the family.
    // A connected app's link's session (APP3): the /a page's.
    if (path === '/api/v1/app-links/session' && method === 'GET') {
      if (state.appLinkFailures) {
        state.appLinkFailures -= 1;
        return refuse(503, 'busy', 'The vault was busy just then. Try again.');
      }
      if (state.appLink === 'elsewhere') {
        return refuse(
          403,
          'link_other_address',
          'This page was opened from another network. Open the document again from the app.',
        );
      }
      if (!state.appLink) {
        return refuse(
          410,
          'link_ended',
          'This link has been used or has ended. Open the document again from the app.',
        );
      }
      return json(state.appLink);
    }
    if (path.startsWith('/api/v1/connected-apps') && state.connectedApps) {
      const role = storedRole() as Role;
      const owner = role === 'owner';
      const ownersOnly = () => refuse(403, 'forbidden', 'Only an owner can do that to an app.');
      const askFactor = () =>
        refuse(403, 'step_up_required', 'Please confirm it is you to connect or change an app.', {
          action: 'connect_app',
        });
      const noContent = () => Promise.resolve(new Response(null, { status: 204 }));
      const seen = (a: ConnectedAppView): ConnectedAppView => ({
        ...a,
        mine: a.member_id === 'me',
        counts: owner || a.member_id === 'me' ? (a.counts ?? { waiting: 0, filed: 0 }) : null,
      });
      const visible = () =>
        owner
          ? state.connectedApps!
          : role === 'adult'
            ? state.connectedApps!.filter((a) => a.member_id === 'me')
            : [];
      /** What to paste into the app (APP6): the address and a client ID, the secret only when asked. */
      const connection = (clientId: string, secret?: string) =>
        `fdvapp2.${btoa(JSON.stringify({ url: 'https://vault.example.test', client_id: clientId, ...(secret ? { secret } : {}) }))}`;
      if (path === '/api/v1/connected-apps' && method === 'GET') {
        return json({
          items: visible().map(seen),
          apps_public: state.appsPublic ?? true,
          ceilings: { daily_files: 1000, daily_bytes: 5 * 1024 ** 3 },
        });
      }
      if (path === '/api/v1/connected-apps' && method === 'POST') {
        if (!owner) return refuse(403, 'forbidden', 'Only an owner can connect an app.');
        const b = body as {
          name: string;
          acts_as?: 'app' | 'person';
          member_id?: string;
          reviewer_member_id?: string;
          allowed_kinds: string[];
          default_visibility?: Visibility | null;
          daily_files?: number;
          daily_bytes?: number;
          ip_allow?: string[];
          backfill?: ConnectedAppView['backfill'];
          auto_file?: boolean;
          route_to_person?: boolean;
          scopes?: ConnectedAppView['scopes'];
          delete_mode?: ConnectedAppView['delete_mode'];
          links_per_hour?: number;
        };
        if (state.stepUpNeeded) return askFactor();
        // Whom it acts as (APP8): a person named without acts_as is a person;
        // else itself, reviewed by the person named or the owner connecting it.
        const itself = (b.acts_as ?? (b.member_id !== undefined ? 'person' : 'app')) === 'app';
        if (itself ? b.member_id !== undefined : b.reviewer_member_id !== undefined) {
          return refuse(422, 'validation_failed', 'Not for whom it acts as.', {
            detail: itself ? 'member_id' : 'reviewer_member_id',
          });
        }
        const chosen = itself ? (b.reviewer_member_id ?? 'me') : (b.member_id ?? '');
        const person = state.members.find((m) => m.id === chosen) as
          | { id: string; display_name: string; has_account?: boolean; role?: string | null }
          | undefined;
        if (!person?.has_account || (person.role !== 'owner' && person.role !== 'adult')) {
          return refuse(
            422,
            'validation_failed',
            itself
              ? 'An app’s papers are reviewed by an owner or an adult who signs in.'
              : 'An app acts as an owner or an adult who signs in.',
            {
              detail: itself ? 'reviewer_member_id' : 'member_id',
            },
          );
        }
        const n = state.connectedApps.length + 1;
        const id = `00000000-0000-4000-a000-${String(n).padStart(12, '0')}`;
        const app: ConnectedAppView = {
          id,
          name: b.name.trim(),
          acts_as: itself ? 'app' : 'person',
          member_id: itself ? null : chosen,
          member_name: itself ? null : person.display_name,
          reviewer_member_id: itself ? chosen : null,
          reviewer_name: itself ? person.display_name : null,
          reviewer_needed: false,
          mine: !itself && chosen === 'me',
          created_at: new Date().toISOString(),
          state: itself || chosen === 'me' ? 'active' : 'waiting_for_approval',
          paused_reason: null,
          scopes: b.scopes ?? ['documents.send'],
          allowed_kinds: b.allowed_kinds,
          default_visibility: b.default_visibility ?? null,
          auto_file: b.auto_file ?? false,
          route_to_person: b.route_to_person ?? true,
          daily_files: b.daily_files ?? 100,
          daily_bytes: b.daily_bytes ?? 500 * 1024 * 1024,
          backfill: b.backfill ?? null,
          ip_allow: b.ip_allow ?? [],
          keys: [],
          last_used_at: null,
          today: { files: 0, bytes: 0 },
          refused_today: 0,
          last_refusal: null,
          counts: null,
          connection_string: '',
          address: { url: 'https://vault.example.test', public: true },
          delete_mode: b.delete_mode ?? 'unlink',
          links_per_hour: b.links_per_hour ?? 60,
          links_last_hour: 0,
          links_opened_week: 0,
        };
        state.connectedApps = [app, ...state.connectedApps];
        return json(seen(app), 201);
      }
      const appAt =
        /^\/api\/v1\/connected-apps\/([^/]+)(?:\/(approve|pause|resume|keys|grants))?(?:\/([^/]+))?$/.exec(
          path,
        );
      const app = appAt ? visible().find((a) => a.id === appAt[1]) : undefined;
      if (!appAt || !app) return refuse(404, 'not_found', 'That app is not here.');
      const put = (next: ConnectedAppView) => {
        state.connectedApps = state.connectedApps!.map((a) => (a.id === next.id ? next : a));
        return json(seen(next));
      };
      const [, , verb, keyId] = appAt;
      if (!verb && method === 'PATCH') {
        if (!owner) return ownersOnly();
        const change = body as Partial<ConnectedAppView>;
        const renameOnly = Object.keys(change).every((k) => k === 'name');
        if (!renameOnly && state.stepUpNeeded) return askFactor();
        // Whom it acts as (APP8): a person or itself, named as the vault names them.
        const named = (id: string | null | undefined): string | null =>
          (state.members.find((m) => m.id === id)?.display_name as string | undefined) ?? null;
        const next = { ...app, ...change };
        if (change.acts_as === 'app') {
          next.member_id = null;
          next.member_name = null;
          next.reviewer_name = named(next.reviewer_member_id);
          next.reviewer_needed = false;
          next.state = 'active';
        } else if (change.acts_as === 'person') {
          next.reviewer_member_id = null;
          next.reviewer_name = null;
          next.reviewer_needed = false;
          next.member_name = named(next.member_id);
          next.state = next.member_id === 'me' ? 'active' : 'waiting_for_approval';
        }
        return put(next);
      }
      // What it may read (APP2): an owner's, with a passkey or a code; a
      // kind Sensitive by default asked about once, as the vault asks.
      if (verb === 'grants' && method === 'PUT') {
        if (!owner) return ownersOnly();
        if (state.stepUpNeeded) return askFactor();
        const b = body as {
          grants: Array<{ kind?: string; category?: string; lookback_months: number }>;
          confirm_sensitive?: boolean;
        };
        const sensitive = ['bank_statement', 'pay_statement'];
        const had = app.grants ?? [];
        const needs = b.grants.filter(
          (g) =>
            g.kind !== undefined &&
            sensitive.includes(g.kind) &&
            !had.some((x) => x.kind === g.kind && x.sensitive_confirmed),
        );
        if (needs.length > 0 && b.confirm_sensitive !== true) {
          return refuse(
            409,
            'sensitive_confirm',
            `Bank / investment statement is sensitive. ${app.name} will be able to read it. Allow anyway?`,
          );
        }
        return put({
          ...app,
          grants: b.grants.map((g) => {
            const confirmed =
              g.kind !== undefined &&
              sensitive.includes(g.kind) &&
              (b.confirm_sensitive === true ||
                had.some((x) => x.kind === g.kind && x.sensitive_confirmed));
            return {
              kind: g.kind ?? null,
              category: g.category ?? null,
              lookback_months: g.lookback_months,
              sensitive_confirmed: confirmed,
              sensitive_kinds: confirmed && g.kind ? [g.kind] : [],
            };
          }),
        });
      }
      if (!verb && method === 'DELETE') {
        if (!owner && app.member_id !== 'me') {
          return refuse(404, 'not_found', 'That app is not here.');
        }
        state.connectedApps = state.connectedApps.filter((a) => a.id !== app.id);
        return noContent();
      }
      if (verb === 'approve' && method === 'POST') {
        if (app.member_id !== 'me') return refuse(404, 'not_found', 'That app is not here.');
        if (state.stepUpNeeded) return askFactor();
        return put({ ...app, state: app.paused_reason ? 'paused' : 'active' });
      }
      if (verb === 'pause' && method === 'POST') {
        if (!owner) return ownersOnly();
        return put({ ...app, state: 'paused', paused_reason: 'owner' });
      }
      if (verb === 'resume' && method === 'POST') {
        if (!owner) return ownersOnly();
        if (state.stepUpNeeded) return askFactor();
        return put({ ...app, state: 'active', paused_reason: null });
      }
      // An API key generated (APP6): an owner's, with a passkey or a code;
      // two live at most; its secret answered this once.
      if (verb === 'keys' && !keyId && method === 'POST') {
        if (!owner) return ownersOnly();
        if (state.stepUpNeeded) return askFactor();
        const b = body as {
          name?: string | null;
          permissions?: ConnectedAppView['scopes'];
          expires_in_days?: number | null;
        };
        const permissions = b.permissions ?? [];
        if (permissions.length === 0 || permissions.some((p) => !app.scopes.includes(p))) {
          return refuse(422, 'validation_failed', 'Choose what the key may do, from the app’s.', {
            detail: 'permissions',
          });
        }
        // Left out: 90 days (0.9.0-dev.72); null, never, said on purpose.
        const days = b.expires_in_days === undefined ? 90 : b.expires_in_days;
        if (days !== null && (!Number.isInteger(days) || days < 1 || days > 3650)) {
          return refuse(422, 'validation_failed', 'How long it lasts: 1 to 3650 days.', {
            detail: 'expires_in_days',
          });
        }
        if (app.keys.filter((k) => k.state === 'live').length >= 2) {
          return refuse(409, 'key_limit', 'An app has 2 keys at most. Revoke one first.');
        }
        const n = app.keys.length + 1;
        const clientId = `fdvc_${String(n).padStart(22, 'K')}`;
        const secret = `fdvs_${String(n).padStart(43, 'S')}`;
        const now = new Date();
        const key = {
          id: `00000000-0000-4000-8000-${String(100 + n).padStart(12, '0')}`,
          client_id: clientId,
          name: b.name ?? null,
          permissions,
          created_at: now.toISOString(),
          expires_at: days === null ? null : new Date(now.getTime() + days * 864e5).toISOString(),
          last_used_at: null,
          revoked_at: null,
          state: 'live' as const,
          // What to paste for it (0.9.0-dev.72): its own client ID.
          connection_string: connection(clientId),
        };
        const next: ConnectedAppView = {
          ...app,
          keys: [...app.keys, key],
          connection_string: connection(clientId),
          // A key for an app acting as somebody else: they turn it on again.
          ...(app.member_id !== 'me' ? { state: 'waiting_for_approval' as const } : {}),
        };
        state.connectedApps = state.connectedApps.map((a) => (a.id === app.id ? next : a));
        return json(
          {
            key,
            client_id: clientId,
            secret,
            connection_string: connection(clientId),
            connection_string_with_secret: connection(clientId, secret),
          },
          201,
        );
      }
      if (verb === 'keys' && keyId && method === 'DELETE') {
        if (!owner) return ownersOnly();
        if (state.stepUpNeeded) return askFactor();
        if (!app.keys.some((k) => k.id === keyId)) {
          return refuse(404, 'not_found', 'That key is not here.');
        }
        state.connectedApps = state.connectedApps.map((a) => {
          if (a.id !== app.id) return a;
          const keys = a.keys.map((k): AppKeyView => {
            if (k.id !== keyId || k.state !== 'live') return k;
            // What to paste goes with it (0.9.0-dev.72).
            const revoked: AppKeyView = {
              ...k,
              state: 'revoked',
              revoked_at: new Date().toISOString(),
            };
            delete revoked.connection_string;
            return revoked;
          });
          const newest = keys.filter((k) => k.state === 'live').at(-1);
          return { ...a, keys, connection_string: newest ? connection(newest.client_id) : '' };
        });
        return noContent();
      }
    }
    if (path === '/api/v1/exports' && method === 'POST') {
      // SEC-17: the first attempt asks who is asking, until a credential
      // has been presented.
      if (state.stepUpNeeded) {
        return json(
          {
            error: {
              code: 'step_up_required',
              message: 'Please confirm it is you to export everything.',
              action: 'export_everything',
              retriable: false,
              request_id: 'r',
            },
          },
          403,
        );
      }
      return json({ id: 'ex-1', state: 'queued' }, 202);
    }
    if (path === '/api/v1/auth/step-up' && method === 'POST') {
      const b = body as { password?: string; code?: string; text_code?: string };
      // A texted code (SMS3): never a factor, so it serves what a password does.
      if (b?.text_code !== undefined) {
        if (b.text_code !== '654321') {
          return refuse(422, 'sms_code_wrong', 'That code isn’t right. 4 tries left.');
        }
        state.stepUpNeeded = false;
        return json({ verified_at: new Date().toISOString(), expires_in: 300 });
      }
      // A code from the authenticator app (5.25): what the owner's powers ask.
      if (b?.code !== undefined) {
        if (b.code !== '123456') {
          return json(
            {
              error: {
                code: 'invalid_credentials',
                message: "That didn't match.",
                retriable: false,
                request_id: 'r',
              },
            },
            401,
          );
        }
        state.stepUpNeeded = false;
        // A code given: a sign-in held to confirm it goes on (0.9.0).
        if (state.twoStepReason === 'confirm') state.twoStepSetupPending = false;
        state.accountStepUp = false;
        return json({ verified_at: new Date().toISOString(), expires_in: 300 });
      }
      if (b?.password !== 'correct horse battery') {
        return json(
          {
            error: {
              code: 'invalid_credentials',
              message: "That didn't match.",
              retriable: false,
              request_id: 'r',
            },
          },
          401,
        );
      }
      state.stepUpNeeded = false;
      return json({ verified_at: new Date().toISOString(), expires_in: 300 });
    }
    if (path === '/api/v1/auth/step-up') {
      return json({ verified_at: null, expires_in: 0, text_to: state.stepUpTextTo ?? null });
    }
    if (path === '/api/v1/exports') return json({ items: [] });
    // Whoever adds papers is told the local AI reads them (R4, the review's M1).
    if (path === '/api/v1/household/reading/notice') {
      if (storedRole() === 'viewer') return refuse(403, 'forbidden', 'Not for a viewer.');
      const server = state.localAi?.local_ai_server as { state: string; host?: string } | undefined;
      const saved = state.aiReader?.reader;
      return json(
        state.localAi?.local_ai && server && server.state !== 'not_set_up'
          ? { local_ai: true, host: server.host ?? null }
          : state.localAi?.local_ai && saved?.status === 'ok' && saved.base_url
            ? {
                local_ai: true,
                host: new URL(saved.base_url).host,
                kind: saved.kind,
                runs_at: saved.runs_at,
              }
            : { local_ai: false, host: null },
      );
    }
    // How the vault reads papers: the reading model (R2) and the local AI
    // (R4), each an owner's switch; a PUT takes either or both, and nothing else.
    if (path === '/api/v1/household/reading') {
      if (storedRole() !== 'owner') {
        return refuse(403, 'forbidden', 'Only an owner can change how the vault reads papers.');
      }
      const ai = state.localAi ?? { local_ai: false, local_ai_server: { state: 'not_set_up' } };
      if (method === 'PUT') {
        const b = body as Record<string, unknown>;
        if ('local_ai' in b) (state.localAiPuts ??= []).push(b);
        const keys = Object.keys(b);
        if (
          keys.length === 0 ||
          keys.some((k) => !['reading_model', 'local_ai'].includes(k) || typeof b[k] !== 'boolean')
        ) {
          return refuse(422, 'validation_failed', 'Only the switches can be sent.');
        }
        if (
          b.local_ai === true &&
          ai.local_ai_server.state === 'not_set_up' &&
          state.aiReader?.reader?.status !== 'ok'
        ) {
          return refuse(409, 'local_ai_unavailable', 'The local AI can’t be turned on.');
        }
        if (typeof b.reading_model === 'boolean') state.readingModel = b.reading_model;
        if (typeof b.local_ai === 'boolean') state.localAi = { ...ai, local_ai: b.local_ai };
      }
      const saved = state.aiReader?.reader;
      return json({
        reading_model: state.readingModel ?? true,
        loaded: state.readingModelLoaded !== false,
        ...(state.localAi ?? ai),
        ...(state.aiReader
          ? {
              local_ai_reader:
                saved && saved.base_url
                  ? {
                      source: 'settings',
                      kind: saved.kind,
                      model: saved.model,
                      host: new URL(saved.base_url).host,
                      runs_at: saved.runs_at,
                      ready: saved.status === 'ok',
                    }
                  : null,
            }
          : {}),
      });
    }
    if (path === '/api/v1/reading-checks' || path.startsWith('/api/v1/reading-checks/')) {
      if (storedRole() !== 'owner') {
        return refuse(403, 'forbidden', 'Only an owner can run the Reading check.');
      }
      const checks = (state.readingChecks ??= []);
      if (path === '/api/v1/reading-checks') {
        if (method === 'POST') {
          if (checks.some((c) => c.state === 'waiting' || c.state === 'running')) {
            return refuse(409, 'reading_check_running', 'A Reading check is already running.');
          }
          const b = body as { n?: number; include_edited?: boolean };
          const made = {
            id: `check-${checks.length + 1}`,
            state: 'waiting',
            failure: null,
            n: b.n ?? 50,
            include_edited: b.include_edited !== false,
            requested_by: { member_id: 'me', name: 'Mansoor' },
            mine: true,
            created_at: new Date().toISOString(),
            started_at: null,
            finished_at: null,
            progress: { total: 0, done: 0 },
            reader: { server_version: null, rules: null },
            summary: null,
          };
          checks.unshift(made);
          return json(made, 202);
        }
        // The caller's own; the others' only as there, whose and when (R0 review).
        return json({
          items: checks.filter((c) => c.mine),
          others: checks
            .filter((c) => !c.mine)
            .map((c) => ({ state: c.state, requested_by: c.requested_by })),
          filed: state.readingFiled ?? 0,
        });
      }
      const at = /^\/api\/v1\/reading-checks\/([^/]+)(\/cancel)?$/.exec(path);
      // Another owner's check is not there for the caller.
      const c = at
        ? checks.find((x) => x.id === decodeURIComponent(at[1] as string) && x.mine)
        : undefined;
      if (!at || !c) return refuse(404, 'not_found', 'That check is not here.');
      if (at[2] && method === 'POST') {
        if (c.state !== 'waiting' && c.state !== 'running') {
          return refuse(409, 'reading_check_not_running', 'That check has already finished.');
        }
        c.state = 'cancelled';
        c.finished_at = new Date().toISOString();
        return json(c);
      }
      if (method === 'DELETE') {
        state.readingChecks = checks.filter((x) => x !== c);
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      const misses = state.readingMisses?.[c.id] ?? null;
      return json({
        ...c,
        misses,
        misses_until: misses ? new Date(Date.now() + 6 * 86_400_000).toISOString() : null,
      });
    }
    if (path === '/api/v1/watch-folder') {
      if (storedRole() !== 'owner') {
        return refuse(403, 'forbidden', 'Only an owner can set up the scanner folder.');
      }
      const folder = state.watchFolder ?? {
        available: false,
        folder: {
          state: 'unknown',
          dir: null,
          checked_at: null,
          words:
            'The worker hasn’t looked at the scanner folder in the last few minutes. Check that it is running.',
        },
        enabled: false,
        member_id: null,
        member_name: null,
        paused: null,
        last_added_at: null,
        stuck_files: 0,
        stuck_words: null,
        candidates: [],
      };
      if (method === 'PUT') {
        const b = body as {
          enabled: boolean;
          member_id?: string | null;
          dir?: string | null;
          keep_days?: number;
        };
        if (b.enabled && !folder.available) {
          return refuse(409, 'watch_folder_unavailable', 'The scanner folder can’t be turned on.');
        }
        const member = b.member_id ?? (b.enabled ? 'me' : (folder.member_id as string | null));
        const candidates = (folder.candidates ?? []) as Array<{
          member_id: string;
          display_name: string;
        }>;
        const choice = (folder.choice ?? { dir: null, default_dir: null, roots: [] }) as {
          dir: string | null;
          default_dir: string | null;
          roots: string[];
        };
        if (typeof b.dir === 'string' && !choice.roots.some((r) => b.dir?.startsWith(r))) {
          return refuse(
            422,
            'watch_folder_path_refused',
            'That folder isn’t one the vault may use. Choose a folder inside /watch.',
          );
        }
        state.watchFolder = {
          ...folder,
          enabled: b.enabled,
          member_id: member,
          member_name: candidates.find((c) => c.member_id === member)?.display_name ?? null,
          choice: { ...choice, dir: b.dir === undefined ? choice.dir : b.dir },
          ...(b.keep_days !== undefined ? { keep_days: b.keep_days } : {}),
        };
        return json(state.watchFolder);
      }
      return json(folder);
    }
    // What an owner asks the worker from Settings (O1): Verify, browse, Test the mailbox.
    const askWorker = (
      kind: 'folder' | 'browse' | 'mailbox' | 'local_ai' | 'ai_reader' | 'ai_models',
      p: string | null,
    ) => {
      if (storedRole() !== 'owner') {
        return refuse(
          403,
          'forbidden',
          'Only an owner can check the scanner folder or the mailbox.',
        );
      }
      (state.checksAsked ??= []).push({ kind, path: p });
      const id = `check-${state.checksAsked.length}`;
      checks.set(id, { kind, path: p, looks: 0 });
      return json(
        {
          id,
          kind,
          state: 'waiting',
          requested_at: new Date().toISOString(),
          words: null,
        },
        202,
      );
    };
    if (path === '/api/v1/watch-folder/verify' && method === 'POST') {
      return askWorker('folder', (body as { path: string }).path);
    }
    if (path === '/api/v1/watch-folder/browse' && method === 'POST') {
      return askWorker('browse', (body as { path: string }).path);
    }
    if (path === '/api/v1/mail-in/mailbox/test' && method === 'POST') {
      return askWorker('mailbox', null);
    }
    // The local AI (0.9.0, R4): an owner's switch, and Test asked of the worker.
    if (path === '/api/v1/household/reading/local-ai/test' && method === 'POST') {
      return askWorker('local_ai', null);
    }
    // The AI reader set in Settings (0.9.0, AIR1): an owner's.
    if (path.startsWith('/api/v1/household/reading/ai-reader') && state.aiReader) {
      if (storedRole() !== 'owner') {
        return refuse(403, 'forbidden', 'Only an owner can change how the vault reads papers.');
      }
      const v = state.aiReader;
      if (path === '/api/v1/household/reading/ai-reader/test' && method === 'POST') {
        return v.reader
          ? askWorker('ai_reader', null)
          : refuse(409, 'ai_reader_not_saved', 'Save it first.');
      }
      if (path === '/api/v1/household/reading/ai-reader/models' && method === 'POST') {
        return v.reader
          ? askWorker('ai_models', null)
          : refuse(409, 'ai_reader_not_saved', 'Save it first.');
      }
      // "Also send sensitive papers" (AIR3): on only with a cloud reader.
      if (path === '/api/v1/household/reading/ai-reader/send-sensitive' && method === 'PUT') {
        const on = (body as { send_sensitive?: unknown }).send_sensitive === true;
        if (on && v.reader?.runs_at !== 'cloud' && v.env?.runs_at !== 'cloud') {
          return refuse(409, 'ai_reader_not_cloud', 'The household has no cloud AI reader.');
        }
        state.aiReader = { ...v, send_sensitive: on };
        return json(state.aiReader);
      }
      if (path === '/api/v1/household/reading/ai-reader') {
        if (method === 'PUT') {
          if (v.source === 'env') {
            return refuse(409, 'ai_reader_locked', 'It is set by whoever runs this server.');
          }
          const b = body as Record<string, unknown>;
          (state.aiReaderSaves ??= []).push(b);
          const key = typeof b.api_key === 'string' ? b.api_key : null;
          const before = v.reader;
          const kind = b.kind as AiReaderView['kinds'][number];
          const baseUrl = kind === 'anthropic' ? null : String(b.base_url);
          const moved = before !== null && (before.base_url !== baseUrl || before.kind !== kind);
          const keyKept = before?.api_key === 'set' && !moved && b.api_key === undefined;
          const privateAt = /\/\/(192\.168|10\.|127\.|localhost|ollama)/.test(String(b.base_url));
          state.aiReader = {
            ...v,
            // A new reader: the switch's warning named another provider (AIR3).
            ...(moved ? { send_sensitive: false } : {}),
            reader: {
              kind,
              base_url: baseUrl,
              model: String(b.model),
              timeout_seconds: Number(b.timeout_seconds),
              monthly_cap: Number(b.monthly_cap),
              own_network: kind === 'openai_compatible' && b.own_network === true,
              runs_at:
                kind === 'anthropic'
                  ? 'cloud'
                  : kind === 'openai_compatible'
                    ? b.own_network === true && privateAt
                      ? 'own_network'
                      : 'cloud'
                    : privateAt
                      ? 'own_network'
                      : 'cloud',
              api_key: key || keyKept ? 'set' : 'not_set',
              api_key_last4: key ? key.slice(-4) : keyKept ? (before?.api_key_last4 ?? null) : null,
              status: 'untested',
              last_tested_at: null,
              last_problem: null,
              updated_at: new Date().toISOString(),
            },
          };
          return json(state.aiReader);
        }
        if (method === 'DELETE') {
          state.aiReader = { ...v, reader: null };
          return json(state.aiReader);
        }
        return json(v);
      }
    }
    const checkAt = /^\/api\/v1\/settings-checks\/([^/]+)$/.exec(path);
    if (checkAt) {
      const c = checks.get(checkAt[1] as string);
      if (!c) return refuse(404, 'not_found', 'That check is not here.');
      c.looks += 1;
      const base = {
        id: checkAt[1],
        kind: c.kind,
        requested_at: new Date().toISOString(),
        words: null,
      };
      const answer =
        c.kind === 'folder'
          ? state.verifyAnswers?.[c.path ?? '']
          : c.kind === 'browse'
            ? state.browseAnswers?.[c.path ?? '']
            : c.kind === 'local_ai'
              ? state.localAiTestAnswer
              : c.kind === 'ai_reader'
                ? state.aiReaderTestAnswer
                : c.kind === 'ai_models'
                  ? state.aiModelsAnswer
                  : state.mailboxTestAnswer;
      if (c.looks <= (state.checkWaits ?? 1) || answer === undefined) {
        return json({ ...base, state: 'waiting' });
      }
      if (c.kind === 'browse') {
        return json({
          ...base,
          state: 'done',
          browse: { path: c.path, folders: answer, truncated: false, problem: null },
        });
      }
      // A Test that passed marks the reader saved as working (AIR1).
      const passed = answer as Record<string, unknown>;
      if (c.kind === 'ai_reader' && state.aiReader?.reader && passed.problem === null) {
        state.aiReader = {
          ...state.aiReader,
          reader: {
            ...state.aiReader.reader,
            status: 'ok',
            last_tested_at: new Date().toISOString(),
            ...(passed.runs_at === 'cloud' || passed.runs_at === 'own_network'
              ? { runs_at: passed.runs_at }
              : {}),
          },
        };
      }
      return json({ ...base, state: 'done', [c.kind]: answer });
    }
    // Settings → System health (0.9.0-dev.78): an owner's.
    if (state.health && path === '/api/v1/household/health' && method === 'GET') {
      if (storedRole() !== 'owner') {
        return refuse(403, 'forbidden', 'Only an owner can see the vault’s system health.');
      }
      return json(state.health);
    }
    // Settings → Backups (0.9.0-dev.76), as the vault answers it.
    if (state.offsite && path.startsWith('/api/v1/backups/offsite')) {
      const o = state.offsite;
      if (storedRole() !== 'owner') {
        return refuse(403, 'forbidden', 'Only an owner can set up where backups are copied.');
      }
      const s = o.view.settings;
      if (path === '/api/v1/backups/offsite/test' && method === 'POST') {
        const t = o.test ?? { ok: true, problem: null, words: 'The test went.' };
        if (s && (t.ok || !s.enabled)) {
          s.status = t.ok ? 'ok' : 'failed';
          s.test_problem = t.problem;
          s.can_delete = t.ok ? o.canDelete !== false : null;
          s.last_tested_at = new Date().toISOString();
        }
        return json({ ...t, view: o.view });
      }
      if (path === '/api/v1/backups/offsite/enabled' && method === 'PUT') {
        const on = (body as { enabled: boolean }).enabled;
        (o.turned ??= []).push(on);
        if (!s) return refuse(409, 'offsite_not_set_up', 'Save the bucket’s details first.');
        if (on && s.status !== 'ok') {
          return refuse(
            409,
            'offsite_untested',
            'Send a test first. Backups are only copied somewhere that has passed a test.',
          );
        }
        s.enabled = on;
        return json(o.view);
      }
      if (method === 'DELETE') {
        o.view = { ...o.view, settings: null };
        return json(o.view);
      }
      if (method === 'PUT') {
        const b = body as Record<string, unknown> & { secret_access_key?: string };
        (o.saves ??= []).push(b);
        const { secret_access_key: secret, ...rest } = b;
        o.view = {
          ...o.view,
          settings: {
            endpoint: (rest.endpoint as string | null | undefined) ?? null,
            region: (rest.region as string | null | undefined) ?? null,
            bucket: String(rest.bucket),
            prefix: (rest.prefix as string | null | undefined) ?? null,
            path_style: (rest.path_style as boolean | undefined) ?? true,
            access_key_id: String(rest.access_key_id),
            secret_access_key: secret || s?.secret_access_key === 'set' ? 'set' : 'not_set',
            retain_count: (rest.retain_count as number | undefined) ?? 30,
            enabled: false,
            status: 'untested',
            last_tested_at: null,
            test_problem: null,
            can_delete: null,
            last_attempt_at: null,
            last_copy_at: null,
            last_copy_object: null,
            last_copy_bytes: null,
            last_result: null,
            last_problem: null,
            late: false,
          },
        };
        return json(o.view);
      }
      return json(o.view);
    }
    // Text messages (0.9.0, SMS1), as the vault answers them.
    if (
      state.sms &&
      (path.startsWith('/api/v1/sms/') || /^\/api\/v1\/members\/[^/]+\/phone/.test(path))
    ) {
      const sms = state.sms;
      if (path === '/api/v1/sms/status') return json({ ready: sms.view.ready });
      if (path.startsWith('/api/v1/sms/settings')) {
        if (storedRole() !== 'owner') {
          return refuse(403, 'forbidden', 'Only an owner can set up text messages.');
        }
        if (path === '/api/v1/sms/settings/test' && method === 'POST') {
          (sms.tested ??= []).push((body as { number: string }).number);
          const t = sms.test ?? { ok: true, state: 'delivered', words: 'The test text went.' };
          const s = sms.view.settings;
          if (s) {
            s.status = t.ok ? 'ok' : 'failed';
            s.last_error = t.ok ? null : t.words;
          }
          sms.view = { ...sms.view, ready: t.ok, sent_this_month: sms.view.sent_this_month + 1 };
          return json({ ...t, view: sms.view });
        }
        if (method === 'DELETE') {
          sms.view = { ...sms.view, settings: null, ready: false };
          return json(sms.view);
        }
        if (method === 'PUT') {
          const b = body as Record<string, unknown> & { password?: string; auth_token?: string };
          (sms.saves ??= []).push(b);
          const { password, ...rest } = b;
          const was = sms.view.settings;
          // Twilio (0.9.0-dev.71): its own fields, SMS Gate's cleared.
          if (rest.provider === 'twilio') {
            const sameAccount =
              was?.provider === 'twilio' && was.twilio?.account_sid === rest.account_sid;
            sms.view = {
              ...sms.view,
              ready: false,
              monthly_cap: Number(b.monthly_cap),
              settings: {
                provider: 'twilio',
                mode: null,
                base_url: null,
                username: null,
                password: 'not_set',
                twilio: {
                  account_sid: String(rest.account_sid),
                  auth_token:
                    b.auth_token !== undefined || (sameAccount && was.twilio?.auth_token === 'set')
                      ? 'set'
                      : 'not_set',
                  from: typeof rest.from === 'string' ? rest.from : null,
                  messaging_service_sid:
                    typeof rest.messaging_service_sid === 'string'
                      ? rest.messaging_service_sid
                      : null,
                },
                country: String(rest.country),
                monthly_cap: Number(rest.monthly_cap),
                status: 'untested',
                last_verified_at: null,
                last_error: null,
                updated_at: new Date().toISOString(),
              },
            };
            return json(sms.view);
          }
          sms.view = {
            ...sms.view,
            ready: false,
            monthly_cap: Number(b.monthly_cap),
            settings: {
              provider: 'sms_gate',
              twilio: null,
              mode: rest.mode as SmsMode,
              base_url:
                rest.mode === 'cloud'
                  ? sms.view.cloud_url
                  : typeof rest.base_url === 'string'
                    ? rest.base_url
                    : '',
              username: String(rest.username),
              password:
                password !== undefined || (was?.provider !== 'twilio' && was?.password === 'set')
                  ? 'set'
                  : 'not_set',
              country: String(rest.country),
              monthly_cap: Number(rest.monthly_cap),
              status: 'untested',
              last_verified_at: null,
              last_error: null,
              updated_at: new Date().toISOString(),
            },
          };
          return json(sms.view);
        }
        return json(sms.view);
      }
      const at = /^\/api\/v1\/members\/([^/]+)\/phone(\/confirm|\/resend)?$/.exec(path);
      if (at) {
        const id = at[1] as string;
        const phones = (sms.phones ??= {});
        const view = () => {
          const p = phones[id];
          return {
            phone: p
              ? {
                  masked: p.masked,
                  confirmed: p.confirmed,
                  confirmed_at: p.confirmed ? new Date().toISOString() : null,
                  code_expires_at: p.confirmed ? null : new Date(Date.now() + 6e5).toISOString(),
                  updated_at: new Date().toISOString(),
                }
              : null,
            sms_ready: sms.view.ready,
          };
        };
        if (!at[2] && method === 'GET') return json(view());
        if (!at[2] && method === 'PUT') {
          if (!sms.view.ready) {
            return refuse(
              409,
              'sms_not_set_up',
              'Text messages aren’t set up for this household yet.',
            );
          }
          const n = String((body as { number: string }).number).replace(/\D/g, '');
          phones[id] = { masked: `•••• •••${n.slice(-3)}`, confirmed: false, code: '123456' };
          return json(view());
        }
        if (!at[2] && method === 'DELETE') {
          delete phones[id];
          return json(view());
        }
        if (at[2] === '/confirm') {
          const p = phones[id];
          if (!p)
            return refuse(404, 'phone_none', 'There is no mobile number for this person yet.');
          if ((body as { code: string }).code.replace(/\s/g, '') !== p.code) {
            return refuse(422, 'phone_code_wrong', 'That code isn’t right. 4 tries left.');
          }
          p.confirmed = true;
          return json(view());
        }
        if (at[2] === '/resend') return json(view());
      }
    }
    if (path === '/api/v1/mail-in/mailbox') {
      if (storedRole() !== 'owner') {
        return refuse(403, 'forbidden', 'Only an owner can set up email in.');
      }
      const mail = state.mailIn ?? { available: false, enabled: false };
      if (method === 'DELETE') {
        state.mailIn = { ...mail, mailbox: null, source: 'none' };
        return json(state.mailIn);
      }
      const b = body as Record<string, unknown> & { password?: string };
      (state.mailboxSaves ??= []).push(b);
      const had = mail.mailbox as { password?: string } | null | undefined;
      const { password, ...rest } = b;
      state.mailIn = {
        ...mail,
        source: 'settings',
        mailbox: {
          ...rest,
          password: password !== undefined || had?.password === 'set' ? 'set' : 'not_set',
          updated_at: new Date().toISOString(),
        },
      };
      return json(state.mailIn);
    }
    if (path === '/api/v1/mail-in') {
      if (storedRole() !== 'owner') {
        return refuse(403, 'forbidden', 'Only an owner can set up email in.');
      }
      const mail = state.mailIn ?? {
        available: false,
        enabled: false,
        server: {
          state: 'unknown',
          address: null,
          folder: null,
          after: 'move',
          sender_check: false,
          poll_seconds: null,
          checked_at: null,
          words: 'The worker hasn’t checked the mailbox lately. Check that it is running.',
        },
        last_checked_at: null,
        last_error: null,
        last_added_at: null,
        unknown_senders: 0,
        unverified: 0,
        waiting: 0,
        counts: [],
        sender_warning: null,
      };
      if (method === 'PUT') {
        const b = body as { enabled: boolean };
        if (b.enabled && !mail.available) {
          return refuse(409, 'mail_in_unavailable', 'Email in can’t be turned on.');
        }
        state.mailIn = { ...mail, enabled: b.enabled };
        return json(state.mailIn);
      }
      return json(mail);
    }
    if (path.startsWith('/api/v1/mail-in/me')) {
      if (storedRole() === 'viewer') {
        return refuse(
          403,
          'forbidden',
          'Viewers can open and download documents, but not add them.',
        );
      }
      const on = state.mailIn?.available === true && state.mailIn.enabled;
      const check = (state.mailIn?.server as { sender_check?: boolean } | undefined)?.sender_check;
      const mine = {
        on,
        address: on ? 'home@vault.test' : null,
        email: 'you@example.test',
        confirmed: false,
        code_expires_at: null,
        code_kind: null,
        sender_check: check === true,
        confirm: { send_from: on && check === true, emailed: on },
        confirm_words: null,
        held: null,
        ...state.mailInMine,
      } as Record<string, unknown> & { on: boolean; address: string | null };
      if (path.endsWith('/code') && method === 'POST') {
        if (!mine.on) return refuse(409, 'mail_in_unavailable', 'Email in isn’t turned on.');
        const expires = new Date(Date.now() + 864e5).toISOString();
        state.mailInMine = { ...mine, code_expires_at: expires, code_kind: 'send' };
        const code = state.mailInCode ?? 'FDV-ABCD-EFGH-JKMN';
        return json({
          code,
          expires_at: expires,
          mailto: `mailto:${encodeURIComponent(mine.address ?? '')}?subject=${encodeURIComponent(code)}`,
        });
      }
      if (path.endsWith('/email-code') && method === 'POST') {
        if (!mine.on) return refuse(409, 'mail_in_unavailable', 'Email in isn’t turned on.');
        const expires = new Date(Date.now() + 864e5).toISOString();
        state.mailInMine = { ...mine, code_expires_at: expires, code_kind: 'enter' };
        return json({ sent_to: 'y**@example.test', expires_at: expires });
      }
      if (path.endsWith('/confirm') && method === 'POST') {
        const typed = (body as { code?: string }).code ?? '';
        if (typed.trim().toUpperCase() !== (state.mailInEmailedCode ?? 'K7QM-3XRP')) {
          return refuse(422, 'code_wrong', 'That isn’t the code. Check it, and try again.');
        }
        state.mailInMine = { ...mine, confirmed: true, code_expires_at: null, code_kind: null };
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      return json(mine);
    }
    if (path === '/api/v1/watch-folder/notices') {
      if (storedRole() === 'viewer') {
        return refuse(
          403,
          'forbidden',
          'Viewers can open and download documents, but not add them.',
        );
      }
      return json({ items: state.watchNotices ?? [] });
    }
    const noticeAt = /^\/api\/v1\/watch-folder\/notices\/([^/]+)\/dismiss$/.exec(path);
    if (noticeAt && method === 'POST') {
      const had = (state.watchNotices ?? []).some((n) => n.id === noticeAt[1]);
      if (!had) return refuse(404, 'not_found', 'That note is not here.');
      state.watchNotices = (state.watchNotices ?? []).filter((n) => n.id !== noticeAt[1]);
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    // Emergency information (0.9.0, H4): as a test sets it.
    const emergencyAt =
      /^\/api\/v1\/members\/([^/]+)\/emergency(?:\/(audience|links))?(?:\/([^/]+))?$/.exec(path);
    if (emergencyAt) {
      const person = emergencyAt[1] as string;
      const page = state.emergencyOf?.[person];
      if (!page) return refuse(404, 'not_found', 'That page does not exist.');
      const part = emergencyAt[2] ?? null;
      const headers = (init?.headers ?? {}) as Record<string, string>;
      if (part === null && method === 'GET') return json(page);
      if (part === null && method === 'PUT') {
        const ifMatch = headers['if-match'] ?? null;
        const fields: EmergencyFields =
          (body as { fields?: EmergencyFields } | undefined)?.fields ?? {};
        state.emergencyWrites = [
          ...(state.emergencyWrites ?? []),
          { member: person, fields, ifMatch },
        ];
        if (ifMatch !== null && ifMatch !== `"${page.version}"`) {
          return refuse(
            409,
            'conflict',
            'Someone else changed this emergency information. Reload and try again.',
          );
        }
        Object.assign(page, { fields, version: page.version + 1 });
        return json(page);
      }
      if (part === 'audience' && method === 'PUT') {
        const b = (body ?? {}) as {
          audience: EmergencyView['audience'];
          chosen_member_ids?: string[];
        };
        Object.assign(page, {
          audience: b.audience,
          chosen: (b.chosen_member_ids ?? []).map((id) => ({
            member_id: id,
            name: page.candidates?.find((c) => c.member_id === id)?.name ?? id,
          })),
          version: page.version + 1,
        });
        return json(page);
      }
      if (part === 'links' && !emergencyAt[3] && method === 'GET') {
        return json({ items: state.emergencyLinksOf?.[person] ?? [] });
      }
      if (part === 'links' && !emergencyAt[3] && method === 'POST') {
        const b = (body ?? {}) as Record<string, unknown>;
        state.emergencyLinksMade = [
          ...(state.emergencyLinksMade ?? []),
          { member: person, body: b },
        ];
        const share: EmergencyLink = {
          id: `emergency-link-${(state.emergencyLinksMade ?? []).length}`,
          document_id: null,
          document_title: null,
          recipient_label: typeof b.recipient_label === 'string' ? b.recipient_label : null,
          created_by_name: 'Me',
          created_at: new Date().toISOString(),
          expires_at: new Date(
            Date.now() + Number(b.expires_in_hours ?? 4) * 3_600_000,
          ).toISOString(),
          has_pin: b.with_pin === true,
          open_count: 0,
          last_opened_at: null,
          state: 'active',
          summary: 'Shared by link',
          emergency_fields: (b.fields ?? []) as EmergencyLink['emergency_fields'],
          openings: [],
        };
        state.emergencyLinksOf = {
          ...(state.emergencyLinksOf ?? {}),
          [person]: [share, ...(state.emergencyLinksOf?.[person] ?? [])],
        };
        return json(
          {
            share,
            link_token: 'emergency-token-1',
            link_url: 'https://share.example.test/s#emergency-token-1',
            ...(b.with_pin === true ? { pin: '2468' } : {}),
          },
          201,
        );
      }
      if (part === 'links' && emergencyAt[3] && method === 'DELETE') {
        const l = (state.emergencyLinksOf?.[person] ?? []).find((x) => x.id === emergencyAt[3]);
        if (!l) return refuse(404, 'not_found', 'That link does not exist.');
        l.state = 'revoked';
        return Promise.resolve(new Response(null, { status: 204 }));
      }
    }
    // Caregivers and turning 18 (0.9.0, H1b): as a test sets them.
    if (path === '/api/v1/caregivers' && method === 'GET') {
      return json(state.myCaregivers ?? { about_me: [], for_others: [] });
    }
    if (path === '/api/v1/grown-up/questions' && method === 'GET') {
      return json({ items: state.grownUp ?? [] });
    }
    const careAt =
      /^\/api\/v1\/members\/([^/]+)\/(caregivers|caregiver-views|grown-up-answer)(?:\/([^/]+)\/(keep|revoke))?$/.exec(
        path,
      );
    if (careAt) {
      const person = careAt[1] as string;
      const theirs = state.caregiversOf?.[person];
      if (careAt[2] === 'caregiver-views') return json({ items: state.caregiverLooks ?? [] });
      if (careAt[2] === 'grown-up-answer' && method === 'POST') {
        const q = (state.grownUp ?? []).find((x) => x.member_id === person);
        if (!q) return refuse(404, 'not_found', 'There is no question waiting for that person.');
        state.grownUp = (state.grownUp ?? []).filter((x) => x.member_id !== person);
        const answer = (body as { answer?: string } | undefined)?.answer;
        return json({ answer, made_private: answer === 'only_me' ? q.papers : 0 });
      }
      if (!theirs) {
        return refuse(
          403,
          'forbidden',
          'Only the person themselves and the owners can see who their caregivers are.',
        );
      }
      if (careAt[2] === 'caregivers' && !careAt[3] && method === 'GET') return json(theirs);
      if (careAt[2] === 'caregivers' && !careAt[3] && method === 'POST') {
        const carer = String(
          (body as { caregiver_member_id?: string } | undefined)?.caregiver_member_id,
        );
        const c = theirs.candidates.find((x) => x.member_id === carer);
        if (!c) return refuse(422, 'caregiver_not_eligible', 'That person can’t be a caregiver.');
        const me = person === ME.id;
        const made: CaregiverGrantView = {
          id: `grant-${carer}`,
          person_member_id: person,
          person_name: me ? ME.display_name : person,
          caregiver_member_id: carer,
          caregiver_name: c.display_name,
          granted_at: new Date().toISOString(),
          granted_by_name: ME.display_name,
          confirmed: me,
          may_revoke: true,
          may_keep: false,
          may_give_up: false,
        };
        theirs.items = [...theirs.items, made];
        theirs.candidates = theirs.candidates.filter((x) => x.member_id !== carer);
        return json(made, 201);
      }
      const g = theirs.items.find((x) => x.caregiver_member_id === careAt[3]);
      if (!g) return refuse(404, 'not_found', 'That caregiver does not exist.');
      if (careAt[4] === 'keep' && method === 'POST') {
        g.confirmed = true;
        g.may_keep = false;
        return json(g);
      }
      if (careAt[4] === 'revoke' && method === 'POST') {
        theirs.items = theirs.items.filter((x) => x !== g);
        return Promise.resolve(new Response(null, { status: 204 }));
      }
    }
    if (path === '/api/v1/reminders/people') {
      if (storedRole() !== 'owner') {
        return refuse(403, 'forbidden', 'Only an owner is reminded when somebody turns 13.');
      }
      return json({ items: state.personReminders ?? [] });
    }
    const dismissAt = /^\/api\/v1\/reminders\/people\/([^/]+)\/dismiss$/.exec(path);
    if (dismissAt && method === 'POST') {
      if (storedRole() !== 'owner') {
        return refuse(403, 'forbidden', 'Only an owner is reminded when somebody turns 13.');
      }
      const had = (state.personReminders ?? []).some((r) => r.id === dismissAt[1]);
      if (!had) return refuse(404, 'not_found', 'That reminder does not exist.');
      state.personReminders = (state.personReminders ?? []).filter((r) => r.id !== dismissAt[1]);
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    if (path === '/api/v1/reminders' && method === 'POST') {
      // One set by hand; a yearly review (0.9.0, H3) on the kinds it is for,
      // one open a document.
      const b = body as {
        document_id: string;
        fire_at: string;
        note?: string | null;
        recurrence?: string | null;
        review?: boolean;
      };
      const doc = state.documents.find((d) => d.id === b.document_id);
      if (!doc) return refuse(404, 'not_found', 'That document is not in the vault.');
      if (b.review === true) {
        if (!yearlyReviewOffered({ key: typeof doc.type_key === 'string' ? doc.type_key : null })) {
          return refuse(
            422,
            'validation_failed',
            'A yearly review is for an advance directive, a healthcare proxy or a HIPAA authorization.',
          );
        }
        const on = (state.reminders ?? []).find(
          (r) =>
            r.document_id === doc.id &&
            r.review === true &&
            ['scheduled', 'due', 'snoozed'].includes(String(r.status)),
        );
        if (on) return json(on, 201);
      }
      const made: Record<string, unknown> = {
        id: `rem-${(state.reminders ?? []).length + 1}`,
        document_id: doc.id,
        document_title: doc.title,
        kind: 'manual',
        fire_at: b.fire_at,
        lead_days: null,
        note: b.review === true ? REVIEW_NOTE : (b.note ?? null),
        recurrence: b.review === true ? 'annual' : (b.recurrence ?? null),
        review: b.review === true,
        status: 'scheduled',
        snoozed_until: null,
        label: `In a while · ${b.fire_at}`,
        source: null,
        about: null,
      };
      state.reminders = [...(state.reminders ?? []), made];
      return json(made, 201);
    }
    const removeAt = /^\/api\/v1\/reminders\/([^/]+)$/.exec(path);
    if (removeAt && method === 'DELETE') {
      const at = (state.reminders ?? []).findIndex(
        (r) => r.id === decodeURIComponent(removeAt[1] as string) && r.kind === 'manual',
      );
      if (at < 0)
        return refuse(
          404,
          'not_found',
          'Only a reminder somebody set by hand can be removed, never one made from a date.',
        );
      state.reminders = (state.reminders ?? []).filter((_, i) => i !== at);
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    if (path === '/api/v1/reminders') {
      // As the vault lists them: due, or coming up (scheduled, snoozed);
      // one document's when asked (0.9.0, H3).
      const want = query.get('state') ?? 'all';
      const only = query.get('document_id');
      const items = (state.reminders ?? []).filter(
        (r) =>
          (only === null || r.document_id === only) &&
          (want === 'due'
            ? r.status === 'due'
            : want === 'upcoming'
              ? r.status === 'scheduled' || r.status === 'snoozed'
              : ['scheduled', 'due', 'snoozed'].includes(String(r.status))),
      );
      return json({ items });
    }
    const reminderAt = /^\/api\/v1\/reminders\/([^/]+)\/(snooze|acknowledge)$/.exec(path);
    if (reminderAt && method === 'POST') {
      const r = (state.reminders ?? []).find((x) => x.id === reminderAt[1]);
      if (!r) return refuse(404, 'not_found', 'That reminder does not exist.');
      if (reminderAt[2] === 'acknowledge') Object.assign(r, { status: 'acknowledged' });
      else {
        const until = (body as { until: string }).until;
        Object.assign(r, { status: 'snoozed', snoozed_until: until, label: `Later · ${until}` });
      }
      return json(r);
    }
    if (path === '/api/v1/suggestions') {
      // As the vault: worked out from the family's details, which a viewer
      // is not given (5.3) — nothing, and no word on the questions.
      if (!can(storedRole() as Role, 'family.details')) {
        return json({ items: [], profile_answered: null, dismissed_count: 0 });
      }
      const dismissed = query.get('dismissed') === 'true';
      const items = state.suggestions.filter((x) => Boolean(x.dismissed) === dismissed);
      return json({
        items,
        profile_answered: state.profileAnswered ?? true,
        dismissed_count: state.suggestions.filter((x) => x.dismissed).length,
      });
    }
    if (path.startsWith('/api/v1/suggestions/') && path.endsWith('/dismiss')) {
      // Not for us, and Show it again: the household's details, an adult's to change.
      if (!can(storedRole() as Role, 'profile.edit')) {
        return refuse(403, 'forbidden', 'Only an adult can change the household details.');
      }
      const key = decodeURIComponent(path.slice('/api/v1/suggestions/'.length, -'/dismiss'.length));
      const row = state.suggestions.find((x) => x.key === key);
      if (row) row.dismissed = method === 'POST';
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    if (path === '/api/v1/notifications/push-key')
      return json({ public_key: null, enabled: false });
    if (path === '/api/v1/notifications/preferences') {
      state.preferences ??= {
        daily_push: true,
        daily_email: false,
        weekly_email: true,
        // Notifications by text (SMS2): each off, and quiet from nine to eight.
        ...(state.sms && state.smsNotifications !== false
          ? {
              daily_text: false,
              alerts_text: false,
              share_opened_text: false,
              quiet_from: '21:00',
              quiet_to: '08:00',
            }
          : {}),
      };
      if (method === 'PUT') {
        (state.preferenceSaves ??= []).push(body as Partial<Preferences>);
        state.preferences = { ...state.preferences, ...(body as Partial<Preferences>) };
      }
      return json(state.preferences);
    }
    if (path === '/api/v1/devices') return json({ items: [] });
    if (path === '/api/v1/notifications/smtp')
      return json({ configured: false, status: 'untested', secure: false });
    if (path === '/api/v1/notifications/smtp/providers') return json([]);
    if (path === '/api/v1/profile' && method === 'PUT')
      return json({ household_name: state.displayName, ...(body as object) });
    // The family's time zone (0.9.0, TZ): every role reads it; an owner
    // chooses it, or clears it back to the server's default (null).
    if (path === '/api/v1/household/timezone') {
      const view = () => ({
        timezone: state.timezone ?? 'UTC',
        timezone_source: state.timezoneSource ?? 'server_default',
        server_timezone: state.serverTimezone ?? 'UTC',
        can_change: storedRole() === 'owner',
      });
      if (method === 'GET') return json(view());
      if (storedRole() !== 'owner') {
        return refuse(403, 'forbidden', 'Only an owner can change the family’s time zone.');
      }
      const to = (body as { timezone?: string | null }).timezone ?? null;
      (state.timezoneSaves ??= []).push(to);
      const canon = to === null ? null : canonicalZone(to);
      if (to !== null && !canon) {
        return refuse(
          422,
          'validation_failed',
          'That time zone is not recognised. Choose one from the list, such as Europe/London.',
        );
      }
      state.timezone = canon ?? state.serverTimezone ?? 'UTC';
      state.timezoneSource = to === null ? 'server_default' : 'household';
      return json(view());
    }
    if (path === '/api/v1/profile') {
      // Every role reads the household's name and time zone. A slow vault's
      // answer is held back until `holdProfile` settles (the TZ review).
      const answer = () =>
        Response.json({
          household_name: state.displayName,
          timezone: state.timezone ?? 'UTC',
          timezone_source: state.timezoneSource ?? 'server_default',
          server_timezone: state.serverTimezone ?? 'UTC',
          owns_home: null,
          rents_home: null,
          vehicle_count: null,
          has_pets: null,
          has_business: null,
          country: null,
          answered_at: null,
          ...(state.profile ?? {}),
        });
      if (state.failProfile) {
        return refuse(500, 'internal', 'Something went wrong on the vault. Try again in a moment.');
      }
      return state.holdProfile ? state.holdProfile.then(answer) : Promise.resolve(answer());
    }
    // The people outside the family (5.34): an owner's to list.
    if (path === '/api/v1/members' && method === 'GET' && query.get('kind') === 'guest') {
      if (storedRole() !== 'owner') {
        return refuse(403, 'forbidden', 'Only an owner sees the people outside the family.');
      }
      return json({ items: state.guests ?? [] });
    }
    // A guest's sign-in renewed (5.34), refused in the vault's order.
    const renewAt = /^\/api\/v1\/members\/([^/]+)\/renew$/.exec(path);
    if (renewAt && method === 'POST') {
      if (storedRole() !== 'owner') {
        return refuse(403, 'forbidden', 'Only an owner can change what someone is allowed to do.');
      }
      if (state.twoStep === false) {
        return refuse(
          403,
          'totp_required_for_owner',
          "Turn on two-step sign-in to renew a guest's sign-in.",
        );
      }
      if (state.accountStepUp) {
        return refuse(
          403,
          'step_up_required',
          "Please confirm it is you to renew a guest's sign-in.",
          {
            action: 'renew_guest',
          },
        );
      }
      const b = body as { access_expires_at: string };
      const g = (state.guests ?? []).find((x) => x.id === renewAt[1]);
      if (!g) return refuse(404, 'not_found', 'They have no sign-in to renew.');
      g.access_expires_at = b.access_expires_at;
      (state.renewals ??= []).push({ member_id: g.id, access_expires_at: b.access_expires_at });
      return json({ member_id: g.id, access_expires_at: b.access_expires_at });
    }
    if (path === '/api/v1/members' && method === 'GET') {
      // The worker, as far as this vault has one (5.17c): a photo on its
      // way is made once it has been asked about `photoReadyAfter` times.
      for (const m of state.members) {
        if (m.photo_status !== 'processing') continue;
        const asked = ((m.photo_asks as number | undefined) ?? 0) + 1;
        m.photo_asks = asked;
        if (asked < (state.photoReadyAfter ?? 1)) continue;
        if (state.photoRefused) Object.assign(m, { photo_status: 'failed' });
        else {
          Object.assign(m, { photo: { id: `p-${String(m.id)}-${asked}` }, photo_status: null });
        }
      }
      return json({ items: state.members.map(withDetails) });
    }
    // People's identity details (5.26's API, for 5.27): masked as the
    // vault masks them; a reveal asks who is asking — somebody else's with a
    // passkey or a code, refused outright without two-step sign-in.
    const me = { role: storedRole() as Role, memberId: 'me' };
    const audienceNow = (): IdentityAudience => {
      const waiting = state.identityPending;
      if (waiting && Date.parse(waiting.notice_until) <= Date.now()) {
        state.identityAudience = waiting.to;
        state.identityPending = null;
      }
      return state.identityAudience ?? 'owners_and_self';
    };
    if (state.identities && path === '/api/v1/household/identity-audience') {
      const view = (): IdentityAudienceView => ({
        audience: audienceNow(),
        pending: state.identityPending ?? null,
        can_change: can(me.role, 'identity.audience'),
      });
      if (method === 'GET') return json(view());
      if (!can(me.role, 'identity.audience')) {
        return refuse(403, 'forbidden', 'Only an owner can change who sees identity details.');
      }
      if (state.twoStep === false) {
        return refuse(
          403,
          'totp_required_for_owner',
          'Turn on two-step sign-in to change who can see identity details.',
        );
      }
      if (state.stepUpNeeded) {
        return refuse(
          403,
          'step_up_required',
          'Please confirm it is you to change who can see identity details.',
          { action: 'identity_audience' },
        );
      }
      const to = (body as { audience: IdentityAudience }).audience;
      const now = audienceNow();
      if (identityAudienceRank(to) <= identityAudienceRank(now)) {
        state.identityAudience = to;
        state.identityPending = null;
      } else if (state.identityPending?.to !== to) {
        if ((state.cannotBeTold ?? []).length > 0) {
          return refuse(
            409,
            'member_cannot_be_told',
            `${(state.cannotBeTold ?? []).join(', ')} cannot sign in just now, so could not be told, or mark anything Only me first. Let more people see identity details once everybody can sign in.`,
          );
        }
        state.identityPending = {
          to,
          requested_at: new Date().toISOString(),
          notice_until: new Date(Date.now() + 72 * 3_600_000).toISOString(),
        };
      }
      return json(view());
    }
    const identityAt = /^\/api\/v1\/members\/([^/]+)\/identity(\/reveal)?$/.exec(path);
    if (state.identities && identityAt) {
      const id = identityAt[1] as string;
      const self = id === me.memberId;
      const nobody = () => refuse(404, 'not_found', 'That page does not exist.');
      if (!state.members.some((m) => m.id === id)) return nobody();
      const audience = audienceNow();
      if (!canSeeIdentity(me, { id }, audience)) return nobody();
      const record = (state.identities[id] ??= {});
      const visible = (docId: string) => {
        const doc = state.documents.find((d) => d.id === docId);
        return doc
          ? canSee(me, doc as { visibility: Visibility; owner_member_id: string | null })
          : false;
      };
      const partView = (part: IdentityPart): IdentityPartView => {
        const fields = record[part]?.fields ?? {};
        // A government ID's document, only to a reader who may see it.
        const linked: IdentityFields = fields.ids
          ? {
              ...fields,
              ids: fields.ids.map((i) => {
                if (!i.document_id || visible(i.document_id)) return i;
                const unlinked = { ...i };
                delete unlinked.document_id;
                return unlinked;
              }),
            }
          : fields;
        const masked = maskIdentity(linked);
        return {
          fields: masked.fields,
          masked: masked.masked,
          filled: identityFilled(fields),
          version: record[part]?.version ?? 0,
          updated_at: record[part] ? '2026-10-01T09:00:00Z' : null,
        };
      };
      const view = () => ({
        member_id: id,
        audience,
        can_edit: {
          shared: canEditIdentity(me, { id }, 'shared'),
          only_me: canEditIdentity(me, { id }, 'only_me'),
        },
        versions: {
          shared: record.shared?.version ?? 0,
          only_me: self ? (record.only_me?.version ?? 0) : null,
        },
        shared: partView('shared'),
        only_me: self ? partView('only_me') : null,
      });
      if (identityAt[2]) {
        const b = body as { part?: IdentityPart; keys: string[] };
        const part = b.part ?? 'shared';
        if (part === 'only_me' && !self) return nobody();
        if (!self && state.twoStep === false) {
          return refuse(
            403,
            me.role === 'owner' ? 'totp_required_for_owner' : 'two_step_required',
            'Turn on two-step sign-in to see another person’s identity numbers.',
          );
        }
        if (state.stepUpNeeded) {
          return refuse(
            403,
            'step_up_required',
            self
              ? 'Please confirm it is you to see your identity numbers.'
              : 'Please confirm it is you to see another person’s identity numbers.',
            { action: self ? 'reveal_identity' : 'open_identity' },
          );
        }
        return json({ part, values: revealIdentity(record[part]?.fields ?? {}, b.keys) });
      }
      if (method === 'GET') return json(view());
      const b = body as { part: IdentityPart; version: number; fields: IdentityFields };
      if (b.part === 'only_me' && !self) return nobody();
      if (!canEditIdentity(me, { id }, b.part)) {
        return refuse(403, 'forbidden', IDENTITY_EDIT_REFUSAL);
      }
      // Another person's: an owner power since the Phase 5 exit (A54), a
      // passkey or a code, never the password.
      if (!self && state.twoStep === false) {
        return refuse(
          403,
          'totp_required_for_owner',
          'Turn on two-step sign-in to change another person’s identity details.',
        );
      }
      if (!self && state.stepUpNeeded) {
        return refuse(
          403,
          'step_up_required',
          'Please confirm it is you to change another person’s identity details.',
          { action: 'change_identity' },
        );
      }
      const kept = record[b.part];
      const version = kept?.version ?? 0;
      if (b.version !== version) {
        return refuse(
          409,
          'conflict',
          'Someone else changed these details. Reload and try again.',
          {
            detail: JSON.stringify({ part: b.part, version }),
          },
        );
      }
      // As the vault checks a part (identity.ts): one id once a list, and a
      // contact with its value.
      for (const list of ['emails', 'phones', 'addresses', 'ids', 'custom'] as const) {
        const ids = ((b.fields[list] ?? []) as Array<{ id: string }>).map((e) => e.id);
        if (new Set(ids).size !== ids.length) {
          return refuse(422, 'validation_failed', 'Each entry in a list has an id of its own.');
        }
      }
      for (const c of [...(b.fields.emails ?? []), ...(b.fields.phones ?? [])]) {
        if (typeof c.value !== 'string' || c.value.trim() === '') {
          return refuse(
            422,
            'validation_failed',
            'Invalid input: expected string, received undefined',
          );
        }
      }
      if (state.identityTooLong === true || state.identityTooLong === b.part) {
        return refuse(422, 'validation_failed', IDENTITY_TOO_LONG);
      }
      const next = mergeIdentityWrite(kept?.fields ?? {}, b.fields, visible);
      if (identityChanges(kept?.fields ?? {}, next).length > 0) {
        record[b.part] = { fields: next, version: version + 1 };
      }
      return json(view());
    }
    // An owner power over somebody else's sign-in (A54): an owner with
    // neither two-step sign-in nor a passkey is refused; otherwise it asks
    // for a passkey or a code, until one has been given. Null: go ahead.
    const ownerPower = () => {
      if (state.twoStep === false) {
        return refuse(
          403,
          'totp_required_for_owner',
          "Turn on two-step sign-in to manage other people's sign-ins.",
        );
      }
      if (state.accountStepUp) {
        return refuse(
          403,
          'step_up_required',
          "Please confirm it is you to manage other people's sign-ins.",
          { action: 'manage_sign_ins' },
        );
      }
      return null;
    };
    // Locking a sign-in, unlocking it, and turning one a restore paused back
    // on (5.28), refused in the vault's order: who may, the owner power,
    // then the person.
    const lockAt = /^\/api\/v1\/members\/([^/]+)\/(lock|resume)$/.exec(path);
    if (lockAt && state.memberAdmin !== false) {
      const id = lockAt[1] as string;
      const resuming = lockAt[2] === 'resume';
      if (method !== 'POST' && (resuming || method !== 'DELETE')) {
        return refuse(405, 'method_not_allowed', 'Not here.');
      }
      if (storedRole() !== 'owner') {
        return refuse(
          403,
          'forbidden',
          resuming
            ? 'Only an owner can turn things back on after a restore.'
            : "Only an owner can lock or unlock someone's sign-in.",
        );
      }
      const locking = !resuming && method === 'POST';
      const b = (body ?? {}) as Record<string, unknown>;
      if (locking) {
        const unknown = Object.keys(b).filter((k) => !['until', 'end_links', 'note'].includes(k));
        if (unknown.length > 0) {
          return refuse(422, 'validation_failed', `Unrecognized key: "${unknown[0]}"`);
        }
        if (typeof b.note === 'string' && b.note.trim().length > LOCK_NOTE_MAX) {
          return refuse(
            422,
            'validation_failed',
            `A note can be ${LOCK_NOTE_MAX} characters at most.`,
          );
        }
        if (
          b.until != null &&
          (typeof b.until !== 'string' || Number.isNaN(new Date(b.until).getTime()))
        ) {
          return refuse(422, 'validation_failed', 'Invalid datetime');
        }
      }
      const power = ownerPower();
      if (power) return power;
      const card = state.accounts?.[id];
      if (!card) return refuse(404, 'not_found', 'They have no sign-in to lock.');
      const named = state.members.find((m) => m.id === id)?.display_name;
      const name = typeof named === 'string' ? named : 'They';
      const now = card.suspension ?? null;
      if (resuming) {
        if (now?.reason !== 'restored') {
          return refuse(409, 'not_paused', `${name}'s sign-in is not waiting after a restore.`);
        }
        card.suspension = null;
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      if (method === 'DELETE') {
        if (now?.reason !== 'locked') {
          return refuse(409, 'not_locked', `${name}'s sign-in is not locked.`);
        }
        card.suspension = null;
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      if (id === 'me') {
        return refuse(422, 'validation_failed', 'You cannot lock your own sign-in.');
      }
      if (card.role === 'owner') {
        return refuse(
          409,
          'owner_notice_required',
          `${name} is an owner, and one owner's sign-in is never locked by another. Ask for their role to be changed first — that takes seven days, and they are told about it.`,
        );
      }
      if (now?.reason === 'locked') {
        return refuse(
          409,
          'already_locked',
          `${name}'s sign-in is locked already. Unlock it first to lock it differently.`,
        );
      }
      const until = typeof b.until === 'string' ? new Date(b.until) : null;
      if (until && until.getTime() <= Date.now()) {
        return refuse(422, 'validation_failed', 'Choose a time in the future to unlock.');
      }
      if (until && until.getTime() > Date.now() + LOCK_MAX_DAYS * 864e5) {
        return refuse(
          422,
          'validation_failed',
          'A lock can end by itself within a year at most. Leave the end out to keep it until you unlock it.',
        );
      }
      // Signed out everywhere: their devices go with their sessions.
      card.suspension = {
        reason: 'locked',
        since: new Date().toISOString(),
        until: until?.toISOString() ?? null,
        note: typeof b.note === 'string' && b.note.trim() ? b.note.trim() : null,
        by: ME.display_name,
      };
      card.devices = [];
      return json({ member_id: id, suspension: card.suspension });
    }
    // A password reset an owner starts (5.29), refused in the vault's order:
    // who may, what was sent, the owner power, then the person.
    const resetAt = /^\/api\/v1\/members\/([^/]+)\/password-reset$/.exec(path);
    if (resetAt && method === 'POST') {
      const id = resetAt[1] as string;
      if (storedRole() !== 'owner') {
        return refuse(403, 'forbidden', "Only an owner can start a reset of someone's password.");
      }
      const b = (body ?? {}) as Record<string, unknown>;
      if (Object.keys(b).some((k) => k !== 'stop_now')) {
        return refuse(422, 'validation_failed', 'Unrecognized key');
      }
      const power = ownerPower();
      if (power) return power;
      const card = state.accounts?.[id];
      if (!card) return refuse(404, 'not_found', 'They have no sign-in to reset.');
      const named = state.members.find((m) => m.id === id)?.display_name;
      const name = typeof named === 'string' ? named : 'They';
      if (card.role === 'owner') {
        return refuse(
          409,
          'owner_notice_required',
          `${name} is an owner, and one owner's password is never reset by another. Ask for their role to be changed first — that takes seven days, and they are told about it.`,
        );
      }
      if (card.suspension) {
        return refuse(
          409,
          'locked',
          `${name}'s sign-in is locked. Unlock it first, then reset their password.`,
        );
      }
      state.resetsStarted = [...(state.resetsStarted ?? []), { id, body: b }];
      const goes = state.resetGoes ?? card.reset_path ?? 'operator';
      const stopNow = b.stop_now === true;
      if (stopNow && goes === 'operator') {
        return refuse(
          409,
          'stop_now_unavailable',
          `${name}'s password can't be stopped from here: no link to set a new one can reach them on this vault. Lock their sign-in to keep them out, and ask whoever runs the server for a reset.`,
        );
      }
      if (stopNow) card.devices = [];
      const until = new Date(Date.now() + 36e5).toISOString();
      const answer: OwnerResetResult = { member_id: id, path: goes, stop_now: stopNow };
      if (goes !== 'operator') answer.expires_at = until;
      if (goes === 'handover') {
        answer.link = 'http://vault.example/reset#hHhHhHhHhHhHhHhHhHhHhHhHhHhHhHhHhHhHhHhHhHh';
      }
      if (goes === 'operator') answer.command = resetCommand(card.email);
      return json(answer);
    }
    // What a viewer can see (5.33), refused in the vault's order: who may,
    // what was sent, the owner power (limit_access), then the person.
    const accessAt = /^\/api\/v1\/members\/([^/]+)\/access(\/preview)?$/.exec(path);
    if ((accessAt || path === '/api/v1/access/preview') && state.accessRestrictions !== false) {
      const id = accessAt ? (accessAt[1] as string) : null;
      if (!accessAt || accessAt[2]) {
        if (method !== 'GET') return refuse(404, 'not_found', 'Not here.');
        const list = (k: string) => (query.get(k) ?? '').split(',').filter(Boolean);
        const grant: AccessGrant = {
          people: list('people'),
          types: list('types'),
          collections: list('collections'),
          include_adults_only: query.get('include_adults_only') === 'true',
          include_no_person_docs: query.get('include_no_person_docs') === 'true',
          expires_at: query.get('expires_at'),
        };
        const inCollections = new Set(
          (state.collections ?? [])
            .filter((c) => grant.collections.includes(c.id) && c.audience === 'everyone')
            .flatMap((c) => c.items),
        );
        // The vault's rule (0054), as far as these documents go.
        const gives = (d: Record<string, unknown>) => {
          const owner = (d.owner_member_id as string | null | undefined) ?? null;
          const vis = typeof d.visibility === 'string' ? d.visibility : 'household';
          if (d.deleted_at || vis === 'private') return false;
          if (vis === 'adults' && !grant.include_adults_only) return false;
          if (owner !== null && owner === id) return true;
          const byPerson =
            owner === null
              ? grant.include_no_person_docs
              : grant.people.length > 0
                ? grant.people.includes(owner)
                : grant.types.length > 0;
          if (byPerson && (grant.types.length === 0 || grant.types.includes(String(d.type_key))))
            return true;
          return (
            (owner !== null || grant.include_no_person_docs) && inCollections.has(String(d.id))
          );
        };
        return json({
          documents: state.documents.filter(gives).length,
          keeps_private: id !== null && (state.keepsPrivate ?? []).includes(id),
        });
      }
      if (method !== 'PUT' && method !== 'DELETE') return refuse(404, 'not_found', 'Not here.');
      if (storedRole() !== 'owner') {
        return refuse(403, 'forbidden', 'Only an owner can change what someone is allowed to do.');
      }
      if (state.twoStep === false) {
        return refuse(
          403,
          'totp_required_for_owner',
          'Turn on two-step sign-in to limit what a viewer can see.',
        );
      }
      if (state.accountStepUp) {
        return refuse(
          403,
          'step_up_required',
          'Please confirm it is you to limit what a viewer can see.',
          {
            action: 'limit_access',
          },
        );
      }
      const theirs = id as string;
      const card = state.accounts?.[theirs];
      state.accessWrites = [...(state.accessWrites ?? []), { id: theirs, method, body }];
      if (method === 'DELETE') {
        if (card) card.access = null;
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      const b = (body ?? {}) as Partial<AccessGrant> & { confirm_private?: boolean };
      const named = state.members.find((m) => m.id === theirs)?.display_name;
      const name = typeof named === 'string' ? named : 'They';
      const was = card?.access ?? null;
      if (
        (state.keepsPrivate ?? []).includes(theirs) &&
        !was?.private_confirmed &&
        !b.confirm_private
      ) {
        return refuse(
          409,
          'confirm_private',
          `${name} keeps documents only they can see. Limited, they still see those, and nothing else of the family’s that you do not give them. Confirm to go ahead: they will be told.`,
        );
      }
      // As the vault keeps the flags: an empty list leaves them as they are
      // unless the body says otherwise (the 5.33 review).
      const flag = (named: string[], said: boolean | undefined, had: boolean | undefined) =>
        named.length > 0 || (said ?? had ?? false);
      const limitsPeople = flag(b.people ?? [], b.limits_people, was?.limits_people);
      const limitsTypes = flag(b.types ?? [], b.limits_types, was?.limits_types);
      const access: MemberAccess = {
        member_id: theirs,
        people: b.people ?? [],
        types: b.types ?? [],
        collections: b.collections ?? [],
        include_adults_only: b.include_adults_only ?? false,
        include_no_person_docs: b.include_no_person_docs ?? false,
        expires_at: b.expires_at ?? null,
        limits_people: limitsPeople,
        limits_types: limitsTypes,
        summary: restrictionSummary(
          {
            people: b.people?.length ?? 0,
            types: b.types?.length ?? 0,
            collections: b.collections?.length ?? 0,
            include_adults_only: b.include_adults_only ?? false,
            include_no_person_docs: b.include_no_person_docs ?? false,
            expires_at: b.expires_at ?? null,
            limits_people: limitsPeople,
            limits_types: limitsTypes,
          },
          state.timezone ?? 'UTC',
        ),
        reconfirm_since: null,
        private_confirmed: Boolean(b.confirm_private) || (was?.private_confirmed ?? false),
        updated_at: new Date().toISOString(),
      };
      if (card) card.access = access;
      return json(access);
    }
    // Signing somebody out everywhere (5.30), refused in the vault's order:
    // who may, the owner power, then the person. Their devices go.
    const outAt = /^\/api\/v1\/members\/([^/]+)\/sessions$/.exec(path);
    if (outAt && method === 'DELETE' && state.signOutEverywhere !== false) {
      if (storedRole() !== 'owner') {
        return refuse(403, 'forbidden', 'Only an owner can sign someone out everywhere.');
      }
      const power = ownerPower();
      if (power) return power;
      const id = outAt[1] as string;
      const card = state.accounts?.[id];
      if (!card) return refuse(404, 'not_found', 'They have no sign-in to sign out.');
      (state.signedOut ??= []).push(id);
      const ended = card.devices.length;
      card.devices = [];
      return json({ member_id: id, sessions_ended: ended });
    }
    // A person's details (5.25), made to the version seen; the owner's view
    // of a sign-in, asked with a passkey or a code (A54).
    const memberAt = /^\/api\/v1\/members\/([^/]+)(\/account)?$/.exec(path);
    if (memberAt && memberAt[2] && method === 'GET') {
      if (storedRole() !== 'owner') return refuse(404, 'not_found', 'That page does not exist.');
      const power = ownerPower();
      if (power) return power;
      const card = state.accounts?.[memberAt[1] as string];
      if (!card) return refuse(404, 'not_found', 'They have no sign-in to show.');
      // Since 5.28 a card says whether it is locked, and how long a phone
      // keeps its offline copies; a vault from before says neither.
      return json(
        state.memberAdmin === false ? card : { suspension: null, max_offline_days: 90, ...card },
      );
    }
    // A guest who never signed in, removed (the 5.34 review): owners only,
    // and nobody who has had a sign-in. Their invitations go with them.
    if (memberAt && !memberAt[2] && method === 'DELETE') {
      if (storedRole() !== 'owner') {
        return refuse(403, 'forbidden', 'Only an owner can remove someone.');
      }
      const g = (state.guests ?? []).find((x) => x.id === memberAt[1]);
      if (!g) {
        return state.members.some((x) => x.id === memberAt[1])
          ? refuse(409, 'not_a_guest', 'They are of the family, and stay in it.')
          : refuse(404, 'not_found', 'That person is not here.');
      }
      if (g.has_account || g.sign_in_removed) {
        return refuse(
          409,
          'had_sign_in',
          `${String(g.display_name)} has had a sign-in here. Take it away instead; an owner can give it back.`,
        );
      }
      state.guests = (state.guests ?? []).filter((x) => x.id !== g.id);
      state.invitations = state.invitations.filter((i) => i.member_id !== g.id);
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    if (memberAt && !memberAt[2] && method === 'PATCH') {
      // A guest's details too (the 5.34 review), from People outside the family.
      const m =
        state.members.find((x) => x.id === memberAt[1]) ??
        (state.guests ?? []).find((x) => x.id === memberAt[1]);
      if (!m) return refuse(404, 'not_found', 'That person is not in the family.');
      const b = body as Record<string, unknown>;
      const headers = (init?.headers ?? {}) as Record<string, string>;
      const ifMatch = headers['if-match'] ?? null;
      state.memberEdits = [...(state.memberEdits ?? []), { id: String(m.id), body: b, ifMatch }];
      const version = (m.version as number | undefined) ?? 1;
      if (ifMatch !== null && ifMatch !== `"${version}"`) {
        return refuse(
          409,
          'conflict',
          'Someone else changed these details. Reload and try again.',
          {
            detail: JSON.stringify(withDetails(m)),
          },
        );
      }
      // A child's date of birth is an owner's to change (INV-6), as the vault holds it.
      if (
        b.date_of_birth !== undefined &&
        (b.date_of_birth ?? null) !== ((m.date_of_birth as string | null) ?? null) &&
        storedRole() !== 'owner' &&
        childBirthday(
          {
            date_of_birth: (m.date_of_birth as string | null) ?? null,
            has_account: Boolean(m.has_account),
          },
          localToday(state.timezone ?? 'UTC'),
        )
      ) {
        return refuse(
          403,
          'child_birthday_owners',
          'Only an owner can change the date of birth of a child under 13.',
        );
      }
      if (b.is_deceased !== undefined && b.is_deceased !== m.is_deceased) {
        if (state.stepUpNeeded) {
          return refuse(
            403,
            'step_up_required',
            'Please confirm it is you to change who is in the family.',
            {
              action: 'change_people',
            },
          );
        }
      }
      Object.assign(m, b, { version: version + 1 });
      return json(withDetails(m));
    }
    if (path === '/api/v1/members' && method === 'POST') {
      const b = body as {
        display_name: string;
        relationship?: string | null;
        date_of_birth?: string | null;
      };
      const m = {
        ...ME,
        id: `m-${state.members.length}`,
        display_name: b.display_name,
        relationship: b.relationship ?? null,
        date_of_birth: b.date_of_birth ?? null,
        is_me: false,
        has_account: false,
        role: null,
        document_count: 0,
        colour: state.members.length,
        photo: null,
        photo_status: null,
        can_change_photo: true,
      };
      state.members.push(m);
      return json(m, 201);
    }
    // A person's photo (5.17c): the crop first, then the photo; made at a
    // later GET /members; fetched, with the token, as a JPEG.
    const photoAt = /^\/api\/v1\/members\/([^/]+)\/photo(?:\/([^/]+))?$/.exec(path);
    if (photoAt) {
      const m = state.members.find((x) => x.id === photoAt[1]);
      if (photoAt[2]) {
        const photo = m?.photo as { id: string } | null | undefined;
        if (method !== 'GET' || !photo || photo.id !== photoAt[2]) {
          return refuse(404, 'no_photo', 'There is no photo here.');
        }
        return Promise.resolve(
          new Response(`photo ${photo.id}`, {
            status: 200,
            headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, no-store' },
          }),
        );
      }
      if (!m) return refuse(404, 'not_found', 'That person is not in the family.');
      if (method === 'DELETE') {
        Object.assign(m, { photo: null, photo_status: null });
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      const form = init?.body as FormData | undefined;
      const fields = form ? [...form.keys()] : [];
      const crop = form?.get('crop');
      state.photoUploads = [
        ...(state.photoUploads ?? []),
        {
          member: String(m.id),
          fields,
          crop: typeof crop === 'string' ? (JSON.parse(crop) as Record<string, number>) : null,
        },
      ];
      Object.assign(m, { photo_status: 'processing', photo_asks: 0 });
      return json(m, 202);
    }
    if (path === '/api/v1/auth/password/change' && method === 'POST') {
      const b = body as { current_password?: string; new_password: string };
      if (state.stepUpNeeded && !b.current_password) {
        return json(
          {
            error: {
              code: 'step_up_required',
              message: 'Please confirm it is you to set a new password.',
              action: 'change_password',
              retriable: false,
              request_id: 'r',
            },
          },
          403,
        );
      }
      if (b.current_password && b.current_password !== 'correct horse battery') {
        return json(
          {
            error: {
              code: 'invalid_credentials',
              message: "That isn't your current password.",
              retriable: false,
              request_id: 'r',
            },
          },
          401,
        );
      }
      if (state.passwordRefusal) return refuse(400, 'password_rules', state.passwordRefusal);
      state.passwordChanged = b.new_password;
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    if (path === '/api/v1/auth/password/forgot' && method === 'POST') {
      state.forgotFor = (body as { email: string }).email;
      return json(
        { message: 'If that address has a sign-in here, a link is on its way to it.' },
        202,
      );
    }
    if (path.startsWith('/api/v1/password-resets/')) {
      if (!state.resetValid) {
        return json(
          {
            error: {
              code: 'reset_not_valid',
              message: 'That link is not valid any more. Ask for a new one from the sign-in page.',
              retriable: false,
              request_id: 'r',
            },
          },
          404,
        );
      }
      // Since 0.5.17 the token comes in a body: /lookup shows the link,
      // /complete spends it. Anything else is a path form.
      if (method === 'POST' && path !== '/api/v1/password-resets/lookup') {
        if (state.passwordRefusal) return refuse(400, 'password_rules', state.passwordRefusal);
        state.passwordChanged = (body as { password: string }).password;
        return json({ email: 'mansoor@example.test' });
      }
      return json({
        household_name: 'The Seikh family',
        email: 'mansoor@example.test',
        issued_by_operator: state.resetByOperator || state.resetIssuedBy === 'owner',
        ...(state.resetIssuedBy ? { issued_by: state.resetIssuedBy } : {}),
        text_code_to: state.resetTextTo ?? null,
        expires_at: new Date(Date.now() + 36e5).toISOString(),
        ...(state.passwordRules ? { password_rules: state.passwordRules } : {}),
      });
    }
    // The activity log as CSV (0.9.0-dev.82): the file given, as the vault names it.
    if (path === '/api/v1/audit/export' && method === 'GET') {
      if (storedRole() === 'viewer') {
        return refuse(403, 'forbidden', 'A viewer cannot read the activity log.');
      }
      (state.activityCsvAsks ??= []).push(query.toString());
      return Promise.resolve(
        new Response(`\uFEFF${state.activityCsv ?? ''}`, {
          status: 200,
          headers: {
            'content-type': 'text/csv; charset=utf-8',
            'content-disposition': "attachment; filename*=UTF-8''activity-vault-2026-11-21.csv",
          },
        }),
      );
    }
    if (path.startsWith('/api/v1/audit')) {
      // Pages of `activityPage` lines, older ones `before` an id (R4).
      const before = Number(query.get('before') ?? 0);
      const rest = before ? state.activity.filter((l) => l.id < before) : state.activity;
      const n = state.activityPage ?? rest.length;
      const items = rest.slice(0, n);
      return json({ items, next: rest.length > n ? (items.at(-1)?.id ?? null) : null });
    }
    // One document's activity (0.9.0, DA): the lines given for it, paged
    // as the whole log is; a viewer reads none, an id not given is not there.
    if (/^\/api\/v1\/documents\/[^/]+\/activity$/.test(path) && method === 'GET') {
      if (storedRole() === 'viewer') {
        return refuse(403, 'forbidden', 'A viewer cannot read the activity log.');
      }
      const lines = state.documentActivity?.[path.split('/')[4] as string];
      if (!lines) return refuse(404, 'not_found', 'That document does not exist.');
      const before = Number(query.get('before') ?? 0);
      const rest = before ? lines.filter((l) => l.id < before) : lines;
      const n = state.activityPage ?? rest.length;
      const items = rest.slice(0, n);
      return json({ items, next: rest.length > n ? (items.at(-1)?.id ?? null) : null });
    }
    if (path.endsWith('/visibility') && method === 'POST') {
      const { visibility: to, own_links: ownLinks } = body as {
        visibility: string;
        own_links?: 'end' | 'keep';
      };
      const doc = state.documents.find((d) => path.includes(String(d.id)));
      // Out of "only me" asks what opening it asks (5.4).
      const ask = askedToLoosen(doc, { visibility: to });
      if (state.stepUpNeeded && ask) return stepUp(ask);
      // Into Only me with links of one's own (5.41): which way, first.
      const into = to === 'private' && doc?.visibility !== 'private';
      const own = into ? ownLinksTo(doc?.id) : [];
      // And how many links others made stop with it, as the vault counts
      // them for each document (R2's bulk: one collection's link, in two).
      const others = into ? (state.othersLinksOf?.[String(doc?.id)] ?? 0) : 0;
      const shareable = state.onlyMeShareable !== false;
      if (own.length > 0 && ownLinks === 'keep' && !shareable) {
        return refuse(409, 'only_me_not_shared', ONLY_ME_KEEP_REFUSED);
      }
      if (own.length > 0 && !ownLinks) {
        return refuse(
          409,
          'links_choice_needed',
          own.length === 1
            ? 'You have a link that sends this outside the family. Choose whether it ends or is kept, now that it is Only me.'
            : `You have ${own.length} links that send this outside the family. Choose whether they end or are kept, now that it is Only me.`,
          { detail: JSON.stringify({ links: own, keep_allowed: shareable, others }) },
        );
      }
      if (doc) doc.visibility = to;
      // Ended: all on End; on Keep, those that could never send (API-1).
      if (own.length > 0 && ownLinks) {
        leaveOwnLinks(doc?.id, ownLinks === 'end' ? [] : own.filter((l) => !l.will_end));
      }
      // Told once for each document — for the fake's one signed-in person —
      // as the vault records it (private_notice); `privateNoticeShown`, every
      // document told already.
      const told = (state.privateNoticesShown ??= []);
      const already = state.privateNoticeShown || told.includes(String(doc?.id));
      if (into && !already) told.push(String(doc?.id));
      const n = own.length;
      // Only a link that can send is kept (the fourth round, API-1): one a
      // restore paused, for anybody but an owner, ends whichever is chosen.
      const kept = ownLinks === 'keep' ? own.filter((l) => !l.will_end).length : 0;
      const ended = n - kept;
      // As the vault words it (visibility.ts): with links of one's own, what
      // is true now, every time, and the sentence that has to be said the
      // first time (SEC-19); without, that sentence, the first time only.
      const stopped =
        others === 0
          ? ''
          : others === 1
            ? ' The link someone else made to it has stopped.'
            : ` The ${others} links others made to it have stopped.`;
      const paused =
        kept > 0 && ended > 0
          ? ended === 1
            ? ' Your link paused after a restore has ended: no owner could turn it back on while this is Only me.'
            : ` Your ${ended} links paused after a restore have ended: no owner could turn them back on while this is Only me.`
          : '';
      return json({
        notice: !into
          ? null
          : n > 0
            ? {
                title:
                  kept > 0
                    ? `Only you, and the people your ${kept} link${kept === 1 ? ' is' : 's are'} for, can open this.`
                    : `Only you can open this. Your ${ended} link${ended === 1 ? '' : 's'} to it ${ended === 1 ? 'has' : 'have'} ended.`,
                body:
                  (already ? 'Nobody else in the family can open it.' : PRIVATE_NOTICE_BODY) +
                  paused +
                  stopped,
              }
            : already
              ? null
              : { title: 'Only you can open this', body: PRIVATE_NOTICE_BODY + stopped },
        ...(to === 'private'
          ? {
              links: {
                yours: n,
                yours_now: n > 0 ? (kept > 0 ? 'kept' : 'ended') : null,
                others,
              },
            }
          : {}),
      });
    }
    // The household's rule for Only me documents and links (5.41).
    if (path === '/api/v1/household/sharing') {
      const role = storedRole();
      if (role !== 'owner' && role !== 'adult') {
        return refuse(403, 'forbidden', 'Only an adult can share a document outside the family.');
      }
      if (method === 'GET') {
        return json({
          only_me_shareable: state.onlyMeShareable !== false,
          can_change: role === 'owner',
        });
      }
      if (role !== 'owner') {
        return refuse(
          403,
          'forbidden',
          'Only an owner can change whether Only me documents can be shared outside the family.',
        );
      }
      if (state.twoStep === false) {
        return refuse(
          403,
          'totp_required_for_owner',
          'Turn on two-step sign-in to change whether Only me documents can be shared outside the family.',
        );
      }
      if (state.accountStepUp) {
        return refuse(
          403,
          'step_up_required',
          'Please confirm it is you to change whether Only me documents can be shared outside the family.',
          { action: 'only_me_sharing' },
        );
      }
      const next = (body as { only_me_shareable: boolean }).only_me_shareable;
      state.onlyMeShareable = next;
      return json({ only_me_shareable: next, can_change: true });
    }
    // Ended links and requests (0.9.0, RQ): read by everybody, an owner's to change.
    if (path === '/api/v1/household/ended-sharing' && state.endedSharing) {
      const e = state.endedSharing;
      const owner = storedRole() === 'owner';
      if (method === 'PUT') {
        if (!owner) {
          return refuse(
            403,
            'forbidden',
            'Only an owner can change how long ended links and requests are kept.',
          );
        }
        (e.saves ??= []).push(body);
        e.days = (body as { remove_after_days: 30 | 90 | 365 | null }).remove_after_days;
      }
      return json({ remove_after_days: e.days, can_change: owner });
    }
    // Password rules: read by everybody, an owner's to change; looser asks to
    // confirm it's you while stepUpNeeded.
    if (path === '/api/v1/household/password-rules' && state.passwordRules) {
      const owner = storedRole() === 'owner';
      if (method === 'PUT') {
        if (!owner) return refuse(403, 'forbidden', 'Only an owner can set the password rules.');
        const to = body as PasswordRules;
        if (state.stepUpNeeded && passwordRulesWeaker(state.passwordRules, to)) {
          return refuse(
            403,
            'step_up_required',
            'Please confirm it is you to loosen the password rules.',
            {
              action: 'weaken_password_rules',
            },
          );
        }
        (state.passwordRulesSaves ??= []).push(body);
        state.passwordRules = { ...to };
      }
      return json({ ...state.passwordRules, can_change: owner });
    }
    // Two-step sign-in for adults (0.9.0): read by everybody, an owner's to change.
    if (path === '/api/v1/household/two-step') {
      const owner = storedRole() === 'owner';
      if (method === 'PUT') {
        if (!owner) {
          return refuse(
            403,
            'forbidden',
            'Only an owner can choose whether adults must use two-step sign-in.',
          );
        }
        (state.twoStepAdultSaves ??= []).push(body);
        state.twoStepAdults = (body as { adults: boolean }).adults;
      }
      return json({ adults: state.twoStepAdults ?? true, can_change: owner });
    }
    // Neutral wording (0.9.0, H2): the household's an owner's, each person's own.
    if (path === '/api/v1/household/neutral-wording' && state.wording) {
      const w = state.wording;
      if (storedRole() !== 'owner') {
        return refuse(
          403,
          'forbidden',
          'Only an owner can choose how notifications name documents for the family.',
        );
      }
      if (method === 'PUT') {
        const to = (body as { neutral_wording: NeutralWording }).neutral_wording;
        if (wordingNeedsStepUp(w.household, to) && state.stepUpNeeded) {
          return refuse(
            403,
            'step_up_required',
            'Please confirm it is you to let notifications and email name more documents.',
            { action: 'neutral_wording' },
          );
        }
        (w.saves ??= []).push({ to: 'household', body });
        w.household = to;
      }
      return json({ neutral_wording: w.household });
    }
    if (path === '/api/v1/notifications/wording' && state.wording) {
      const w = state.wording;
      if (method === 'PUT') {
        const to = (body as { neutral_wording: MyWording }).neutral_wording;
        if (myWordingNeedsStepUp(w.household, w.mine, to) && state.stepUpNeeded) {
          return refuse(
            403,
            'step_up_required',
            'Please confirm it is you to let notifications and email name more documents.',
            { action: 'neutral_wording' },
          );
        }
        (w.saves ??= []).push({ to: 'mine', body });
        w.mine = to;
      }
      return json({
        neutral_wording: w.mine,
        household: w.household,
        in_effect: rulesInEffect(w.household, w.mine),
      });
    }
    if (path === '/api/v1/shares' && method === 'GET') return json({ items: state.shares });
    // Who opened a link, when (0.9.0, H5).
    if (/^\/api\/v1\/shares\/[^/]+\/opens$/.test(path) && method === 'GET') {
      const id = path.split('/')[4] as string;
      const link = state.shares.find((x) => x.id === id);
      if (!link) return refuse(404, 'not_found', 'That link is not in the vault.');
      return json({
        share_id: id,
        recipient_label: link.recipient_label,
        open_count: link.open_count,
        items: state.linkOpenings?.[id] ?? [],
      });
    }
    if (/^\/api\/v1\/documents\/[^/]+\/link-opens$/.test(path) && method === 'GET') {
      const id = path.split('/')[4] as string;
      return json({ items: state.docLinkOpens?.[id] ?? [] });
    }
    // A link shown again to whoever made it (0.9.0): theirs alone, after
    // confirming it's them, as the vault answers.
    // A link emailed by the vault (0.9.0): with the operator's mail server
    // alone, its maker's, and every one kept as it was asked for.
    // A link texted by the vault (0.9.0-dev.69): while the household's texts
    // are set up, its maker's, and every one kept as it was asked for.
    if (path.startsWith('/api/v1/shares/') && path.endsWith('/text') && method === 'POST') {
      const id = path.split('/')[4] as string;
      const link = (state.shares.find((x) => x.id === id) ??
        Object.values(state.emergencyLinksOf ?? {})
          .flat()
          .find((x) => x.id === id)) as (Record<string, unknown> & { id: string }) | undefined;
      if (!link || link.textable !== true) {
        return refuse(404, 'not_found', 'That link does not exist.');
      }
      const sent = textALink(link, body as { to: string });
      if (sent instanceof Promise) return sent;
      (state.linkTexts ??= []).push({ share_id: id, to: (body as { to: string }).to });
      return json(sent);
    }
    if (path.startsWith('/api/v1/shares/') && path.endsWith('/email') && method === 'POST') {
      const id = path.split('/')[4] as string;
      if (state.operatorMail !== true) {
        return refuse(
          503,
          'email_link_unavailable',
          'Emailing a link needs the mail server of whoever runs this vault, and none is set up.',
        );
      }
      const link = state.shares.find((x) => x.id === id);
      if (!link || link.emailable !== true) {
        return refuse(404, 'not_found', 'That link does not exist.');
      }
      if (state.stepUpNeeded) {
        return refuse(
          403,
          'step_up_required',
          'Please confirm it is you to email a link you made.',
          {
            action: 'email_share',
          },
        );
      }
      const b = body as { to: string; message?: string };
      (state.linkEmails ??= []).push({ share_id: id, to: b.to, message: b.message ?? null });
      const at = b.to.lastIndexOf('@');
      const domain = b.to.slice(at + 1);
      const sentTo = `${b.to.charAt(0)}•••@${domain.charAt(0)}•••${domain.slice(domain.lastIndexOf('.'))}`;
      // Listed with where it went, for whoever sees it (16 Nov 2026).
      Object.assign(link, { emailed_to: sentTo, emailed_by_name: null });
      return json({ sent_to: sentTo, sent_at: new Date().toISOString(), sends_left: 2 });
    }
    // A link changed by whoever made it (0.9.0, LK): what was sent is kept
    // in `calls`; a change asks who is asking while `stepUpNeeded`.
    if (/^\/api\/v1\/shares\/[^/]+$/.test(path) && method === 'PATCH') {
      const id = path.split('/')[4] as string;
      // A clinician's link (H4) is listed with its person's page, not in Sharing.
      const link = (state.shares.find((x) => x.id === id) ??
        Object.values(state.emergencyLinksOf ?? {})
          .flat()
          .find((x) => x.id === id)) as (Record<string, unknown> & { id: string }) | undefined;
      // Ended since the page opened (a test sets its state): 410, as the vault.
      if (link && !['active', 'paused', 'used_up'].includes(String(link.state))) {
        return refuse(
          410,
          'share_ended',
          'That link no longer works, so it can’t be changed. Make a new one if you need to.',
        );
      }
      if (!link || link.changeable !== true) {
        return refuse(404, 'not_found', 'That link does not exist.');
      }
      // Changed somewhere else since (a test moves its version on): 409.
      const ifMatch = (init?.headers as Record<string, string> | undefined)?.['if-match'];
      if (ifMatch && ifMatch !== `"${Number(link.version ?? 1)}"`) {
        return refuse(
          409,
          'conflict',
          'That link was changed somewhere else since you opened it. Look at it again, then make your change.',
        );
      }
      if (state.stepUpNeeded) {
        return refuse(
          403,
          'step_up_required',
          'Please confirm it is you to let a link you made reach further.',
          { action: 'change_share' },
        );
      }
      const b = body as Record<string, unknown>;
      const { secret, password, ...rest } = b;
      Object.assign(link, rest, { version: Number(link.version ?? 1) + 1 });
      return json({
        share: link,
        changed: Object.keys(b).filter((k) => k !== 'password'),
        ...(secret === 'pin' ? { pin: '4821' } : {}),
        ...(secret === 'password' && password === undefined ? { password: 'new-word-here' } : {}),
      });
    }
    if (path.startsWith('/api/v1/shares/') && path.endsWith('/reveal') && method === 'POST') {
      const id = path.split('/')[4] as string;
      // A clinician's link (H4) too, shown again from its person's page (0.9.0-dev.69).
      const link = (state.shares.find((x) => x.id === id) ??
        Object.values(state.emergencyLinksOf ?? {})
          .flat()
          .find((x) => x.id === id)) as (Record<string, unknown> & { id: string }) | undefined;
      if (!link || link.revealable !== true) {
        return refuse(404, 'not_found', 'That link does not exist.');
      }
      if (state.stepUpNeeded) {
        return refuse(
          403,
          'step_up_required',
          'Please confirm it is you to see a link you made again.',
          { action: 'reveal_share' },
        );
      }
      const shown = state.revealedShares?.[id];
      if (!shown) {
        return refuse(
          409,
          'share_not_revealable',
          'That link was made before the vault kept a copy, so it was shown only once. Take it back and make a new one if you need it again.',
        );
      }
      return json(shown);
    }
    // Its links ended, made sensitive (0.9.0, H1a): as a test says.
    if (path.endsWith('/stop-sharing') && method === 'POST') {
      const id = path.split('/')[4] as string;
      if (state.liveLinks) state.liveLinks[id] = 0;
      return json(state.stopSharing ?? { ended: 0, left_out: 0, kept: 0 });
    }
    if (path.endsWith('/share') && method === 'POST') {
      const documentId = path.split('/')[4] as string;
      const doc = state.documents.find((d) => d.id === documentId && !d.deleted_at);
      // In the vault's order: a link asks what opening it asks, then who
      // may share, then whether there is anything to send (5.4).
      const ask = askedToOpen(doc);
      if (state.stepUpNeeded && ask) return stepUp(ask);
      if (!['owner', 'adult'].includes(storedRole())) {
        return refuse(403, 'forbidden', 'Only an adult can share a document outside the family.');
      }
      if (!doc) return refuse(404, 'not_found', 'That document is not in the vault.');
      if (!doc.latest_version_id) {
        return refuse(
          422,
          'nothing_to_share',
          'There is no file on this document yet, so there is nothing to send.',
        );
      }
      // Sensitive (0.9.0, H1a): asked first, made only once the sharer says so.
      if (state.sensitiveProtects) {
        (state.shareBodies ??= []).push({ ...(body as Record<string, unknown>) });
        const kind = state.types.find((t) => t.key === doc.type_key) as
          { sensitive_default?: boolean } | undefined;
        const sensitive =
          typeof doc.sensitive_effective === 'boolean'
            ? doc.sensitive_effective
            : sensitiveOf({ sensitive: doc.sensitive as boolean | null | undefined }, kind);
        if (sensitive && (body as { confirm_sensitive?: boolean }).confirm_sensitive !== true) {
          return refuse(409, 'sensitive_confirm', SENSITIVE_SHARE_CONFIRM);
        }
      }
      const b = body as {
        recipient_label?: string;
        with_pin?: boolean;
        expires_at?: string;
        expires_in_days?: number;
        permission?: 'view' | 'download';
        max_opens?: number | null;
        with_password?: boolean;
        password?: string;
        code_email?: string;
        this_device_only?: boolean;
      };
      // 5.20: an emailed code only with the operator's mail server (A21).
      if (b.code_email !== undefined && state.operatorMail !== true) {
        return refuse(
          422,
          'email_code_unavailable',
          'Emailing a code needs the mail server of whoever runs this vault, and none is set up.',
        );
      }
      // An address the vault refuses, as its schema does (W520-5).
      if (b.code_email !== undefined && state.refuseCodeEmail) {
        return refuse(
          422,
          'validation_failed',
          'That is not an email address. Check it: name@example.com.',
          { detail: 'code_email: That is not an email address. Check it: name@example.com.' },
        );
      }
      // The vault's own refusals (5.18), in its words.
      const end = b.expires_at
        ? new Date(b.expires_at)
        : new Date(Date.now() + (b.expires_in_days ?? 7) * 864e5);
      if (end.getTime() < Date.now() + 5 * 60_000) {
        return refuse(422, 'expiry_out_of_range', 'Choose a time at least 5 minutes from now.');
      }
      const maxDays = state.shareMaxDays ?? 90;
      if (end.getTime() > Date.now() + maxDays * 864e5) {
        return refuse(422, 'expiry_out_of_range', `A link can last ${maxDays} days at most.`);
      }
      if (b.permission === 'view' && state.versionMime && state.versionMime !== 'application/pdf') {
        return refuse(
          422,
          'view_not_possible',
          'Word and Excel files can only be shared to download: the vault cannot draw their pages.',
        );
      }
      const opened = b.max_opens ? `opened 0 of ${b.max_opens} times` : 'not opened yet';
      const share = {
        id: `sh-${state.shares.length}`,
        document_id: documentId,
        document_title: 'Mansoor’s passport',
        recipient_label: b.recipient_label ?? null,
        created_by_name: 'Mansoor Seikh',
        created_at: new Date().toISOString(),
        expires_at: end.toISOString(),
        has_pin: Boolean(b.with_pin),
        open_count: 0,
        last_opened_at: null,
        state: 'active',
        flow: 'v2',
        permission: b.permission ?? 'download',
        max_opens: b.max_opens ?? null,
        max_downloads: null,
        downloads_used: 0,
        pages:
          b.permission === 'view'
            ? (state.sharePages ?? {
                state: 'drawing',
                shown: state.pageCount,
                total: state.pageCount,
              })
            : null,
        ...factorsOf(b),
        // 0.9.0: its maker's to have the vault email, with the operator's mail server.
        emailable: state.operatorMail === true,
        // 0.9.0-dev.69: and text, while the household's texts are set up.
        textable: state.sms?.view.ready === true,
        summary: `${b.recipient_label ? `Shared with ${b.recipient_label}` : 'Shared by link'}, ${opened}${b.permission === 'view' ? '; to view only' : ''}. Stops working on 30 September at 17:00.`,
      };
      state.shares.push(share);
      return json(
        {
          share,
          link_token: 'share-secret-0123456789abcdef',
          link_url: state.shareLinkUrl ?? null,
          ...(b.with_pin ? { pin: '4821' } : {}),
          ...(b.with_password ? { password: 'k7mq-p2xa-9htw' } : {}),
        },
        201,
      );
    }
    // What the vault learned from the person's corrections (I4): theirs alone.
    if (path === '/api/v1/batches/learned' && state.learned) {
      if (!can(storedRole() as Role, 'document.add')) {
        return refuse(
          403,
          'forbidden',
          'Viewers can open and download documents, but not add them.',
        );
      }
      if (method === 'DELETE') {
        state.forgotten = (state.forgotten ?? 0) + 1;
        state.learned = { ...state.learned, counted: 0, unchanged: 0, rules: [] };
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      if (state.learnedRefuse) {
        const r = state.learnedRefuse;
        return refuse(r.status, r.code, r.message);
      }
      return json(state.learned);
    }
    // How many of the person's own uploads wait, every batch together.
    if (path === '/api/v1/batches/counts' && state.batches && method === 'GET') {
      if (!can(storedRole() as Role, 'document.add')) {
        return refuse(
          403,
          'forbidden',
          'Viewers can open and download documents, but not add them.',
        );
      }
      const waiting = state.batches.reduce(
        (n, b) => n + b.items.filter((i) => !i.removed && i.state === 'waiting').length,
        0,
      );
      return json({ waiting });
    }
    // Many documents at once (I1): the person's own batches. A viewer is
    // refused, as adding is; somebody else's batch is not here.
    const batchAt =
      /^\/api\/v1\/batches(?:\/([^/]+)(?:(\/items(?:\/([^/]+)(?:\/(accept)|\/pages\/(\d+))?)?)|\/(accept-ready)(\/undo)?)?)?$/.exec(
        path,
      );
    if (batchAt && state.batches) {
      if (!can(storedRole() as Role, 'document.add')) {
        return refuse(
          403,
          'forbidden',
          'Viewers can open and download documents, but not add them.',
        );
      }
      const [, id, items, itemId, accept, page, acceptReady, undo] = batchAt;
      const kept = (b: FakeBatch) => b.items.filter((i) => !i.removed);
      const view = (b: FakeBatch) => {
        const left = kept(b);
        return {
          id: b.id,
          name: b.name,
          created_at: b.created_at,
          ends_at: b.ends_at,
          defaults: b.defaults,
          counts: {
            items: left.length,
            waiting: left.filter((i) => i.state === 'waiting').length,
            accepted: left.filter((i) => i.state === 'accepted').length,
            removed: b.items.filter((i) => i.removed).length,
            duplicates: left.filter((i) => i.state === 'waiting' && i.duplicate).length,
          },
        };
      };
      const detail = (b: FakeBatch) => ({
        ...view(b),
        items: kept(b).map(
          ({ removed: _removed, key: _key, undo_until: _u, prior: _p, ...i }) => i,
        ),
      });
      if (!id && method === 'GET') {
        // Each batch's levels, asked for (I3).
        const levels = query.get('with') === 'levels';
        return json({
          items: state.batches.map((b) => {
            if (!levels) return view(b);
            const count = { ready: 0, check: 0, unrecognised: 0, problem: 0, unread: 0 };
            for (const i of kept(b)) if (i.state === 'waiting') count[i.level ?? 'unread'] += 1;
            return { ...view(b), levels: count };
          }),
        });
      }
      if (!id && method === 'POST') {
        const sent = (body ?? {}) as { name?: string | null; defaults?: Partial<BatchDefaults> };
        const made: FakeBatch = {
          id: `batch-${state.batches.length + 1}`,
          name: sent.name?.trim() || null,
          created_at: '2026-10-06T09:00:00Z',
          ends_at: '2026-11-05T09:00:00Z',
          defaults: {
            owner_member_id: null,
            type_key: null,
            visibility: null,
            physical_location: null,
            collection_id: null,
            tags: [],
            is_essential: false,
            ...sent.defaults,
          },
          items: [],
        };
        state.batches.unshift(made);
        return json(detail(made), 201);
      }
      const b = state.batches.find((x) => x.id === id);
      if (!b) return refuse(404, 'not_found', 'That batch is not here.');
      /** One item filed, as its accept sends it: the document it became. */
      const file = (item: FakeBatch['items'][number], sent: Record<string, unknown>) => {
        const made = {
          ...PASSPORT,
          id: `doc-batch-${state.documents.length + 1}`,
          title: (sent.title as string | null) ?? null,
          type_key: (sent.type_key as string | null) ?? null,
          owner_member_id: (sent.owner_member_id as string | null) ?? null,
          visibility: sent.visibility ?? 'household',
          physical_location: (sent.physical_location as string | null) ?? null,
          is_essential: sent.is_essential === true,
          tags: (sent.tags as string[] | undefined) ?? [],
          latest_version_id: 'v-batch',
          etag: '"batch"',
        };
        state.documents.push(made);
        item.state = 'accepted';
        item.document_id = made.id;
        // Its pages went with its bytes (the I1 review).
        item.preview_state = 'none';
        item.preview_pages = null;
        return made;
      };
      // Accept all Ready (I3): what is Ready now, each as its card would
      // send it untouched; and taken back.
      if (acceptReady && !undo && method === 'POST') {
        const sent = (body ?? {}) as { item_ids?: string[] };
        state.acceptReadyCalls = [...(state.acceptReadyCalls ?? []), { batch: b.id, ...sent }];
        const asked =
          sent.item_ids ??
          kept(b)
            .filter((i) => i.state === 'waiting' && i.level === 'ready')
            .map((i) => i.id);
        const out = {
          accepted: [] as Array<{ item_id: string; document_id: string; version_id: string }>,
          skipped: [] as Array<{ item_id: string; reason: string; level?: string | null }>,
          failed: [] as Array<{ item_id: string; code: string; message: string }>,
          undo_until: null as string | null,
          more: false,
        };
        for (const itemId of asked) {
          const item = kept(b).find((i) => i.id === itemId);
          if (!item) out.skipped.push({ item_id: itemId, reason: 'not_found' });
          else if (item.state !== 'waiting')
            out.skipped.push({ item_id: itemId, reason: 'decided' });
          else if (item.level !== 'ready') {
            out.skipped.push({ item_id: itemId, reason: 'not_ready', level: item.level ?? null });
          } else if (state.acceptReadyRefuse?.[itemId]) {
            out.failed.push({ item_id: itemId, ...state.acceptReadyRefuse[itemId] });
          } else {
            const made = file(item, {
              title: item.proposals?.type_key?.value ?? null,
              type_key: item.proposals?.type_key?.value ?? null,
              owner_member_id: item.proposals?.owner_member_id?.value ?? null,
              visibility: item.proposals?.visibility.value,
            });
            item.undo_until = new Date(Date.now() + 5 * 60_000).toISOString();
            out.accepted.push({ item_id: itemId, document_id: made.id, version_id: 'v-batch' });
          }
        }
        if (out.accepted.length > 0)
          out.undo_until = new Date(Date.now() + 5 * 60_000).toISOString();
        return json(out);
      }
      if (acceptReady && undo && method === 'POST') {
        const sent = (body ?? {}) as { item_ids: string[] };
        state.undoCalls = [...(state.undoCalls ?? []), { batch: b.id, ...sent }];
        const out = {
          restored: [] as string[],
          kept: [] as Array<{ item_id: string; reason: string; message: string }>,
        };
        for (const itemId of sent.item_ids) {
          const item = kept(b).find((i) => i.id === itemId);
          const late = state.undoRefuse?.[itemId];
          if (!item || item.state !== 'accepted' || !item.undo_until) {
            out.kept.push({
              item_id: itemId,
              reason: 'not_undoable',
              message: 'It was not filed by Accept all Ready.',
            });
          } else if (late) {
            out.kept.push({ item_id: itemId, ...late });
          } else if (item.prior) {
            // Added as a version (S1): the version taken back, the document as it was.
            const d = state.documents.find((x) => x.id === item.document_id);
            if (d) {
              Object.assign(d, {
                versions: item.prior.versions,
                identifier: item.prior.identifier,
                issued: item.prior.issued,
                expires: item.prior.expires,
              });
            }
            delete item.prior;
            item.state = 'waiting';
            item.document_id = null;
            item.reading = 'waiting';
            item.level = null;
            item.tags = [];
            item.preview_state = 'pending';
            delete item.undo_until;
            out.restored.push(itemId);
          } else {
            state.documents = state.documents.filter((d) => d.id !== item.document_id);
            item.state = 'waiting';
            item.document_id = null;
            item.reading = 'waiting';
            item.level = null;
            item.tags = [];
            item.preview_state = 'pending';
            delete item.undo_until;
            out.restored.push(itemId);
          }
        }
        return json(out);
      }
      if (!items) {
        if (method === 'DELETE') {
          state.batches.splice(state.batches.indexOf(b), 1);
          return Promise.resolve(new Response(null, { status: 204 }));
        }
        return json(detail(b));
      }
      if (!itemId && method === 'POST') {
        const form = init?.body as FormData | undefined;
        const file = form?.get('file') as File | null;
        if (!file) return refuse(422, 'validation_failed', 'Choose a file to send.');
        // Where it was under the folder chosen (S2): only a vault that says it takes it.
        const path = form?.get('relative_path');
        if (path !== null && path !== undefined && state.folderSuggestions === false) {
          return refuse(422, 'validation_failed', 'Send one file, named file, and nothing else.');
        }
        // Sent again with the key of one that arrived: that item (the I1 review).
        const key = (init?.headers as Record<string, string> | undefined)?.['idempotency-key'];
        const before = key ? b.items.find((i) => i.key === key) : undefined;
        if (before?.removed) {
          return refuse(409, 'already_decided', 'This file has been accepted or removed already.');
        }
        if (before)
          return json(
            detail(b).items.find((i) => i.id === before.id),
            201,
          );
        const refused = state.batchRefuse?.[file.name];
        if (refused) return refuse(refused.status, refused.code, refused.message);
        return sha256Of(file).then((sha) => {
          const earlier = kept(b).find((i) => i.state === 'waiting' && i.sha256 === sha);
          const item: BatchItemView = {
            id: `item-${b.items.length + 1}`,
            batch_id: b.id,
            name: file.name,
            content_type: file.type || 'application/pdf',
            byte_size: file.size,
            sha256: sha,
            arrived_at: '2026-10-06T09:05:00Z',
            state: 'waiting',
            reading: 'waiting',
            preview_state: 'pending',
            preview_pages: null,
            duplicate: earlier
              ? {
                  of: 'item',
                  batch_id: b.id,
                  batch_name: b.name,
                  batch_created_at: b.created_at,
                  item_id: earlier.id,
                  same_batch: true,
                }
              : null,
            document_id: null,
            folder: typeof path === 'string' ? path : null,
          };
          b.items.push({ ...item, ...(key ? { key } : {}) });
          return json(item, 201);
        });
      }
      const item = b.items.find((i) => i.id === itemId && !i.removed);
      if (!item) return refuse(404, 'not_found', 'That file is not waiting in this batch.');
      if (page) {
        return Promise.resolve(
          new Response(`page ${page} of ${item.name}`, {
            status: 200,
            headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, no-store' },
          }),
        );
      }
      if (item.state !== 'waiting') {
        return refuse(409, 'already_decided', 'This file has been accepted or removed already.');
      }
      if (method === 'DELETE') {
        item.removed = true;
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      if (accept && method === 'POST') {
        const sent = body as Record<string, unknown>;
        state.batchAccepts = [...(state.batchAccepts ?? []), { item: item.id, body: sent }];
        const refused = state.acceptRefuse?.[item.id];
        if (refused) return refuse(refused.status, refused.code, refused.message);
        // A new version of a document (S1): its dates and number as sent.
        if (typeof sent.into_document_id === 'string') {
          const d = state.documents.find((x) => x.id === sent.into_document_id);
          if (!d) return refuse(404, 'not_found', 'That document is not in the vault.');
          item.prior = {
            versions: (d as { versions?: number }).versions ?? 1,
            identifier: d.identifier,
            issued: d.issued,
            expires: d.expires,
          };
          Object.assign(d, {
            versions: item.prior.versions + 1,
            ...(sent.identifier !== undefined ? { identifier: sent.identifier } : {}),
            ...(sent.issued !== undefined ? { issued: sent.issued } : {}),
            ...(sent.expires !== undefined ? { expires: sent.expires } : {}),
          });
          item.state = 'accepted';
          item.document_id = d.id as string;
          item.preview_state = 'none';
          item.preview_pages = null;
          item.undo_until = new Date(Date.now() + 5 * 60_000).toISOString();
          return json(
            { document_id: d.id, version_id: 'v-batch-version', undo_until: item.undo_until },
            201,
          );
        }
        const made = file(item, sent);
        // Put in a collection: who else will now see it, as the collection says (5.33).
        const into =
          sent.collection_id !== undefined ? sent.collection_id : b.defaults.collection_id;
        return json(
          {
            document_id: made.id,
            version_id: 'v-batch',
            ...(into && state.collectionWarnings?.length
              ? { warnings: state.collectionWarnings }
              : {}),
          },
          201,
        );
      }
    }
    // What came in through a request, looked at before it is filed (5.23).
    // A teen or a viewer is told there is nothing here, as the vault tells them.
    const incomingAt =
      /^\/api\/v1\/incoming(?:\/([^/]+)\/(pages\/\d+|content|accept|reject))?$/.exec(path);
    if (incomingAt && state.incoming) {
      if (!can(storedRole() as Role, 'upload_request.create')) {
        return refuse(404, 'not_found', 'That file is not waiting for you.');
      }
      const [, id, what] = incomingAt;
      if (!id) return json({ items: state.incoming });
      const at = state.incoming.findIndex((f) => f.id === id);
      const file = state.incoming[at];
      if (!file) return refuse(404, 'not_found', 'That file is not waiting for you.');
      if (what?.startsWith('pages/')) {
        return Promise.resolve(
          new Response(`${what} of ${String(file.name)}`, {
            status: 200,
            headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, no-store' },
          }),
        );
      }
      if (what === 'content') {
        return Promise.resolve(
          new Response('%PDF-1.4', {
            status: 200,
            headers: {
              'content-type': String(file.content_type),
              'content-disposition': 'attachment',
              'x-content-type-options': 'nosniff',
              'x-fdv-scan': 'unscanned',
            },
          }),
        );
      }
      if (what === 'reject' && method === 'POST') {
        state.incoming.splice(at, 1);
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      if (what === 'accept' && method === 'POST') {
        const b = body as Record<string, unknown>;
        state.incoming.splice(at, 1);
        const into = typeof b.into_document_id === 'string' ? b.into_document_id : null;
        if (into) return json({ document_id: into, version_id: 'v-incoming' }, 201);
        const made = {
          ...PASSPORT,
          id: `doc-incoming-${state.documents.length + 1}`,
          title: (b.title as string | null) ?? null,
          type_key: (b.type_key as string | null) ?? null,
          owner_member_id: (b.owner_member_id as string | null) ?? null,
          visibility: b.visibility ?? 'household',
          is_essential: false,
          tags: [],
          latest_version_id: 'v-incoming',
          sent_through:
            typeof file.recipient_label === 'string'
              ? `Sent through a request link (${file.recipient_label})`
              : 'Sent through a request link',
          etag: '"incoming"',
        };
        state.documents.push(made);
        return json({ document_id: made.id, version_id: 'v-incoming' }, 201);
      }
    }
    // After a restore, and turning a link back on (5.16): an owner decides
    // every link; anybody else is shown the ones they made, only to take
    // back — no one else turns a link back on, not even its maker (A55).
    if (path === '/api/v1/after-restore' && method === 'GET') {
      const owner = storedRole() === 'owner';
      const mine = (x: Record<string, unknown>) => x.created_by_name === ME.display_name;
      // One paused only because its maker's sign-in is locked (5.28) is not
      // the restore's: it opens again with the unlock.
      const restored = (x: Record<string, unknown>) =>
        x.state === 'paused' &&
        x.paused_reason !== 'locked' &&
        x.paused_reason !== 'sign_in_paused';
      return json({
        links: state.shares.filter((x) => restored(x) && (owner || mine(x))),
        // 5.21: the paused requests the reader may decide about — an owner,
        // all they review; anybody else, their own.
        upload_requests: (state.uploadRequests ?? []).filter(
          (r) => restored(r) && (owner || r.mine === true),
        ),
        // 5.28: the sign-ins it paused, an owner's alone to turn back on,
        // by name; absent from a vault from before.
        ...(state.memberAdmin === false
          ? {}
          : {
              sign_ins: owner
                ? Object.values(state.accounts ?? {})
                    .filter((a) => a.suspension?.reason === 'restored')
                    .map((a) => ({
                      member_id: a.member_id,
                      display_name: ((n) => (typeof n === 'string' ? n : ''))(
                        state.members.find((m) => m.id === a.member_id)?.display_name,
                      ),
                      role: a.role,
                      paused_at: a.suspension?.since ?? '',
                      restriction: state.restrictions?.[a.member_id]
                        ? { summary: state.restrictions[a.member_id] as string }
                        : null,
                    }))
                    .sort((x, y) => x.display_name.localeCompare(y.display_name))
                : [],
            }),
      });
    }
    if (path.startsWith('/api/v1/shares/') && path.endsWith('/resume') && method === 'POST') {
      if (storedRole() !== 'owner') {
        return refuse(403, 'forbidden', 'Only an owner can turn things back on after a restore.');
      }
      // One that gives sensitive documents asks first (0.9.0, H1a).
      if (
        state.resumeSensitive?.includes(path.split('/')[4] as string) &&
        (body as { confirm_sensitive?: boolean } | undefined)?.confirm_sensitive !== true
      ) {
        return refuse(
          409,
          'sensitive_confirm',
          'This link gives a sensitive document to somebody outside the family. Turn it back on anyway?',
        );
      }
      const link = state.shares.find((x) => x.id === path.split('/')[4]);
      // Only a restore's own pause is turned on, as the vault does: one paused
      // by its maker's sign-in is no paused link to it (the 5.28 second round).
      if (!link || link.state !== 'paused' || link.paused_reason !== 'restored') {
        return refuse(404, 'not_found', 'That paused link does not exist.');
      }
      // A link whose maker's sign-in still waits after the restore (5.28,
      // `maker_paused` in a test's state), or is locked (`maker_paused:
      // 'locked'`): turned on, and paused by them.
      Object.assign(
        link,
        link.maker_paused === true
          ? { state: 'paused', paused_reason: 'sign_in_paused' }
          : link.maker_paused === 'locked'
            ? { state: 'paused', paused_reason: 'locked' }
            : { state: 'active', paused_at: null, paused_reason: null },
      );
      return json(link);
    }
    // Asking for documents (5.22, the API of 5.21): owners and adults; a
    // teen or a viewer is told there is nothing here, as the vault tells them.
    if (path === '/api/v1/upload-requests' || path.startsWith('/api/v1/upload-requests/')) {
      const role = storedRole();
      if (role !== 'owner' && role !== 'adult') {
        return refuse(404, 'not_found', 'That page does not exist.');
      }
      const list = (state.uploadRequests ??= []);
      if (path === '/api/v1/upload-requests' && method === 'GET') {
        return json({ items: list, email_code_available: state.operatorMail === true });
      }
      if (path === '/api/v1/upload-requests' && method === 'POST') {
        const b = body as Record<string, unknown>;
        const title = typeof b.title === 'string' ? b.title.trim() : '';
        if (!title) return refuse(422, 'validation_failed', 'Give the request a title.');
        const end = new Date(String(b.expires_at));
        if (Number.isNaN(end.getTime()) || end.getTime() < Date.now() + 5 * 60_000) {
          return refuse(422, 'expiry_out_of_range', 'Choose a time at least 5 minutes from now.');
        }
        if (end.getTime() > Date.now() + 90 * 864e5 + 5 * 60_000) {
          return refuse(422, 'expiry_out_of_range', 'A request can last 90 days at most.');
        }
        if (b.email_code === true && state.operatorMail !== true) {
          return refuse(
            422,
            'email_code_unavailable',
            'This vault cannot send email codes: whoever runs it has not given it a mail server.',
          );
        }
        if (b.email_code === true && state.refuseCodeEmail) {
          return refuse(422, 'validation_failed', 'That is not an address the vault can send to.', {
            detail: 'recipient_email',
          });
        }
        const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
        const made = {
          id: `req-${list.length + 1}`,
          title,
          message: text(b.message),
          items: ((b.items as string[] | undefined) ?? []).map((label, i) => ({
            id: `item-${i + 1}`,
            label,
          })),
          recipient_label: text(b.recipient_label),
          recipient_email: text(b.recipient_email),
          requested_by_name: ME.display_name,
          mine: true,
          created_at: new Date().toISOString(),
          expires_at: end.toISOString(),
          protection: [
            // A PIN (0.9.0-dev.69) or a password, never both.
            ...(b.with_pin ? ['pin'] : b.with_password || b.password ? ['password'] : []),
            ...(b.email_code ? ['email_code'] : []),
            ...(b.this_device_only ? ['this_device'] : []),
          ],
          max_visits: typeof b.max_visits === 'number' ? b.max_visits : null,
          visits_used: 0,
          max_files: typeof b.max_files === 'number' ? b.max_files : 10,
          files_used: 0,
          max_total_bytes:
            typeof b.max_total_bytes === 'number' ? b.max_total_bytes : 200 * 1024 * 1024,
          bytes_used: 0,
          accept_types: b.accept_types === 'office' ? 'office' : 'standard',
          review_by: b.review_by === 'adults' ? 'adults' : 'me',
          suggested_member_id: text(b.suggested_member_id),
          suggested_type_key: null,
          close_after_submit: b.close_after_submit === true,
          state: 'active',
          paused_reason: null,
          closed_reason: null,
          files_received: 0,
          version: 1,
          // Its maker's to have the vault email (16 Nov 2026) and text (0.9.0-dev.69).
          emailable: state.operatorMail === true,
          textable: state.sms?.view.ready === true,
        };
        list.unshift(made);
        return json(
          {
            request: made,
            link_token: 'drop-secret-0123456789abcdef',
            link_url: state.dropLinkUrl ?? null,
            ...(b.with_pin ? { pin: '4821' } : {}),
            ...(b.with_password && !b.with_pin ? { password: 'k7mq-p2xa-9htw' } : {}),
          },
          201,
        );
      }
      const at = /^\/api\/v1\/upload-requests\/([^/]+)(\/resume|\/reveal|\/email|\/text)?$/.exec(
        path,
      );
      const r = at ? list.find((x) => x.id === at[1]) : undefined;
      if (!at || !r) return refuse(404, 'not_found', 'That request does not exist.');
      // Texted by the vault (0.9.0-dev.69), while the household's texts are set up.
      if (at[2] === '/text' && method === 'POST') {
        if (r.textable !== true) return refuse(404, 'not_found', 'That request does not exist.');
        const sent = textALink(r, body as { to: string });
        if (sent instanceof Promise) return sent;
        (state.requestTexts ??= []).push({ request_id: r.id, to: (body as { to: string }).to });
        return json(sent);
      }
      // Emailed by the vault (16 Nov 2026), with the operator's mail server alone.
      if (at[2] === '/email' && method === 'POST') {
        if (state.operatorMail !== true) {
          return refuse(
            503,
            'email_link_unavailable',
            'Emailing a link needs the mail server of whoever runs this vault, and none is set up.',
          );
        }
        if (r.emailable !== true) return refuse(404, 'not_found', 'That request does not exist.');
        const b = body as { to: string; message?: string };
        (state.requestEmails ??= []).push({
          request_id: r.id,
          to: b.to,
          message: b.message ?? null,
        });
        const sentTo = `${b.to.charAt(0)}•••@${b.to.split('@')[1]?.charAt(0) ?? ''}•••.com`;
        // Listed with where it went, for whoever sees it (16 Nov 2026).
        Object.assign(r, { emailed_to: sentTo, emailed_by_name: null });
        return json({ sent_to: sentTo, sent_at: new Date().toISOString(), sends_left: 2 });
      }
      // Shown again, and changed, by whoever asked (0.9.0, LK).
      if (at[2] === '/reveal' && method === 'POST') {
        if (r.revealable !== true) return refuse(404, 'not_found', 'That request does not exist.');
        if (state.stepUpNeeded) {
          return refuse(
            403,
            'step_up_required',
            'Please confirm it is you to see a link you made again.',
            { action: 'reveal_share' },
          );
        }
        const shown = state.revealedRequests?.[r.id];
        if (!shown) {
          return refuse(
            409,
            'request_not_revealable',
            'That request was made before the vault kept a copy, so it was shown only once. Take it back and make a new one if you need it again.',
          );
        }
        return json(shown);
      }
      if (!at[2] && method === 'PATCH') {
        // Ended since the page opened (a test sets its state): 410, as the vault.
        if (!['active', 'paused', 'used_up'].includes(String(r.state))) {
          return refuse(
            410,
            'request_ended',
            'That request no longer works, so it can’t be changed. Make a new one if you need to.',
          );
        }
        if (r.changeable !== true) return refuse(404, 'not_found', 'That request does not exist.');
        // Changed somewhere else since (a test moves its version on): 409.
        const ifMatch = (init?.headers as Record<string, string> | undefined)?.['if-match'];
        if (ifMatch && ifMatch !== `"${Number(r.version ?? 1)}"`) {
          return refuse(
            409,
            'conflict',
            'That request was changed somewhere else since you opened it. Look at it again, then make your change.',
          );
        }
        if (state.stepUpNeeded) {
          return refuse(
            403,
            'step_up_required',
            'Please confirm it is you to let a link you made reach further.',
            { action: 'change_share' },
          );
        }
        const b = body as Record<string, unknown>;
        const { secret, password, ...rest } = b;
        Object.assign(r, rest, { version: Number(r.version ?? 1) + 1 });
        // Its protection as the change leaves it (0.9.0-dev.69: a PIN too).
        if (secret) {
          const others = (r.protection as string[]).filter((p) => p !== 'pin' && p !== 'password');
          r.protection = secret === 'none' ? others : [secret as string, ...others];
        }
        return json({
          request: r,
          changed: Object.keys(b).filter((k) => k !== 'password'),
          ...(secret === 'pin' ? { pin: '7302' } : {}),
          ...(secret === 'password' && password === undefined
            ? { password: 'abcd-efgh-new1' }
            : {}),
        });
      }
      if (!at[2] && method === 'DELETE') {
        Object.assign(r, { state: 'revoked', recipient_email: null });
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      if (at[2] === '/resume' && method === 'POST') {
        if (role !== 'owner') {
          return refuse(403, 'forbidden', 'Only an owner can turn things back on after a restore.');
        }
        // Only a restore's own pause, as the vault: one paused by its
        // requester's sign-in has no pause of its own (the 5.28 second round).
        if (r.state !== 'paused' || r.paused_reason !== 'restored') {
          return refuse(404, 'not_found', 'That paused request does not exist.');
        }
        // Its requester's sign-in still waiting after the restore, or locked
        // (`requester_paused` in a test's state): turned on, and paused by them.
        const by = r.requester_paused;
        Object.assign(
          r,
          by === 'sign_in_paused' || by === 'locked'
            ? { state: 'paused', paused_reason: by }
            : { state: 'active', paused_reason: null },
        );
        return json(r);
      }
    }
    // The page a request opens (5.22): /drop, the token in a body, Open
    // counted, a session after, named by X-FDV-Drop-Request.
    if (path.startsWith('/api/v1/drop/')) {
      const d = (state.drop ??= freshDrop());
      const dropGone = () =>
        refuse(
          404,
          'link_not_valid',
          'That link is not valid any more. Ask whoever sent it for a new one.',
        );
      const ended = () =>
        refuse(
          401,
          'drop_session_ended',
          'This page has been open too long, or was opened somewhere else. Open the link you were sent again.',
        );
      if ((d.busy ?? 0) > 0) {
        d.busy = (d.busy ?? 0) - 1;
        return refuse(503, 'busy', 'The vault was busy just then. Try again.', {
          retriable: true,
        });
      }
      const accept = d.accept ?? 'standard';
      const maxBytes = d.maxBytes ?? 200 * 1024 * 1024;
      const used = d.files.reduce((n, f) => n + f.byte_size, 0);
      // The browser's session's own files, not yet sent with Finish.
      const mine = () =>
        d.files.filter(
          (f) => !f.submitted && (f.session === undefined || f.session === (d.sessionNo ?? 1)),
        );
      const view = () => ({
        request_id: DROP_REQUEST_ID,
        household_name: 'The Seikh family',
        requested_by: 'Mansoor Seikh',
        title: d.title ?? 'Tax papers for 2025',
        message: d.message ?? null,
        items: d.items,
        accept_types: accept,
        accepted: uploadRequestTypes(accept),
        max_files: d.maxFiles ?? 10,
        files_left: Math.max(0, (d.maxFiles ?? 10) - d.files.length),
        bytes_left: maxBytes - used,
        max_file_bytes: Math.min(d.maxFileBytes ?? 100 * 1024 * 1024, maxBytes - used),
        file_limit_bytes: d.maxFileBytes ?? 100 * 1024 * 1024,
        expires_at: d.expiresAt ?? new Date(Date.now() + 14 * 864e5).toISOString(),
        session_expires_at: new Date(Date.now() + 4 * 3600e3).toISOString(),
        files: mine().map((f) => ({
          id: f.id,
          name: f.name,
          content_type: f.content_type,
          byte_size: f.byte_size,
          item_id: f.item_id,
        })),
      });
      const protection = [
        ...(d.pin ? ['pin'] : []),
        ...(d.password ? ['password'] : []),
        ...(d.code ? ['email_code'] : []),
        ...(d.thisDevice ? ['this_device'] : []),
      ];
      const usedUp = () =>
        refuse(
          410,
          'request_used_up',
          'This link has been opened as many times as it allows, so it cannot be opened again. Ask whoever sent it for a new one.',
        );
      const otherDevice = () =>
        refuse(
          403,
          'other_device',
          'This link was opened on another device, and works only there. Ask whoever sent it for a new one.',
        );
      if (path === '/api/v1/drop/preview' && method === 'POST') {
        if (!d.valid) return dropGone();
        // Used up — unless its last visit is this browser's live session (N522S-3).
        if (d.usedUp && !d.session) return usedUp();
        return json({
          household_name: 'The Seikh family',
          requested_by: 'Mansoor Seikh',
          protection,
          expires_at: d.expiresAt ?? new Date(Date.now() + 14 * 864e5).toISOString(),
          request_id: DROP_REQUEST_ID,
          code_to:
            d.code && !d.otherDevice ? maskEmail(d.codeTo ?? 'jane.smith@example.com') : null,
          other_device: Boolean(d.otherDevice),
        });
      }
      if (path === '/api/v1/drop/code' && method === 'POST') {
        if (!d.valid) return dropGone();
        if (d.otherDevice) return otherDevice();
        if (!d.code) {
          return refuse(422, 'no_email_code', 'This link does not use an emailed code.');
        }
        d.codesSent = (d.codesSent ?? 0) + 1;
        return json({
          sent_to: maskEmail(d.codeTo ?? 'jane.smith@example.com'),
          expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
        });
      }
      if (path === '/api/v1/drop/unlock' && method === 'POST') {
        if (!d.valid) return dropGone();
        if (d.usedUp) return usedUp();
        if (d.otherDevice) return otherDevice();
        const given = body as { pin?: string; password?: string; code?: string };
        if (
          (d.pin && given.pin !== d.pin) ||
          (d.password && given.password !== d.password) ||
          (d.code && given.code !== d.code)
        ) {
          const left = (d.triesLeft ?? 10) - 1;
          d.triesLeft = left;
          if (left <= 0) d.valid = false;
          return refuse(
            401,
            'secret_wrong',
            left > 0
              ? 'That is not right. Check what you were sent, and try again.'
              : 'That was wrong too many times, so the link has stopped working.',
          );
        }
        d.opens += 1;
        // A session of its own, under the same cookie name as any before.
        d.sessionNo = (d.session ? (d.sessionNo ?? 1) : 0) + 1;
        d.session = true;
        return json(view());
      }
      // Inside a session: it must say which request it is about.
      const headers = (init?.headers ?? {}) as Record<string, string>;
      if (path === '/api/v1/drop/session' && (d.sessionDrops ?? 0) > 0) {
        d.sessionDrops = (d.sessionDrops ?? 0) - 1;
        return Promise.reject(new TypeError('Failed to fetch'));
      }
      if (path === '/api/v1/drop/session' && (d.sessionBusy ?? 0) > 0) {
        d.sessionBusy = (d.sessionBusy ?? 0) - 1;
        return refuse(503, 'busy', 'The vault was busy just then. Try again.', { retriable: true });
      }
      if (!d.session || headers['x-fdv-drop-request'] !== DROP_REQUEST_ID) return ended();
      if (!d.valid) return dropGone();
      if (path === '/api/v1/drop/session' && method === 'GET') {
        return json(
          d.foreignSession
            ? { ...view(), request_id: 'another-request-0000', title: 'Somebody else’s request' }
            : view(),
        );
      }
      if (path === '/api/v1/drop/files' && method === 'POST') {
        const form = init?.body as FormData;
        const file = form.get('file') as File;
        const itemId = form.get('item_id') as string | null;
        if (d.files.length >= (d.maxFiles ?? 10)) {
          return refuse(
            409,
            'files_used_up',
            `This request takes ${d.maxFiles ?? 10} files, and that many have been sent.`,
          );
        }
        if (file.size > (d.maxFileBytes ?? 100 * 1024 * 1024)) {
          return refuse(413, 'too_large', 'That file is too big: one file can be 100 MB at most.');
        }
        if (/\.(docm|xlsm)$/i.test(file.name)) {
          return refuse(
            415,
            'macros_refused',
            "Word and Excel files with macros, or that load something from elsewhere, can't be sent here. Save it as an ordinary Word or Excel file, or as a PDF, and send that.",
          );
        }
        if (!uploadRequestTypes(accept).includes(file.type)) {
          return refuse(
            415,
            'unsupported_type',
            accept === 'office'
              ? 'That kind of file cannot be sent here. PDFs, photos, and Word or Excel files are fine.'
              : 'That kind of file cannot be sent here. PDFs and photos are fine.',
          );
        }
        const sent = {
          id: `file-${d.files.length + 1}-${file.name}`,
          // Kept as the vault keeps a name (NFC, spaces run together).
          name: dropFileName(file.name),
          content_type: file.type,
          byte_size: file.size,
          item_id: itemId,
        };
        d.files.push({ ...sent, session: d.sessionNo ?? 1 });
        return json(sent, 201);
      }
      const fileAt = /^\/api\/v1\/drop\/files\/([^/]+)$/.exec(path);
      if (fileAt && method === 'DELETE') {
        const id = decodeURIComponent(fileAt[1] as string);
        if (!mine().some((f) => f.id === id)) {
          return refuse(404, 'not_found', 'That file is not here.');
        }
        d.files = d.files.filter((f) => f.id !== id);
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      if (path === '/api/v1/drop/finish' && method === 'POST') {
        const sending = mine();
        if (sending.length === 0) {
          return refuse(422, 'nothing_to_send', 'Add a file first, then press Finish.');
        }
        const note = (body as { note?: string } | undefined)?.note ?? null;
        for (const f of sending) f.submitted = true;
        d.finished = { note, files: sending.length };
        if (d.closeAfter) d.valid = false;
        return json({ files: sending.length, closed: Boolean(d.closeAfter) });
      }
    }
    // The page at /s (5.16): the token in a body, Open counted, a session after.
    const linkGone = () =>
      refuse(
        404,
        'link_not_valid',
        'That link is not valid any more. Ask whoever sent it for a new one.',
      );
    const view = state.sharePermission === 'view';
    const sharedItem = (id: string, title: string, filename: string) => ({
      id,
      title,
      type_label: 'Lease or tenancy agreement',
      filename,
      content_type: 'application/pdf',
      byte_size: 1024,
      pages: view ? (state.sharePages ?? { state: 'ready', shown: 2, total: 2 }) : null,
      downloaded: Boolean(state.shareDownloaded),
    });
    const linkSession = () => ({
      household_name: 'The Seikh family',
      shared_by: 'Mansoor Seikh',
      expires_at: new Date(Date.now() + 7 * 864e5).toISOString(),
      session_expires_at: new Date(Date.now() + 4 * 3600e3).toISOString(),
      items: state.shareEmergency
        ? []
        : state.shareNote
          ? [
              {
                id: state.shareNote.id,
                title: state.shareNote.title,
                type_label: 'Note',
                filename: `${state.shareNote.title}.md`,
                content_type: 'text/markdown',
                byte_size: 0,
                pages: null,
                downloaded: false,
                note: true,
              },
            ]
          : state.shareCollection
            ? state.shareCollection.items.map((i) =>
                i.note
                  ? {
                      id: i.id,
                      title: i.title,
                      type_label: 'Note',
                      filename: i.filename,
                      content_type: 'text/markdown',
                      byte_size: 0,
                      pages: null,
                      downloaded: Boolean(state.shareDownloaded),
                      note: true,
                    }
                  : { ...sharedItem(i.id, i.title, i.filename), byte_size: i.byte_size ?? 1024 },
              )
            : [sharedItem('doc-shared', 'Flat 3 tenancy agreement', 'tenancy.pdf')],
      permission:
        state.shareNote || state.shareEmergency ? 'view' : (state.sharePermission ?? 'download'),
      downloads_left: view || state.shareNote ? null : (state.shareDownloadsLeft ?? null),
      ...(state.shareEmergency
        ? { kind: 'emergency', emergency: state.shareEmergency }
        : state.shareCollection
          ? { kind: 'collection', collection_name: state.shareCollection.name }
          : { kind: 'document' }),
    });
    // Opened as often as it allows (5.18): said plainly, before and at Open.
    const usedUp = () =>
      refuse(
        410,
        'link_used_up',
        'This link has been opened as many times as it allows, so it cannot be opened again. Ask whoever sent it for a new one.',
      );
    // 5.20: what Open asks for, and one device only.
    const protection = [
      ...(state.sharePin ? ['pin'] : state.sharePassword ? ['password'] : []),
      ...(state.shareCode ? ['code'] : []),
    ];
    const otherDevice = () =>
      refuse(
        403,
        'other_device',
        'This link has been opened in another browser already, and it only opens there. Open it in the browser you opened it in first, or ask whoever sent it for a new one.',
      );
    if (path === '/api/v1/shared/preview' && method === 'POST') {
      if (!state.shareValid) return linkGone();
      if (state.shareOpensLeft === 0) return usedUp();
      const withheld = protection.length > 0 || Boolean(state.shareOtherDevice);
      // An emergency link behind a factor (H4): what any withheld link's
      // page says, with no sender; not behind one, its kind and no name.
      const quietEmergency = Boolean(state.shareEmergency) && withheld;
      return json({
        household_name: 'The Seikh family',
        shared_by: state.shareEmergency ? null : 'Mansoor Seikh',
        protection,
        expires_at: new Date(Date.now() + 7 * 864e5).toISOString(),
        document_title:
          withheld || state.shareCollection || state.shareEmergency
            ? null
            : (state.shareNote?.title ?? 'Flat 3 tenancy agreement'),
        ...(quietEmergency
          ? {}
          : {
              permission:
                state.shareNote || state.shareEmergency
                  ? 'view'
                  : (state.sharePermission ?? 'download'),
            }),
        opens_left: state.shareOpensLeft ?? null,
        ...(state.shareNote ? { note: true } : {}),
        ...(quietEmergency
          ? { kind: 'document' }
          : state.shareEmergency
            ? { kind: 'emergency', person_name: null }
            : state.shareCollection
              ? {
                  kind: 'collection',
                  collection_name: withheld ? null : state.shareCollection.name,
                }
              : { kind: 'document' }),
        code_to: state.shareCode
          ? state.shareCodeByText
            ? '•••• •••456'
            : maskEmail(state.shareCodeTo ?? 'jane.smith@example.com')
          : null,
        ...(state.shareCode && state.shareCodeByText ? { code_by: 'sms' } : {}),
        this_device_only: Boolean(state.shareDeviceOnly),
        other_device: Boolean(state.shareOtherDevice),
      });
    }
    if (path === '/api/v1/shared/code' && method === 'POST') {
      if (!state.shareValid) return linkGone();
      if (state.shareOtherDevice) return otherDevice();
      if (!state.shareCode) {
        return refuse(409, 'no_code_needed', 'This link does not ask for a code.');
      }
      state.shareCodesSent = (state.shareCodesSent ?? 0) + 1;
      if (state.shareCodesSent > 3) {
        return refuse(
          429,
          'code_limit',
          '3 codes have been sent in the last 15 minutes. Use the newest one, or wait a little and send another.',
        );
      }
      return json({
        sent_to: state.shareCodeByText
          ? '•••• •••456'
          : maskEmail(state.shareCodeTo ?? 'jane.smith@example.com'),
        expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
        ...(state.shareCodeByText ? { by: 'sms' } : {}),
      });
    }
    if (path === '/api/v1/shared/unlock' && method === 'POST') {
      if (!state.shareValid) return linkGone();
      if (state.shareOpensLeft === 0) return usedUp();
      if (state.shareOtherDevice) return otherDevice();
      const given = body as { secret?: string; code?: string };
      if (state.sharePin && given.secret !== state.sharePin) {
        return refuse(
          401,
          'pin_wrong',
          'That PIN is not right. Check with whoever sent you the link.',
        );
      }
      // Whichever is wrong, the same words (A23).
      if (
        (state.sharePassword && given.secret !== state.sharePassword) ||
        (state.shareCode && given.code !== state.shareCode)
      ) {
        return refuse(
          401,
          'secret_wrong',
          state.sharePassword && state.shareCode
            ? 'The password or the code is not right. Check the password with whoever sent you the link. Only the newest code works, once, for 10 minutes: send a new one if it has run out.'
            : state.sharePassword
              ? 'That password is not right. Check with whoever sent you the link.'
              : 'That code is not right, or it has run out. Only the newest code works, once, for 10 minutes: send a new one.',
        );
      }
      state.shareOpens += 1;
      state.shareSession = true;
      if (typeof state.shareOpensLeft === 'number') state.shareOpensLeft -= 1;
      return json(linkSession());
    }
    // What a ZIP of them would refuse, asked first (DL review).
    if (path === '/api/v1/shared/items/download/check' && method === 'GET') {
      (state.shareZipChecks ??= []).push(query.toString());
      if (!state.shareSession) return linkGone();
      if (state.shareZipRefuse) {
        return refuse(
          state.shareZipRefuse.status,
          state.shareZipRefuse.code,
          state.shareZipRefuse.message,
        );
      }
      return json({ ok: true, documents: 1 });
    }
    // A note's words, on the link's page (0.9.0, N1): only the note it gives.
    const noteAt = /^\/api\/v1\/shared\/items\/([^/]+)\/note$/.exec(path);
    if (noteAt && method === 'GET') {
      if (!state.shareValid) return linkGone();
      const inCollection = state.shareCollection?.items.find((i) => i.note && i.id === noteAt[1]);
      const one =
        state.shareNote && noteAt[1] === state.shareNote.id
          ? state.shareNote
          : inCollection
            ? { id: inCollection.id, title: inCollection.title, body: inCollection.body ?? '' }
            : null;
      if (!state.shareSession || !one) {
        return refuse(404, 'not_found', 'That note is not there.');
      }
      return json({
        id: one.id,
        title: one.title,
        body: one.body,
        updated_at: '2026-09-26T10:05:00Z',
      });
    }
    if (path === '/api/v1/shared/items' && method === 'GET') {
      state.shareItemsAsked = (state.shareItemsAsked ?? 0) + 1;
      // The vault out of reach for a moment.
      if ((state.shareItemsFailing ?? 0) > 0) {
        state.shareItemsFailing = (state.shareItemsFailing ?? 0) - 1;
        return refuse(503, 'not_ready', 'The vault is starting up or cannot reach its database.');
      }
      if (!state.shareValid) return linkGone();
      if (!state.shareSession) {
        return refuse(
          401,
          'share_session_ended',
          'This page has been open too long, or was opened somewhere else. Open the link you were sent again.',
        );
      }
      return json(linkSession());
    }
    if (path.startsWith('/api/v1/shares/') && method === 'DELETE') {
      const id = path.slice('/api/v1/shares/'.length);
      state.shares = state.shares.filter((x) => x.id !== id);
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    if (path.startsWith('/api/v1/shared/') && path.endsWith('/open')) {
      if (state.sharePin && (body as { pin?: string }).pin !== state.sharePin) {
        return json(
          {
            error: {
              code: 'pin_wrong',
              message: 'That PIN is not right. Check with whoever sent you the link.',
              retriable: false,
              request_id: 'r',
            },
          },
          401,
        );
      }
      return json({
        document_title: 'Flat 3 tenancy agreement',
        document_type: 'Lease or tenancy agreement',
        shared_by: 'Mansoor Seikh',
        expires_at: new Date(Date.now() + 7 * 864e5).toISOString(),
        byte_size: 1024,
        content_type: 'application/pdf',
        filename: 'tenancy.pdf',
      });
    }
    if (path.startsWith('/api/v1/shared/') && method === 'GET') {
      if (!state.shareValid) {
        return json(
          {
            error: {
              code: 'link_not_valid',
              message: 'That link is not valid any more. Ask whoever sent it for a new one.',
              retriable: false,
              request_id: 'r',
            },
          },
          404,
        );
      }
      return json({
        household_name: 'The Seikh family',
        needs_pin: Boolean(state.sharePin),
        expires_at: new Date(Date.now() + 7 * 864e5).toISOString(),
        document_title: state.sharePin ? null : 'Flat 3 tenancy agreement',
        shared_by: 'Mansoor Seikh',
      });
    }
    if (path === '/api/v1/owner-changes' && method === 'GET')
      return json({ items: state.ownerChanges });
    if (path.startsWith('/api/v1/owner-changes/') && path.endsWith('/refuse')) {
      const id = path.split('/')[4] as string;
      state.ownerChanges = state.ownerChanges.filter((r) => r.id !== id);
      return json({ id, state: 'refused' });
    }
    if (path.startsWith('/api/v1/owner-changes/') && method === 'DELETE') {
      const id = path.slice('/api/v1/owner-changes/'.length);
      state.ownerChanges = state.ownerChanges.filter((r) => r.id !== id);
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    if (path.endsWith('/role') && method === 'POST') {
      const memberId = path.split('/')[4] as string;
      const role = (body as { role: string }).role;
      const target = state.members.find((m) => m.id === memberId);
      if (target?.role === 'owner' && role !== 'owner') {
        state.ownerChanges.push({
          id: 'ocr-1',
          target_member_id: memberId,
          target_name: String(target.display_name),
          requested_by_name: 'Mansoor Seikh',
          action: 'demote',
          requested_at: new Date().toISOString(),
          opens_at: new Date(Date.now() + 7 * 864e5).toISOString(),
          lapses_at: new Date(Date.now() + 30 * 864e5).toISOString(),
          state: 'waiting',
          about_me: false,
          summary: `Mansoor Seikh asked for ${String(target.display_name)} to stop being an owner. Nothing changes until then.`,
        });
        return json({
          applied: false,
          role: 'owner',
          message: 'Every owner has been told. They can refuse before then.',
          effects: [],
        });
      }
      // What else it did (5.30), as the vault answers it: a phone keeping
      // Essentials, a request, an export — each one of them, here.
      const from = (target?.role ?? 'adult') as Role;
      const effects = target ? roleChangeEffects(from, role as Role) : [];
      if (target) target.role = role;
      return json({
        applied: true,
        role,
        message: [
          `They are now ${role}.`,
          ...(effects.includes('offline_ended')
            ? ['Their phone removes the Essentials it keeps at its next sync.']
            : []),
        ].join(' '),
        effects: effects.map((effect) => ({ effect, count: 1 })),
      });
    }
    if (path.endsWith('/sign-in') && method === 'DELETE') {
      const memberId = path.split('/')[4] as string;
      // A guest's too (the 5.34 review), from People outside the family.
      const target =
        state.members.find((m) => m.id === memberId) ??
        (state.guests ?? []).find((m) => m.id === memberId);
      if (target) {
        target.has_account = false;
        target.role = null;
        target.sign_in_removed = true;
        if (target.kind === 'guest') target.access_expires_at = null;
      }
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    if (path.endsWith('/sign-in') && method === 'POST') {
      const memberId = path.split('/')[4] as string;
      const target =
        state.members.find((m) => m.id === memberId) ??
        (state.guests ?? []).find((m) => m.id === memberId);
      const { role, access_expires_at: end } = body as {
        role: string;
        access_expires_at?: string;
      };
      // A guest's comes back with a new end, asked as renewing is (5.34) —
      // and first, before the ordinary step-up, as the vault asks them (the
      // 5.34 review's second round).
      const guest = target?.kind === 'guest';
      if (guest || end) {
        if (state.twoStep === false) {
          return refuse(
            403,
            'totp_required_for_owner',
            "Turn on two-step sign-in to renew a guest's sign-in.",
          );
        }
        if (state.accountStepUp) {
          return refuse(
            403,
            'step_up_required',
            "Please confirm it is you to renew a guest's sign-in.",
            { action: 'renew_guest' },
          );
        }
      }
      if (state.stepUpNeeded) {
        return refuse(
          403,
          'step_up_required',
          'Please confirm it is you to change who is in the family.',
          { action: 'change_people' },
        );
      }
      if (target?.kind === 'guest') {
        const problem = end ? guestEndProblem(new Date(end)) : 'Choose the day their access ends.';
        if (problem) return refuse(422, 'validation_failed', problem);
        target.access_expires_at = end;
      }
      if (target) {
        target.has_account = true;
        target.role = role;
        target.sign_in_removed = false;
      }
      // Given back still locked, or still paused after a restore (0059).
      if (state.signInKept) {
        return json({
          message:
            state.signInKept === 'locked'
              ? `${String(target?.display_name)}'s sign-in is back, as a viewer, and still locked: an owner unlocks it.`
              : `${String(target?.display_name)}'s sign-in is back, as a viewer, and still paused after the restore: an owner turns it back on.`,
        });
      }
      return json({
        message: `${String(target?.display_name)} can sign in again with their own password.`,
      });
    }
    if (path === '/api/v1/invitations' && method === 'GET')
      return json({ items: state.invitations });
    if (path === '/api/v1/invitations' && method === 'POST') {
      const b = body as {
        display_name?: string;
        member_id?: string;
        email: string;
        role: string;
        restriction?: AccessGrant | null;
        kind?: 'family' | 'guest';
        access_expires_at?: string;
        relationship?: string | null;
      };
      // An owner's decision about what a viewer sees comes first, with a
      // passkey or a code (A54; the 5.34 review: every guest an owner
      // invites), then the ordinary step-up, as the vault asks them.
      const owner = storedRole() === 'owner';
      if (
        owner &&
        (b.kind === 'guest' ||
          (b.role === 'viewer' && !b.restriction) ||
          b.restriction?.include_adults_only === true)
      ) {
        if (state.twoStep === false) {
          return refuse(
            403,
            'totp_required_for_owner',
            'Turn on two-step sign-in to limit what a viewer can see.',
          );
        }
        if (state.accountStepUp) {
          return refuse(
            403,
            'step_up_required',
            'Please confirm it is you to limit what a viewer can see.',
            { action: 'limit_access' },
          );
        }
      }
      if (state.stepUpNeeded) {
        return refuse(
          403,
          'step_up_required',
          'Please confirm it is you to change who is in the family.',
          { action: 'change_people' },
        );
      }
      if (b.kind === 'guest') {
        const problem = b.access_expires_at
          ? guestEndProblem(new Date(b.access_expires_at))
          : 'Choose the day their access ends.';
        if (problem) return refuse(422, 'validation_failed', problem);
      }
      // A guest is always limited (5.34).
      if (b.kind === 'guest' && !b.restriction) {
        return refuse(
          422,
          'validation_failed',
          'A guest is always limited to what they are given. Choose what they can see.',
        );
      }
      // An adult's viewer comes with limits (5.33, A27).
      if (b.role === 'viewer' && storedRole() !== 'owner' && !b.restriction) {
        return refuse(
          403,
          'forbidden',
          'Only an owner can invite a viewer who sees every family document. Choose what they can see.',
        );
      }
      // Somebody already in the vault (after 0.7.0): by their name, and
      // never an under-13, as the vault refuses one.
      const existing = b.member_id
        ? (state.members.find((m) => m.id === b.member_id) as
            { display_name: string; date_of_birth?: string | null } | undefined)
        : undefined;
      if (b.member_id && !existing) {
        return refuse(404, 'not_found', 'That person does not exist.');
      }
      if (
        existing?.date_of_birth &&
        !oldEnoughToSignIn(existing.date_of_birth, localToday(state.timezone ?? 'UTC'))
      ) {
        return refuse(422, 'too_young', TOO_YOUNG(existing.display_name));
      }
      const invitation = {
        kind: b.kind ?? 'family',
        access_expires_at: b.access_expires_at ?? null,
        relationship: b.relationship ?? null,
        restriction: b.restriction ?? null,
        limited: Boolean(b.restriction),
        id: `inv-${state.invitations.length}`,
        member_id: b.member_id ?? `m-${state.members.length}`,
        display_name: existing?.display_name ?? b.display_name ?? 'Someone',
        email: b.email,
        role: b.role,
        invited_by: 'Mansoor Seikh',
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 7 * 864e5).toISOString(),
        state: 'pending',
        attempts_left: 5,
      };
      state.invitations.push(invitation);
      // The code by text as well (SMS3), masked.
      const phone = (body as { invitee_phone?: string }).invitee_phone;
      return json(
        {
          invitation,
          link_token: 'link-secret-0123456789abcdef',
          code: 'ABCD-EFGH',
          ...(phone ? { code_texted_to: `•••• •••${phone.replace(/\D/g, '').slice(-3)}` } : {}),
        },
        201,
      );
    }
    if (path.startsWith('/api/v1/invitations/') && !state.invitationValid) {
      return json(
        {
          error: {
            code: 'invitation_not_valid',
            message:
              'That invitation link is not valid any more. Ask whoever invited you to send a new one.',
            retriable: false,
            request_id: 'r',
          },
        },
        404,
      );
    }
    if (path.startsWith('/api/v1/invitations/') && path.endsWith('/accept')) {
      if ((body as { code: string }).code.toUpperCase().replace(/[^A-Z0-9]/g, '') !== 'ABCDEFGH') {
        return json(
          {
            error: {
              code: 'invitation_code_wrong',
              message: 'That code is not right. 4 tries left.',
              retriable: false,
              request_id: 'r',
            },
          },
          401,
        );
      }
      if (state.passwordRefusal) return refuse(400, 'password_rules', state.passwordRefusal);
      return json(TOKENS, 201);
    }
    // The path form, and since 0.5.17 the token in a body.
    if (
      path.startsWith('/api/v1/invitations/') &&
      (method === 'GET' || (method === 'POST' && path === '/api/v1/invitations/lookup'))
    ) {
      return json({
        household_name: 'The Seikh family',
        display_name: 'Sam',
        // Masked, as the vault shows it before the code (5.3).
        email: 's•••@example.test',
        role: 'adult',
        role_label: 'Adult',
        invited_by: 'Mansoor Seikh',
        expires_at: new Date(Date.now() + 7 * 864e5).toISOString(),
        ...(state.passwordRules ? { password_rules: state.passwordRules } : {}),
        ...state.invitationPreview,
      });
    }
    if (path.startsWith('/api/v1/invitations/') && method === 'DELETE') {
      const id = path.slice('/api/v1/invitations/'.length);
      state.invitations = state.invitations.filter((i) => i.id !== id);
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    // Kinds of document, managed (5.12), as the vault manages them (0.5.10).
    if (path === '/api/v1/document-types' && method === 'GET') {
      // A hidden kind is listed with ?all=true (the editor's list), and,
      // marked hidden, while a document uses it, so that one still says
      // what it is — as the vault lists them (0.5.6).
      const all = query.get('all') === 'true';
      const used = (key: unknown) => state.documents.some((d) => d.type_key === key);
      return json({ items: state.types.filter((t) => all || !t.hidden || used(t.key)) });
    }
    if (path === '/api/v1/document-attributes' && method === 'GET') {
      return json({ items: state.attributes ?? [] });
    }
    if (path === '/api/v1/document-attributes' && method === 'POST') {
      const b = body as { label: string; kind: string; choices?: string[] | null };
      const made = {
        key: `h_field${(state.attributes ?? []).length}`,
        label: b.label,
        kind: b.kind,
        choices: b.kind === 'choice' ? (b.choices ?? []) : null,
        builtin: false,
      };
      state.attributes = [...(state.attributes ?? []), made];
      return json(made, 201);
    }
    if (path === '/api/v1/document-types' && method === 'POST') {
      const made = changedKind(
        {
          key: `h_kind${state.types.length}`,
          label: '',
          category: 'other',
          fields: [],
          expiry_driver: null,
          reminder_leads: [],
          remind_from: null,
          remind_leads: [],
          usually_essential: false,
          default_visibility: 'household',
          issued_by_label: null,
          builtin: false,
          hidden: false,
          core: {},
        },
        body as Record<string, unknown>,
        state.attributes ?? [],
        true,
      );
      if ('problem' in made) {
        return refuse(422, 'validation_failed', made.problem.message, {
          detail: made.problem.detail,
        });
      }
      // Never pushed: `types` may be the shared TYPES of another test.
      state.types = [...state.types, { ...made.kind, etag: `"${String(made.kind.key)}.1"` }];
      return json(state.types[state.types.length - 1], 201);
    }
    const kindAt = /^\/api\/v1\/document-types\/([^/]+)(\/archive|\/restore|\/impact)?$/.exec(path);
    if (kindAt) {
      const kind = state.types.find((t) => t.key === decodeURIComponent(kindAt[1] as string));
      if (!kind) return refuse(404, 'not_found', 'That kind of document is not on the list.');
      const keep = (next: Record<string, unknown>) => {
        const saved = { ...next, etag: `"${String(kind.key)}.${state.calls.length}"` };
        state.types = state.types.map((t) => (t === kind ? saved : t));
        return json(saved);
      };
      if (kindAt[2] === '/impact') {
        return json(
          state.impact?.[String(kind.key)] ?? {
            key: kind.key,
            documents: 0,
            in_trash: 0,
            core: Object.fromEntries(
              [
                'identifier',
                'issued_by',
                'issued',
                'expires',
                'physical_location',
                'tags',
                'notes',
              ].map((f) => [f, { with_value: 0, without_value: 0 }]),
            ),
            fields: [],
            reminders: 0,
            reminders_by_source: {},
            unseen: "Documents you can't see may also be affected.",
          },
        );
      }
      if (kindAt[2] && method === 'POST') {
        return keep({ ...kind, hidden: kindAt[2] === '/archive' });
      }
      if (method === 'PATCH') {
        const ifMatch = (init?.headers as Record<string, string> | undefined)?.['if-match'];
        if (ifMatch && ifMatch !== kind.etag) {
          return refuse(
            409,
            'conflict',
            'Someone else changed this kind of document. Reload and try again.',
          );
        }
        // Letting more people see its next document: an owner's, confirmed.
        const reach: Record<string, number> = { private: 1, adults: 2, household: 3 };
        const to = (body as { default_visibility?: string }).default_visibility;
        if (to && (reach[to] ?? 0) > (reach[String(kind.default_visibility)] ?? 0)) {
          if (storedRole() !== 'owner') {
            return refuse(
              403,
              'forbidden',
              'Only an owner can let more people see a kind of document from now on.',
            );
          }
          if (state.stepUpNeeded) return stepUp('widen_type_visibility');
        }
        const next = changedKind(
          kind,
          body as Record<string, unknown>,
          state.attributes ?? [],
          false,
        );
        if ('problem' in next) {
          return refuse(422, 'validation_failed', next.problem.message, {
            detail: next.problem.detail,
          });
        }
        // Sensitive by default turned on while its documents are shared (H1a).
        const turnedOn =
          (body as { sensitive_default?: unknown }).sensitive_default === true &&
          state.kindStillShared;
        if (turnedOn) {
          const kept = keep(next.kind);
          return kept
            .then((r) => r.json() as Promise<Record<string, unknown>>)
            .then((saved) =>
              json({
                ...saved,
                warnings: [{ code: 'sensitive_still_shared', documents: state.kindStillShared }],
              }),
            );
        }
        return keep(next.kind);
      }
    }
    if (
      state.collections &&
      (path === '/api/v1/collections' ||
        path.startsWith('/api/v1/collections/') ||
        /^\/api\/v1\/documents\/[^/]+\/collections$/.test(path))
    ) {
      const ifMatch = (init?.headers as Record<string, string> | undefined)?.['if-match'];
      return answerCollections(state, method, path, query, body, ifMatch);
    }
    if (path === '/api/v1/documents/counts') {
      // As the vault counts them, grouped: nothing filed, no rows (R5).
      const n = state.documents.length;
      return json({
        by_member: n ? [{ member_id: 'me', count: n }] : [],
        by_category: n ? [{ category: 'identity', count: n }] : [],
      });
    }
    if (path === '/api/v1/tags' && method === 'GET') {
      // The tags on what is out of the Trash, most used first, as the vault
      // counts them: whatever their case, those starting with `q`, with a
      // detail tag's halves and how many the person may change (T1).
      const q = (query.get('q') ?? '').replace(/\s+/g, ' ').replace(/^ /, '').toLowerCase();
      // Since 0.9.0-dev.103, `sort=recent`: the one put on a document most recently first.
      const recent = query.get('sort') === 'recent';
      const counts = new Map<string, { tag: string; count: number; used: number }>();
      for (const d of state.documents.filter((x) => !x.deleted_at)) {
        for (const t of (d.tags as string[] | undefined) ?? []) {
          if (!tagKey(t).startsWith(q)) continue;
          const had = counts.get(tagKey(t));
          counts.set(tagKey(t), {
            tag: had?.tag ?? t,
            count: (had?.count ?? 0) + 1,
            used: Math.max(had?.used ?? 0, state.tagUses?.[d.id as string]?.[tagKey(t)] ?? 0),
          });
        }
      }
      return json({
        items: [...counts.values()]
          .sort(
            (a, b) =>
              (recent ? b.used - a.used : 0) || b.count - a.count || a.tag.localeCompare(b.tag),
          )
          .slice(0, Number(query.get('limit') ?? 50))
          .map(({ tag, count }) => {
            const detail = tagDetail(tag);
            return {
              tag,
              count,
              label: detail ? detail.label.toLowerCase() : null,
              value: detail ? detail.value : null,
              changeable: count - (state.tagsNotMine?.[tag] ?? 0),
            };
          }),
      });
    }
    if ((path === '/api/v1/tags/rename' || path === '/api/v1/tags/delete') && method === 'POST') {
      // On the documents the person may change, as the vault does (T1): here
      // every one the fake holds, but those `tagsNotMine` keeps.
      const b = body as { from?: string; to?: string; merge?: boolean; tag?: string };
      state.tagChanges = [...(state.tagChanges ?? []), { path, body: b }];
      const renaming = path === '/api/v1/tags/rename';
      const fromTag = (renaming ? b.from : b.tag) ?? '';
      const from = tagKey(fromTag);
      const to = renaming ? normaliseTag(b.to ?? '') : '';
      const live = state.documents.filter((d) => !d.deleted_at);
      const carries = (key: string) =>
        live.filter((d) => ((d.tags as string[] | undefined) ?? []).some((t) => tagKey(t) === key));
      const merged = renaming && tagKey(to) !== from && carries(tagKey(to)).length > 0;
      if (merged && b.merge !== true) {
        return refuse(
          409,
          'tag_exists',
          `“${to}” is a tag already. Renaming “${normaliseTag(fromTag)}” to it merges the two.`,
        );
      }
      const kept = state.tagsNotMine?.[normaliseTag(fromTag)] ?? 0;
      let changed = 0;
      let inTrash = 0;
      // The Trash too, as the vault reaches it (the T1 review, M2).
      const all = state.documents.filter((d) =>
        ((d.tags as string[] | undefined) ?? []).some((t) => tagKey(t) === from),
      );
      for (const d of all.slice(kept)) {
        const before = (d.tags as string[] | undefined) ?? [];
        d.tags = renaming
          ? normaliseTags(before.map((t) => (tagKey(t) === from ? to : t)))
          : before.filter((t) => tagKey(t) !== from);
        changed += 1;
        if (d.deleted_at) inTrash += 1;
      }
      return json({ changed, kept, merged, in_trash: inTrash });
    }
    // Notes kept on their own (0.9.0, N1), as the vault lists them: the
    // signed-in person's, newest first, each with its first words; nobody
    // else's Only me; `q` within their names and words.
    if (path === '/api/v1/notes' && method === 'GET' && state.notes) {
      const inTrash = query.get('deleted') === 'true';
      const q = noteMatchWords(query.get('q'));
      const me = (state.members.find((m) => m.is_me)?.id as string | undefined) ?? 'me';
      const items = state.documents
        .filter((d) => d.type_key === NOTE_KIND && Boolean(d.deleted_at) === inTrash)
        .filter((d) => d.visibility !== 'private' || d.owner_member_id === me)
        // An Only me or an Essential note (0.9.0-dev.87): never by its words.
        .filter(
          (d) =>
            !q ||
            noteMatchWords(d.title as string | null).includes(q) ||
            (!askedToOpen(d) && noteMatchWords(d.notes as string | null).includes(q)),
        )
        .sort((a, b) =>
          ((b.updated_at as string | undefined) ?? '').localeCompare(
            (a.updated_at as string | undefined) ?? '',
          ),
        )
        .map((d) => ({
          id: d.id,
          title: d.title ?? null,
          // Its title and date alone (0.9.0-dev.87).
          preview: askedToOpen(d) ? '' : notePreview(d.notes as string | null),
          visibility: d.visibility ?? 'household',
          is_essential: d.is_essential === true,
          sensitive: d.sensitive ?? null,
          sensitive_effective: d.sensitive_effective === true,
          confirm_to_read: askedToOpen(d),
          owner_member_id: d.owner_member_id ?? null,
          tags: d.tags ?? [],
          updated_at: d.updated_at ?? '2026-09-26T10:05:00Z',
          notes_updated_at: d.notes_updated_at ?? null,
          deleted_at: d.deleted_at ?? null,
        }));
      return json({ items, truncated: false });
    }
    // A note made (0.9.0, N1): the only document the web makes without a file.
    if (path === '/api/v1/documents' && method === 'POST' && state.notes) {
      const sent = body as Record<string, unknown>;
      if (sent.type_key !== NOTE_KIND) {
        return refuse(422, 'validation_failed', 'The fake makes notes only.');
      }
      const id = `note-${state.documents.length + 1}`;
      const made: Record<string, unknown> = {
        ...PASSPORT,
        id,
        type_key: NOTE_KIND,
        category: 'other',
        title: sent.title ?? null,
        notes: sent.notes ?? null,
        visibility: sent.visibility ?? 'household',
        owner_member_id: sent.owner_member_id ?? null,
        tags: [],
        identifier: null,
        issued: null,
        expires: null,
        issued_by: null,
        physical_location: null,
        // Essential and Sensitive from the start (0.9.0-dev.87).
        is_essential: sent.is_essential === true,
        sensitive: sent.sensitive ?? null,
        sensitive_effective: sent.sensitive === true,
        latest_version_id: null,
        versions: 0,
        status: { value: 'none', label: 'No expiry' },
        notes_updated_at: sent.notes ? '2026-09-26T10:05:00Z' : null,
        notes_updated_by_name: sent.notes ? 'Mansoor Seikh' : null,
        updated_at: '2026-09-26T10:05:00Z',
        filed_by_me: true,
        etag: `"${id}"`,
      };
      state.documents.unshift(made);
      return json(made, 201);
    }
    // My cabinet (0.9.0, C1): the signed-in person's own, saved to the version
    // read; each folder counted, and a document's folders found, by the
    // table's own answer for them.
    const alsoInAt = /^\/api\/v1\/documents\/([^/]+)\/also-in$/.exec(path);
    if (path.startsWith('/api/v1/cabinet') || alsoInAt) {
      const stored: CabinetView = state.cabinet ?? { layout: null, version: 0, updated_at: null };
      // As the vault reads it (0.9.0-dev.94): one structure, a layout
      // without levels none yet, and only the cabinets drawn by them.
      const held: CabinetView = {
        ...stored,
        layout: Array.isArray(stored.layout?.levels)
          ? { ...stored.layout, cabinets: drawnCabinets(stored.layout) }
          : null,
      };
      const folders = (held.layout?.cabinets ?? [])
        .filter((c) => !c.hidden)
        .flatMap((c) =>
          c.drawers
            .filter((d) => !d.hidden)
            .flatMap((d) =>
              d.folders
                .filter((f) => !f.hidden)
                .map((f) => ({ f, path: [c.name, d.name, f.name] })),
            ),
        );
      const tabled = (filter: Record<string, unknown>) => {
        const q = new URLSearchParams({ sort: 'title', limit: '1000' });
        for (const [k, v] of Object.entries(filter)) {
          for (const one of Array.isArray(v) ? v : [v]) q.append(k, String(one));
        }
        const got = documentTable(state, q, storedRole() as Role);
        return 'refused' in got
          ? null
          : (got.page as { items: Array<{ id: string }>; total: number });
      };
      // Pins (C2): of papers the reader is given, out of the Trash.
      const pins = (state.cabinetPins ??= []);
      const given = tabled({});
      const livePins = (folder: string) =>
        pins
          .filter((x) => x.folder_id === folder)
          .map((x) => x.document_id)
          .filter((id) => given?.items.some((d) => d.id === id));
      const datedOf = (d: { issued?: { date: string } | null; created_at?: string }) =>
        (d.issued?.date ?? d.created_at ?? new Date().toISOString()).slice(0, 10);
      /** What a paper is to a drawing and its dividers (0.9.0-dev.90): its day, kind, topic and whose. */
      type Paper = {
        issued?: { date: string } | null;
        created_at?: string;
        issued_by?: unknown;
        type_key?: string | null;
        category?: string | null;
        owner_member_id?: string | null;
        household_owned?: boolean;
      };
      const paperOf = (d: Paper) => ({
        day: datedOf(d),
        type_key: d.type_key ?? null,
        category:
          d.category ??
          (state.types.find((t) => t.key === d.type_key)?.category as string | undefined) ??
          null,
        person: d.household_owned === true ? 'household' : (d.owner_member_id ?? 'none'),
        issuer: issuerOf(state, d.issued_by),
      });
      /** People and kinds named as the reader is given them; the reader first. */
      const drawNames = () => {
        const short = shortName(
          state.members.map((m) => ({
            id: m.id as string,
            display_name: m.display_name as string,
          })),
        );
        const me = (state.members[0]?.id as string | undefined) ?? 'me';
        const rank = (id: string) =>
          id === me ? 0 : id === 'household' ? 2 : id === 'none' ? 3 : 1;
        return {
          person: (id: string) =>
            id === 'household'
              ? 'The household'
              : id === 'none'
                ? 'Not sure yet'
                : (short.get(id) ?? 'Someone in the family'),
          kind: (key: string) =>
            (state.types.find((t) => t.key === key)?.label as string | undefined) ?? 'Another kind',
          issuer: (key: string) => {
            const g = issuerGroupsOfState(state).items.find(
              (x) => x.key === key || x.members.some((m) => m.key === key),
            );
            return g?.name ?? key;
          },
          personOrder: (a: string, b: string) => rank(a) - rank(b) || a.localeCompare(b),
        };
      };
      const folderAt =
        /^\/api\/v1\/cabinet\/folders\/([^/]+)(\/documents|\/pins|\/pins\/([^/]+))?$/.exec(path);
      if (folderAt) {
        const folderId = decodeURIComponent(folderAt[1] as string);
        if (folderAt[2] === '/pins' && method === 'POST') {
          const ids = (body as { document_ids: string[] }).document_ids;
          (state.pinCalls ??= []).push({ method, folder: folderId, ids });
          for (const id of ids) {
            if (!pins.some((x) => x.folder_id === folderId && x.document_id === id)) {
              pins.push({ folder_id: folderId, document_id: id });
            }
          }
          return json({ pinned: ids.length });
        }
        if (folderAt[3] !== undefined && method === 'DELETE') {
          const id = decodeURIComponent(folderAt[3]);
          (state.pinCalls ??= []).push({ method, folder: folderId, ids: [id] });
          state.cabinetPins = pins.filter(
            (x) => !(x.folder_id === folderId && x.document_id === id),
          );
          return Promise.resolve(new Response(null, { status: 204 }));
        }
        const placed = folders.find(({ f }) => f.id === folderId);
        if (!placed) return refuse(404, 'not_found', 'That folder does not exist.');
        const f = placed.f;
        const pinned = livePins(folderId);
        const got = tabled(f.filter);
        const rest = (got?.items ?? []).filter((d) => !pinned.includes(d.id)) as Array<
          { id: string } & Parameters<typeof datedOf>[0]
        >;
        const byKey = new Map<string, typeof rest>();
        for (const d of rest) {
          const key = dividerKeyOf(f, paperOf(d));
          byKey.set(key, [...(byKey.get(key) ?? []), d]);
        }
        const shownHere = () =>
          shownDividers(
            f,
            new Map([...byKey].map(([key, docs]) => [key, docs.length] as const)),
            drawNames(),
          );
        const newest = (a: (typeof rest)[number], b: (typeof rest)[number]) =>
          datedOf(b).localeCompare(datedOf(a));
        if (folderAt[2] === '/documents') {
          // One plain list (`all`) wherever a level is passed over, as the vault does.
          const asked = query.get('divider') ?? '';
          // Any of the folder's steps, as the vault reads them; `all` never
          // for a folder with ranges of its own: they are never passed over.
          const ask = dividerAsks(f, asked, asked === 'rest' ? shownHere() : undefined);
          if (ask === null) return refuse(404, 'not_found', 'That divider does not exist.');
          const items = rest.filter((d) => paperBehind(ask, paperOf(d))).sort(newest);
          return json({ items, total: items.length, has_more: false, next_cursor: null });
        }
        // One grouped count, a level of one passed over, as the vault does.
        const dividers = shownHere();
        return json({
          folder_id: folderId,
          version: held.version,
          total: got ? pinned.length + rest.length : null,
          pinned: (given?.items ?? []).filter((d) => pinned.includes(d.id)),
          dividers,
        });
      }
      // Every paper the table lists, each with how many shown folders hold it
      // (19 Nov 2026): by its question, or a pin.
      const placed = () => {
        const all = tabled({ notes: 'exclude' })?.items ?? [];
        const holding = new Map<string, number>(all.map((d) => [d.id, 0]));
        for (const { f } of folders) {
          const ids = new Set([
            ...(tabled(f.filter)?.items ?? []).map((d) => d.id),
            ...livePins(f.id),
          ]);
          for (const id of ids) {
            const had = holding.get(id);
            if (had !== undefined) holding.set(id, had + 1);
          }
        }
        return all.map((doc) => ({ doc, folders: holding.get(doc.id) ?? 0 }));
      };
      if (path === '/api/v1/cabinet/unfiled' && method === 'GET') {
        const items = placed()
          .filter((x) => x.folders === 0)
          .map((x) => x.doc as { id: string } & Parameters<typeof datedOf>[0])
          .sort((a, b) => datedOf(b).localeCompare(datedOf(a)));
        return json({ items, total: items.length, has_more: false, next_cursor: null });
      }
      if (path === '/api/v1/cabinet' && method === 'GET') return json(held);
      if (path === '/api/v1/cabinet' && method === 'PUT') {
        const sent = body as { layout: CabinetLayout; version: number; pins_moved?: PinsMoved[] };
        (state.cabinetSaves ??= []).push(sent);
        // One structure (0.9.0-dev.94): levels, and every cabinet drawn by them.
        const loose = structureProblem(sent.layout);
        if (loose !== null) return refuse(422, 'cabinet_levels', loose);
        if (sent.version !== held.version) {
          return refuse(409, 'conflict', 'Your cabinet was changed somewhere else.');
        }
        const kept = new Set(
          sent.layout.cabinets.flatMap((c) => c.drawers.flatMap((d) => d.folders.map((f) => f.id))),
        );
        // Only a folder the layout no longer has moves, as the vault moves it.
        for (const m of sent.pins_moved ?? []) {
          if (kept.has(m.from)) continue;
          for (const x of pins.filter((y) => y.folder_id === m.from)) {
            pins.push({ ...x, folder_id: m.to });
          }
        }
        state.cabinetPins = pins.filter((x) => kept.has(x.folder_id));
        state.cabinet = {
          layout: sent.layout,
          version: held.version + 1,
          updated_at: new Date().toISOString(),
        };
        return json(state.cabinet);
      }
      // Keep this folder tree as my cabinet (C4): the drawing the test gives.
      if (path === '/api/v1/cabinet/from-folders' && method === 'GET') {
        return state.fromFolders ? json(state.fromFolders) : refuse(404, 'not_found', 'Not found.');
      }
      if (path === '/api/v1/cabinet/preview' && method === 'POST') {
        const ask = body as CabinetPreviewAsk;
        (state.cabinetPreviewAsks ??= []).push(ask);
        const given = state.cabinetPreview?.(ask);
        if (given) return json(given);
        // Drawn from the papers the reader is given, as the vault draws them.
        const groups = new Map<string, CabinetGroup>();
        for (const d of (tabled({ notes: 'exclude' })?.items ?? []) as Paper[]) {
          const p = paperOf(d);
          const g = {
            person: p.person,
            category: p.category,
            type_key: p.type_key,
            year: Number(p.day.slice(0, 4)),
            issuer: p.issuer,
          };
          const key = JSON.stringify(g);
          const had = groups.get(key);
          if (had) had.n += 1;
          else groups.set(key, { ...g, n: 1 });
        }
        try {
          const drawn = redrawCabinet(
            ask.layout ?? held.layout,
            ask,
            [...groups.values()],
            drawNames(),
            // Ids never one the cabinet has, as the vault's are random.
            () => `drawn-${(state.cabinetDrawn = (state.cabinetDrawn ?? 0) + 1)}`,
          );
          // Who issued it among the levels asked (0.9.0-dev.91): what looks like one.
          const asksIssuer =
            ask.levels.includes('issuer') || ask.cabinet?.levels?.includes('issuer') === true;
          return json({
            ...drawn,
            size: cabinetSize(drawn.layout),
            ...(asksIssuer ? { same_as: issuerGroupsOfState(state).same_as } : {}),
          });
        } catch (e) {
          if (e instanceof RedrawRefused) return refuse(422, 'cabinet_levels', e.message);
          throw e;
        }
      }
      if (path === '/api/v1/cabinet/counts' && method === 'GET') {
        return json({
          version: held.version,
          counts: Object.fromEntries(
            folders.map(({ f }) => {
              const got = tabled(f.filter);
              const pinned = livePins(f.id);
              return [
                f.id,
                got ? got.items.filter((d) => !pinned.includes(d.id)).length + pinned.length : null,
              ];
            }),
          ),
          // Each folder's live pins, hidden ones too (C2).
          pins: Object.fromEntries(
            [...new Set(pins.map((x) => x.folder_id))]
              .map((folder) => [folder, livePins(folder).length] as const)
              .filter(([, n]) => n > 0),
          ),
          // Folders papers came from, not in the cabinet yet (C4): as the drawing says.
          ...(state.fromFolders ? { new_folders: state.fromFolders.added.folders > 0 } : {}),
          // What it holds in all (19 Nov 2026): each paper once; none, and several.
          ...(held.layout
            ? (() => {
                const all = placed();
                return {
                  documents: all.length,
                  unfiled: all.filter((x) => x.folders === 0).length,
                  in_several: all.filter((x) => x.folders > 1).length,
                };
              })()
            : {}),
        });
      }
      if (alsoInAt && method === 'GET') {
        const id = decodeURIComponent(alsoInAt[1] as string);
        return json({
          items: folders
            .filter(
              ({ f }) =>
                livePins(f.id).includes(id) || tabled(f.filter)?.items.some((d) => d.id === id),
            )
            .map(({ f, path: where }) => ({
              id: f.id,
              name: f.name,
              path: where,
              ...(livePins(f.id).includes(id) ? { pinned: true } : {}),
            })),
        });
      }
    }
    if (path === '/api/v1/documents' && method === 'GET' && isDocumentSort(query.get('sort'))) {
      const answered = documentTable(state, query, storedRole() as Role);
      return 'refused' in answered
        ? refuse(422, 'validation_failed', answered.refused)
        : json(answered.page);
    }
    if (path === '/api/v1/documents' && method === 'GET') {
      // The Trash is its own list (5.1), as the vault's `deleted=true` is.
      const inTrash = query.get('deleted') === 'true';
      let items = state.documents.filter((d) => Boolean(d.deleted_at) === inTrash);
      // An owner's requests to remove for good, by themselves (5.24).
      const asked = query.get('purge_requested');
      if (asked) items = items.filter((d) => Boolean(d.purge_requested_at) === (asked === 'true'));
      if (state.pageSize) {
        const start = Number(query.get('cursor') ?? 0);
        const more = start + state.pageSize < items.length;
        return json({
          items: items.slice(start, start + state.pageSize).map(listed),
          next_cursor: more ? String(start + state.pageSize) : null,
          has_more: more,
        });
      }
      const cat = query.get('category');
      if (cat) items = items.filter((d) => d.category === cat);
      const from = query.get('issued_by');
      if (from) items = items.filter((d) => sameIssuer(d.issued_by, from, state));
      // One person's (5.17c): their documents, and their profile's first few.
      const whose = query.get('member_id');
      if (whose) items = items.filter((d) => d.owner_member_id === whose);
      // By the status each one says, as the vault filters it (0.9.0's no longer needed).
      const status = query.get('status');
      if (status) items = items.filter((d) => (d.status as { value?: string })?.value === status);
      return json({ items: items.map(listed), next_cursor: null, has_more: false });
    }
    // The household's issuers and its "Same as" list (0.9.0-dev.91), as the vault keeps them.
    if (path === '/api/v1/issuers/groups') return json(issuerGroupsOfState(state));
    if (path === '/api/v1/issuers/same' || path === '/api/v1/issuers/separate') {
      const sent = body as { from: string; to: string };
      const how = path.endsWith('same') ? 'same' : 'separate';
      (state.issuerChanges ??= []).push({ how, from: sent.from, to: sent.to });
      if (!issuerGroupsOfState(state).may_change) {
        return refuse(403, 'forbidden', 'Only owners and adults say which issuers are the same.');
      }
      const rows = state.issuerAliases ?? [];
      const aliases = aliasMap(rows);
      const apart = (state.issuerApart ??= []);
      if (how === 'same') {
        state.issuerAliases = joinAliases(rows, sent.from, sent.to);
      } else {
        const leaving = leavingKey(aliases, sent.from, sent.to);
        if (leaving !== null) state.issuerAliases = separateAliases(rows, leaving);
        apart.push(
          apartPair(leaving ?? sent.from, leaving ? issuerRoot(leaving, aliases) : sent.to),
        );
      }
      return json(issuerGroupsOfState(state));
    }
    if (path === '/api/v1/issuers') {
      // Distinct, most used first; those used for type_key before the rest.
      const typeKey = query.get('type_key');
      const q = (query.get('q') ?? '').trim().toLowerCase();
      const rows = new Map<string, { issued_by: string; count: number; forType: boolean }>();
      for (const d of state.documents) {
        const name = typeof d.issued_by === 'string' ? d.issued_by.trim() : '';
        if (!name || !name.toLowerCase().includes(q)) continue;
        if (query.get('category') && d.category !== query.get('category')) continue;
        if (query.get('member_id') && d.owner_member_id !== query.get('member_id')) continue;
        const row = rows.get(name.toLowerCase()) ?? { issued_by: name, count: 0, forType: false };
        row.count += 1;
        if (typeKey && d.type_key === typeKey) row.forType = true;
        rows.set(name.toLowerCase(), row);
      }
      const items = [...rows.values()]
        // As the vault: for a type, only those who have issued that type.
        .filter((r) => !typeKey || r.forType)
        .sort(
          (a, b) =>
            Number(b.forType) - Number(a.forType) ||
            b.count - a.count ||
            a.issued_by.localeCompare(b.issued_by),
        )
        .map(({ issued_by, count }) => ({ issued_by, count }));
      return json({ items });
    }
    if (path === '/api/v1/capture') {
      if (state.captureFailures) {
        state.captureFailures -= 1;
        return Promise.reject(new TypeError('Failed to fetch'));
      }
      const form = init?.body as FormData;
      const fields = [...form.keys()];
      const raw = form.get('metadata');
      const metadata =
        typeof raw === 'string' ? (JSON.parse(raw) as Record<string, unknown>) : null;
      (state.captures ??= []).push({ fields, metadata });
      const doc = {
        ...PASSPORT,
        id: 'doc-new',
        type_key: (metadata?.type_key as string | undefined) ?? null,
        title: (metadata?.title as string | undefined) ?? null,
        owner_member_id: (metadata?.owner_member_id as string | undefined) ?? null,
        household_owned: metadata?.household_owned === true,
        // Sensitive (0.9.0, AIR2): as sent, and all said with its kind.
        sensitive: (metadata?.sensitive as boolean | null | undefined) ?? null,
        sensitive_effective: sensitiveOf(
          { sensitive: (metadata?.sensitive as boolean | null | undefined) ?? null },
          state.types.find((t) => t.key === metadata?.type_key),
        ),
        issued_by: (metadata?.issued_by as string | undefined) ?? null,
        visibility: (metadata?.visibility as string | undefined) ?? 'household',
        notes: (metadata?.notes as string | undefined) ?? null,
        extra: (metadata?.extra as Record<string, unknown> | undefined) ?? {},
        category: null,
        status: metadata?.type_key
          ? { value: 'valid', label: 'Valid' }
          : { value: 'needs_info', label: 'Needs a name' },
        etag: '"new"',
      };
      state.documents.push(doc);
      const key = (init?.headers as Record<string, string> | undefined)?.['idempotency-key'];
      if (key) (state.uploads ??= {})[key] = doc.id;
      if (state.captureAnswersLost) {
        state.captureAnswersLost -= 1;
        return Promise.reject(new TypeError('Failed to fetch'));
      }
      return json(
        { document_id: 'doc-new', version_id: 'v-new', job_id: null, state: 'stored' },
        201,
      );
    }
    const uploadMatch = /^\/api\/v1\/uploads\/([^/]+)$/.exec(path);
    if (uploadMatch) {
      const made = state.uploads?.[uploadMatch[1] as string];
      return made
        ? json({ state: 'done', document_id: made, version_id: 'v-new' })
        : json({ error: { code: 'not_found', message: 'That upload is not known here.' } }, 404);
    }
    const proposalMatch = /^\/api\/v1\/documents\/([^/]+)\/suggestions$/.exec(path);
    if (proposalMatch) {
      const id = proposalMatch[1] as string;
      const given = state.detailSuggestions?.[id];
      const doc = state.documents.find((d) => d.id === id);
      if (!given || given.state !== 'ready' || !doc) {
        return json({ state: given?.state ?? 'unavailable', version_id: null, proposal: {} });
      }
      const has = (v: unknown) => v !== null && v !== undefined && v !== '';
      return json({
        state: 'ready',
        version_id: given.version_id,
        proposal: Object.fromEntries(
          Object.entries(given.proposal).filter(([field]) => !has(doc[field])),
        ),
        // What a renewal changes, for the fields it has (0.9.0).
        ...(given.renewal
          ? {
              renewal: Object.fromEntries(
                Object.entries(given.renewal).filter(([field]) => has(doc[field])),
              ),
            }
          : {}),
      });
    }
    // A new version's details made its own (0.9.0), and taken back, as the
    // vault does: for whoever may change it, on the document as it was
    // loaded, while that version is its newest.
    const renewalMatch = /^\/api\/v1\/documents\/([^/]+)\/renewal(\/undo)?$/.exec(path);
    if (renewalMatch && method === 'POST') {
      const id = renewalMatch[1] as string;
      const etag = (init?.headers as Record<string, string> | undefined)?.['if-match'] ?? null;
      (state.renewalCalls ??= []).push({ path, body, etag });
      const doc = state.documents.find((d) => d.id === id);
      if (!doc) return refuse(404, 'not_found', 'That document is not in the vault.');
      if (storedRole() === 'viewer') {
        return refuse(403, 'forbidden', 'Your role does not allow that.');
      }
      const sent = body as Record<string, unknown>;
      const prior = (doc as { renewalPrior?: Record<string, unknown> }).renewalPrior;
      if (renewalMatch[2]) {
        if (state.undoRenewalRefusal) {
          const r = state.undoRenewalRefusal;
          return refuse(r.status, r.code, r.message);
        }
        if (!prior) {
          return refuse(409, 'renewal_not_undoable', 'This can no longer be undone.');
        }
        Object.assign(doc, prior, {
          details_unconfirmed: true,
          etag: `"undone-${state.calls.length}"`,
        });
        delete (doc as { renewalPrior?: unknown }).renewalPrior;
        return json(doc);
      }
      if (state.renewalRefusal) {
        const r = state.renewalRefusal;
        return refuse(r.status, r.code, r.message);
      }
      if (etag !== doc.etag) {
        return refuse(409, 'conflict', 'Someone else changed this document. Reload and try again.');
      }
      if (sent.version_id !== doc.latest_version_id) {
        return refuse(409, 'version_changed', 'This document has another newest version now.');
      }
      const fields = ['issued', 'expires', 'identifier', 'issued_by'].filter(
        (f) => sent[f] !== undefined,
      );
      (doc as { renewalPrior?: Record<string, unknown> }).renewalPrior = Object.fromEntries(
        fields.map((f) => [f, doc[f]]),
      );
      Object.assign(doc, Object.fromEntries(fields.map((f) => [f, sent[f]])), {
        details_unconfirmed: false,
        etag: `"renewed-${state.calls.length}"`,
      });
      const shown = { ...doc };
      delete (shown as { renewalPrior?: unknown }).renewalPrior;
      return json({
        document: shown,
        undo_until: new Date(Date.now() + 5 * 60_000).toISOString(),
      });
    }
    const suggestionsMatch = /^\/api\/v1\/documents\/([^/]+)\/issuer-suggestions$/.exec(path);
    if (suggestionsMatch) {
      return json(
        state.issuerSuggestions?.[suggestionsMatch[1] as string] ?? {
          state: 'unavailable',
          items: [],
        },
      );
    }
    // A renewal under way (0.9.0-dev.105): marked with its day (three months
    // on when none is sent, a month later for Still waiting), and stopped —
    // its status as it was. Its reminders the vault's to hold.
    const underWayMatch = /^\/api\/v1\/documents\/([^/]+)\/renewal-under-way$/.exec(path);
    if (underWayMatch && (method === 'POST' || method === 'DELETE')) {
      (state.underWayCalls ??= []).push({ method, id: underWayMatch[1] as string, body });
      if (storedRole() === 'viewer') {
        return refuse(
          403,
          'forbidden',
          'Viewers can open and download documents, but not change them.',
        );
      }
      const doc = state.documents.find((d) => d.id === underWayMatch[1] && !d.deleted_at);
      if (!doc) return refuse(404, 'not_found', 'That document is not in the vault.');
      const was = doc.renewal_under_way as { expected_on: string; at: string } | null | undefined;
      if (method === 'DELETE') {
        const before = (doc as { status_before_renewing?: unknown }).status_before_renewing;
        Object.assign(doc, {
          renewal_under_way: null,
          status: was ? (before ?? { value: 'expired', label: 'Expired' }) : doc.status,
          etag: `"${String(doc.id)}-stopped"`,
        });
        return json(doc);
      }
      const sent = body as { expected_on?: string; still_waiting?: boolean };
      if (sent.still_waiting && !was) {
        return refuse(409, 'renewal_not_under_way', 'This paper’s renewal is not under way.');
      }
      const expected = sent.still_waiting
        ? addMonths(was?.expected_on ?? '2027-03-02', 1)
        : (sent.expected_on ?? '2027-03-02');
      Object.assign(doc, {
        status_before_renewing:
          (doc as { status_before_renewing?: unknown }).status_before_renewing ?? doc.status,
        status: { value: 'renewing', label: 'Renewing' },
        renewal_under_way: {
          expected_on: expected,
          at: was?.at ?? '2026-12-02T10:00:00Z',
          by_name: 'Mansoor Seikh',
        },
        etag: `"${String(doc.id)}-renewing-${expected}"`,
      });
      for (const r of state.reminders ?? []) {
        if (r.document_id === doc.id && r.kind === 'derived') r.status = 'resolved';
      }
      return json(doc);
    }
    // No longer needed, and needed again (0.9.0), as the vault keeps it: for
    // whoever may change it, its reminders resolved, a replacement one the
    // reader can see, and its status said; its status as it was, once needed.
    const unneededMatch = /^\/api\/v1\/documents\/([^/]+)\/no-longer-needed$/.exec(path);
    if (unneededMatch && (method === 'POST' || method === 'DELETE')) {
      (state.unneededCalls ??= []).push({ method, id: unneededMatch[1] as string, body });
      if (state.unneededRefusal) {
        const r = state.unneededRefusal;
        return refuse(r.status, r.code, r.message);
      }
      const role = storedRole();
      if (role === 'viewer') {
        return refuse(
          403,
          'forbidden',
          'Viewers can open and download documents, but not change them.',
        );
      }
      const doc = state.documents.find((d) => d.id === unneededMatch[1] && !d.deleted_at);
      if (!doc) return refuse(404, 'not_found', 'That document is not in the vault.');
      if (method === 'DELETE') {
        const before = (doc as { status_before_unneeded?: unknown }).status_before_unneeded;
        Object.assign(doc, {
          no_longer_needed: null,
          status: before ?? { value: 'active', label: 'Valid' },
          etag: `"${String(doc.id)}-needed"`,
        });
        return json(doc);
      }
      const sent = body as { reason?: string | null; replaced_by?: string | null };
      const replaced = sent.replaced_by
        ? state.documents.find((d) => d.id === sent.replaced_by && !d.deleted_at)
        : null;
      if (sent.replaced_by && !replaced) {
        return refuse(422, 'validation_failed', 'That document is not in the vault.');
      }
      const was = doc.no_longer_needed as {
        at?: string;
        by_name?: string | null;
        reason?: string | null;
        replaced_by?: { id: string | null; title: string | null } | null;
      } | null;
      // Left out, kept as it is; null takes it away (the review, M1).
      const reason =
        sent.reason === undefined ? (was?.reason ?? null) : sent.reason?.trim() || null;
      const replacedBy =
        sent.replaced_by === undefined
          ? (was?.replaced_by ?? null)
          : replaced
            ? { id: replaced.id, title: replaced.title ?? null }
            : null;
      Object.assign(doc, {
        status_before_unneeded:
          (doc as { status_before_unneeded?: unknown }).status_before_unneeded ?? doc.status,
        status: { value: 'no_longer_needed', label: 'No longer needed' },
        no_longer_needed: {
          at: was?.at ?? '2026-10-23T10:00:00Z',
          by_name: was?.by_name ?? 'Mansoor Seikh',
          reason,
          has_reason: reason !== null,
          replaced_by: replacedBy,
        },
        etag: `"${String(doc.id)}-unneeded"`,
      });
      for (const r of state.reminders ?? []) {
        if (
          r.document_id === doc.id &&
          ['scheduled', 'due', 'snoozed'].includes(String(r.status))
        ) {
          r.status = 'resolved';
        }
      }
      return json(doc);
    }
    const restoreMatch = /^\/api\/v1\/documents\/([^/]+)\/restore$/.exec(path);
    if (restoreMatch && method === 'POST') {
      const doc = state.documents.find((d) => d.id === restoreMatch[1]);
      // Bringing it back cancels an owner's request to remove it (5.24).
      if (doc)
        Object.assign(doc, {
          deleted_at: null,
          purge_requested_at: null,
          purge_allowed_from: null,
        });
      return json(doc);
    }
    // Removing for good (5.24), as the vault does it: owners only, asking to
    // confirm it's you; at once for one they filed;
    // anybody else's asked about first, and removed a day after.
    const purgeMatch = /^\/api\/v1\/documents\/([^/]+)\/purge$/.exec(path);
    if (purgeMatch && method === 'POST') {
      const doc = state.documents.find((d) => d.id === purgeMatch[1]);
      if (!doc) return refuse(404, 'not_found', 'That document is not in the vault.');
      if (!doc.deleted_at) {
        return refuse(409, 'not_in_trash', 'Only a document in the Trash can be removed for good.');
      }
      if (state.stepUpNeeded) {
        return refuse(
          403,
          'step_up_required',
          'Please confirm it is you to remove a document for good.',
          {
            action: 'remove_for_good',
          },
        );
      }
      // At once what the vault says may go at once (purge_at_once): one they
      // filed, or theirs when its filer has gone.
      const theirs = doc.purge_at_once === true;
      if (!theirs && !doc.purge_requested_at) {
        doc.purge_requested_at = state.purgeAskedAt ?? new Date().toISOString();
        doc.purge_allowed_from = new Date(
          Date.parse(doc.purge_requested_at as string) + 24 * 3_600_000,
        ).toISOString();
        return json(listed(doc), 202);
      }
      if (!theirs && Date.parse(doc.purge_allowed_from as string) > Date.now()) {
        return refuse(
          409,
          'purge_not_yet',
          'Whoever filed it has been told, and can bring it back until then.',
        );
      }
      state.documents = state.documents.filter((d) => d !== doc);
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    // Where the originals of many are (0.9.0, C3): one folder of the
    // reader's cabinet for all, or none; every one asked for kept.
    if (path === '/api/v1/documents/original-place' && method === 'POST') {
      const b = body as { document_ids: string[]; folder_id: string | null };
      state.placeAsks = [...(state.placeAsks ?? []), b];
      const place = b.folder_id === null ? null : placeIn(state, b.folder_id);
      if (place === undefined) {
        return refuse(422, 'validation_failed', 'That folder isn’t in your cabinet any more.', {
          detail: 'original_place',
        });
      }
      const out = { changed: [] as string[], unchanged: [] as string[], not_yours: [] as string[] };
      for (const id of b.document_ids) {
        const d = state.documents.find((x) => x.id === id);
        if (!d) return refuse(404, 'not_found', 'That document is not in the vault.');
        if (JSON.stringify(d.original_place ?? null) === JSON.stringify(place)) {
          out.unchanged.push(id);
        } else {
          Object.assign(d, { original_place: place, etag: `"place-${state.calls.length}"` });
          out.changed.push(id);
        }
      }
      return json(out);
    }
    const docMatch = /^\/api\/v1\/documents\/([^/]+)$/.exec(path);
    if (docMatch) {
      const doc = state.documents.find((d) => d.id === docMatch[1]);
      if (!doc)
        return json(
          { error: { code: 'not_found', message: 'That document is not in the vault.' } },
          404,
        );
      if (method === 'DELETE') {
        const answer = () => {
          doc.deleted_at = '2026-09-26T10:04:00Z';
          return new Response(null, { status: 204 });
        };
        return state.holdDelete ? state.holdDelete.then(answer) : Promise.resolve(answer());
      }
      // An Only me or an Essential note (0.9.0-dev.87): its words read, and
      // any change to it saved, only once it is confirmed to be them.
      const noteAsk = doc.type_key === NOTE_KIND ? askedToOpen(doc) : null;
      if (state.stepUpNeeded && noteAsk && (method === 'GET' || method === 'PATCH')) {
        return stepUp(noteAsk);
      }
      if (method === 'PATCH') {
        // As the vault: taking a check away asks for it first (5.4), and a
        // write made from an older copy is refused, with the document as it
        // is now.
        const ask = askedToLoosen(doc, body as object);
        if (state.stepUpNeeded && ask) return stepUp(ask);
        // Into Only me with links of one's own (5.41): which way, first —
        // before the ETag, as the vault's visibility change comes first.
        const {
          own_links: ownLinks,
          confirm_details: confirmDetails,
          ...edit
        } = body as Record<string, unknown> & {
          own_links?: 'end' | 'keep';
          confirm_details?: true;
        };
        // The whole edit card saved (0.9.0): the newest version's details confirmed.
        if (confirmDetails === true) edit.details_unconfirmed = false;
        const own =
          edit.visibility === 'private' && doc.visibility !== 'private' ? ownLinksTo(doc.id) : [];
        if (own.length > 0) {
          const shareable = state.onlyMeShareable !== false;
          if (ownLinks === 'keep' && !shareable) {
            return refuse(409, 'only_me_not_shared', ONLY_ME_KEEP_REFUSED);
          }
          if (!ownLinks) {
            return refuse(
              409,
              'links_choice_needed',
              own.length === 1
                ? 'You have a link that sends this outside the family. Choose whether it ends or is kept, now that it is Only me.'
                : `You have ${own.length} links that send this outside the family. Choose whether they end or are kept, now that it is Only me.`,
              { detail: JSON.stringify({ links: own, keep_allowed: shareable, others: 0 }) },
            );
          }
          leaveOwnLinks(doc.id, ownLinks === 'end' ? [] : own.filter((l) => !l.will_end));
        }
        const ifMatch = (init?.headers as Record<string, string> | undefined)?.['if-match'];
        if (ifMatch && ifMatch !== doc.etag) {
          return json(
            {
              error: {
                code: 'conflict',
                message: 'Someone else changed this document. Reload and try again.',
                retriable: false,
                request_id: 'r',
                detail: JSON.stringify(doc),
              },
            },
            409,
          );
        }
        // Tags as the vault keeps them, refused as it refuses them (T1).
        if (Array.isArray(edit.tags)) {
          const problem = tagsProblem(edit.tags as string[]);
          if (problem) return refuse(422, 'validation_failed', problem);
          edit.tags = normaliseTags(edit.tags as string[]);
        }
        // Details merge, and null takes one away (0.5.7).
        const change = { ...edit };
        // A person clears the household; the household, the person (0.9.0).
        if (typeof change.owner_member_id === 'string') change.household_owned = false;
        if (change.household_owned === true) change.owner_member_id = null;
        // Sensitive, all said again with the kind it will have (0.9.0, AIR2).
        if ('sensitive' in change || 'type_key' in change) {
          const own = 'sensitive' in change ? change.sensitive : doc.sensitive;
          const key = 'type_key' in change ? change.type_key : doc.type_key;
          change.sensitive_effective = sensitiveOf(
            { sensitive: own as boolean | null | undefined },
            state.types.find((t) => t.key === key),
          );
        }
        if (change.extra && typeof change.extra === 'object') {
          const merged = { ...((doc.extra as Record<string, unknown> | undefined) ?? {}) };
          for (const [k, v] of Object.entries(change.extra)) {
            if (v === null) delete merged[k];
            else merged[k] = v;
          }
          change.extra = merged;
        }
        // Its place in a cabinet (0.9.0, C3): a shown folder of the reader's
        // own cabinet, its names kept; or none.
        if ('original_place' in change) {
          const asked = change.original_place as { folder_id: string } | null;
          if (asked === null) change.original_place = null;
          else {
            const found = placeIn(state, asked.folder_id);
            if (!found) {
              return refuse(
                422,
                'validation_failed',
                'That folder isn’t in your cabinet any more. Choose another, or reload the page.',
                { detail: 'original_place' },
              );
            }
            change.original_place = found;
          }
        }
        // A note's words changed (5.35): stamped by whoever is signed in,
        // now; the same words again leave the stamp as it was.
        if ('notes' in change && (change.notes ?? null) !== (doc.notes ?? null)) {
          change.notes_updated_at = state.noteSavedAt ?? '2026-09-26T10:05:00Z';
          change.notes_updated_by_name = 'Mansoor Seikh';
        }
        // A new ETag for every change, as the vault's comes from when it was made.
        const wasSensitive = doc.sensitive_effective === true;
        Object.assign(doc, change, { etag: `"edit-${state.calls.length}"` });
        // Made sensitive while links still give it (0.9.0, H1a): saved, and said.
        const links = state.liveLinks?.[String(doc.id)] ?? 0;
        if (!wasSensitive && (edit as { sensitive?: unknown }).sensitive === true && links > 0) {
          doc.sensitive_effective = true;
          return json({ ...doc, warnings: [{ code: 'sensitive_still_shared', links }] });
        }
        // An answer that withholds a note's words (0.9.0-dev.87), as a vault's
        // other answers may, where a test says so.
        const withheld = doc.type_key === NOTE_KIND ? askedToOpen(doc) : null;
        if (state.withholdNoteWords && withheld) {
          return json({ ...doc, notes: null, confirm_to_read: withheld });
        }
        return json(doc);
      }
      return json(doc);
    }
    const versionsOf = /^\/api\/v1\/documents\/([^/]+)\/versions$/.exec(path);
    if (versionsOf) {
      // Each document's own current version: the passport's is v-1.
      const doc = state.documents.find((d) => d.id === versionsOf[1]);
      if (method === 'POST') {
        return json(
          {
            id: 'v-new',
            document_id: versionsOf[1],
            version_no: 2,
            filename: 'renewed.pdf',
            mime: 'application/pdf',
            byte_size: 1024,
            sha256: 'y',
            page_count: 1,
            ocr_status: 'pending',
            uploaded_at: '2026-09-26T10:00:00Z',
            uploaded_by_name: 'Mansoor Seikh',
            preview_pages: null,
          },
          201,
        );
      }
      // Details with no file yet have no versions.
      if (doc && doc.latest_version_id === null) return json({ items: [] });
      return json({
        items: [
          {
            id: (doc?.latest_version_id as string | undefined) ?? 'v-1',
            document_id: versionsOf[1],
            version_no: 1,
            filename: 'passport.pdf',
            mime: state.versionMime ?? 'application/pdf',
            byte_size: 2048,
            sha256: 'x',
            page_count: state.pageCount,
            ocr_status: 'done',
            uploaded_at: '2026-09-20T09:14:00Z',
            uploaded_by_name: 'Mansoor Seikh',
            // Sent through a request (5.23), as its reviewers are told.
            sent_through: (doc?.sent_through as string | undefined) ?? null,
            preview_pages:
              state.pagesDrawn === 'unsupported'
                ? 0
                : state.pagesPending > 0
                  ? null
                  : state.pagesDrawn,
            // Its record came back with a restore, its file did not (5.24).
            file_removed: doc?.file_removed === true,
            ...(state.olderVersions?.[versionsOf[1] as string]
              ? {
                  version_no: (state.olderVersions[versionsOf[1] as string]?.length ?? 0) + 1,
                  details: null,
                  details_kept: true,
                  details_unconfirmed: doc?.details_unconfirmed === true,
                }
              : {}),
          },
          // Its older versions (0.9.0), each with its own details.
          ...(state.olderVersions?.[versionsOf[1] as string] ?? []),
        ],
      });
    }
    const pageOf = /^\/api\/v1\/versions\/[^/]+\/pages\/(\d+)$/.exec(path);
    if (pageOf) {
      const refuse = (code: string, message: string, headers: Record<string, string> = {}) =>
        Promise.resolve(
          Response.json(
            { error: { code, message, retriable: code === 'preview_pending', request_id: 'r' } },
            { status: 404, headers },
          ),
        );
      // An Only me or an Essential document's pages ask who is asking first,
      // as its file does (the page route, SEC-17).
      const versionId = /^\/api\/v1\/versions\/([^/]+)\//.exec(path)?.[1];
      const pageAsk = askedToOpen(
        state.documents.find(
          (d) =>
            d.latest_version_id === versionId ||
            (state.olderVersions?.[d.id as string] ?? []).some((v) => v.id === versionId),
        ),
      );
      if (state.stepUpNeeded && pageAsk) return stepUp(pageAsk);
      if (state.pagesDrawn === 'unsupported') {
        return refuse(
          'no_preview',
          "There's no preview for this kind of file. You can save a copy to open it.",
        );
      }
      if (state.pagesPending > 0) {
        state.pagesPending -= 1;
        // No waiting in a test: "try again" means now.
        return refuse('preview_pending', 'The preview is being made.', { 'retry-after': '0' });
      }
      const n = Number(pageOf[1]);
      if (n > state.pagesDrawn) {
        return refuse(
          'no_preview',
          "There's no preview of this page. You can save a copy to open it.",
        );
      }
      return Promise.resolve(
        new Response(`page ${n}`, {
          status: 200,
          headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, no-store' },
        }),
      );
    }
    const contentOf = /^\/api\/v1\/versions\/([^/]+)\/content$/.exec(path);
    if (contentOf) {
      // An Only me or an Essential document asks who is asking first (SEC-17).
      const doc = state.documents.find(
        (d) =>
          d.latest_version_id === contentOf[1] ||
          (state.olderVersions?.[d.id as string] ?? []).some((v) => v.id === contentOf[1]),
      );
      const ask = askedToOpen(doc);
      if (state.stepUpNeeded && ask) return stepUp(ask);
      return Promise.resolve(
        new Response('%PDF-1.4', {
          status: 200,
          headers: { 'content-type': 'application/pdf', 'cache-control': 'private, no-store' },
        }),
      );
    }
    if (/^\/api\/v1\/versions\/[^/]+\/thumbnail$/.test(path))
      return json({ error: { code: 'no_thumbnail', message: 'No preview yet.' } }, 404);
    if (path === '/api/v1/search') {
      const q = query.get('q') ?? '';
      state.lastQuery = q;
      const needle = q.trim().toLowerCase();
      // Documents whose name or issuer has the words, as the index would.
      const named = state.documents
        .filter((d) =>
          [
            d.title,
            d.issued_by,
            d.type_key === NOTE_KIND && d.visibility !== 'private' ? d.notes : null,
          ].some((v) => typeof v === 'string' && needle !== '' && v.toLowerCase().includes(needle)),
        )
        .map((d) => ({
          document_id: d.id,
          title: d.title,
          ...noteNamed(d),
          type_key: d.type_key,
          category: d.category,
          owner_member_id: d.owner_member_id,
          status: d.status,
          issued_by: d.issued_by ?? null,
          issued: d.issued ?? null,
          // What it says of its expiry and tags (Phase 6), as the vault's search does.
          expires: d.expires ?? null,
          tags: (d.tags as string[] | undefined) ?? [],
          snippet: '',
          matched_in: 'title',
          // Found only as its person's caregiver (H1b), as the vault's search says it.
          ...(d.caregiver === true ? { caregiver: true as const } : {}),
        }))
        // Whose, as the vault's search narrows it.
        .filter((h) => !query.get('member_id') || h.owner_member_id === query.get('member_id'));
      const from = query.get('issued_by');
      // The words inside doc-1's pages, while they are in the index: made
      // Only me, they move to the sealed table, out of the first pass.
      const inPages = state.documents.find((d) => d.id === 'doc-1')?.visibility !== 'private';
      const items = [
        ...(q.includes('4471') && inPages
          ? [
              {
                document_id: 'doc-1',
                title: 'Home insurance policy',
                type_key: 'insurance_policy',
                category: 'insurance',
                owner_member_id: 'me',
                status: { value: 'active', label: 'Valid for 5 months' },
                snippet: '…policy number <em>4471</em>-QB <script>x</script>…',
                matched_in: 'content',
              },
            ]
          : []),
        ...named,
      ].filter((h) => !from || sameIssuer((h as { issued_by?: unknown }).issued_by, from));
      return json({
        items,
        sealed_pending: state.sealed.length
          ? { count: state.sealed.length, token: 'sealed-handle' }
          : { count: 0 },
      });
    }
    if (path === '/api/v1/search/sealed') {
      const q = query.get('token') === 'sealed-handle' ? (state.lastQuery ?? '') : '';
      const items = state.sealed.filter((s) => {
        const snippet = typeof s.snippet === 'string' ? s.snippet : '';
        return snippet.toLowerCase().includes(q.toLowerCase());
      });
      return json({ items, searched: state.sealed.length });
    }
    return Promise.reject(new Error(`unmocked ${method} ${url}`));
  };
  vi.stubGlobal('fetch', fn);
  // A file sent on the page at /drop (5.22) goes by XMLHttpRequest, for its
  // progress: answered by the same fake, halfway first, then whole — held
  // in between while `hold` says so.
  class FakeXhr {
    status = 0;
    responseText = '';
    upload: {
      onprogress: ((e: ProgressEventInit) => void) | null;
      onload: (() => void) | null;
    } = { onprogress: null, onload: null };
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    onabort: (() => void) | null = null;
    private method = 'GET';
    private url = '';
    private headers: Record<string, string> = {};
    private answered = new Headers();
    private stopped = false;
    open(method: string, url: string) {
      this.method = method;
      this.url = url;
    }
    setRequestHeader(name: string, value: string) {
      this.headers[name.toLowerCase()] = value;
    }
    getResponseHeader(name: string) {
      return this.answered.get(name);
    }
    abort() {
      if (this.stopped) return;
      this.stopped = true;
      state.xhrStopped = (state.xhrStopped ?? 0) + 1;
      this.onabort?.();
    }
    send(form: FormData) {
      const path = this.url.split('?')[0] ?? this.url;
      const file = form.get('file') as File | null;
      const total = file?.size ?? 0;
      state.calls.push({
        method: this.method,
        url: this.url,
        body: Object.fromEntries(
          [...form.entries()].map(([k, v]) => [k, typeof v === 'string' ? v : v.name]),
        ),
        headers: this.headers,
      });
      void (async () => {
        await Promise.resolve();
        if (this.stopped) return;
        this.upload.onprogress?.({ lengthComputable: true, loaded: Math.floor(total / 2), total });
        await state.hold?.(this.method, path);
        if (this.stopped) return;
        if (state.dropConnectionLost) {
          this.onerror?.();
          return;
        }
        const answer = () =>
          respond(this.url, this.method, path, new URLSearchParams(), undefined, {
            method: this.method,
            body: form,
            headers: this.headers,
          });
        // A request that takes no more files says so at once, before the
        // body has gone (5.21: its room is reserved before a byte is read).
        const d = state.drop;
        if (d && d.files.length >= (d.maxFiles ?? 10)) {
          const refused = await answer();
          this.status = refused.status;
          this.responseText = await refused.text();
          this.answered = refused.headers;
          this.onload?.();
          return;
        }
        // The vault may keep the file before the browser has said that every
        // byte went: a Stop pressed then is too late (the 5.22 review).
        let res = state.dropCommitFirst ? await answer() : undefined;
        if (state.dropCommitFirst) await state.holdAnswer?.();
        if (this.stopped) return;
        this.upload.onprogress?.({ lengthComputable: true, loaded: total, total });
        this.upload.onload?.();
        if (state.dropLostAfterBytes) {
          this.onerror?.();
          return;
        }
        if (!state.dropCommitFirst) await state.holdAnswer?.();
        if (this.stopped) return;
        res ??= await answer();
        if (this.stopped) return;
        // Kept by the vault; the answer lost on its way back.
        if (state.dropAnswerLost) {
          this.onerror?.();
          return;
        }
        this.status = res.status;
        this.responseText = res.status === 204 ? '' : await res.text();
        this.answered = res.headers;
        this.onload?.();
      })();
    }
  }
  vi.stubGlobal('XMLHttpRequest', FakeXhr);
  return fn;
}

/**
 * Collections of documents, as the vault answers them (0.5.12): each reader is
 * given the collections their role and the collection's audience allow — a viewer
 * none but their own — and, in each, the documents they could see anyway,
 * counted so. Only a collection's maker changes it, while in its audience (A18);
 * its maker deletes it, or an owner once nobody may change it. A page's
 * cursor names the last document given. Several put in at once — up to
 * 200 — go in together or not at all.
 */
function answerCollections(
  state: FakeState,
  method: string,
  path: string,
  query: URLSearchParams,
  body: unknown,
  ifMatch: string | undefined,
): Promise<Response> {
  const json = (b: unknown, status = 200) => Promise.resolve(Response.json(b, { status }));
  const done = () => Promise.resolve(new Response(null, { status: 204 }));
  const refuse = (status: number, code: string, message: string, more: object = {}) =>
    json({ error: { code, message, retriable: false, request_id: 'r', ...more } }, status);
  const noCollection = () => refuse(404, 'not_found', 'That collection does not exist.');
  const noDocument = () => refuse(404, 'not_found', 'That document is not in the vault.');
  const role = storedRole() as Role;
  const reader = { role, memberId: 'me' };
  const all = state.collections ?? [];
  // And a viewer, the collections an owner gave them (5.33), as the vault's rule does.
  const seesCollection = (l: FakeCollection) =>
    canSeeCollection(reader, l) ||
    (role === 'viewer' &&
      l.audience === 'everyone' &&
      (state.myRestriction?.collections ?? []).some((c) => c.id === l.id));
  const seesDoc = (d: Record<string, unknown> | undefined): d is Record<string, unknown> =>
    d !== undefined &&
    !d.deleted_at &&
    canSee(reader, {
      visibility: String(d.visibility),
      owner_member_id: (d.owner_member_id as string | null | undefined) ?? null,
    });
  const docsOn = (l: FakeCollection) =>
    l.items.map((id) => state.documents.find((d) => d.id === id)).filter(seesDoc);
  const view = (l: FakeCollection) => ({
    id: l.id,
    name: l.name,
    description: l.description,
    audience: l.audience,
    owner_member_id: l.owner_member_id,
    mine: l.owner_member_id === 'me',
    item_count: docsOn(l).length,
    created_at: '2026-09-26T10:00:00Z',
    updated_at: '2026-09-26T10:00:00Z',
    etag: l.etag,
    shared_outside: l.shared_outside ?? null,
    my_powers: powersOf(l),
    managers: family ? managersOf(l) : null,
  });
  const family = role === 'owner' || role === 'adult' || role === 'teen';
  const roleOfMember = (id: string) =>
    (state.members.find((m) => m.id === id)?.role as Role | null | undefined) ?? null;
  /** Somebody who may manage `l` for `audience` (0.9.0): of the family, signed in, in it. */
  const mayManage = (id: string, audience: FakeCollection['audience']) => {
    const r = roleOfMember(id);
    const person = state.members.find((m) => m.id === id);
    return (
      person !== undefined &&
      (person.kind ?? 'family') === 'family' &&
      r !== null &&
      audience !== 'only_me' &&
      inCollectionAudience(r, audience)
    );
  };
  const managersOf = (l: FakeCollection) =>
    (l.managers ?? [])
      .map((m) => ({
        ...m,
        display_name:
          (state.members.find((x) => x.id === m.member_id)?.display_name as string | undefined) ??
          '',
        added_at: '2026-11-13T10:00:00Z',
      }))
      .sort((a, b) => a.display_name.localeCompare(b.display_name));
  /** What "me" may do with a collection now, as the vault's `my_powers` says (0.9.0). */
  const powersOf = (l: FakeCollection) => {
    const maker = l.owner_member_id === 'me';
    const inIt = inCollectionAudience(role, l.audience);
    const own = (l.managers ?? []).find((m) => m.member_id === 'me');
    const manager = !maker && own !== undefined && family && inIt && l.audience !== 'only_me';
    const makerNow = maker && inIt;
    return {
      maker,
      manager,
      edit: makerNow || manager,
      change_audience: makerNow || (manager && own.may_change_audience),
      delete: maker || (manager && own.may_delete) || (role === 'owner' && stranded(l)),
      choose_managers: makerNow || (manager && own.may_choose_managers),
      remove_managers:
        makerNow ||
        (manager && own.may_choose_managers) ||
        (!maker && role === 'owner' && makerStranded(l)),
    };
  };
  const detail = (l: FakeCollection, from = 0, limit = state.collectionPageSize ?? 50) => {
    const docs = docsOn(l);
    const more = from + limit < docs.length;
    const shown = docs.slice(from, from + limit);
    const last = shown[shown.length - 1];
    return {
      ...view(l),
      items: shown.map((d) => ({
        document: listed(d),
        added_at: '2026-09-26T10:00:00Z',
        hint:
          powersOf(l).maker || powersOf(l).manager
            ? collectionItemHint(l.audience, {
                visibility: String(d.visibility),
                owner_member_id: (d.owner_member_id as string | null | undefined) ?? null,
              })
            : null,
      })),
      // As the vault's: the last document given, and nothing about where
      // it stands among those the reader is not given.
      next_cursor: more && last ? btoa(JSON.stringify({ after: last.id })) : null,
      has_more: more,
    };
  };
  /**
   * Where the page after `cursor` starts: after the document it names, as
   * the reader is given the collection now. One they are not given now — taken
   * out, moved to the Trash — is a cursor that is not valid.
   */
  const startAfter = (l: FakeCollection, cursor: string): number | null => {
    let after: unknown;
    try {
      after = (JSON.parse(atob(cursor)) as { after?: unknown }).after;
    } catch {
      return null;
    }
    const at = docsOn(l).findIndex((d) => d.id === after);
    return at === -1 ? null : at + 1;
  };
  /** Its maker may no longer change it: no sign-in, or not one of its audience. */
  const makerStranded = (l: FakeCollection) => {
    const maker = state.members.find((m) => m.id === l.owner_member_id);
    const makerRole = maker?.role as Role | null | undefined;
    return !makerRole || !inCollectionAudience(makerRole, l.audience);
  };
  /**
   * An owner may delete somebody else's collection only when nobody may delete
   * it any more: its maker may not change it, and no manager may delete it.
   */
  const stranded = (l: FakeCollection) =>
    makerStranded(l) &&
    !(l.managers ?? []).some((m) => m.may_delete && mayManage(m.member_id, l.audience));
  const manage = () =>
    role === 'viewer'
      ? refuse(
          403,
          'forbidden',
          'Viewers can open and download documents, but not make collections of them.',
        )
      : null;
  /** Only its maker, in its audience, or a manager, changes a collection (A18, 0.9.0). */
  const refusedChange = (l: FakeCollection) =>
    manage() ??
    (powersOf(l).edit
      ? null
      : l.owner_member_id !== 'me'
        ? refuse(
            403,
            'forbidden',
            'Only the person who made this collection, or someone they chose to manage it, can change it.',
          )
        : !inCollectionAudience(role, l.audience)
          ? refuse(
              403,
              'forbidden',
              'This collection is for people you are no longer one of. You can still delete it, but not change it.',
            )
          : null);
  const tidy = (name: unknown) =>
    typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';

  const onDocument = /^\/api\/v1\/documents\/([^/]+)\/collections$/.exec(path);
  if (onDocument) {
    const id = onDocument[1] as string;
    if (!seesDoc(state.documents.find((d) => d.id === id))) return noDocument();
    return json({ items: all.filter((l) => seesCollection(l) && l.items.includes(id)).map(view) });
  }
  if (path === '/api/v1/collections' && method === 'GET') {
    const seen = all.filter(seesCollection).sort((a, b) => a.name.localeCompare(b.name));
    return json({ items: seen.map(view) });
  }
  if (path === '/api/v1/collections' && method === 'POST') {
    const b = body as {
      name?: unknown;
      audience?: FakeCollection['audience'];
      description?: string | null;
    };
    const refused = manage();
    if (refused) return refused;
    const name = tidy(b.name);
    if (!name) {
      return refuse(422, 'validation_failed', 'Give the collection a name.', { detail: 'name' });
    }
    if (!b.audience) {
      return refuse(422, 'validation_failed', 'Say who the collection is for.', {
        detail: 'audience',
      });
    }
    if (!inCollectionAudience(role, b.audience)) {
      return refuse(403, 'forbidden', 'Only an adult can make a collection for the adults.');
    }
    const made: FakeCollection = {
      id: `collection-${all.length + 1}`,
      name,
      description: b.description?.trim() || null,
      audience: b.audience,
      owner_member_id: 'me',
      etag: `"collection-${all.length + 1}.1"`,
      items: [],
    };
    // Never pushed: the array may be another test's.
    state.collections = [...all, made];
    return json(detail(made), 201);
  }
  // Sharing a collection outside (5.19), as the vault answers it: who may,
  // then the collection, then — for a link — confirming it's you, always.
  const sharing = /^\/api\/v1\/collections\/([^/]+)\/(share-preview|shares)$/.exec(path);
  if (sharing) {
    if (!['owner', 'adult'].includes(role)) {
      return refuse(403, 'forbidden', 'Only an adult can share a document outside the family.');
    }
    const l = all.find((x) => x.id === sharing[1]);
    if (!l || !seesCollection(l)) return noCollection();
    if (l.audience === 'only_me') {
      return refuse(
        422,
        'collection_only_me',
        'An Only me collection is yours alone, so it cannot be shared outside the family. Change who it is for first.',
      );
    }
    const drawable = !state.versionMime || state.versionMime === 'application/pdf';
    if (sharing[2] === 'share-preview' && method === 'GET') {
      return json({
        collection_id: l.id,
        collection_name: l.name,
        audience: l.audience,
        items: docsOn(l).map((d) => {
          const offer = collectionShareItem(l.audience, {
            visibility: String(d.visibility),
            has_file: Boolean(d.latest_version_id),
          });
          return {
            document_id: d.id,
            title: d.title ?? null,
            type_label: null,
            ticked: offer.ticked,
            lock: offer.lock,
            reason: offer.lock ? COLLECTION_SHARE_REASONS[offer.lock] : null,
            viewable: drawable,
            ...(state.sensitiveProtects ? { sensitive: d.sensitive_effective === true } : {}),
          };
        }),
      });
    }
    if (sharing[2] === 'shares' && method === 'POST') {
      if (state.stepUpNeeded) {
        return refuse(
          403,
          'step_up_required',
          'Please confirm it is you to share a collection outside the family.',
          { action: 'share_collection' },
        );
      }
      const b = body as {
        document_ids: string[];
        follow_collection?: boolean;
        recipient_label?: string;
        expires_at?: string;
        permission?: 'view' | 'download';
        max_opens?: number | null;
        with_pin?: boolean;
        with_password?: boolean;
        password?: string;
        code_email?: string;
        this_device_only?: boolean;
      };
      if (!b.document_ids.every((id) => docsOn(l).some((d) => d.id === id))) {
        return refuse(404, 'not_found', 'That document is not in this collection.');
      }
      // Sensitive ones ticked (0.9.0, H1a): asked first.
      if (state.sensitiveProtects) {
        (state.shareBodies ??= []).push({ ...(body as Record<string, unknown>) });
        const n = docsOn(l).filter(
          (d) => b.document_ids.includes(String(d.id)) && d.sensitive_effective === true,
        ).length;
        if (n > 0 && (body as { confirm_sensitive?: boolean }).confirm_sensitive !== true) {
          return refuse(409, 'sensitive_confirm', sensitiveCollectionShareConfirm(n));
        }
      }
      const end = new Date(b.expires_at ?? Date.now() + 7 * 864e5);
      const share = {
        id: `sh-${state.shares.length}`,
        document_id: null,
        document_title: null,
        collection_id: l.id,
        collection_name: l.name,
        follow_collection: Boolean(b.follow_collection),
        recipient_label: b.recipient_label ?? null,
        created_by_name: 'Mansoor Seikh',
        created_at: new Date().toISOString(),
        expires_at: end.toISOString(),
        has_pin: Boolean(b.with_pin),
        open_count: 0,
        last_opened_at: null,
        state: 'active',
        flow: 'v2',
        permission: b.permission ?? 'download',
        max_opens: b.max_opens ?? null,
        max_downloads: null,
        downloads_used: 0,
        pages: null,
        ...factorsOf(b),
        // 0.9.0: its maker's to have the vault email, with the operator's mail server.
        emailable: state.operatorMail === true,
        // 0.9.0-dev.69: and text, while the household's texts are set up.
        textable: state.sms?.view.ready === true,
        summary: `${b.recipient_label ? `Shared with ${b.recipient_label}` : 'Shared by link'}, not opened yet. Stops working on 30 September at 17:00.${b.follow_collection ? ' Keeps up with the collection.' : ''}`,
      };
      state.shares.push(share);
      const was = l.shared_outside ?? { with: [], following: false };
      state.collections = all.map((x) =>
        x.id === l.id
          ? {
              ...x,
              shared_outside: {
                with: b.recipient_label ? [...was.with, b.recipient_label] : was.with,
                following: was.following || Boolean(b.follow_collection),
              },
            }
          : x,
      );
      return json(
        {
          share,
          link_token: 'share-secret-0123456789abcdef',
          link_url: state.shareLinkUrl ?? null,
          ...(b.with_pin ? { pin: '4821' } : {}),
          ...(b.with_password ? { password: 'k7mq-p2xa-9htw' } : {}),
        },
        201,
      );
    }
  }
  // A collection from a checklist (0.9.0, C1), as the vault reads and
  // matches it (@fdv/shared's own rules), against what the reader may see.
  const checklistAt = /^\/api\/v1\/collections\/([^/]+)\/checklist(\/add)?$/.exec(path);
  if (checklistAt) {
    if (!['owner', 'adult', 'teen'].includes(role)) {
      return refuse(403, 'forbidden', 'A collection’s checklist is for the family who see it.');
    }
    const l = all.find((x) => x.id === checklistAt[1]);
    if (!l || !seesCollection(l)) return noCollection();
    const changing = method !== 'GET';
    // Its maker, or a manager (0.9.0).
    const mine = powersOf(l).edit;
    if (changing && !mine) {
      return refuse(
        403,
        'forbidden',
        'Only the person who made this collection, or someone they chose to manage it, can fill it from a checklist.',
      );
    }
    const ctx: ChecklistContext = {
      types: state.types.map((t) => ({
        key: String(t.key),
        label: String(t.label),
        short_label: (t.short_label as string | null | undefined) ?? null,
        hidden: Boolean(t.hidden),
      })),
      people: state.members
        .filter((m) => m.kind !== 'guest')
        .filter((m) => role !== 'teen' || m.id === 'me')
        .map((m) => ({ id: String(m.id), name: String(m.display_name) })),
      me: 'me',
      today: new Date().toISOString().slice(0, 10),
    };
    const answer = (items: ChecklistItem[], savedAt: string | null, leftOut = 0) => {
      const docs: ChecklistDoc[] = state.documents.filter(seesDoc).map((d) => ({
        id: String(d.id),
        title: (d.title as string | null) ?? null,
        type_key: (d.type_key as string | null) ?? null,
        owner_member_id: (d.owner_member_id as string | null) ?? null,
        visibility: (d.visibility as Visibility) ?? 'household',
        issued: (d.issued as ChecklistDoc['issued']) ?? null,
        expires: (d.expires as ChecklistDoc['expires']) ?? null,
        created_at: (d.created_at as string | undefined) ?? '2026-01-01T00:00:00Z',
        tax_year:
          d.visibility !== 'private' && (d.extra as Record<string, unknown> | undefined)?.tax_year
            ? String((d.extra as Record<string, unknown>).tax_year)
            : null,
        in_collection: l.items.includes(String(d.id)),
      }));
      const checked = items.map((i) =>
        checkItem(itemAgain(i, ctx), docs, {
          today: ctx.today,
          audience: l.audience,
          people: ctx.people,
          types: ctx.types,
        }),
      );
      const ticked = new Set(
        checked.flatMap((i) => i.matches.filter((m) => m.ticked).map((m) => m.document_id)),
      );
      return {
        saved_at: savedAt,
        items: checked,
        missing: checklistMissing(checked),
        to_add: ticked.size,
        left_out: leftOut,
        mine,
      };
    };
    const b = (body ?? {}) as { text?: string; items?: ChecklistItem[]; document_ids?: string[] };
    if (!checklistAt[2] && method === 'GET') {
      // Kept with no lines is none, as the vault answers since 0.9.0-dev.39;
      // `checklistEmptyKept` answers as a vault before it did.
      const kept = l.checklist;
      return json(
        kept && (kept.items.length || state.checklistEmptyKept)
          ? answer(kept.items, kept.saved_at)
          : answer([], null),
      );
    }
    if (!checklistAt[2] && method === 'POST') {
      if (state.checklistUnavailable) {
        return refuse(
          503,
          'checklist_unavailable',
          'The list could not be read just now. Try again in a moment.',
        );
      }
      if (typeof b.text === 'string') {
        const read = readChecklist(b.text, ctx);
        return json(answer(read.items, null, read.left_out));
      }
      return json(answer(b.items ?? [], null));
    }
    if (!checklistAt[2] && method === 'PUT') {
      const items = (b.items ?? []).map((i) => savedItem(itemAgain(i, ctx)));
      const kept = { items, saved_at: '2026-10-18T09:00:00Z' };
      state.collections = all.map((x) => (x.id === l.id ? { ...x, checklist: kept } : x));
      return json(answer(items, items.length || state.checklistEmptyKept ? kept.saved_at : null));
    }
    if (checklistAt[2] && method === 'POST') {
      // As the vault's route takes them: at most 200 at once.
      if ((b.document_ids ?? []).length > 200) {
        return refuse(422, 'validation_failed', 'Too big: expected array to have <=200 items');
      }
      const asked = [...new Set(b.document_ids ?? [])];
      state.checklistAdds = [...(state.checklistAdds ?? []), asked];
      const added: string[] = [];
      const skipped: Array<{ document_id: string; why: 'in_collection' | 'not_found' }> = [];
      for (const id of asked) {
        if (!seesDoc(state.documents.find((d) => d.id === id))) {
          skipped.push({ document_id: id, why: 'not_found' });
        } else if (l.items.includes(id)) skipped.push({ document_id: id, why: 'in_collection' });
        else added.push(id);
      }
      const next = { ...l, items: [...l.items, ...added] };
      state.collections = all.map((x) => (x.id === l.id ? next : x));
      return json({ added, skipped, warnings: [], collection: detail(next) });
    }
  }
  // Who manages a collection (0.9.0), as the vault answers it: the family
  // who see it read them; its maker, or a manager who may choose, changes
  // them, giving only what they may do themselves. Each call is kept.
  const managersAt = /^\/api\/v1\/collections\/([^/]+)\/managers(?:\/([^/]+))?$/.exec(path);
  if (managersAt) {
    if (!family) {
      return refuse(403, 'forbidden', 'A collection’s managers are for the family who see it.');
    }
    const l = all.find((x) => x.id === managersAt[1]);
    if (!l || !seesCollection(l)) return noCollection();
    state.managerCalls = [...(state.managerCalls ?? []), { method, path, body }];
    const answer = (c: FakeCollection) => {
      const powers = powersOf(c);
      const managing = new Set((c.managers ?? []).map((m) => m.member_id));
      return {
        items: managersOf(c),
        eligible: powers.choose_managers
          ? state.members
              .filter(
                (m) =>
                  m.id !== c.owner_member_id &&
                  !managing.has(String(m.id)) &&
                  mayManage(String(m.id), c.audience),
              )
              .map((m) => ({ member_id: String(m.id), display_name: String(m.display_name) }))
              .sort((a, b) => a.display_name.localeCompare(b.display_name))
          : [],
        my_powers: powers,
      };
    };
    if (method === 'GET') return json(answer(l));
    const powers = powersOf(l);
    // Taking one away is also an owner's while its maker may not change it.
    const removing = method === 'DELETE' && managersAt[2] !== undefined;
    if (!powers.choose_managers && !(removing && powers.remove_managers)) {
      return refuse(
        403,
        'forbidden',
        'Only the person who made this collection, or a manager they let, can choose who manages it.',
      );
    }
    const keys = ['may_change_audience', 'may_delete', 'may_choose_managers'] as const;
    const mayGive = {
      may_change_audience: powers.change_audience,
      may_delete: powers.delete,
      may_choose_managers: powers.choose_managers,
    };
    const b = (body ?? {}) as Record<string, unknown>;
    const save = (managers: NonNullable<FakeCollection['managers']>) => {
      const next = { ...l, managers };
      state.collections = all.map((x) => (x.id === l.id ? next : x));
      return next;
    };
    if (method === 'POST' && !managersAt[2]) {
      const id = typeof b.member_id === 'string' ? b.member_id : '';
      if (!mayManage(id, l.audience) || id === l.owner_member_id) {
        return refuse(
          422,
          'validation_failed',
          'That person can’t manage this collection: only someone in the family with a sign-in who can already see it can.',
        );
      }
      const asked = Object.fromEntries(keys.map((k) => [k, b[k] === true])) as Record<
        (typeof keys)[number],
        boolean
      >;
      if (!powers.maker && keys.some((k) => asked[k] && !mayGive[k])) {
        return refuse(403, 'forbidden', 'You can only let a manager do what you can do yourself.');
      }
      return json(answer(save([...(l.managers ?? []), { member_id: id, ...asked }])), 201);
    }
    const id = decodeURIComponent(managersAt[2] ?? '');
    const was = (l.managers ?? []).find((m) => m.member_id === id);
    if (!was) return refuse(404, 'not_found', 'That person doesn’t manage this collection.');
    if (method === 'PATCH') {
      const now = { ...was };
      for (const k of keys) if (typeof b[k] === 'boolean') now[k] = b[k];
      if (!powers.maker && keys.some((k) => now[k] && !was[k] && !mayGive[k])) {
        return refuse(403, 'forbidden', 'You can only let a manager do what you can do yourself.');
      }
      return json(answer(save((l.managers ?? []).map((m) => (m.member_id === id ? now : m)))));
    }
    if (method === 'DELETE') {
      save((l.managers ?? []).filter((m) => m.member_id !== id));
      return done();
    }
  }
  const at = /^\/api\/v1\/collections\/([^/]+)(\/items(?:\/([^/]+))?)?$/.exec(path);
  if (at?.[2] && !at[3] && method === 'POST') {
    // As the vault's route takes them, before it looks for the collection: one
    // at least, and at most 200.
    const refused = manage();
    if (refused) return refused;
    const ids = (body as { document_ids?: unknown } | undefined)?.document_ids;
    if (!Array.isArray(ids) || ids.length < 1) {
      return refuse(422, 'validation_failed', 'Too small: expected array to have >=1 items');
    }
    if (ids.length > 200) {
      return refuse(422, 'validation_failed', 'Too big: expected array to have <=200 items');
    }
  }
  const collection = at ? all.find((l) => l.id === at[1]) : undefined;
  if (!at || !collection || !seesCollection(collection)) return noCollection();
  const replace = (next: FakeCollection) => {
    state.collections = (state.collections ?? []).map((l) => (l.id === collection.id ? next : l));
    return next;
  };
  if (!at[2]) {
    if (method === 'GET') {
      const cursor = query.get('cursor');
      const from = cursor === null ? 0 : startAfter(collection, cursor);
      if (from === null) {
        return refuse(422, 'validation_failed', 'That page cursor is not valid.');
      }
      const limit = query.get('limit');
      return json(detail(collection, from, limit ? Number(limit) : undefined));
    }
    if (method === 'PATCH') {
      const refused = refusedChange(collection);
      if (refused) return refused;
      const wanted = (body as { audience?: string }).audience;
      if (wanted !== undefined && wanted !== collection.audience) {
        if (!powersOf(collection).change_audience) {
          return refuse(
            403,
            'forbidden',
            'You manage this collection, but only the person who made it, or a manager they let, can change who it’s for.',
          );
        }
        // Never leaving its maker outside their own collection.
        const maker = state.members.find((m) => m.id === collection.owner_member_id);
        const makerRole = maker?.role as Role | null | undefined;
        if (
          collection.owner_member_id !== 'me' &&
          (!makerRole || !inCollectionAudience(makerRole, wanted))
        ) {
          return refuse(
            422,
            'validation_failed',
            `That would leave ${(maker?.display_name as string | undefined) ?? 'the person who made it'} unable to see their own collection.`,
          );
        }
      }
      if (ifMatch && ifMatch !== collection.etag) {
        return refuse(
          409,
          'conflict',
          'Someone else changed this collection. Reload and try again.',
          {
            detail: JSON.stringify(view(collection)),
          },
        );
      }
      const b = body as {
        name?: unknown;
        audience?: FakeCollection['audience'];
        description?: string | null;
      };
      const name = b.name === undefined ? collection.name : tidy(b.name);
      if (!name)
        return refuse(422, 'validation_failed', 'Give the collection a name.', { detail: 'name' });
      const changed = replace({
        ...collection,
        name,
        audience: b.audience ?? collection.audience,
        description:
          b.description === undefined ? collection.description : b.description?.trim() || null,
        etag: `"${collection.id}.${state.calls.length}"`,
      });
      return json(detail(changed));
    }
    if (method === 'DELETE') {
      // Its maker, whatever their role now; a manager its maker let (0.9.0);
      // an owner, only when stranded.
      if (collection.owner_member_id !== 'me') {
        const refused = manage();
        if (refused) return refused;
        if (!powersOf(collection).delete) {
          return refuse(
            403,
            'forbidden',
            'Only the person who made this collection, or someone they chose to manage it, can change it.',
          );
        }
      }
      state.collections = (state.collections ?? []).filter((l) => l.id !== collection.id);
      return done();
    }
  }
  const refused = refusedChange(collection);
  if (refused) return refused;
  if (!at[3] && method === 'POST') {
    const ids = (body as { document_ids: string[] }).document_ids;
    // All of them, or none.
    if (!ids.every((id) => seesDoc(state.documents.find((d) => d.id === id)))) return noDocument();
    // A sensitive one its link that keeps up would send asks first (0.9.0, H1a).
    if (state.sensitiveProtects) {
      (state.collectionAdds ??= []).push({ ...(body as Record<string, unknown>) });
      if (
        ids.some((id) => state.followingSensitive?.includes(id)) &&
        (body as { confirm_sensitive?: boolean }).confirm_sensitive !== true
      ) {
        return refuse(409, 'sensitive_confirm', SENSITIVE_FOLLOW_CONFIRM);
      }
    }
    const changed = replace({
      ...collection,
      items: [
        ...collection.items,
        ...ids.filter((id, i) => !collection.items.includes(id) && ids.indexOf(id) === i),
      ],
    });
    // Who else will now see them (5.33): a viewer the collection is given to.
    return json({
      ...detail(changed),
      ...(state.collectionWarnings?.length ? { warnings: state.collectionWarnings } : {}),
    });
  }
  if (at[3] && method === 'DELETE') {
    const id = decodeURIComponent(at[3]);
    if (!collection.items.includes(id)) {
      return refuse(404, 'not_found', 'That document is not in this collection.');
    }
    replace({ ...collection, items: collection.items.filter((d) => d !== id) });
    return done();
  }
  return Promise.reject(new Error(`unmocked ${method} ${path}`));
}

/**
 * GET /documents sorted by a column (R2), as the vault answers it: the
 * filters, the sort with blanks last and then the id, a page of `limit`
 * after an offset cursor, `total`, each document's collections; where the
 * original is kept never for a viewer — refused as a sort or a filter, and
 * answered null.
 */
/** A shown folder of the reader's cabinet as a place (C3): its names and id; undefined for none. */
function placeIn(
  state: FakeState,
  folderId: string,
): { path: [string, string, string]; folder_id: string } | undefined {
  for (const c of state.cabinet?.layout?.cabinets ?? []) {
    for (const d of c.drawers) {
      for (const f of d.folders) {
        if (f.id === folderId && !c.hidden && !d.hidden && !f.hidden) {
          return { path: [c.name, d.name, f.name], folder_id: f.id };
        }
      }
    }
  }
  return undefined;
}

function documentTable(
  state: FakeState,
  query: URLSearchParams,
  role: Role,
): { refused: string } | { page: Record<string, unknown> } {
  const sort = query.get('sort') as DocumentSort;
  const location = query.get('location');
  if ((sort === 'location' || location !== null) && !seesLocation(role)) {
    return { refused: LOCATION_SORT_REFUSAL };
  }
  const sign = query.get('direction') === 'desc' ? -1 : 1;
  const low = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().toLowerCase() : null);
  const inTrash = query.get('deleted') === 'true';
  // The collections the reader sees, as GET /collections gives them: a
  // viewer, those an owner gave them (5.33).
  const shown = (state.collections ?? [])
    .filter(
      (c) =>
        canSeeCollection({ role, memberId: 'me' }, c) ||
        (role === 'viewer' &&
          c.audience === 'everyone' &&
          (state.myRestriction?.collections ?? []).some((g) => g.id === c.id)),
    )
    .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
  const collectionsOf = (d: Record<string, unknown>) =>
    d.deleted_at
      ? []
      : shown
          .filter((c) => c.items.includes(String(d.id)))
          .map((c) => ({ id: c.id, name: c.name }));
  const want = (k: string) => query.get(k);
  // Each value given (0.9.0-dev.92), each split at its commas (V1): any of them.
  const several = (k: string) =>
    query
      .getAll(k)
      .flatMap((v) => v.split(','))
      .filter((v) => v !== '');
  const rows = state.documents
    .filter((d) => Boolean(d.deleted_at) === inTrash)
    // What any list gives the reader, as the vault's one rule does
    // (`seenDocument`): never another's Only me, nor Adults only to a teen.
    .filter((d) =>
      canSee(
        { role, memberId: 'me' },
        {
          visibility: (d.visibility as string | undefined) ?? 'household',
          owner_member_id: (d.owner_member_id as string | null | undefined) ?? null,
        },
      ),
    )
    .filter((d) => {
      const asked = several('member_id');
      // Several, any of them (V1; a merged cabinet folder, C1).
      return (
        asked.length === 0 ||
        asked.some((person) =>
          // Not sure yet, and the household's (0.9.0).
          person === 'none'
            ? !d.owner_member_id && d.household_owned !== true
            : person === 'household'
              ? d.household_owned === true
              : d.owner_member_id === person,
        )
      );
    })
    .filter(
      (d) => several('type_key').length === 0 || several('type_key').includes(String(d.type_key)),
    )
    // Who issued it, by key, as the household names it (0.9.0-dev.91).
    .filter((d) => {
      const asked = several('issuer');
      if (asked.length === 0) return true;
      const mine = issuerOf(state, d.issued_by);
      const aliases = aliasMap(state.issuerAliases ?? []);
      return asked.some((k) => (k === NO_ISSUER ? mine === null : mine === issuerRoot(k, aliases)));
    })
    // A topic, or several (0.9.0, C1): its own, else its kind's.
    .filter((d) => {
      const asked = several('category');
      if (asked.length === 0) return true;
      const topic =
        (d.category as string | null | undefined) ??
        (state.types.find((t) => t.key === d.type_key) as { category?: string } | undefined)
          ?.category ??
        '';
      return asked.includes(topic);
    })
    // The date a paper is about: issued, else added (0.9.0, C1).
    .filter((d) => {
      const from = want('dated_from');
      const to = want('dated_to');
      if (!from && !to) return true;
      const day =
        (d.issued as { date?: string } | null | undefined)?.date ??
        String((d.created_at as string | undefined) ?? '').slice(0, 10);
      return (!from || day >= from) && (!to || day <= to);
    })
    .filter(
      (d) =>
        several('status').length === 0 ||
        several('status').includes((d.status as { value: string }).value),
    )
    .filter(
      (d) =>
        several('visibility').length === 0 || several('visibility').includes(String(d.visibility)),
    )
    // Sensitive, all said (0.9.0, AIR2): yes, no, or both.
    .filter((d) => {
      const asked = new Set(several('sensitive'));
      if (asked.size !== 1) return true;
      const kind = state.types.find((t) => t.key === d.type_key) as
        { sensitive_default?: boolean } | undefined;
      const is =
        typeof d.sensitive_effective === 'boolean'
          ? d.sensitive_effective
          : sensitiveOf({ sensitive: d.sensitive as boolean | null | undefined }, kind);
      return is === asked.has('yes');
    })
    // A tag whatever its case, and a detail tag's label (0.9.0, T1).
    .filter(
      (d) =>
        !want('tag') ||
        // Several, any of them (11 Nov 2026; a cabinet folder's, C1).
        ((d.tags as string[] | undefined) ?? []).some((t) =>
          query.getAll('tag').some((asked) => tagKey(t) === tagKey(asked)),
        ),
    )
    // Several labels (0.9.0-dev.92), each given once: any of them.
    .filter(
      (d) =>
        !want('tag_label') ||
        ((d.tags as string[] | undefined) ?? []).some((t) =>
          query
            .getAll('tag_label')
            .some((asked) => tagDetail(t)?.label.toLowerCase() === asked.toLowerCase()),
        ),
    )
    .filter((d) => location === null || low(d.physical_location) === low(location))
    .filter((d) => {
      const asked = several('collection_id');
      if (asked.length === 0) return true;
      const ids = collectionsOf(d).map((x) => x.id);
      return asked.some((c) => (c === 'none' ? ids.length === 0 : ids.includes(c)));
    })
    .map((d) => {
      const date = (v: unknown) => (v as { date?: string } | null)?.date ?? null;
      const typeLabel = state.types.find((t) => t.key === d.type_key)?.label;
      const person = state.members.find((m) => m.id === d.owner_member_id)?.display_name;
      const status = (d.status as { value: string }).value;
      const key: Array<string | number | null> =
        sort === 'title'
          ? [low(d.title)]
          : sort === 'kind'
            ? [low(typeLabel)]
            : // By its name (0.9.0-dev.106): its own, else its kind's.
              sort === 'category'
              ? [low(categoryLabelOf(d, state))]
              : sort === 'person'
                ? [low(person)]
                : sort === 'issued'
                  ? [date(d.issued)]
                  : sort === 'expires'
                    ? [date(d.expires)]
                    : sort === 'status'
                      ? [statusRank(status), date(d.expires)]
                      : sort === 'visibility'
                        ? [{ household: 0, adults: 1, private: 2 }[String(d.visibility)] ?? 3]
                        : sort === 'collections'
                          ? [low(collectionsOf(d)[0]?.name)]
                          : sort === 'dated'
                            ? // Issued, else added (C1).
                              [
                                date(d.issued) ??
                                  ((d.created_at as string | undefined) ?? '').slice(0, 10),
                              ]
                            : [low(d.physical_location)];
      return { d, key };
    });
  rows.sort((a, b) => {
    for (let i = 0; i < a.key.length; i++) {
      const [x, y] = [a.key[i] ?? null, b.key[i] ?? null];
      if (x === y) continue;
      if (x === null) return 1;
      if (y === null) return -1;
      return (x < y ? -1 : 1) * sign;
    }
    return String(a.d.id) < String(b.d.id) ? -sign : sign;
  });
  const limit = Number(query.get('limit') ?? 50);
  const start = Number(query.get('cursor') ?? 0);
  const page = rows.slice(start, start + limit);
  const more = start + limit < rows.length;
  return {
    page: {
      items: page.map(({ d }) => ({
        ...listed(d),
        // Where it is kept is the household's (5.41).
        physical_location: seesLocation(role) ? (d.physical_location ?? null) : null,
        collections: collectionsOf(d),
      })),
      next_cursor: more ? String(start + limit) : null,
      has_more: more,
      total: rows.length,
    },
  };
}

/**
 * A document as a list gives it: an Only me document's notes and details
 * are sealed, opened only in its owner's own request for it (0.5.8).
 */
function listed(d: Record<string, unknown>): Record<string, unknown> {
  if (d.visibility !== 'private') return { ...d, ...noteNamed(d) };
  return { ...d, notes: null, has_notes: d.notes != null, extra: {} };
}

/**
 * A note with no title, named by its first words where they are given
 * (the N1 re-check), as the vault names it: never an Only me one's here.
 */
function noteNamed(d: Record<string, unknown>): { note_name?: string } {
  if (d.type_key !== NOTE_KIND || (typeof d.title === 'string' && d.title.trim())) return {};
  if (d.visibility === 'private') return {};
  const name = noteFirstWords(typeof d.notes === 'string' ? d.notes : null);
  return name ? { note_name: name } : {};
}

/** A document's category by its name, its own else its kind's: none for none. */
function categoryLabelOf(
  d: Record<string, unknown>,
  state: { types: Array<Record<string, unknown>> },
) {
  const c =
    (d.category as string | null | undefined) ??
    (state.types.find((t) => t.key === d.type_key) as { category?: string } | undefined)?.category;
  return c ? (CATEGORY_LABELS[c] ?? c) : null;
}

/**
 * A kind of document with a change made to it, as the vault makes it
 * (0.5.10): each fixed field key by key (Expires shown is whether it
 * expires), its own fields from the library by key. Then the date it
 * reminds from and how long before, by the vault's own rules (nextReminder,
 * 0.5.15): answered as the vault answers them, `reminder_leads` Expires's
 * alone, and the reminding field always required — or the refusal.
 */
function changedKind(
  kind: Record<string, unknown>,
  change: Record<string, unknown>,
  library: Array<Record<string, unknown>>,
  made: boolean,
): { kind: Record<string, unknown> } | { problem: ReminderProblem } {
  const next: Record<string, unknown> = { ...kind };
  for (const k of [
    'label',
    'category',
    'default_visibility',
    'usually_essential',
    'hidden',
    // Whom a new one belongs to (0.9.0).
    'belongs_to',
    // Sensitive by default (0.9.0, AIR2).
    'sensitive_default',
  ]) {
    if (change[k] !== undefined) next[k] = change[k];
  }
  type Rule = { shown?: boolean; required?: boolean; label?: string | null };
  const core: Record<string, Rule> = { ...((kind.core ?? {}) as Record<string, Rule>) };
  for (const [f, rule] of Object.entries((change.core ?? {}) as Record<string, Rule>)) {
    core[f] = { shown: true, required: false, label: null, ...core[f], ...rule };
  }
  next.core = core;
  if (core.expires?.shown !== undefined) {
    // One that expires requires its expiry (the 5.11 review).
    core.expires = { ...core.expires, required: core.expires.shown };
    next.expiry_driver = core.expires.shown ? (kind.expiry_driver ?? 'expires_on') : null;
  }
  if (core.issued_by?.label !== undefined) next.issued_by_label = core.issued_by.label;
  if (Array.isArray(change.fields)) {
    const had = (kind.fields ?? []) as Array<Record<string, unknown>>;
    next.fields = (change.fields as Array<{ key: string; required?: boolean; label?: string }>).map(
      (f) => {
        const was = had.find((x) => x.key === f.key);
        const lib = library.find((a) => a.key === f.key);
        return {
          key: f.key,
          // Its name as sent, else the kind's, else the library's (fieldsFor).
          label: f.label?.trim() || was?.label || lib?.label || f.key,
          kind: was?.kind ?? lib?.kind ?? 'text',
          required: f.required ?? false,
        };
      },
    );
  }
  // What it reminds from, worked out on the kind as it will be.
  const view = kind as unknown as DocumentTypeView;
  const fields = (next.fields ?? []) as Array<{ key: string; kind: string; required?: boolean }>;
  const out = nextReminder(
    {
      remind_from: change.remind_from as string | null | undefined,
      remind_leads: change.remind_leads as number[] | undefined,
      reminder_leads: change.reminder_leads as number[] | undefined,
      fields: change.fields as Array<{ key: string; required?: boolean }> | undefined,
    },
    made ? null : { reminding: reminderOf(view), expires: view.expiry_driver !== null },
    {
      expires: next.expiry_driver !== null,
      dates: fields.filter((f) => f.kind === 'date').map((f) => f.key),
      key: view.builtin ? view.key : undefined,
    },
  );
  if ('problem' in out) return out;
  next.remind_from = out.from;
  next.remind_leads = out.leads;
  next.reminder_leads = out.from !== null && out.from !== 'expires' ? [] : out.leads;
  if (
    out.from !== null &&
    out.from !== 'expires' &&
    !remindingDateOptional(view.builtin ? view : null, out.from)
  ) {
    next.fields = fields.map((f) => (f.key === out.from ? { ...f, required: true } : f));
  }
  return { kind: next };
}

/**
 * One issuer however it was written, as the server compares them: as
 * written, or by its key as the household names it (0.9.0-dev.91).
 */
function sameIssuer(value: unknown, wanted: string, state?: FakeState): boolean {
  if (typeof value !== 'string') return false;
  if (value.trim().toLowerCase() === wanted.trim().toLowerCase()) return true;
  const want = storedIssuerKey(wanted);
  return state !== undefined && want !== null && issuerOf(state, value) === issuerOf(state, want);
}

/** Who issued a paper, by its key, as the household names it (0.9.0-dev.91); null for none. */
function issuerOf(state: FakeState, issuedBy: unknown): string | null {
  const key = typeof issuedBy === 'string' ? storedIssuerKey(issuedBy) : null;
  return key === null ? null : issuerRoot(key, aliasMap(state.issuerAliases ?? []));
}

/** The household's issuers in groups, as GET /issuers/groups gives them to the reader. */
function issuerGroupsOfState(state: FakeState): IssuerGroups {
  const byKey = new Map<string, Map<string, number>>();
  for (const d of state.documents) {
    if (d.deleted_at || typeof d.issued_by !== 'string') continue;
    const key = storedIssuerKey(d.issued_by);
    if (key === null) continue;
    const spellings = byKey.get(key) ?? new Map<string, number>();
    spellings.set(d.issued_by, (spellings.get(d.issued_by) ?? 0) + 1);
    byKey.set(key, spellings);
  }
  const names = [...byKey].map(([key, spellings]) => {
    const [name] = [...spellings].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0] ?? [key];
    return { key, name, count: [...spellings.values()].reduce((n, x) => n + x, 0) };
  });
  const items = issuerGroupsOf(names, aliasMap(state.issuerAliases ?? []));
  const role = storedRole();
  const may = role === 'owner' || role === 'adult';
  return {
    items,
    same_as: may
      ? sameAsSuggestions(items, state.issuerApart ?? [], aliasMap(state.issuerAliases ?? []))
      : [],
    may_change: may,
  };
}

/** Whatever role `signedIn()` last stored, defaulting to owner. */
function storedRole(): string {
  try {
    const raw = localStorage.getItem('fdv.session');
    return raw ? ((JSON.parse(raw) as { role?: string }).role ?? 'owner') : 'owner';
  } catch {
    return 'owner';
  }
}

/**
 * Signed in, as a browser is since 0.9.0: who it is in localStorage, the
 * refresh token in the vault's cookie (the fake's `refreshToken`), none here.
 */
export function signedIn(role: 'owner' | 'adult' | 'teen' | 'viewer' = 'owner') {
  localStorage.setItem(
    'fdv.session',
    JSON.stringify({
      refresh_token: '',
      household_id: 'hh',
      member_id: 'me',
      role,
    }),
  );
}
