import type {
  OriginalPlaceBulkInput,
  OriginalPlaceBulkResult,
  AccessGrant,
  AccessPreview,
  ActivityExportAsk,
  ActivityLine,
  BatchAccepted,
  BatchAcceptInput,
  BatchAcceptReadyInput,
  BatchAcceptReadyResult,
  BatchDetail,
  BatchInput,
  BatchItemView,
  BatchLearning,
  BatchUndoResult,
  BatchView,
  BatchWaitingCounts,
  Capabilities,
  CaptureResult,
  ConnectedAppChange,
  ConnectedAppGrantsInput,
  ConnectedAppInput,
  ConnectedAppKeyInput,
  ConnectedAppKeyMade,
  AppLinkSession,
  ConnectedAppList,
  ConnectedAppView,
  DeviceMe,
  DevicePairInput,
  DevicePaired,
  DevicePairingCode,
  DeviceUploaded,
  PairedDevice,
  UploadStatus,
  IssuerCount,
  TagChangeResult,
  TagSort,
  TagView,
  DetailSuggestions,
  RenewalInput,
  RenewalResult,
  RevealedShare,
  RevealedUploadRequest,
  ChangedShare,
  ChangedUploadRequest,
  ShareChangeInput,
  UploadRequestChangeInput,
  ShareEmailed,
  ShareEmailInput,
  LinkTexted,
  LinkTextInput,
  IssuerSuggestions,
  ChecklistAdded,
  ChecklistInput,
  ChecklistItem,
  CollectionAudience,
  CollectionChecklist,
  CollectionDetail,
  CollectionInput,
  CollectionManagerInput,
  CollectionManagers,
  CollectionSharePreview,
  CollectionShareInput,
  CollectionView,
  Counts,
  CreatedInvitation,
  CreatedShare,
  CreatedUploadRequest,
  DeviceRow,
  DropCodeSent,
  DropFinished,
  DropPreview,
  DropSession,
  DocumentAttributeInput,
  DocumentAttributeView,
  DocumentInput,
  DocumentListParams,
  DocumentPage,
  DocumentTypeImpact,
  DocumentTypeInput,
  DocumentTypeView,
  DocumentView,
  ExportRow,
  GuestRenewal,
  FamilyTimeZone,
  EndedSharing,
  EndedSharingDays,
  AutoLock,
  AutoLockMinutes,
  PasswordRules,
  PasswordRulesView,
  IncomingAccepted,
  IncomingAcceptInput,
  IncomingFileView,
  IdentityAudience,
  IdentityAudienceView,
  IdentityPart,
  IdentityReveal,
  IdentityView,
  IdentityWrite,
  Invitation,
  InvitationPreview,
  Me,
  Member,
  MemberAccess,
  MemberAccount,
  MemberEdit,
  MemberKind,
  MemberLock,
  MemberSuspension,
  MfaChallenge,
  OfflineGrant,
  OwnerResetInput,
  OwnerResetResult,
  OfflineOpen,
  OfflineOpensResult,
  OfflineSet,
  OnlyMeSharing,
  NewVault,
  OwnerChange,
  PausedSignIn,
  PasskeyView,
  PersonReminderView,
  Preferences,
  Profile,
  Provider,
  PushKey,
  ReminderView,
  ResetPreview,
  Role,
  RoleChangeResult,
  SearchHit,
  SearchResult,
  SessionRow,
  Share,
  ShareOpens,
  DocumentLinkOpens,
  StopSharing,
  ShareCodeSent,
  SharedDocument,
  SharedNote,
  SharedSession,
  NotesList,
  RecentlyOpened,
  RecoveryCodesMade,
  RecoveryCodesState,
  SecurityQuestionsInput,
  SecurityQuestionsRule,
  SecurityQuestionsState,
  ShareInput,
  ShareLinkPreview,
  SharePreview,
  SignedOutEverywhere,
  SmtpInput,
  SmtpProvider,
  SmtpView,
  StepUpState,
  SuggestionView,
  TestOutcome,
  Tokens,
  UploadRequestInput,
  UploadRequestView,
  VaultRow,
  VersionView,
  Visibility,
  VisibilityChange,
  ZipCheck,
  ZipSelectionInput,
  ZipTicket,
  MailInCode,
  MailInEmailed,
  MailInInput,
  MailInMine,
  MailInView,
  ReadingCheckDetail,
  ReadingCheckInput,
  ReadingCheckView,
  ReadingChecksList,
  ReadingSettings,
  LocalAiNotice,
  LocalAiSettingsView,
  AiReaderInput,
  AiReaderSendSensitiveInput,
  AiReaderView,
  MailInMailboxInput,
  MemberPhoneView,
  SettingsCheckView,
  SmsSettingsInput,
  SmsSettingsView,
  OffsiteInput,
  OffsiteTestResult,
  OffsiteView,
  SecurityHealthView,
  SmsStatusView,
  SmsTestResult,
  TextCodeSent,
  TextCodeSettings,
  TextCodeSettingsInput,
  WatchFolderInput,
  WatchFolderView,
  WatchNoticeView,
  MyWordingInput,
  MyWordingView,
  NeutralWordingInput,
  NeutralWordingView,
  AlsoIn,
  CabinetCounts,
  CabinetFromFolders,
  CabinetPreview,
  CabinetPreviewAsk,
  IssuerChange,
  IssuerGroups,
  CabinetPinned,
  CabinetSave,
  CabinetView,
  FolderContents,
  CaregiverGrantView,
  CaregiverLook,
  EmergencyAudienceInput,
  EmergencyFields,
  EmergencyLinkInput,
  EmergencyLinks,
  EmergencyView,
  GrownUpAnswerChoice,
  GrownUpAnswerResult,
  GrownUpQuestionView,
  MyCaregivers,
  PersonCaregivers,
} from '@fdv/shared';
import { activityExportQuery, REFRESH_COOKIE_HEADER, REFRESH_COOKIE_MODE } from '@fdv/shared';
import type { Http, ResponseLike, UploadBody } from './http.js';
import {
  batchItemUpload,
  captureUpload,
  deviceUploadBody,
  photoUpload,
  type CaptureBody,
  type CaptureFile,
  type DeviceFile,
  type PhotoBody,
} from './multipart.js';

/**
 * Every endpoint, as one method each. Every authenticated call takes the
 * access token first, so the client holds no state of its own and composes
 * with whatever session layer a platform has.
 */

export type Params = Record<
  string,
  string | number | boolean | readonly string[] | undefined | null
>;

/**
 * What asking to remove a document for good came to (5.24): removed, or —
 * somebody else's — asked about, with the document as it now is.
 */
export type PurgeResult = { removed: true } | { removed: false; document: DocumentView };

/** WebAuthn option JSON, passed through untouched to the platform's authenticator. */
export type PasskeyOptions = Record<string, unknown>;

export function qs(params: Params): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(params)) {
    // A list is the field once for each (several tags, 11 Nov 2026): a tag may hold a comma.
    for (const one of Array.isArray(v) ? (v as readonly string[]) : [v]) {
      if (one !== undefined && one !== null && one !== '') {
        parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(one))}`);
      }
    }
  }
  return parts.length ? `?${parts.join('&')}` : '';
}

const enc = encodeURIComponent;

export function createApi(http: Http) {
  const request = http.request.bind(http);
  const raw = http.raw.bind(http);

  return {
    http,

    // ------------------------------------------------------------ addresses
    /** Where a version's file is, for a platform that downloads it itself. */
    contentUrl: (versionId: string) => http.url(`/api/v1/versions/${versionId}/content`),
    thumbnailUrl: (versionId: string) => http.url(`/api/v1/versions/${versionId}/thumbnail`),
    /** Where a person's photo is (0.5.19): fetched with the token, like a thumbnail. */
    memberPhotoUrl: (memberId: string, photoId: string) =>
      http.url(`/api/v1/members/${enc(memberId)}/photo/${enc(photoId)}`),
    sharedContentUrl: (linkToken: string, pin?: string) =>
      http.url(`/api/v1/shared/${enc(linkToken)}/content${pin ? `?pin=${enc(pin)}` : ''}`),
    authHeaders: (token: string) => ({ authorization: `Bearer ${token}` }),

    // ------------------------------------------------------ signing in and out
    capabilities: () => request<Capabilities>('/api/v1/capabilities'),
    setup: (body: {
      /**
       * The setup code (0.9.0): FDV_SETUP_TOKEN in the server's .env, or the
       * one the API wrote to its log. Without it, or wrong, `403
       * setup_token_invalid`; an older vault ignores it.
       */
      setup_token?: string;
      household_name: string;
      display_name: string;
      email: string;
      password: string;
    }) => request<Tokens>('/api/v1/setup', { method: 'POST', body }),
    /**
     * `deviceProof` (0.9.0): the `Tokens.device_proof` this device was given
     * at its last sign-in (`SessionCore.deviceProof()` keeps it, where the
     * store can). Sent, failed tries from anywhere else never make this
     * device wait (`429 sign_in_throttled`). Left out, as before.
     */
    signIn: (email: string, password: string, deviceProof?: string | null) =>
      request<Tokens | MfaChallenge>('/api/v1/auth/password', {
        method: 'POST',
        body: deviceProof ? { email, password, device_proof: deviceProof } : { email, password },
      }),
    /**
     * The second step. `method` (0.9.0, `features.sms_codes`) says which code
     * it is: `totp`, or `text` for one texted to their own number (POST
     * /auth/mfa/text). Left out, the authenticator's — or the text's, when a
     * text is their only second step (`MfaChallenge.methods`).
     */
    signInMfa: (mfa_token: string, code: string, method?: 'totp' | 'text') =>
      request<Tokens>('/api/v1/auth/mfa', {
        method: 'POST',
        body: method ? { mfa_token, code, method } : { mfa_token, code },
      }),
    /**
     * A code texted for a sign-in's second step (0.9.0, `features.sms_codes`),
     * when `MfaChallenge.methods` has `text`: to their own confirmed number
     * (`409 sms_code_not_offered`, `429 sms_code_limit`, `409 sms_not_set_up`,
     * `409 sms_cap_reached`, `503 sms_not_sent`).
     */
    signInTextCode: (mfa_token: string) =>
      request<TextCodeSent>('/api/v1/auth/mfa/text', { method: 'POST', body: { mfa_token } }),
    /**
     * A recovery code in place of the second step (0.9.0-dev.104,
     * `features.recovery_codes`), when `MfaChallenge.recovery` has
     * `recovery_code` — or a `409 text_code_unavailable` handed back its
     * `mfaToken` — with `new_password`, which replaces the password (held
     * to the household's rules: `400 password_rules`). Every second step of
     * theirs is taken away, every other device signed out, and the session
     * may only set one up again (`two_step_setup_required`, reason
     * `recovered`); until it finishes, any other sign-in by password alone
     * is `409 recovery_unfinished`. `401 recovery_code_wrong`; `429
     * sign_in_throttled` after five wrong.
     */
    signInRecoveryCode: (mfa_token: string, code: string, new_password: string) =>
      request<Tokens>('/api/v1/auth/mfa/recovery-code', {
        method: 'POST',
        body: { mfa_token, code, new_password },
      }),
    /**
     * The person's security questions, to answer in place of the second step
     * (0.9.0-dev.104, `features.security_questions`): `409
     * security_questions_not_offered` when none are set, or the household
     * turned them off.
     */
    signInQuestions: (mfa_token: string) =>
      request<{ questions: string[] }>('/api/v1/auth/mfa/questions', {
        method: 'POST',
        body: { mfa_token },
      }),
    /**
     * The answers, in the questions' order, and a new password (0.9.0-dev.104):
     * right, as a recovery code is. `401 security_answers_wrong`; `429
     * security_questions_refused` for a day after five wrong.
     */
    signInAnswers: (mfa_token: string, answers: string[], new_password: string) =>
      request<Tokens>('/api/v1/auth/mfa/answers', {
        method: 'POST',
        body: { mfa_token, answers, new_password },
      }),
    refresh: (refresh_token: string) =>
      request<Tokens>('/api/v1/auth/refresh', { method: 'POST', body: { refresh_token } }),
    /**
     * A browser's refresh (0.9.0): the refresh token is the HttpOnly cookie
     * the vault set, never one the page holds; the answer's `refresh_token`
     * is empty, and the next is in the cookie. For the vault's own page
     * only (`403 cross_site_refused` otherwise); no cookie, `401
     * session_ended`. A phone has no use for it.
     */
    refreshWithCookie: () =>
      request<Tokens>('/api/v1/auth/refresh', {
        method: 'POST',
        body: {},
        headers: { [REFRESH_COOKIE_HEADER]: REFRESH_COOKIE_MODE },
      }),
    logout: (token: string) => request<void>('/api/v1/auth/logout', { method: 'POST', token }),
    /**
     * Signing a browser out with no access token to hand (0.9.0): the
     * session its cookie names ends, and the cookie with it. `204` whether
     * or not there was one.
     */
    logoutWithCookie: () =>
      request<void>('/api/v1/auth/logout', {
        method: 'POST',
        headers: { [REFRESH_COOKIE_HEADER]: REFRESH_COOKIE_MODE },
      }),
    me: (token: string) => request<Me>('/api/v1/me', { token }),
    /**
     * The person has seen that an owner made a link to hand over for their
     * sign-in (5.29, `Me.reset_notice`): `204`, and it is not said again.
     * Nothing to see answers the same.
     */
    dismissResetNotice: (token: string) =>
      request<void>('/api/v1/me/reset-notice', { method: 'DELETE', token }),
    sessions: (token: string) =>
      request<{ items: SessionRow[] }>('/api/v1/auth/sessions', { token }),
    revokeSession: (token: string, id: string) =>
      request<void>(`/api/v1/auth/sessions/${id}`, { method: 'DELETE', token }),
    /**
     * Every other device of one's own signed out at once (0.9.0): every
     * session but this one ends, and its devices are told nothing more.
     * Asks them to confirm it's them first, with any credential (`403
     * step_up_required`, `sign_out_others`). How many ended.
     */
    signOutOtherDevices: (token: string) =>
      request<{ ended: number }>('/api/v1/auth/sessions/sign-out-others', {
        method: 'POST',
        body: {},
        token,
      }),
    totpEnrol: (token: string) =>
      request<{ secret: string; otpauth_url: string }>('/api/v1/auth/totp/enrol', {
        method: 'POST',
        token,
      }),
    totpConfirm: (token: string, code: string) =>
      request<void>('/api/v1/auth/totp/confirm', { method: 'POST', body: { code }, token }),
    stepUpState: (token: string) => request<StepUpState>('/api/v1/auth/step-up', { token }),
    /**
     * Confirms it's them. Since 0.9.0 (`features.sms_codes`) an adult or a
     * teen may send `text_code`, one texted by `stepUpTextCode`, when
     * `StepUpState.text_to` says one is offered; it never serves the step-ups
     * of FACTOR_STEP_UPS.
     */
    stepUp: (
      token: string,
      body: { password?: string; code?: string; passkey?: unknown; text_code?: string },
    ) =>
      request<{ verified_at: string; expires_in: number }>('/api/v1/auth/step-up', {
        method: 'POST',
        body,
        token,
      }),
    /**
     * Lock (0.9.0-dev.86, `features.session_lock`): this session locked, as
     * the vault keeps it, until `unlock`. Every call but `me`, `stepUpState`,
     * `stepUpTextCode`, `unlock`, `lock` and `logout` then answers `423
     * session_locked` (`isSessionLocked`). Locked already: the same `204`.
     * `away` (0.9.0-dev.87, `features.auto_lock`): the page locked itself as
     * its time with nobody using it ran out, and the activity log says so.
     */
    lock: (token: string, opts: { away?: boolean } = {}) =>
      request<void>('/api/v1/auth/lock', {
        method: 'POST',
        body: opts.away ? { away: true } : {},
        token,
      }),
    /**
     * Somebody is still here (0.9.0-dev.87, `features.auto_lock`): a browser
     * says so while its page is used, at most about once a minute, so its
     * session does not lock by itself while somebody reads. `204`.
     */
    stillHere: (token: string) =>
      request<void>('/api/v1/auth/still-here', { method: 'POST', body: {}, token }),
    /**
     * Unlocks this session (0.9.0-dev.86) with a credential given again, as
     * `stepUp` takes one — and refuses one as it does (`401
     * invalid_credentials`, reason `code_used` for a code taken already;
     * `429 sign_in_throttled` after five wrong). It also confirms it's them
     * for five minutes. Not locked, it is only that.
     */
    unlock: (
      token: string,
      body: { password?: string; code?: string; passkey?: unknown; text_code?: string },
    ) =>
      request<{ verified_at: string; expires_in: number }>('/api/v1/auth/unlock', {
        method: 'POST',
        body,
        token,
      }),
    /** A code texted to confirm it's them (0.9.0, `features.sms_codes`): `409 sms_code_not_offered` when none is. */
    stepUpTextCode: (token: string) =>
      request<TextCodeSent>('/api/v1/auth/step-up/text', { method: 'POST', token }),
    /**
     * Whether a reset and a sign-in ask for a code by text, and whether they
     * can (0.9.0, `features.sms_codes`): one's own.
     */
    textCodeSettings: (token: string) =>
      request<TextCodeSettings>('/api/v1/auth/text-codes', { token }),
    /**
     * Either turned on or off: `step_up_required` (`change_sign_in`) first;
     * `409 sms_code_unavailable` without a confirmed number or texts set up;
     * `409 sms_code_needs_factor` for an owner with no passkey or two-step
     * sign-in turning on the sign-in code.
     */
    setTextCodeSettings: (token: string, body: TextCodeSettingsInput) =>
      request<TextCodeSettings>('/api/v1/auth/text-codes', { method: 'PUT', body, token }),
    /** How many of one's own recovery codes are left (0.9.0-dev.104, `features.recovery_codes`). */
    recoveryCodes: (token: string) =>
      request<RecoveryCodesState>('/api/v1/auth/recovery-codes', { token }),
    /**
     * Ten new recovery codes, which replace the old (0.9.0-dev.104): shown
     * this once. `step_up_required` (`change_sign_in`) first; `409
     * recovery_codes_need_second_step` with no second step. After a
     * recovery, made beside a new second step, they let the session go on.
     */
    makeRecoveryCodes: (token: string) =>
      request<RecoveryCodesMade>('/api/v1/auth/recovery-codes', { method: 'POST', token }),
    /** One's own security questions, never the answers (0.9.0-dev.104, `features.security_questions`). */
    securityQuestions: (token: string) =>
      request<SecurityQuestionsState>('/api/v1/auth/security-questions', { token }),
    /**
     * Three questions and their answers, which replace any before:
     * `step_up_required` (`change_sign_in`) first; `422 validation_failed` in
     * plain words; `409 security_questions_off` when the household doesn't
     * offer them.
     */
    setSecurityQuestions: (token: string, body: SecurityQuestionsInput) =>
      request<SecurityQuestionsState>('/api/v1/auth/security-questions', {
        method: 'PUT',
        body,
        token,
      }),
    /** Removed: `step_up_required` (`change_sign_in`) first. */
    removeSecurityQuestions: (token: string) =>
      request<SecurityQuestionsState>('/api/v1/auth/security-questions', {
        method: 'DELETE',
        token,
      }),
    passkeys: (token: string) =>
      request<{ items: PasskeyView[] }>('/api/v1/auth/passkeys', { token }),
    passkeyRegisterChallenge: (token: string) =>
      request<PasskeyOptions>('/api/v1/auth/passkeys/challenge', { method: 'POST', token }),
    passkeyRegister: (token: string, response: unknown, label: string) =>
      request<PasskeyView>('/api/v1/auth/passkeys', {
        method: 'POST',
        body: { response, label },
        token,
      }),
    removePasskey: (token: string, id: string) =>
      request<void>(`/api/v1/auth/passkeys/${id}`, { method: 'DELETE', token }),
    passkeyChallenge: (email?: string) =>
      request<PasskeyOptions>('/api/v1/auth/passkey/challenge', {
        method: 'POST',
        body: email ? { email } : {},
      }),
    passkeyVerify: (response: unknown) =>
      request<Tokens>('/api/v1/auth/passkey/verify', { method: 'POST', body: { response } }),

    // ---------------------------------------------------------------- passwords
    changePassword: (token: string, body: { current_password?: string; new_password: string }) =>
      request<void>('/api/v1/auth/password/change', { method: 'POST', body, token }),
    forgotPassword: (email: string) =>
      request<{ message: string }>('/api/v1/auth/password/forgot', {
        method: 'POST',
        body: { email },
      }),
    /**
     * The path form, deprecated since 0.5.17 (removed in 0.9.0): the token
     * in the address, where a proxy on the way sees it. Use `lookupReset`.
     */
    resetPreview: (linkToken: string) =>
      request<ResetPreview>(`/api/v1/password-resets/${enc(linkToken)}`),
    /** The path form, deprecated since 0.5.17 (removed in 0.9.0). Use `completeReset`. */
    resetPassword: (linkToken: string, password: string) =>
      request<{ email: string }>(`/api/v1/password-resets/${enc(linkToken)}`, {
        method: 'POST',
        body: { password },
      }),
    // A reset link since 0.5.17 reads /reset#<token>: the page reads the
    // token from the fragment, which no server is sent, and it goes in a
    // body, never a path. A vault older than 0.5.17 refuses these: it reads
    // "lookup" and "complete" as a path form's token, too short (422).
    /** Whose account the link is for, before a new password is typed. */
    lookupReset: (linkToken: string) =>
      request<ResetPreview>('/api/v1/password-resets/lookup', {
        method: 'POST',
        body: { token: linkToken },
      }),
    /**
     * Spends the link: the new password is set, and nobody is signed in.
     * Since 0.9.0 (`features.sms_codes`), `code` is the one texted when the
     * person asked for one (`ResetPreview.text_code_to`; `422
     * sms_code_required` without it). Since 0.9.0-dev.104
     * (`features.recovery_codes`) a recovery code, or the answers to the
     * security questions, may stand in for it (`ResetPreview.recovery`): `409
     * text_code_unavailable` when it can't be sent and neither is given.
     */
    completeReset: (
      linkToken: string,
      password: string,
      code?: string,
      standIn?: { recovery_code: string } | { answers: string[] },
    ) =>
      request<{ email: string }>('/api/v1/password-resets/complete', {
        method: 'POST',
        body: {
          token: linkToken,
          password,
          ...(code ? { code } : {}),
          ...(standIn ?? {}),
        },
      }),
    /**
     * The code that finishes a reset, texted to the person's own number
     * (0.9.0, `features.sms_codes`), when `ResetPreview.text_code_to` says
     * one is asked for. The link is not spent.
     */
    sendResetCode: (linkToken: string) =>
      request<TextCodeSent>('/api/v1/password-resets/code', {
        method: 'POST',
        body: { token: linkToken },
      }),

    // -------------------------------------------------------------- storage
    vaults: (token: string) => request<{ items: VaultRow[] }>('/api/v1/vaults', { token }),
    providers: (token: string) => request<Provider[]>('/api/v1/vaults/providers', { token }),
    addVault: (token: string, body: NewVault) =>
      request<VaultRow>('/api/v1/vaults', { method: 'POST', body, token }),
    testVault: (token: string, id: string) =>
      request<TestOutcome>(`/api/v1/vaults/${id}/test`, { method: 'POST', token }),
    activateVault: (token: string, id: string) =>
      request<void>(`/api/v1/vaults/${id}/activate`, { method: 'POST', token }),
    removeVault: (token: string, id: string) =>
      request<void>(`/api/v1/vaults/${id}`, { method: 'DELETE', token }),

    // ------------------------------------------------------------ exports
    requestExport: (token: string) =>
      request<ExportRow>('/api/v1/exports', { method: 'POST', token }),
    exports: (token: string) => request<{ items: ExportRow[] }>('/api/v1/exports', { token }),
    exportContent: (token: string, id: string): Promise<ResponseLike> =>
      raw(`/api/v1/exports/${id}/content`, { token }),

    // ------------------------------------------------------------- household
    profile: (token: string) => request<Profile>('/api/v1/profile', { token }),
    /**
     * The household's details. `timezone` is an owner's to send (0.9.0, TZ):
     * an IANA name, or null to go back to the server's default; refused
     * (`403`) to an adult, and a name the vault does not know is `422`.
     */
    updateProfile: (
      token: string,
      body: Partial<Omit<Profile, 'timezone'>> & { timezone?: string | null },
    ) => request<Profile>('/api/v1/profile', { method: 'PUT', body, token }),
    /**
     * The family's time zone (0.9.0, TZ): the zone in effect, whether an
     * owner chose it or it is the server's default (FDV_TIMEZONE), that
     * default, and whether this reader may change it. Every role reads it.
     */
    householdTimezone: (token: string) =>
      request<FamilyTimeZone>('/api/v1/household/timezone', { token }),
    /**
     * An owner chooses the family's time zone (an IANA name), or clears it
     * back to the server's default (null). `403` to anybody else; `422` for
     * a name the vault does not know.
     */
    setHouseholdTimezone: (token: string, timezone: string | null) =>
      request<FamilyTimeZone>('/api/v1/household/timezone', {
        method: 'PUT',
        body: { timezone },
        token,
      }),
    /**
     * How long links outside the family and requests to send documents are
     * kept once they have ended for good (0.9.0, RQ, `features.ended_sharing`):
     * 30, 90 or 365 days, or null for never, and whether this reader may
     * change it. Every role reads it.
     */
    endedSharing: (token: string) =>
      request<EndedSharing>('/api/v1/household/ended-sharing', { token }),
    /**
     * An owner chooses how long ended links and requests are kept: 30, 90 or
     * 365 days, or never (null). `403` to anybody else; `422` for any other
     * number. Nothing is removed at once: the vault removes what ended long
     * enough ago each night, and the activity log keeps its lines.
     */
    setEndedSharing: (token: string, days: EndedSharingDays | null) =>
      request<EndedSharing>('/api/v1/household/ended-sharing', {
        method: 'PUT',
        body: { remove_after_days: days },
        token,
      }),
    /**
     * When the vault locks itself in a browser left unused (0.9.0-dev.87,
     * `features.auto_lock`): the household's time (null, Off), the reader's
     * own (null, as the household says), what is in effect for them, and
     * whether they may change the household's. Every role reads it.
     */
    autoLock: (token: string) => request<AutoLock>('/api/v1/household/auto-lock', { token }),
    /**
     * An owner chooses the household's: 5, 10, 15, 30 or 60 minutes, or Off
     * (null). `403` to anybody else; `422` for any other number. Longer than
     * it was, or Off, asks to confirm it's you first (`step_up_required`,
     * `change_auto_lock`).
     */
    setHouseholdAutoLock: (token: string, minutes: AutoLockMinutes | null) =>
      request<AutoLock>('/api/v1/household/auto-lock', {
        method: 'PUT',
        body: { minutes },
        token,
      }),
    /**
     * Anybody's own: a time no longer than the household's (`422
     * validation_failed`, `detail: 'minutes'`), or null for the household's.
     * Longer in effect than before asks to confirm it's you first
     * (`change_auto_lock`).
     */
    setMyAutoLock: (token: string, minutes: AutoLockMinutes | null) =>
      request<AutoLock>('/api/v1/me/auto-lock', { method: 'PUT', body: { minutes }, token }),
    /**
     * Whether every adult must have two-step sign-in (0.9.0): on for every
     * household made since, off for those before. Owners always must. Every
     * role reads it; `can_change` for an owner. `404` from older vaults.
     */
    twoStepRule: (token: string) =>
      request<{ adults: boolean; can_change: boolean }>('/api/v1/household/two-step', { token }),
    /**
     * An owner asks it of every adult, or stops: `403 forbidden` to anybody
     * else; an owner power (A54) — `403 totp_required_for_owner`, or
     * `step_up_required` with `manage_sign_ins`, a passkey or a code.
     */
    setTwoStepRule: (token: string, adults: boolean) =>
      request<{ adults: boolean; can_change: boolean }>('/api/v1/household/two-step', {
        method: 'PUT',
        body: { adults },
        token,
      }),
    /**
     * Whether the household offers security questions (0.9.0-dev.104,
     * `features.security_questions`): on unless an owner turned them off.
     * Every role reads it; `can_change` for an owner.
     */
    securityQuestionsRule: (token: string) =>
      request<SecurityQuestionsRule>('/api/v1/household/security-questions', { token }),
    /**
     * An owner turns them on or off: `403 forbidden` to anybody else; an
     * owner power, as the two-step rule is.
     */
    setSecurityQuestionsRule: (token: string, on: boolean) =>
      request<SecurityQuestionsRule>('/api/v1/household/security-questions', {
        method: 'PUT',
        body: { on },
        token,
      }),
    /**
     * The household's password rules (`features.password_rules`): what a
     * sign-in password must be whenever one is set. Every role reads it;
     * `can_change` for an owner. `404` from older vaults, which ask 10
     * characters and nothing else (`PASSWORD_RULES_DEFAULT` less the
     * common-password refusal).
     */
    passwordRules: (token: string) =>
      request<PasswordRulesView>('/api/v1/household/password-rules', { token }),
    /**
     * An owner sets them, every field at once: `403 forbidden` to anybody
     * else; `422 validation_failed` for a least length outside 10 to 64.
     * Rules that let in a password the ones before refused ask to confirm
     * it's you first (`step_up_required`, `weaken_password_rules`).
     */
    setPasswordRules: (token: string, rules: PasswordRules) =>
      request<PasswordRulesView>('/api/v1/household/password-rules', {
        method: 'PUT',
        body: rules,
        token,
      }),
    /** The family: a guest is never among them (5.34), but for a guest themselves. */
    members: (token: string) => request<{ items: Member[] }>('/api/v1/members', { token }),
    /**
     * The people outside the family (5.34, when `features.guests`): each
     * guest, with their limits (`restriction`) and when their sign-in ends
     * (`access_expires_at`). Owners only (`403 forbidden`).
     */
    guests: (token: string) =>
      request<{ items: Member[] }>('/api/v1/members?kind=guest', { token }),
    /**
     * A guest's sign-in renewed (5.34, A28): to end at `accessExpiresAt`, in
     * the future and within a year (`limits.guest_max_days`, else `422`).
     * Owners only (`403 forbidden`), an owner power: `403
     * totp_required_for_owner`, or `step_up_required` with `renew_guest` (a
     * passkey or a code). Nobody with a sign-in `404`; somebody of the family
     * `409 not_a_guest`.
     */
    /**
     * A guest who never signed in, removed (5.34's review): their
     * invitations and limits with them. Owners only (`403`), asked as
     * taking a sign-in away is (`change_people`). Somebody who has had a
     * sign-in `409 had_sign_in`; somebody of the family `409 not_a_guest`.
     */
    removeGuest: (token: string, memberId: string) =>
      request<void>(`/api/v1/members/${enc(memberId)}`, { method: 'DELETE', token }),
    renewGuest: (token: string, memberId: string, accessExpiresAt: string) =>
      request<GuestRenewal>(`/api/v1/members/${enc(memberId)}/renew`, {
        method: 'POST',
        body: { access_expires_at: accessExpiresAt },
        token,
      }),
    addMember: (
      token: string,
      body: { display_name: string; date_of_birth?: string | null; relationship?: string | null },
    ) => request<Member>('/api/v1/members', { method: 'POST', body, token }),
    setRole: (token: string, memberId: string, role: Role) =>
      request<RoleChangeResult>(`/api/v1/members/${memberId}/role`, {
        method: 'POST',
        body: { role },
        token,
      }),
    stepDown: (token: string, role: Role) =>
      request<RoleChangeResult>('/api/v1/me/step-down', { method: 'POST', body: { role }, token }),
    removeSignIn: (token: string, memberId: string) =>
      request<void>(`/api/v1/members/${memberId}/sign-in`, { method: 'DELETE', token }),
    /**
     * Gives a sign-in back to the account that had it. A guest's (5.34) comes
     * back as a viewer's with a new end, `accessExpiresAt` — which asks, as
     * renewing does, for a passkey or a code (`renew_guest`).
     */
    restoreSignIn: (
      token: string,
      memberId: string,
      role: 'adult' | 'teen' | 'viewer',
      accessExpiresAt?: string,
    ) =>
      request<{ message: string }>(`/api/v1/members/${memberId}/sign-in`, {
        method: 'POST',
        token,
        body: { role, ...(accessExpiresAt ? { access_expires_at: accessExpiresAt } : {}) },
      }),
    /**
     * A person's photo (0.5.19, when `features.member_photos`): the picture,
     * and the part of it to show, sent crop first. `202` with the person,
     * `photo_status: 'processing'`: the vault makes the square, and GET
     * /members says `photo` once it is ready (or `photo_status: 'failed'`).
     * JPEG, PNG, WebP or HEIC, 20 MB at most (`415`, `413`); whose photo is
     * whose to change is A66 (`403`).
     */
    setMemberPhoto: (token: string, memberId: string, body: PhotoBody) =>
      request<Member>(`/api/v1/members/${enc(memberId)}/photo`, {
        method: 'PUT',
        upload: photoUpload(body),
        token,
      }),
    /** Their photo taken away, with any on its way; `204` also when there was none. */
    removeMemberPhoto: (token: string, memberId: string) =>
      request<void>(`/api/v1/members/${enc(memberId)}/photo`, { method: 'DELETE', token }),
    /** The photo itself, a 512-pixel JPEG; `404 no_photo` for anything not given. */
    memberPhoto: (token: string, memberId: string, photoId: string): Promise<ResponseLike> =>
      raw(`/api/v1/members/${enc(memberId)}/photo/${enc(photoId)}`, { token }),
    /**
     * A person's details (5.25, when `features.member_edit`): what is sent
     * is changed. Pass the `version` the person was read with, and a change
     * made since is `409 conflict`, with the person as they are now in the
     * error's `detail`. Whose is A66 (`403`); `is_deceased` an owner's, who
     * may be asked to confirm it is them (`step_up_required`,
     * `change_people`), and not for somebody who can still sign in (`409
     * signed_in`).
     */
    updateMember: (token: string, memberId: string, body: MemberEdit, version?: number | null) =>
      request<Member>(`/api/v1/members/${enc(memberId)}`, {
        method: 'PATCH',
        body,
        token,
        ...(version !== undefined && version !== null
          ? { headers: { 'if-match': `"${version}"` } }
          : {}),
      }),
    /**
     * An owner's view of somebody's sign-in (5.25), read-only: no address and
     * no secret. Anybody else: `404`. An owner with only a password: `403
     * totp_required_for_owner`; any other is asked for a passkey or a code,
     * never the password (`step_up_required`, `manage_sign_ins`; A54).
     */
    memberAccount: (token: string, memberId: string) =>
      request<MemberAccount>(`/api/v1/members/${enc(memberId)}/account`, { token }),
    /**
     * Locks somebody's sign-in (5.28, when `features.member_admin`): their
     * sessions end (`suspended`), their links and requests pause — or with
     * `end_links` end for good — and they cannot sign in (`403
     * membership_suspended`, once their credentials are proven) until an
     * owner unlocks them or `until` comes. Owners only (anybody else `403
     * forbidden`), and an owner power (A54): `403 totp_required_for_owner`,
     * or `step_up_required` with `manage_sign_ins` (a passkey or a code).
     * Never oneself (`422`), never an owner (`409 owner_notice_required`),
     * nobody locked already (`409 already_locked`).
     */
    lockMember: (token: string, memberId: string, body: MemberLock = {}) =>
      request<{ member_id: string; suspension: MemberSuspension }>(
        `/api/v1/members/${enc(memberId)}/lock`,
        { method: 'POST', body, token },
      ),
    /**
     * Starts a password reset for somebody (5.29): which way it goes is
     * the answer's `path` — `mail` to their own address by the operator's
     * mail server; `handover`, a one-time `link` shown this once, only for
     * somebody who keeps nothing private; `operator`, no owner's way, with
     * the `command` whoever runs the server types. `stop_now` stops their
     * current password and ends their sessions (A48). Owners only (`403
     * forbidden`), an owner power asked as a lock is; never oneself (`422`),
     * never an owner (`409 owner_notice_required`), nobody locked or paused
     * (`409 locked`). `MemberAccount.reset_path` says beforehand which way.
     */
    startPasswordReset: (token: string, memberId: string, body: OwnerResetInput = {}) =>
      request<OwnerResetResult>(`/api/v1/members/${enc(memberId)}/password-reset`, {
        method: 'POST',
        body,
        token,
      }),
    /** Unlocks it (5.28): `204`; somebody not locked is `409 not_locked`. Asks as a lock does. */
    unlockMember: (token: string, memberId: string) =>
      request<void>(`/api/v1/members/${enc(memberId)}/lock`, { method: 'DELETE', token }),
    /**
     * Turns a sign-in a restore paused back on (5.28, A55): `204`. Owners
     * only; asks as a lock does. Somebody not paused by a restore is `409
     * not_paused`.
     */
    resumeMember: (token: string, memberId: string) =>
      request<void>(`/api/v1/members/${enc(memberId)}/resume`, { method: 'POST', token }),
    /**
     * Signs somebody out everywhere (5.30, A53, when
     * `features.sign_out_everywhere`): every session and device of theirs
     * ends (`session_ended`, reason `revoked`; their phones are pushed
     * `session_ended`), and their sign-in stays as it is. A co-owner too, who
     * is emailed; anybody else it is about is emailed too. Oneself: every
     * device but the one asking. Owners only (anybody else `403 forbidden`),
     * and an owner power (A54), asked as a lock is: `403
     * totp_required_for_owner`, or `step_up_required` with `manage_sign_ins`
     * (a passkey or a code). Nobody with a sign-in: `404`.
     */
    signOutEverywhere: (token: string, memberId: string) =>
      request<SignedOutEverywhere>(`/api/v1/members/${enc(memberId)}/sessions`, {
        method: 'DELETE',
        token,
      }),
    /**
     * Limits what a viewer can see to exactly `grant` (5.33, when
     * `features.access_restrictions`; D6, A56–A59), or changes them: whose
     * documents, of which kinds, which collections (only one for Everyone,
     * else `422`). Owners only (`403 forbidden`), an owner power asked as a
     * lock is (A54): `403 totp_required_for_owner`, or `step_up_required`
     * with `limit_access` (a passkey or a code). Anybody but a viewer: `409
     * not_a_viewer`. Somebody who keeps Only me documents: `409
     * confirm_private`, until sent again with `confirm_private: true` — they
     * are told. Putting the same limits again confirms them after their
     * sign-in was given back (`reconfirm_since`): send what `MemberAccess`
     * gave, `limits_people` and `limits_types` too — an empty list with the
     * flag set still limits, and gives nothing that way.
     */
    setMemberAccess: (
      token: string,
      memberId: string,
      body: Partial<AccessGrant> & { confirm_private?: boolean },
    ) =>
      request<MemberAccess>(`/api/v1/members/${enc(memberId)}/access`, {
        method: 'PUT',
        body,
        token,
      }),
    /** Takes their limits off (5.33): `204`, also when there were none. Asked as `setMemberAccess`. */
    removeMemberAccess: (token: string, memberId: string) =>
      request<void>(`/api/v1/members/${enc(memberId)}/access`, { method: 'DELETE', token }),
    /**
     * "They will see 14 documents" (5.33): limits not yet saved, counted now
     * as the vault will give them — for somebody in the family, or, with no
     * `memberId`, somebody about to be invited. An owner's, or an adult's
     * inviting a viewer (never with Adults only documents, `403`).
     */
    previewAccess: (token: string, memberId: string | null, grant: Partial<AccessGrant>) =>
      request<AccessPreview>(
        `${memberId ? `/api/v1/members/${enc(memberId)}/access/preview` : '/api/v1/access/preview'}${qs(
          {
            people: grant.people?.join(','),
            types: grant.types?.join(','),
            collections: grant.collections?.join(','),
            include_adults_only: grant.include_adults_only,
            include_no_person_docs: grant.include_no_person_docs,
            expires_at: grant.expires_at,
            limits_people: grant.limits_people,
            limits_types: grant.limits_types,
          },
        )}`,
        { token },
      ),
    /**
     * A person's identity details (5.26, when `features.member_identity`): the
     * shared part, and the Only me part for the person alone, ID numbers and
     * hidden custom fields masked (`masked` names them). Anybody not given
     * the record: `404`, whoever's it is.
     */
    identity: (token: string, memberId: string) =>
      request<IdentityView>(`/api/v1/members/${enc(memberId)}/identity`, { token }),
    /**
     * A whole part, made from the `version` it was read at (0 for one never
     * written): a part moved on since is `409 conflict`. Leave out a masked
     * value to keep it; null clears it. Another person's Only me part is
     * `404`; who may not change this part, `403`. Since the Phase 5 exit
     * (0.6.0), an owner writing another person's shared part uses an owner
     * power (A54): `403 step_up_required` with `change_identity`, a passkey
     * or a code, never the password; without either, `403
     * totp_required_for_owner`.
     */
    updateIdentity: (token: string, memberId: string, body: IdentityWrite) =>
      request<IdentityView>(`/api/v1/members/${enc(memberId)}/identity`, {
        method: 'PUT',
        body,
        token,
      }),
    /**
     * Masked values, by key (`ids.<id>`, `custom.<id>`), of the shared part
     * unless `part` says. Asks who is asking. Another person's numbers,
     * whoever asks: `403 step_up_required` with `open_identity`, a passkey or
     * a code, never the password; somebody with neither is refused outright,
     * an owner `403 totp_required_for_owner` and anybody else `403
     * two_step_required`, each "Turn on two-step sign-in to see another
     * person's identity numbers." One's own: `reveal_identity`, any
     * credential. Audited by key, never by value.
     */
    revealIdentity: (
      token: string,
      memberId: string,
      body: { part?: IdentityPart; keys: string[] },
    ) =>
      request<IdentityReveal>(`/api/v1/members/${enc(memberId)}/identity/reveal`, {
        method: 'POST',
        body,
        token,
      }),
    /** Who reads other people's shared identity details now, and a wider audience waiting (A34). */
    identityAudience: (token: string) =>
      request<IdentityAudienceView>('/api/v1/household/identity-audience', { token }),
    /**
     * An owner's (A54: `403 totp_required_for_owner` without two-step
     * sign-in or a passkey; `step_up_required`, `identity_audience`, never by
     * password). Narrower at once; wider after 72 hours' notice (`pending`),
     * refused while anybody with a sign-in, of any role, cannot sign in to be
     * told (`409 member_cannot_be_told`).
     */
    setIdentityAudience: (token: string, audience: IdentityAudience) =>
      request<IdentityAudienceView>('/api/v1/household/identity-audience', {
        method: 'PUT',
        body: { audience },
        token,
      }),
    ownerChanges: (token: string) =>
      request<{ items: OwnerChange[] }>('/api/v1/owner-changes', { token }),
    refuseOwnerChange: (token: string, id: string) =>
      request<OwnerChange>(`/api/v1/owner-changes/${id}/refuse`, { method: 'POST', token }),
    completeOwnerChange: (token: string, id: string) =>
      request<RoleChangeResult>(`/api/v1/owner-changes/${id}/complete`, { method: 'POST', token }),
    withdrawOwnerChange: (token: string, id: string) =>
      request<void>(`/api/v1/owner-changes/${id}`, { method: 'DELETE', token }),
    activity: (token: string, before?: number) =>
      request<{ items: ActivityLine[]; next: number | null }>(
        `/api/v1/audit${before ? `?before=${before}` : ''}`,
        { token },
      ),
    /**
     * One document's activity (0.9.0, DA, `features.document_activity`):
     * the log's lines about it and about the links that gave it — its own,
     * and collections' links it was ticked in or followed — each shown as
     * the whole log shows it, newest first, paged as `activity` is. `403` to
     * a viewer; `404 not_found` for a document the caller cannot see.
     */
    documentActivity: (token: string, documentId: string, before?: number) =>
      request<{ items: ActivityLine[]; next: number | null }>(
        `/api/v1/documents/${enc(documentId)}/activity${before ? `?before=${before}` : ''}`,
        { token },
      ),
    /**
     * The activity log as CSV (0.9.0-dev.82, `features.activity_export`):
     * the lines the Activity page's filters keep (`who` — a member's id, or
     * `else` — `kind`, `from` and `to` days on the household's calendar, and
     * one `document`'s lines), as the log shows them to the caller, newest
     * first; UTF-8 with a byte-order mark, its name in Content-Disposition.
     * At most `ACTIVITY_CSV_MAX_LINES` lines: past them, the last row says
     * so (`activityCsvCapped(text)`). `403` to a viewer; `404 not_found` for
     * a document the caller cannot see; `422 validation_failed` for a filter
     * that is not one. Written in the activity log (`audit.exported`).
     */
    activityCsv: (token: string, ask: ActivityExportAsk = {}): Promise<ResponseLike> => {
      const q = activityExportQuery(ask);
      return raw(`/api/v1/audit/export${q ? `?${q}` : ''}`, { token });
    },

    // ----------------------------------------------------------- invitations
    invitations: (token: string) =>
      request<{ items: Invitation[] }>('/api/v1/invitations', { token }),
    /**
     * An invitation (SHR-02). For somebody of the family already in the
     * vault (`member_id`), under 13 by their date of birth on the
     * household's calendar, `422 too_young` (after 0.7.0). For a viewer, `restriction` limits what they
     * will see from the moment they accept (5.33): an adult inviting a viewer
     * must give one, without Adults only documents (`403 forbidden`, A27).
     *
     * Someone outside the family (5.34, when `features.guests`): `kind:
     * 'guest'`, always `role: 'viewer'`, always a `restriction`, and
     * `access_expires_at` within a year (else `422`); `relationship` says
     * what they are to the family ("attorney"). An owner's invitation that
     * decides what a viewer sees — none of `restriction` (a viewer who sees
     * every family document), `include_adults_only`, or limits replacing
     * those already set on the person — asks for a passkey or a code: `403
     * totp_required_for_owner`, or `step_up_required` with `limit_access`.
     */
    invite: (
      token: string,
      body: {
        member_id?: string;
        display_name?: string;
        email: string;
        role: Role;
        restriction?: Partial<AccessGrant> | null;
        kind?: MemberKind;
        access_expires_at?: string;
        relationship?: string | null;
        /**
         * 0.9.0 (`features.sms_codes`), an owner's: the code is texted to
         * this number as well (`CreatedInvitation.code_texted_to`).
         */
        invitee_phone?: string;
      },
    ) => request<CreatedInvitation>('/api/v1/invitations', { method: 'POST', body, token }),
    revokeInvitation: (token: string, id: string) =>
      request<void>(`/api/v1/invitations/${id}`, { method: 'DELETE', token }),
    /**
     * The path form, deprecated since 0.5.17 (removed in 0.9.0): the token
     * in the address, where a proxy on the way sees it. Use `lookupInvitation`.
     */
    invitationPreview: (linkToken: string) =>
      request<InvitationPreview>(`/api/v1/invitations/${enc(linkToken)}`),
    /** The path form, deprecated since 0.5.17 (removed in 0.9.0). Use `acceptInvitationLink`. */
    acceptInvitation: (
      linkToken: string,
      body: { code: string; password: string; email?: string },
    ) => request<Tokens>(`/api/v1/invitations/${enc(linkToken)}/accept`, { method: 'POST', body }),
    // An invitation link since 0.5.17 reads /join#<token>: the page reads
    // the token from the fragment, which no server is sent, and it goes in
    // a body, never a path. A vault older than 0.5.17 answers these 404.
    /** Whose vault, who invited them and as what, before anything is typed. */
    lookupInvitation: (linkToken: string) =>
      request<InvitationPreview>('/api/v1/invitations/lookup', {
        method: 'POST',
        body: { token: linkToken },
      }),
    /** The code and a password of their own: a signed-in account, as a sign-in gives. */
    acceptInvitationLink: (
      linkToken: string,
      body: { code: string; password: string; email?: string },
    ) =>
      request<Tokens>('/api/v1/invitations/accept', {
        method: 'POST',
        body: { ...body, token: linkToken },
      }),

    // ------------------------------------------------------------- documents
    /**
     * The household's types. A type it has hidden or archived is listed
     * while a document it can see still uses it, marked `hidden` (0.5.6);
     * `all` lists every one.
     */
    documentTypes: (token: string, params: { all?: boolean } = {}) =>
      request<{ items: DocumentTypeView[] }>(
        `/api/v1/document-types${qs(params.all ? { all: true } : {})}`,
        { token },
      ),
    /** The fields a type can ask for, from the library (0.5.6). */
    documentAttributes: (token: string) =>
      request<{ items: DocumentAttributeView[] }>('/api/v1/document-attributes', { token }),
    // Kinds of document, managed (0.5.10; owners and adults, `types.manage`).
    /** A kind of the household's own, under an `h_` key it keeps for good. */
    createDocumentType: (token: string, body: DocumentTypeInput) =>
      request<DocumentTypeView>('/api/v1/document-types', { method: 'POST', body, token }),
    /**
     * A change to a kind, made to the one the caller saw: pass its `etag`,
     * and a newer one answers `409 conflict`. Letting more people see it by
     * default is an owner's, and asks them to confirm it is them.
     */
    updateDocumentType: (token: string, key: string, body: DocumentTypeInput, etag?: string) =>
      request<DocumentTypeView>(`/api/v1/document-types/${enc(key)}`, {
        method: 'PATCH',
        body,
        token,
        ...(etag ? { headers: { 'if-match': etag } } : {}),
      }),
    /** No longer offered: the household's own archived, a built-in hidden. Its documents keep it. */
    archiveDocumentType: (token: string, key: string) =>
      request<DocumentTypeView>(`/api/v1/document-types/${enc(key)}/archive`, {
        method: 'POST',
        token,
      }),
    restoreDocumentType: (token: string, key: string) =>
      request<DocumentTypeView>(`/api/v1/document-types/${enc(key)}/restore`, {
        method: 'POST',
        token,
      }),
    /** Only a kind of the household's own that no document uses: `409 type_in_use` otherwise. */
    deleteDocumentType: (token: string, key: string) =>
      request<void>(`/api/v1/document-types/${enc(key)}`, { method: 'DELETE', token }),
    /** What a change would touch, among the documents the caller can see. */
    documentTypeImpact: (token: string, key: string) =>
      request<DocumentTypeImpact>(`/api/v1/document-types/${enc(key)}/impact`, { token }),
    /** A field of the household's own, for the library. */
    createDocumentAttribute: (token: string, body: DocumentAttributeInput) =>
      request<DocumentAttributeView>('/api/v1/document-attributes', {
        method: 'POST',
        body,
        token,
      }),
    /**
     * A page of documents. Sorted by a column (R2, `features.document_table`:
     * `DocumentListParams`), with a `direction` and the table's filters, a
     * page carries `total` and each document its `collections`; a sort or
     * filter by `location` is refused (422) to whoever may not see where
     * originals are kept. An older vault refuses those sorts.
     */
    documents: (token: string, params: DocumentListParams | Params = {}) =>
      request<DocumentPage>(`/api/v1/documents${qs(params)}`, { token }),
    /**
     * The tags on the documents this person can see, most used first (50 at
     * most), or those starting with `q`: the Documents table's tag filter (R2).
     * Since 0.9.0 (`features.tag_details`) whatever their case, up to
     * `limit` (1,000 at most), each with a detail tag's `label` and `value`
     * and how many of its documents this person may change (`changeable`).
     * Since 0.9.0-dev.103 (`features.recent_tags`), `sort: 'recent'` lists the
     * one put on a document most recently first: a tag field's "Recently
     * used" (`RECENT_TAGS_OFFERED`) before anything is typed.
     */
    tags: (token: string, q?: string, opts: { limit?: number; sort?: TagSort } = {}) =>
      request<{ items: TagView[] }>(
        `/api/v1/tags${qs({ q, limit: opts.limit, sort: opts.sort })}`,
        { token },
      ),
    /**
     * A tag renamed on every document this person may change (0.9.0,
     * `features.tag_management`). Into a tag their documents carry already
     * it is a merge, asked first: without `merge: true`, `409 tag_exists`.
     * What it came to counts only documents they can see.
     */
    renameTag: (token: string, body: { from: string; to: string; merge?: boolean }) =>
      request<TagChangeResult>('/api/v1/tags/rename', { method: 'POST', body, token }),
    /** A tag taken off every document this person may change (0.9.0, `features.tag_management`). */
    deleteTag: (token: string, tag: string) =>
      request<TagChangeResult>('/api/v1/tags/delete', { method: 'POST', body: { tag }, token }),
    /**
     * Who issued the household's documents, as far as this person can see
     * (0.4.10, `features.issued_by`): the filter chips, and with `type_key`
     * the card's suggestions, those used for that type first.
     */
    issuers: (token: string, params: Params = {}) =>
      request<{ items: IssuerCount[] }>(`/api/v1/issuers${qs(params)}`, { token }),
    /** Who probably issued it, from its pages: offered, never filled in (0.4.10). */
    issuerSuggestions: (token: string, documentId: string) =>
      request<IssuerSuggestions>(`/api/v1/documents/${documentId}/issuer-suggestions`, { token }),
    /**
     * What its pages propose for its empty fields, each with a confidence
     * (5.37, `features.detail_suggestions`): offered as one-tap chips, never
     * filled in. Ask again while `pending`. A viewer or a guest is refused.
     */
    detailSuggestions: (token: string, documentId: string) =>
      request<DetailSuggestions>(`/api/v1/documents/${documentId}/suggestions`, { token }),
    /**
     * What the newest version's pages read, made its details (0.9.0,
     * `features.version_details`): the fields chosen, as a renewal, on the
     * document as last seen (`etag`), while `version_id` is its newest.
     * `409 conflict` or `version_changed` saves nothing: load it again.
     */
    applyRenewal: (token: string, documentId: string, body: RenewalInput, etag: string) =>
      request<RenewalResult>(`/api/v1/documents/${documentId}/renewal`, {
        method: 'POST',
        body,
        token,
        headers: { 'if-match': etag },
      }),
    /** And taken back, while `undo_until` says it may be: `409 renewal_kept` when it changed since. */
    undoRenewal: (token: string, documentId: string, versionId: string) =>
      request<DocumentView>(`/api/v1/documents/${documentId}/renewal/undo`, {
        method: 'POST',
        body: { version_id: versionId },
        token,
      }),
    counts: (token: string) => request<Counts>('/api/v1/documents/counts', { token }),
    /**
     * My cabinet (0.9.0, C1, `features.cabinets`): the caller's own layout
     * of cabinets, drawers and folders — none until they save one (`version`
     * 0). Nobody else's is ever given.
     */
    cabinet: (token: string) => request<CabinetView>('/api/v1/cabinet', { token }),
    /**
     * The whole layout saved, made to the `version` last read: `409
     * conflict` when it changed meanwhile (another window or device),
     * nothing saved. Each folder's `filter` is GET /documents's own
     * parameters, checked by the list's parser (`422 validation_failed`
     * naming the folder); a layout too big is `422 cabinet_too_big`. One
     * structure (0.9.0-dev.94): a layout without `levels`, or with a
     * cabinet without `drawn`, is `422 cabinet_levels`.
     */
    saveCabinet: (token: string, body: CabinetSave) =>
      request<CabinetView>('/api/v1/cabinet', { method: 'PUT', body, token }),
    /**
     * A layout drawn by levels from what the caller can see (0.9.0-dev.90,
     * `features.cabinet_levels`): the default levels, or one cabinet's own
     * (`cabinet`, its levels null for the default's again), over `layout`
     * (the one saved when absent) — shown, not saved, with its `size`. Keep
     * it with `saveCabinet`. Levels that are not 2 to 5, each once, or a
     * cabinet's that are not below it, are `422 cabinet_levels`.
     */
    previewCabinet: (token: string, ask: CabinetPreviewAsk) =>
      request<CabinetPreview>('/api/v1/cabinet/preview', {
        method: 'POST',
        body: ask,
        token,
      }),
    /**
     * Bring your tree (0.9.0, C4, `features.source_folders`): the caller's
     * cabinet with a folder for each folder their papers came from, added
     * beside what is there — shown, not saved. Its "My folders" cabinet is
     * drawn by no levels, so `saveCabinet` refuses it (0.9.0-dev.94: `422
     * cabinet_levels`). A viewer or a guest is `403`.
     */
    cabinetFromFolders: (token: string) =>
      request<CabinetFromFolders>('/api/v1/cabinet/from-folders', { token }),
    /**
     * The household's issuers in groups (0.9.0-dev.91,
     * `features.cabinet_issuer`), as the caller can read them: each by its
     * key, the household's name for it, how many papers, and the keys said to
     * be the same as it; and, for an owner or adult (`may_change`), those
     * that look like one (`same_as`).
     */
    issuerGroups: (token: string) => request<IssuerGroups>('/api/v1/issuers/groups', { token }),
    /**
     * `from`'s issuer is the same as `to`'s (0.9.0-dev.91): its whole group
     * joins `to`'s; no paper is changed. Owners and adults (`403` otherwise);
     * both on a paper the caller can read (`404` otherwise). The groups after.
     */
    sameIssuer: (token: string, body: IssuerChange) =>
      request<IssuerGroups>('/api/v1/issuers/same', { method: 'POST', body, token }),
    /**
     * `from` is not the same issuer as `to` (0.9.0-dev.91): joined, it
     * leaves the group; never joined, the two are never suggested as one
     * again. As `sameIssuer`, who may and of what. The groups after.
     */
    separateIssuer: (token: string, body: IssuerChange) =>
      request<IssuerGroups>('/api/v1/issuers/separate', { method: 'POST', body, token }),
    /**
     * The folder a document came from, forgotten (0.9.0, C4,
     * `features.source_folders`): its `source_folder` is null after. A
     * viewer or a guest is `403`.
     */
    forgetSourceFolder: (token: string, id: string, etag?: string) =>
      request<DocumentView>(`/api/v1/documents/${enc(id)}`, {
        method: 'PATCH',
        body: { source_folder: null },
        token,
        ...(etag ? { headers: { 'if-match': etag } } : {}),
      }),
    /** How many documents each shown folder holds for the caller, by the list's own rules. */
    cabinetCounts: (token: string) => request<CabinetCounts>('/api/v1/cabinet/counts', { token }),
    /**
     * The papers no shown folder of the caller's holds (19 Nov 2026), newest
     * first, a page at a time: what the counts' `unfiled` counts. Absent
     * from older vaults (404): ask only when the counts carry `unfiled`.
     */
    cabinetUnfiled: (token: string, params: { cursor?: string; limit?: number } = {}) =>
      request<DocumentPage>(`/api/v1/cabinet/unfiled${qs(params)}`, { token }),
    /** The caller's shown folders this document is in ("Also in"); 404 for one they may not see. */
    documentAlsoIn: (token: string, documentId: string) =>
      request<AlsoIn>(`/api/v1/documents/${enc(documentId)}/also-in`, { token }),
    /**
     * One of the caller's shown folders, opened (0.9.0, C2,
     * `features.cabinet_dividers`): its pinned papers, then its dividers
     * newest first, each counted; 404 for a folder they do not have.
     */
    cabinetFolder: (token: string, folderId: string) =>
      request<FolderContents>(`/api/v1/cabinet/folders/${enc(folderId)}`, { token }),
    /** The papers behind one of a folder's dividers (its `key`), newest first, a page at a time. */
    cabinetFolderDocuments: (
      token: string,
      folderId: string,
      params: { divider: string; cursor?: string; limit?: number },
    ) =>
      request<DocumentPage>(`/api/v1/cabinet/folders/${enc(folderId)}/documents${qs(params)}`, {
        token,
      }),
    /**
     * Papers pinned into one of the caller's folders (`features.cabinet_pins`):
     * their own arrangement. 404 when one is not theirs to open (nothing is
     * pinned), `422 cabinet_pin_in_trash`, `422 cabinet_too_many_pins`.
     */
    pinToFolder: (token: string, folderId: string, documentIds: string[]) =>
      request<CabinetPinned>(`/api/v1/cabinet/folders/${enc(folderId)}/pins`, {
        method: 'POST',
        body: { document_ids: documentIds },
        token,
      }),
    /** And unpinned: `204`, pinned there or not. */
    unpinFromFolder: (token: string, folderId: string, documentId: string) =>
      request<void>(`/api/v1/cabinet/folders/${enc(folderId)}/pins/${enc(documentId)}`, {
        method: 'DELETE',
        token,
      }),
    /**
     * The caller's notes kept on their own (0.9.0, `features.notes`):
     * newest first, each with its first words; `q` finds within them,
     * `deleted: 'true'` lists those in the Trash. A note is read, made and
     * changed as any document is: `document`, `createDocument` with
     * `type_key: 'note'` and its words in `notes`, and `updateDocument`.
     */
    notes: (token: string, params: Params = {}) =>
      request<NotesList>(`/api/v1/notes${qs(params)}`, { token }),
    document: (token: string, id: string) =>
      request<DocumentView>(`/api/v1/documents/${id}`, { token }),
    /**
     * The documents this person opened most recently (0.9.0-dev.102,
     * `features.recently_opened`): newest open first, each once, `limit` of
     * them (5 unless asked, at most 50) — only those they may open now, out
     * of the Trash, never a note. Nobody is given anybody else's.
     */
    recentlyOpened: (token: string, opts: { limit?: number } = {}) =>
      request<RecentlyOpened>(`/api/v1/me/recently-opened${qs({ limit: opts.limit })}`, {
        token,
      }),
    /**
     * This person opened a document — its page, or beside a list — for
     * `recentlyOpened` (0.9.0-dev.102, `features.recently_opened`). Send it
     * only as they open it: never for a document fetched for a list, a
     * search or a menu. One in the Trash, or a note, is not remembered; one
     * they may not open is `404 not_found`.
     */
    openedDocument: (token: string, documentId: string) =>
      request<void>('/api/v1/me/recently-opened', {
        method: 'POST',
        body: { document_id: documentId },
        token,
      }),
    /**
     * A new document, or a note. `idempotencyKey` (a vault with
     * `features.idempotent_create`, 0.9.0-dev.45): the same key and body sent
     * again — after an answer that never came — makes nothing new, and is
     * answered with what the first made. Use a new key for each new document
     * (a UUID), and the same one for every try of it. An older vault ignores
     * the key. Refusals of a key: `400 invalid_idempotency_key`, `422
     * idempotency_key_reused`, `409 idempotency_in_progress` (retriable),
     * and `404 created_not_visible` — the first try made it, and the caller
     * may no longer see it: don't send it again.
     */
    createDocument: (token: string, body: DocumentInput, opts: { idempotencyKey?: string } = {}) =>
      request<DocumentView>('/api/v1/documents', {
        method: 'POST',
        body,
        token,
        ...(opts.idempotencyKey ? { headers: { 'idempotency-key': opts.idempotencyKey } } : {}),
      }),
    updateDocument: (token: string, id: string, body: DocumentInput, etag?: string) =>
      request<DocumentView>(`/api/v1/documents/${id}`, {
        method: 'PATCH',
        body,
        token,
        ...(etag ? { headers: { 'if-match': etag } } : {}),
      }),
    /**
     * Where the original is, as a folder of the caller's own cabinet (0.9.0,
     * C3, `features.original_place`): one document's, through its edit —
     * `{ folder_id }`, or null to clear it. A folder that is not one of the
     * caller's shown folders is `422` (`detail: 'original_place'`); a viewer
     * or a guest is `403`. The document's `original_place` says it after.
     */
    setOriginalPlace: (token: string, id: string, folderId: string | null, etag?: string) =>
      request<DocumentView>(`/api/v1/documents/${enc(id)}`, {
        method: 'PATCH',
        body: { original_place: folderId === null ? null : { folder_id: folderId } },
        token,
        ...(etag ? { headers: { 'if-match': etag } } : {}),
      }),
    /**
     * The same place for many at once, or none (0.9.0, C3): at most
     * `ORIGINAL_PLACE_MOST`. Each must be one the caller may see, out of the
     * Trash (else `404`, nothing changed); those not theirs to change are
     * left as they are and named in `not_yours`.
     */
    setOriginalPlaces: (token: string, body: OriginalPlaceBulkInput) =>
      request<OriginalPlaceBulkResult>('/api/v1/documents/original-place', {
        method: 'POST',
        body,
        token,
      }),
    deleteDocument: (token: string, id: string) =>
      request<void>(`/api/v1/documents/${id}`, { method: 'DELETE', token }),
    /** Out of the Trash again (5.1); an owner's request to remove it for good goes with it (5.24). */
    restoreDocument: (token: string, id: string) =>
      request<DocumentView>(`/api/v1/documents/${id}/restore`, { method: 'POST', token }),
    /**
     * Kept, but no longer needed (0.9.0, `features.no_longer_needed`): its
     * open reminders are resolved, nothing reminds of it, and its status
     * says so. `reason` is at most 200 characters (sealed on an Only me
     * document); `replaced_by` is a document the caller can see, out of the
     * Trash — any other is `422`. Asked again, the reason and replacement
     * change and when it was marked stays. For whoever may change it: `403`
     * to a viewer or a guest, and a teen's not their own.
     */
    markNoLongerNeeded: (
      token: string,
      id: string,
      body: { reason?: string | null; replaced_by?: string | null } = {},
    ) =>
      request<DocumentView>(`/api/v1/documents/${id}/no-longer-needed`, {
        method: 'POST',
        body,
        token,
      }),
    /** Needed again (0.9.0): its reminders come back as its date warrants now. */
    markNeededAgain: (token: string, id: string) =>
      request<DocumentView>(`/api/v1/documents/${id}/no-longer-needed`, {
        method: 'DELETE',
        token,
      }),
    /**
     * Renewal under way (0.9.0-dev.105, `features.renewal_under_way`): the
     * new one applied for, and expected by `expected_on` (a day after today,
     * within two years; left out, three months from today on the household's
     * calendar) — or, with `still_waiting: true`, a month on. Its status is
     * `renewing`, its dates' reminders wait, and one asks on the expected day
     * whether the new one has arrived. For whoever may change it, on a paper
     * with an Expires date (`renewalOffered`): `422` otherwise, `409
     * no_longer_needed` for one no longer needed, `409 renewal_not_under_way`
     * for Still waiting on one that is not.
     */
    markRenewalUnderWay: (
      token: string,
      id: string,
      body: { expected_on?: string; still_waiting?: boolean } = {},
    ) =>
      request<DocumentView>(`/api/v1/documents/${id}/renewal-under-way`, {
        method: 'POST',
        body,
        token,
      }),
    /** "Stop: renewal not under way" (0.9.0-dev.105): its reminders come back as they were. */
    stopRenewal: (token: string, id: string) =>
      request<DocumentView>(`/api/v1/documents/${id}/renewal-under-way`, {
        method: 'DELETE',
        token,
      }),
    /**
     * Removes a document in the Trash for good (5.24, `features.remove_for_good`).
     * Owners only, and it always asks to confirm it's you first (`403
     * step_up_required`, action `remove_for_good`). One the caller filed, or
     * that is theirs, is removed at once. Anybody else's is asked about
     * instead — whoever filed it, and the other owners, are told — and the
     * document comes back with `purge_allowed_from`: a call from then
     * removes it, and one before is `409 purge_not_yet`.
     */
    purgeDocument: async (token: string, id: string): Promise<PurgeResult> => {
      const asked = await request<DocumentView | undefined>(`/api/v1/documents/${id}/purge`, {
        method: 'POST',
        token,
      });
      return asked ? { removed: false, document: asked } : { removed: true };
    },
    /**
     * Who can see a document. Into Only me (5.41), the person's own links
     * that would still send it are ended (`ownLinks: 'end'`) or kept
     * (`'keep'`); with neither, while there are any, `409
     * links_choice_needed`, its `detail` a `LinksChoiceNeeded` (JSON). No
     * keeping while the household shares no Only me documents outside the
     * family: `409 only_me_not_shared`.
     */
    setVisibility: (
      token: string,
      documentId: string,
      visibility: Visibility,
      ownLinks?: 'end' | 'keep',
    ) =>
      request<VisibilityChange>(`/api/v1/documents/${documentId}/visibility`, {
        method: 'POST',
        body: { visibility, ...(ownLinks ? { own_links: ownLinks } : {}) },
        token,
      }),
    /**
     * Whether this household's Only me documents can be shared outside the
     * family (5.41): owners and adults read it; an owner changes it, with a
     * passkey or a code (`only_me_sharing`, A54).
     */
    onlyMeSharing: (token: string) =>
      request<OnlyMeSharing>('/api/v1/household/sharing', { token }),
    setOnlyMeSharing: (token: string, onlyMeShareable: boolean) =>
      request<OnlyMeSharing>('/api/v1/household/sharing', {
        method: 'PUT',
        body: { only_me_shareable: onlyMeShareable },
        token,
      }),
    versions: (token: string, id: string) =>
      request<{ items: VersionView[] }>(`/api/v1/documents/${id}/versions`, { token }),
    /** One file, as a new version. The key is made once per file and kept for retries. */
    upload: (token: string, documentId: string, body: UploadBody, idempotencyKey: string) =>
      request<VersionView>(`/api/v1/documents/${documentId}/versions`, {
        method: 'POST',
        upload: body,
        token,
        headers: { 'idempotency-key': idempotencyKey },
      }),
    /**
     * A new document from one file (CAP-05, CAP-13): `{ file, metadata }`,
     * with the card's details sent ahead of the file (0.4.9, when the vault
     * has `features.capture_metadata`); without details it is filed as Needs
     * info. A body already built is sent as it is.
     */
    capture: (token: string, body: CaptureBody | UploadBody, idempotencyKey: string) =>
      request<CaptureResult>('/api/v1/capture', {
        method: 'POST',
        upload: 'file' in body ? captureUpload(body) : body,
        token,
        headers: { 'idempotency-key': idempotencyKey },
      }),
    /**
     * What became of one of the caller's own uploads (0.4.8, when
     * `features.idempotent_capture`): done with its ids, in progress, or a
     * 404 for a key never seen, someone else's, or a try that failed.
     */
    uploadStatus: (token: string, idempotencyKey: string) =>
      request<UploadStatus>(`/api/v1/uploads/${encodeURIComponent(idempotencyKey)}`, { token }),
    content: (token: string, versionId: string): Promise<ResponseLike> =>
      raw(`/api/v1/versions/${versionId}/content`, { token }),
    /**
     * Several documents as one ZIP (0.9.0, DL; `features.zip_download`):
     * the ones of `document_ids` the caller could download one by one, with
     * index.html and index.csv; a note as its words, a Markdown file.
     * `403 step_up_required` first when one is Sensitive
     * (`download_sensitive`), an Only me or an Essential document (what
     * opening it asks); `422 zip_too_large` past `ZIP_MAX_DOCUMENTS` or
     * `ZIP_MAX_BYTES`; `422 nothing_to_zip` when none has a file; `404` when
     * the caller is given none of them. The ZIP's name is in
     * Content-Disposition.
     */
    downloadZip: (token: string, body: ZipSelectionInput): Promise<ResponseLike> =>
      raw('/api/v1/documents/download', { method: 'POST', token, body }),
    /** A whole collection as one ZIP (0.9.0, DL): what the caller is given of it, as downloadZip. */
    downloadCollectionZip: (token: string, collectionId: string): Promise<ResponseLike> =>
      raw(`/api/v1/collections/${enc(collectionId)}/download`, { method: 'POST', token }),
    /**
     * A ticket for the same ZIP (0.9.0, DL review), for a browser, which
     * saves a plain link to disk as it comes: everything downloadZip would
     * refuse or ask is answered here, as JSON, with nothing written down;
     * then `downloadTicketUrl(ticket)` is followed as a link — once, within
     * a minute, as the session that asked (`404 download_ticket_gone`
     * after).
     */
    downloadZipTicket: (token: string, body: ZipSelectionInput) =>
      request<ZipTicket>('/api/v1/documents/download/ticket', { method: 'POST', token, body }),
    collectionZipTicket: (token: string, collectionId: string) =>
      request<ZipTicket>(`/api/v1/collections/${enc(collectionId)}/download/ticket`, {
        method: 'POST',
        token,
      }),
    /** Where a ticket's ZIP is: a plain link, no token. */
    downloadTicketUrl: (ticket: Pick<ZipTicket, 'url'>) => http.url(ticket.url),
    thumbnail: (token: string, versionId: string): Promise<ResponseLike> =>
      raw(`/api/v1/versions/${versionId}/thumbnail`, { token }),
    /**
     * One page of a version, as the vault drew it (0.4.12, when
     * `features.page_previews`): a JPEG, 1600 px on its long edge. While it
     * is being drawn the answer is `preview_pending` (retriable, with
     * Retry-After); a file or page the vault does not draw is `no_preview`;
     * an Essential or an "only me" document asks for a step-up first.
     */
    page: (token: string, versionId: string, n: number): Promise<ResponseLike> =>
      raw(`/api/v1/versions/${versionId}/pages/${n}`, { token }),

    // ---------------------------------------------- collections (0.5.12)
    /**
     * Collections of documents (when `features.collections`): every collection the caller may
     * see, each with `item_count`, how many of its documents they can see.
     * A viewer is given none.
     */
    collections: (token: string) =>
      request<{ items: CollectionView[] }>('/api/v1/collections', { token }),
    /** A collection made by the caller (owners, adults and teens), for an audience they are in. */
    createCollection: (
      token: string,
      body: { name: string; audience: CollectionAudience; description?: string | null },
    ) => request<CollectionDetail>('/api/v1/collections', { method: 'POST', body, token }),
    /**
     * One collection, with a page of the documents in it the caller can see, in
     * the order they were put there: 50 unless `limit` says (200 at most),
     * from the start or after `cursor`, the last page's `next_cursor`.
     * `item_count` is all of them. A cursor whose document has since left
     * the collection, or the caller's sight, is `422`: start again.
     */
    getCollection: (
      token: string,
      id: string,
      page: { limit?: number; cursor?: string | null } = {},
    ) => request<CollectionDetail>(`/api/v1/collections/${enc(id)}${qs(page)}`, { token }),
    /**
     * Its name, words or audience, by its maker while they are in its
     * audience (`403` once they are not), made to the collection they saw: pass
     * its `etag`, and a newer one answers `409 conflict`.
     */
    updateCollection: (token: string, id: string, body: CollectionInput, etag?: string) =>
      request<CollectionDetail>(`/api/v1/collections/${enc(id)}`, {
        method: 'PATCH',
        body,
        token,
        ...(etag ? { headers: { 'if-match': etag } } : {}),
      }),
    /**
     * Gone for everybody: by its maker, whatever their role now, or by an
     * owner when nobody may change it any more — its maker is outside its
     * audience, or has no sign-in. Anybody else in its audience is `403`.
     */
    deleteCollection: (token: string, id: string) =>
      request<void>(`/api/v1/collections/${enc(id)}`, { method: 'DELETE', token }),
    /**
     * Documents put in a collection by its maker, at the end: each one the maker
     * can see, or `404` and none is put in. The answer is the collection's first
     * page.
     *
     * 0.9.0 (H1a, `features.sensitive_protects`): a sensitive document that
     * a link keeping up with the collection would send outside the family
     * is refused `409 sensitive_confirm` — its message the question to
     * ask — and nothing is put in, unless `confirm_sensitive` says the
     * person was asked.
     */
    addToCollection: (
      token: string,
      id: string,
      documentIds: string[],
      opts: { confirm_sensitive?: boolean } = {},
    ) =>
      request<CollectionDetail>(`/api/v1/collections/${enc(id)}/items`, {
        method: 'POST',
        body: {
          document_ids: documentIds,
          ...(opts.confirm_sensitive === true ? { confirm_sensitive: true } : {}),
        },
        token,
      }),
    removeFromCollection: (token: string, id: string, documentId: string) =>
      request<void>(`/api/v1/collections/${enc(id)}/items/${enc(documentId)}`, {
        method: 'DELETE',
        token,
      }),
    /** The collections a document is in, of those the caller may see. */
    documentCollections: (token: string, documentId: string) =>
      request<{ items: CollectionView[] }>(`/api/v1/documents/${enc(documentId)}/collections`, {
        token,
      }),

    // ---------------------------------- a collection from a checklist (0.9.0, C1)
    /**
     * The checklist kept on a collection, matched again for the caller (when
     * `features.collection_checklist`): `saved_at` null and no items when none
     * is kept. The family who see the collection; a viewer or a guest is `403`.
     */
    collectionChecklist: (token: string, id: string) =>
      request<CollectionChecklist>(`/api/v1/collections/${enc(id)}/checklist`, { token }),
    /**
     * A list read with plain rules, or items as the person set them, and
     * matched against what the caller may see: nothing is written. The
     * collection's maker only (`403` otherwise); `503 checklist_unavailable`
     * when the list could not be read in time — try again.
     */
    checkChecklist: (token: string, id: string, body: ChecklistInput) =>
      request<CollectionChecklist>(`/api/v1/collections/${enc(id)}/checklist`, {
        method: 'POST',
        body,
        token,
      }),
    /** The checklist kept on the collection, by its maker: the answer is it, matched. */
    saveChecklist: (token: string, id: string, items: ChecklistItem[]) =>
      request<CollectionChecklist>(`/api/v1/collections/${enc(id)}/checklist`, {
        method: 'PUT',
        body: { items },
        token,
      }),
    /**
     * The documents ticked, put in by the collection's own rules: each the
     * maker may see, out of the Trash and not in it already; the others in
     * `skipped`, with why. Who else will now see them is `warnings`.
     */
    addFromChecklist: (token: string, id: string, documentIds: string[]) =>
      request<ChecklistAdded>(`/api/v1/collections/${enc(id)}/checklist/add`, {
        method: 'POST',
        body: { document_ids: documentIds },
        token,
      }),

    // ----------------------------------------- a collection's managers (0.9.0)
    /**
     * Who manages a collection besides its maker, and — for a caller who may
     * choose managers — who else could (when `features.collection_managers`).
     * The family who see it; a viewer or a guest is `403`.
     */
    collectionManagers: (token: string, id: string) =>
      request<CollectionManagers>(`/api/v1/collections/${enc(id)}/managers`, { token }),
    /**
     * Somebody made a manager, each switch off unless said: by its maker, or
     * a manager who may choose managers and has each switch they give
     * (`403` otherwise). Somebody who cannot see it, a viewer or a guest is
     * `422`; one already a manager `409`.
     */
    addCollectionManager: (
      token: string,
      id: string,
      body: CollectionManagerInput & { member_id: string },
    ) =>
      request<CollectionManagers>(`/api/v1/collections/${enc(id)}/managers`, {
        method: 'POST',
        body,
        token,
      }),
    /** What a manager may do, changed: only switches the caller has may be turned on. */
    updateCollectionManager: (
      token: string,
      id: string,
      memberId: string,
      body: Omit<CollectionManagerInput, 'member_id'>,
    ) =>
      request<CollectionManagers>(`/api/v1/collections/${enc(id)}/managers/${enc(memberId)}`, {
        method: 'PATCH',
        body,
        token,
      }),
    /** A manager taken away; never its maker (`422`). */
    removeCollectionManager: (token: string, id: string, memberId: string) =>
      request<void>(`/api/v1/collections/${enc(id)}/managers/${enc(memberId)}`, {
        method: 'DELETE',
        token,
      }),

    // ------------------------------------------------ offline (0.4.13)
    /**
     * Keeping Essentials on this phone (when `features.offline_essentials`):
     * the password again, for at most 30 days. `401 invalid_credentials`
     * for a wrong one; 403 for viewers; 422 from a session with no
     * installation id (only an app keeps documents).
     */
    offlineGrant: (token: string, password: string, includePrivate = false) =>
      request<OfflineGrant>('/api/v1/offline/grant', {
        method: 'POST',
        token,
        body: { password, include_private: includePrivate },
      }),
    endOfflineGrant: (token: string) =>
      request<void>('/api/v1/offline/grant', { method: 'DELETE', token }),
    /** Everything this phone may keep, complete: what is not here is to be removed. */
    offlineEssentials: (token: string) =>
      request<OfflineSet>('/api/v1/offline/essentials', { token }),
    /** A page for the phone's copy: 403 offline_grant_required without a grant. */
    offlinePage: (token: string, versionId: string, n: number): Promise<ResponseLike> =>
      raw(`/api/v1/offline/pages/${versionId}/${n}`, { token }),
    /** What was opened while there was no connection; each event is recorded once. */
    offlineOpens: (token: string, events: OfflineOpen[]) =>
      request<OfflineOpensResult>('/api/v1/offline/opens', {
        method: 'POST',
        token,
        body: { events },
      }),

    // ------------------------------------------------------------ finding
    search: (token: string, q: string, params: Params = {}) =>
      request<SearchResult>(`/api/v1/search${qs({ q, ...params })}`, { token }),
    /** The second pass: the caller's own sealed documents (FND-08). */
    searchSealed: (token: string, handle: string) =>
      request<{ items: SearchHit[]; searched: number }>(
        `/api/v1/search/sealed?token=${enc(handle)}`,
        {
          token,
        },
      ),
    suggestions: (token: string, dismissed = false) =>
      request<{
        items: SuggestionView[];
        profile_answered: boolean | null;
        dismissed_count: number;
      }>(`/api/v1/suggestions${dismissed ? '?dismissed=true' : ''}`, { token }),
    dismissSuggestion: (token: string, key: string) =>
      request<void>(`/api/v1/suggestions/${enc(key)}/dismiss`, { method: 'POST', token }),
    restoreSuggestion: (token: string, key: string) =>
      request<void>(`/api/v1/suggestions/${enc(key)}/dismiss`, { method: 'DELETE', token }),

    // ----------------------------------------------------------- reminders
    /**
     * The caller's reminders; with `documentId` (0.9.0, H3), one
     * document's alone — none for one they cannot see. An older vault
     * ignores it and answers them all: filter by `document_id` to be sure.
     */
    reminders: (token: string, state: 'due' | 'upcoming' | 'all' = 'all', documentId?: string) =>
      request<{ items: ReminderView[] }>(
        `/api/v1/reminders?state=${state}${documentId ? `&document_id=${enc(documentId)}` : ''}`,
        { token },
      ),
    snoozeReminder: (token: string, id: string, until: string) =>
      request<ReminderView>(`/api/v1/reminders/${id}/snooze`, {
        method: 'POST',
        body: { until },
        token,
      }),
    acknowledgeReminder: (token: string, id: string) =>
      request<ReminderView>(`/api/v1/reminders/${id}/acknowledge`, { method: 'POST', token }),
    /**
     * A reminder the caller sets themselves (`reminder.manage`) on a
     * document they can see, out of the Trash: on `fire_at` (`YYYY-MM-DD`),
     * with a note of at most 500 characters if they say, and repeating if
     * `recurrence` says (`monthly`, `quarterly`, `annual`, `every:Nm`).
     * `201` with it: `due` if the day has come on the family's calendar,
     * else `scheduled`. A document no longer needed is `409
     * no_longer_needed`; one they cannot see, `404`.
     *
     * `review: true` (0.9.0, H3) is a yearly review on an advance
     * directive, a healthcare proxy or a HIPAA authorization (else `422`,
     * `detail: 'review'`): repeating every year, its note the vault's
     * ("Yearly review"), one open a document — asked again, the one there
     * is. `deleteReminder` turns it off.
     */
    createReminder: (
      token: string,
      body: {
        document_id: string;
        fire_at: string;
        note?: string | null;
        recurrence?: string | null;
        review?: boolean;
      },
    ) => request<ReminderView>('/api/v1/reminders', { method: 'POST', body, token }),
    /**
     * One the caller set themselves (`kind: 'manual'`), removed (`204`):
     * never one made from a document's dates, which is `404` as one they
     * cannot see is.
     */
    deleteReminder: (token: string, id: string) =>
      request<void>(`/api/v1/reminders/${enc(id)}`, { method: 'DELETE', token }),
    /**
     * An owner's reminders that somebody has turned 13 and may now have a
     * sign-in of their own (after 0.7.0): each due one, while they may
     * still be invited. Anybody else is `403`; an older vault, `404`.
     */
    personReminders: (token: string) =>
      request<{ items: PersonReminderView[] }>('/api/v1/reminders/people', { token }),
    /** An owner done with one of those: it is not made again (`204`). */
    dismissPersonReminder: (token: string, id: string) =>
      request<void>(`/api/v1/reminders/people/${enc(id)}/dismiss`, { method: 'POST', token }),

    // ------------------------------------------- caregivers (0.9.0, H1b)
    /**
     * The caller's own caregiver grants (`features.caregivers`): those
     * about them, and those they are caregiver in.
     */
    myCaregivers: (token: string) => request<MyCaregivers>('/api/v1/caregivers', { token }),
    /**
     * A person's caregivers, for the person, an owner, or a caregiver of
     * theirs (`403` for anybody else); who may be named, when the caller may.
     */
    caregiversOf: (token: string, memberId: string) =>
      request<PersonCaregivers>(`/api/v1/members/${enc(memberId)}/caregivers`, { token }),
    /**
     * "Let them see my medical papers": by the person, or an owner for
     * somebody without a sign-in (kept once the person says so). `422
     * caregiver_not_eligible` for somebody who may not be one.
     */
    nameCaregiver: (token: string, memberId: string, caregiverMemberId: string) =>
      request<CaregiverGrantView>(`/api/v1/members/${enc(memberId)}/caregivers`, {
        method: 'POST',
        body: { caregiver_member_id: caregiverMemberId },
        token,
      }),
    /** The person keeps a caregiver an owner named: their Only me medical papers included. */
    keepCaregiver: (token: string, memberId: string, caregiverMemberId: string) =>
      request<CaregiverGrantView>(
        `/api/v1/members/${enc(memberId)}/caregivers/${enc(caregiverMemberId)}/keep`,
        { method: 'POST', token },
      ),
    /** Revoked by the person (or an owner, for somebody without a sign-in), or given up by the caregiver: `204`. */
    revokeCaregiver: (token: string, memberId: string, caregiverMemberId: string) =>
      request<void>(
        `/api/v1/members/${enc(memberId)}/caregivers/${enc(caregiverMemberId)}/revoke`,
        { method: 'POST', token },
      ),
    /** Who looked at which of the caller's papers as their caregiver, newest first: theirs alone. */
    caregiverLooks: (token: string, memberId: string) =>
      request<{ items: CaregiverLook[] }>(`/api/v1/members/${enc(memberId)}/caregiver-views`, {
        token,
      }),
    /** The turning-18 questions waiting for the caller: their own, and an owner's to ask in person. */
    grownUpQuestions: (token: string) =>
      request<{ items: GrownUpQuestionView[] }>('/api/v1/grown-up/questions', { token }),
    /** The answer, once and final: `409 already_answered` after; Only me by the person alone. */
    answerGrownUp: (token: string, memberId: string, answer: GrownUpAnswerChoice) =>
      request<GrownUpAnswerResult>(`/api/v1/members/${enc(memberId)}/grown-up-answer`, {
        method: 'POST',
        body: { answer },
        token,
      }),

    // ------------------------------------------ emergency information (H4)
    /**
     * A person's emergency information (`features.emergency_info`), as the
     * caller may see it: the person, the owners, its audience, a live
     * caregiver. `404` for anybody else, the same as for nobody.
     */
    emergencyOf: (token: string, memberId: string) =>
      request<EmergencyView>(`/api/v1/members/${enc(memberId)}/emergency`, { token }),
    /**
     * The whole page, made from the version read (`If-Match`): a newer one
     * is `409 conflict`. The person, and the owners; `403` for anybody else
     * who may read it.
     */
    saveEmergency: (
      token: string,
      memberId: string,
      fields: EmergencyFields,
      version?: number | null,
    ) =>
      request<EmergencyView>(`/api/v1/members/${enc(memberId)}/emergency`, {
        method: 'PUT',
        body: { fields },
        token,
        ...(version !== undefined && version !== null
          ? { headers: { 'if-match': `"${version}"` } }
          : {}),
      }),
    /**
     * Who sees the page besides the person and the owners: the person's to
     * choose, signed in as a grown-up; an owner's for anybody else (`403`).
     */
    setEmergencyAudience: (token: string, memberId: string, body: EmergencyAudienceInput) =>
      request<EmergencyView>(`/api/v1/members/${enc(memberId)}/emergency/audience`, {
        method: 'PUT',
        body,
        token,
      }),
    /** A person's clinician's links, each with every opening: theirs and the owners' (`404` otherwise). */
    emergencyLinks: (token: string, memberId: string) =>
      request<EmergencyLinks>(`/api/v1/members/${enc(memberId)}/emergency/links`, { token }),
    /**
     * A clinician's link: the parts ticked, for hours (4 unless said, 24 at
     * most), with a share link's factors. Asks to confirm it's you
     * (`step_up_required`, `share_emergency`). The link and its PIN or
     * password are here, once.
     */
    makeEmergencyLink: (token: string, memberId: string, body: EmergencyLinkInput) =>
      request<CreatedShare>(`/api/v1/members/${enc(memberId)}/emergency/links`, {
        method: 'POST',
        body,
        token,
      }),
    /** Taken back by the person or an owner: `204`. */
    revokeEmergencyLink: (token: string, memberId: string, linkId: string) =>
      request<void>(`/api/v1/members/${enc(memberId)}/emergency/links/${enc(linkId)}`, {
        method: 'DELETE',
        token,
      }),

    // ------------------------------------------------------- notifications
    pushKey: () => request<PushKey>('/api/v1/notifications/push-key'),
    devices: (token: string) => request<{ items: DeviceRow[] }>('/api/v1/devices', { token }),
    registerDevice: (
      token: string,
      body: {
        endpoint: string;
        keys: { p256dh: string; auth: string };
        label?: string;
        /** 0.4.14: 'unified_push' for the phone app's distributor. */
        kind?: 'web_push' | 'unified_push';
      },
    ) => request<{ id: string }>('/api/v1/devices', { method: 'POST', body, token }),
    /** A test push to one of your own devices (0.4.14). */
    testDevice: (token: string, id: string) =>
      request<{ queued: boolean }>(`/api/v1/devices/${encodeURIComponent(id)}/test`, {
        method: 'POST',
        token,
      }),
    removeDevice: (token: string, endpoint: string) =>
      request<void>('/api/v1/devices', { method: 'DELETE', body: { endpoint }, token }),
    preferences: (token: string) =>
      request<Preferences>('/api/v1/notifications/preferences', { token }),
    updatePreferences: (token: string, body: Partial<Preferences>) =>
      request<Preferences>('/api/v1/notifications/preferences', { method: 'PUT', body, token }),
    /**
     * Neutral wording in notifications and email (`features.neutral_wording`,
     * H2): the household's choice, an owner's to read and change — `403` to
     * anybody else. Naming more documents than before asks step-up
     * `neutral_wording`; naming fewer never does.
     */
    neutralWording: (token: string) =>
      request<NeutralWordingView>('/api/v1/household/neutral-wording', { token }),
    setNeutralWording: (token: string, body: NeutralWordingInput) =>
      request<NeutralWordingView>('/api/v1/household/neutral-wording', {
        method: 'PUT',
        body,
        token,
      }),
    /**
     * Each person's own wording for what is sent to them (H2): as the
     * household says, or Health, Sensitive or All besides it — a line is
     * neutral when the household's choice or theirs says so, and
     * `in_effect` lists what applies. A change that names more to them asks
     * step-up `neutral_wording`.
     */
    myWording: (token: string) =>
      request<MyWordingView>('/api/v1/notifications/wording', { token }),
    setMyWording: (token: string, body: MyWordingInput) =>
      request<MyWordingView>('/api/v1/notifications/wording', { method: 'PUT', body, token }),
    smtp: (token: string) => request<SmtpView>('/api/v1/notifications/smtp', { token }),
    smtpProviders: (token: string) =>
      request<SmtpProvider[]>('/api/v1/notifications/smtp/providers', { token }),
    saveSmtp: (token: string, body: SmtpInput) =>
      request<SmtpView>('/api/v1/notifications/smtp', { method: 'PUT', body, token }),
    testSmtp: (token: string) =>
      request<{ ok: boolean; message: string }>('/api/v1/notifications/smtp/test', {
        method: 'POST',
        token,
      }),

    // ------------------------------------------------------------- sharing
    /**
     * `expires_at`, `permission`, `max_opens` and `max_downloads` only to a
     * vault with `features.share_options` (5.18); `expires_in_days` to any.
     */
    share: (token: string, documentId: string, body: ShareInput) =>
      request<CreatedShare>(`/api/v1/documents/${documentId}/share`, {
        method: 'POST',
        body,
        token,
      }),
    /**
     * What the share sheet offers for a collection (5.19, `features.collection_shares`):
     * the documents in it the caller can see, each ticked or not, with why.
     * `403` for a teen or a viewer; `422 collection_only_me` for an Only me one.
     */
    collectionSharePreview: (token: string, collectionId: string) =>
      request<CollectionSharePreview>(`/api/v1/collections/${enc(collectionId)}/share-preview`, {
        token,
      }),
    /**
     * A link to a collection (5.19): always asks to confirm it's you first
     * (`403 step_up_required`, action `share_collection`).
     */
    shareCollection: (token: string, collectionId: string, body: CollectionShareInput) =>
      request<CreatedShare>(`/api/v1/collections/${enc(collectionId)}/shares`, {
        method: 'POST',
        body,
        token,
      }),
    /** Every link the caller may know about: a document's, and since 5.19 a collection's. */
    shares: (token: string) => request<{ items: Share[] }>('/api/v1/shares', { token }),
    revokeShare: (token: string, id: string) =>
      request<void>(`/api/v1/shares/${id}`, { method: 'DELETE', token }),
    /**
     * Who opened a link, when (0.9.0, H5, `features.share_opens`): each
     * opening's time and the browser it was opened in, in words, newest
     * first; never an address. Its maker's, an owner's who sees it, and the
     * person's whose sensitive document it gives; `404 not_found` for
     * anybody else.
     */
    shareOpens: (token: string, id: string) =>
      request<ShareOpens>(`/api/v1/shares/${enc(id)}/opens`, { token }),
    /**
     * Every link to one document whose openings the caller may see (0.9.0,
     * H5, `features.share_opens`), newest first, each with its openings:
     * their own, any an owner sees, and — for the person a sensitive
     * document belongs to — every link to it, whoever made it.
     */
    documentLinkOpens: (token: string, documentId: string) =>
      request<DocumentLinkOpens>(`/api/v1/documents/${enc(documentId)}/link-opens`, { token }),
    /**
     * A link shown again (0.9.0, `features.share_reveal`): to the account
     * that made it, after confirming it's them (`403 step_up_required`,
     * action `reveal_share`), while `Share.revealable`. `404 not_found` for
     * anybody else's; `409 share_not_revealable` for one made before the
     * vault kept copies; `410 share_ended` for one that has ended.
     */
    revealShare: (token: string, id: string) =>
      request<RevealedShare>(`/api/v1/shares/${enc(id)}/reveal`, { method: 'POST', token }),
    /**
     * A link's properties changed by whoever made it (0.9.0, LK,
     * `features.link_changes`), while `Share.changeable`: only what is sent
     * changes. `version` (its `Share.version`) is sent as If-Match: `409
     * conflict` when it has moved on. A change that makes it reach further
     * asks to confirm it's you (`403 step_up_required`, action
     * `change_share`). `404 not_found` for anybody else's; `410 share_ended`
     * for one that has ended; `422 expiry_out_of_range` past `latest_end`.
     */
    changeShare: (token: string, id: string, body: ShareChangeInput, version?: number) =>
      request<ChangedShare>(`/api/v1/shares/${enc(id)}`, {
        method: 'PATCH',
        body,
        token,
        ...(version !== undefined ? { headers: { 'if-match': `"${version}"` } } : {}),
      }),
    /**
     * A link emailed to its recipient by the vault (0.9.0,
     * `features.share_link_email`), for whoever made it, while
     * `Share.emailable`: never with its PIN, password or code. `503
     * email_link_unavailable` without the operator's mail server; `422` for
     * an address that is not one; `404`, `409 share_not_revealable`, `410
     * share_ended` as reveal; `403 step_up_required` (`email_share`) after
     * the first 15 minutes; `429 email_link_limit` past 3 a link in a day.
     */
    emailShare: (token: string, id: string, body: ShareEmailInput) =>
      request<ShareEmailed>(`/api/v1/shares/${enc(id)}/email`, { method: 'POST', token, body }),
    /**
     * A link texted to its recipient by the vault (0.9.0-dev.69,
     * `features.link_texts`), for whoever made it, while `Share.textable`:
     * through the household's own text messages, never with its PIN,
     * password or code. `409 sms_not_set_up`, `409 sms_cap_reached`, `422
     * phone_number_invalid`, `503 sms_not_sent`; otherwise as `emailShare`
     * (`429 text_link_limit` past 3 a link in a day).
     */
    textShare: (token: string, id: string, body: LinkTextInput) =>
      request<LinkTexted>(`/api/v1/shares/${enc(id)}/text`, { method: 'POST', token, body }),
    sharePreview: (linkToken: string) => request<SharePreview>(`/api/v1/shared/${enc(linkToken)}`),
    openShare: (linkToken: string, pin?: string) =>
      request<SharedDocument>(`/api/v1/shared/${enc(linkToken)}/open`, {
        method: 'POST',
        body: pin ? { pin } : {},
      }),

    // ----------------------------------- a link, opened at /s (0.5.14)
    // The token goes in a body, never a path. Open gives this browser a
    // session cookie (for /api/v1/shared alone), which the vault keeps
    // only as a hash; everything after it is asked inside that session.
    /** What the page shows before Open. Nothing is counted or written down. */
    previewLink: (linkToken: string) =>
      request<ShareLinkPreview>('/api/v1/shared/preview', {
        method: 'POST',
        body: { token: linkToken },
      }),
    /**
     * Open: counted, written down, and a session for this browser. `secret`
     * is the PIN or, since 5.20, the password; `code` the emailed code. A
     * wrong one of either is `401` (`pin_wrong` for a PIN alone, otherwise
     * `secret_wrong`), in words that never say which; another browser than
     * the one a link for this device only was opened in is `403
     * other_device`.
     */
    unlockLink: (linkToken: string, secret?: string, code?: string) =>
      request<SharedSession>('/api/v1/shared/unlock', {
        method: 'POST',
        body: {
          token: linkToken,
          ...(secret ? { secret } : {}),
          ...(code ? { code } : {}),
        },
      }),
    /**
     * An emailed code (5.20, `features.share_email_code`), to the address the
     * sharer typed — the page never says one. Only the newest code works: a
     * new one ends the one before it. `429 code_limit` past 3 in 15 minutes
     * or 10 a day; `409 no_code_needed` for a link that asks for none; `403
     * other_device` from another browser than a link for one browser was
     * opened in; `503 email_code_unavailable` when the vault has no way to
     * send one (ask the sender for a new link); `503 code_not_sent`
     * (retriable, `Retry-After`) when its email could not be queued just
     * now — nothing was sent, the code before it still works, and the try is
     * not counted against the limit.
     */
    sendLinkCode: (linkToken: string) =>
      request<ShareCodeSent>('/api/v1/shared/code', {
        method: 'POST',
        body: { token: linkToken },
      }),
    /** What is open in this browser's session; `401 share_session_ended` when nothing is. */
    linkItems: () => request<SharedSession>('/api/v1/shared/items'),
    linkItemContentUrl: (documentId: string) =>
      http.url(`/api/v1/shared/items/${enc(documentId)}/content`),
    /**
     * What a link to download gives, as one ZIP (0.9.0, DL): a plain address
     * the browser follows, inside its session — everything, or only `ids`
     * (Download selected). `403 view_only` for a link to view;
     * `downloads_used_up` when none are left; `422 zip_too_large`.
     */
    /**
     * What a ZIP of them would refuse, asked first and counting nothing
     * (0.9.0, DL review): `403 view_only`, `403 downloads_used_up`, `422
     * zip_too_large`, `422 nothing_to_zip`, `404` for none the link gives.
     */
    linkItemsZipCheck: (ids?: readonly string[]) =>
      request<ZipCheck>(
        `/api/v1/shared/items/download/check${ids && ids.length ? `?ids=${ids.map(enc).join(',')}` : ''}`,
      ),
    linkItemsZipUrl: (ids?: readonly string[]) =>
      http.url(
        `/api/v1/shared/items/download${ids && ids.length ? `?ids=${ids.map(enc).join(',')}` : ''}`,
      ),
    /** A note on a link to download, as a Markdown file (0.9.0, DL): a plain address. */
    linkItemNoteFileUrl: (documentId: string) =>
      http.url(`/api/v1/shared/items/${enc(documentId)}/note/download`),
    /** A note's words on a link's page (0.9.0, N1): an item with `note: true`. */
    linkItemNote: (documentId: string) =>
      request<SharedNote>(`/api/v1/shared/items/${enc(documentId)}/note`),
    /** A view-only link's page (5.18): a JPEG drawn with whom the link is for. */
    linkItemPageUrl: (documentId: string, n: number) =>
      http.url(`/api/v1/shared/items/${enc(documentId)}/pages/${n}`),

    // ---------------------------- a connected app's link (0.9.0, APP3)
    /**
     * What a connected app's link opened in this browser shows (the `/a`
     * page): `410 link_ended` when there is no session, `403
     * link_other_address` from another network. The link's own address
     * opened it: since 0.9.0-dev.68 a page (GET) with an Open button,
     * whose one click (a POST) is the open.
     * `opened_on` is the day it was opened, for the page's watermark.
     */
    appLinkSession: () => request<AppLinkSession>('/api/v1/app-links/session'),
    /** One page of it, as the vault drew it: a JPEG, inside the session. */
    appLinkPageUrl: (n: number) => http.url(`/api/v1/app-links/session/pages/${n}`),

    // ------------------------------------------- after a restore (0.5.14)
    /**
     * What a restore paused that the caller may decide about: for an owner,
     * to turn back on or take back; for anybody else, their own links, only
     * to take back.
     */
    afterRestore: (token: string) =>
      request<{
        links: Share[];
        upload_requests?: UploadRequestView[];
        /** The sign-ins it paused (5.28), an owner's to turn back on; absent from older vaults. */
        sign_ins?: PausedSignIn[];
      }>('/api/v1/after-restore', {
        token,
      }),
    /** Owners only (`restore.review`): anybody else is `403 forbidden`. */
    resumeShare: (token: string, id: string, opts: { confirm_sensitive?: boolean } = {}) =>
      request<Share>(`/api/v1/shares/${id}/resume`, {
        method: 'POST',
        // 0.9.0 (H1a): one that gives sensitive documents is `409
        // sensitive_confirm` unless the person was asked.
        ...(opts.confirm_sensitive === true ? { body: { confirm_sensitive: true } } : {}),
        token,
      }),
    /**
     * A document made sensitive while links outside the family still give
     * it (0.9.0, H1a, after an edit's `sensitive_still_shared`): its own
     * links taken back, collections' links made to leave it out.
     */
    stopSharing: (token: string, documentId: string) =>
      request<StopSharing>(`/api/v1/documents/${enc(documentId)}/stop-sharing`, {
        method: 'POST',
        token,
      }),

    // ------------------------------- asking to be sent documents (0.5.21)
    // Owners and adults; a teen or a viewer is answered 404, as if there
    // were no such thing. The link and a made-up password are in the
    // answer to making one, and nowhere else.
    createUploadRequest: (token: string, body: UploadRequestInput) =>
      request<CreatedUploadRequest>('/api/v1/upload-requests', { method: 'POST', body, token }),
    uploadRequests: (token: string) =>
      request<{ items: UploadRequestView[]; email_code_available: boolean }>(
        '/api/v1/upload-requests',
        { token },
      ),
    revokeUploadRequest: (token: string, id: string) =>
      request<void>(`/api/v1/upload-requests/${enc(id)}`, { method: 'DELETE', token }),
    /**
     * A request's link emailed to its recipient by the vault (0.9.0, LK,
     * `features.upload_request_email`), for whoever asked, while
     * `UploadRequestView.emailable`: never with its password or a code, nor
     * what it asks for. As `emailShare`: `503 email_link_unavailable`, `422`,
     * `404`, `409 request_not_revealable`, `409 request_paused`, `410
     * request_ended`, `403 step_up_required` (`email_share`) after the
     * first 15 minutes, `429 email_link_limit`.
     */
    emailUploadRequest: (token: string, id: string, body: ShareEmailInput) =>
      request<ShareEmailed>(`/api/v1/upload-requests/${enc(id)}/email`, {
        method: 'POST',
        token,
        body,
      }),
    /**
     * A request's link texted to its recipient by the vault (0.9.0-dev.69,
     * `features.link_texts`), for whoever asked, while
     * `UploadRequestView.textable`: as `textShare`.
     */
    textUploadRequest: (token: string, id: string, body: LinkTextInput) =>
      request<LinkTexted>(`/api/v1/upload-requests/${enc(id)}/text`, {
        method: 'POST',
        token,
        body,
      }),
    /**
     * A request's link shown again to whoever asked (0.9.0, LK), while
     * `UploadRequestView.revealable`, after confirming it's them (`403
     * step_up_required`, action `reveal_share`). `404 not_found` for anybody
     * else's; `409 request_not_revealable` for one made before the vault
     * kept copies; `410 request_ended`.
     */
    revealUploadRequest: (token: string, id: string) =>
      request<RevealedUploadRequest>(`/api/v1/upload-requests/${enc(id)}/reveal`, {
        method: 'POST',
        token,
      }),
    /**
     * A request's properties changed by whoever asked (0.9.0, LK), while
     * `UploadRequestView.changeable`: as `changeShare`, If-Match its version.
     */
    changeUploadRequest: (
      token: string,
      id: string,
      body: UploadRequestChangeInput,
      version?: number,
    ) =>
      request<ChangedUploadRequest>(`/api/v1/upload-requests/${enc(id)}`, {
        method: 'PATCH',
        body,
        token,
        ...(version !== undefined ? { headers: { 'if-match': `"${version}"` } } : {}),
      }),
    /** After a restore, owners only (`restore.review`). */
    resumeUploadRequest: (token: string, id: string) =>
      request<UploadRequestView>(`/api/v1/upload-requests/${enc(id)}/resume`, {
        method: 'POST',
        token,
      }),

    // The sender's page, /drop#<token>: the token in a body, never a path.
    // Open gives this browser a session cookie for /api/v1/drop alone.
    /** Whose vault and who asked, and what Open asks for. Nothing is counted. */
    dropPreview: (linkToken: string) =>
      request<DropPreview>('/api/v1/drop/preview', { method: 'POST', body: { token: linkToken } }),
    /** An emailed code, to the address the requester gave (operator mail only). */
    dropCode: (linkToken: string) =>
      request<DropCodeSent>('/api/v1/drop/code', { method: 'POST', body: { token: linkToken } }),
    /**
     * Open: counted, and a session for this browser. `pin` for a request
     * that asks for one (0.9.0-dev.69, `protection` includes `pin`).
     */
    dropUnlock: (
      linkToken: string,
      secrets: { pin?: string; password?: string; code?: string } = {},
    ) =>
      request<DropSession>('/api/v1/drop/unlock', {
        method: 'POST',
        body: { token: linkToken, ...secrets },
      }),
    // Inside an opened request, the page names it (its `request_id`): a
    // browser may have two open, each with its own session cookie.
    dropSession: (requestId: string) =>
      request<DropSession>('/api/v1/drop/session', { headers: dropHeaders(requestId) }),
    /**
     * Where a file is sent, multipart: an optional `item_id`, then `file`,
     * with `X-FDV-Drop-Request` (`dropHeaders`).
     */
    dropFilesUrl: () => http.url('/api/v1/drop/files'),
    dropRemoveFile: (requestId: string, id: string) =>
      request<void>(`/api/v1/drop/files/${enc(id)}`, {
        method: 'DELETE',
        headers: dropHeaders(requestId),
      }),
    dropFinish: (requestId: string, note?: string) =>
      request<DropFinished>('/api/v1/drop/finish', {
        method: 'POST',
        body: note ? { note } : {},
        headers: dropHeaders(requestId),
      }),

    // ------------------------------- incoming: look before it is filed (5.23)
    // When `features.upload_requests`. Owners and adults who review what
    // came in; a teen or a viewer is answered 404, as if there were nothing.
    /** The files waiting for the reader, newest first. Nothing here is a document yet. */
    incoming: (token: string) =>
      request<{ items: IncomingFileView[] }>('/api/v1/incoming', { token }),
    /**
     * A page the vault drew for review: a JPEG. While it is being drawn,
     * `preview_pending` (retriable); a kind it does not draw, `no_preview`.
     */
    incomingPage: (token: string, id: string, n: number): Promise<ResponseLike> =>
      raw(`/api/v1/incoming/${enc(id)}/pages/${n}`, { token }),
    /**
     * A copy of the file, to look at it: an attachment, under its own name
     * with the ending its bytes say; `X-FDV-Scan: unscanned` (and a
     * Warning) when it was not scanned for viruses. Written in the activity log.
     */
    incomingContent: (token: string, id: string): Promise<ResponseLike> =>
      raw(`/api/v1/incoming/${enc(id)}/content`, { token }),
    /**
     * Files it: a new document with these details, checked as a capture's
     * are, or a new version of `into_document_id` (and nothing else beside
     * it). `404` for a document the reader cannot see or change; `409
     * already_decided` once somebody has filed or refused it; `409
     * incoming_not_ready` (retriable) while it is still being got ready.
     */
    acceptIncoming: (token: string, id: string, body: IncomingAcceptInput) =>
      request<IncomingAccepted>(`/api/v1/incoming/${enc(id)}/accept`, {
        method: 'POST',
        body,
        token,
      }),
    /** Refuses it: its bytes are removed. `409 already_decided` once decided. */
    rejectIncoming: (token: string, id: string) =>
      request<void>(`/api/v1/incoming/${enc(id)}/reject`, { method: 'POST', token }),

    // ------------------------------- many documents at once (Phase 6, I1)
    // When `features.batches`. Whoever may add documents (a viewer or a
    // guest is refused, 403); a batch and its items are its uploader's
    // alone until accepted (404 for anybody else's).
    /** A batch of the caller's own: an optional name, and defaults that fill only blanks. */
    createBatch: (token: string, body: BatchInput = {}) =>
      request<BatchDetail>('/api/v1/batches', { method: 'POST', body, token }),
    /**
     * The caller's batches, newest first, each with how many are waiting; with
     * `levels` (`features.batch_review`), each batch's waiting items counted by
     * level, which opens what each item's pages proposed.
     */
    batches: (token: string, opts: { levels?: boolean } = {}) =>
      request<{ items: BatchView[] }>(`/api/v1/batches${opts.levels ? '?with=levels' : ''}`, {
        token,
      }),
    /**
     * How many of the caller's own items wait, every batch together: what
     * the Inbox counts, in one count rather than the whole list. A vault
     * without it answers 404, or 422 (a 0.7.0 candidate, rc.2 or before,
     * takes `counts` for a batch's id): then sum `counts.waiting` over
     * `batches()`, as before.
     */
    batchCounts: (token: string) =>
      request<BatchWaitingCounts>('/api/v1/batches/counts', { token }),
    /** One batch, and its items not removed, oldest first, each with what it duplicates. */
    batch: (token: string, id: string) =>
      request<BatchDetail>(`/api/v1/batches/${enc(id)}`, { token }),
    /** Its name and defaults: what is sent changes, the rest stays. */
    updateBatch: (token: string, id: string, body: BatchInput) =>
      request<BatchDetail>(`/api/v1/batches/${enc(id)}`, { method: 'PATCH', body, token }),
    /** What is undecided in it removed, its bytes too; and the batch. Accepted items stay documents. */
    removeBatch: (token: string, id: string) =>
      request<void>(`/api/v1/batches/${enc(id)}`, { method: 'DELETE', token }),
    /**
     * One file into a batch, multipart as `file` (`422 batch_full` past
     * BATCH_MAX_FILES, `413 too_large`, `415 unsupported_type`, `409
     * batch_ended`). A browser that shows progress sends it itself, with
     * XMLHttpRequest, to `batchItemsUrl`. With an Idempotency-Key, kept for
     * the file until it arrives, a file sent again after its answer was lost
     * is answered with the item it made (`idempotent-replayed`), never a
     * second; `409 upload_in_progress` while the first try is on its way.
     * With `relativePath` (0.8.0, `features.folder_suggestions` only: an
     * older vault refuses it), the folders it was in under the folder chosen
     * — folders only, "Passports/Ahmed", 4,096 bytes at most (a last
     * segment equal to the file's name is dropped): kept sealed, given back
     * to the uploader as the item's `folder`, and read for what it suggests
     * (`from: 'folder'`).
     */
    addBatchItem: (
      token: string,
      batchId: string,
      file: CaptureFile,
      idempotencyKey?: string,
      opts: { relativePath?: string | null } = {},
    ) =>
      request<BatchItemView>(`/api/v1/batches/${enc(batchId)}/items`, {
        method: 'POST',
        upload: batchItemUpload(file, opts.relativePath),
        token,
        ...(idempotencyKey ? { headers: { 'idempotency-key': idempotencyKey } } : {}),
      }),
    batchItemsUrl: (batchId: string) => http.url(`/api/v1/batches/${enc(batchId)}/items`),
    /** Removed, as a refused file is: its bytes and pages go. `409 already_decided` once decided. */
    removeBatchItem: (token: string, batchId: string, itemId: string) =>
      request<void>(`/api/v1/batches/${enc(batchId)}/items/${enc(itemId)}`, {
        method: 'DELETE',
        token,
      }),
    /**
     * Filed as a new document with every detail a capture takes, and a
     * collection; a detail left out takes the batch's default. Or (0.8.0,
     * `features.batch_versions`) with `into_document_id`, added as a new
     * version of that document, with only its `issued`, `expires` and
     * `identifier`: answered with `undo_until`, taken back by
     * `undoAcceptReady`.
     */
    acceptBatchItem: (token: string, batchId: string, itemId: string, body: BatchAcceptInput) =>
      request<BatchAccepted>(`/api/v1/batches/${enc(batchId)}/items/${enc(itemId)}/accept`, {
        method: 'POST',
        body,
        token,
      }),
    /**
     * Accept all Ready (I3, `features.batch_review`): every item Ready now —
     * those named that still are, or all of them up to ACCEPT_READY_MAX —
     * each filed as its untouched card would file it, item by item: what was
     * accepted, skipped (not Ready now, decided, not here) and failed, with
     * why; `more` when more are Ready than one request takes.
     */
    acceptReady: (token: string, batchId: string, body: BatchAcceptReadyInput = {}) =>
      request<BatchAcceptReadyResult>(`/api/v1/batches/${enc(batchId)}/accept-ready`, {
        method: 'POST',
        body,
        token,
      }),
    /**
     * Undo of Accept all Ready, for ACCEPT_UNDO_MINUTES: each document removed
     * for good and its item waiting again; kept, with why, when it is too
     * late or somebody has changed it since. An item added as a new version
     * (0.8.0) is taken back the same way: the version removed, the
     * document's dates and number as they were, and the document kept.
     */
    undoAcceptReady: (token: string, batchId: string, itemIds: string[]) =>
      request<BatchUndoResult>(`/api/v1/batches/${enc(batchId)}/accept-ready/undo`, {
        method: 'POST',
        body: { item_ids: itemIds },
        token,
      }),
    /** A page the worker drew: a JPEG; `preview_pending` while it is drawn, `no_preview` if none. */
    batchItemPage: (token: string, batchId: string, itemId: string, n: number) =>
      raw(`/api/v1/batches/${enc(batchId)}/items/${enc(itemId)}/pages/${n}`, { token }),
    /**
     * What the vault learned from the caller's corrections (I4,
     * `features.batch_learning`): the count — of their last `window`
     * accepted, how many needed no change — and their rules, theirs alone.
     */
    batchLearning: (token: string) => request<BatchLearning>('/api/v1/batches/learned', { token }),
    /** The caller's rules and count, forgotten. */
    forgetBatchLearning: (token: string) =>
      request<void>('/api/v1/batches/learned', { method: 'DELETE', token }),

    // ------------------------------------------- the scanner folder (S3)
    /**
     * An owner's view of the scanner folder (`features.watch_folder`, or to
     * say why it is not offered): the folder as the worker found it, on or
     * off, whose Inbox it fills, and whether it is paused and why.
     */
    watchFolder: (token: string) => request<WatchFolderView>('/api/v1/watch-folder', { token }),
    /** On or off, and whose Inbox: an owner's. `409 watch_folder_unavailable` while it is not offered. */
    setWatchFolder: (token: string, body: WatchFolderInput) =>
      request<WatchFolderView>('/api/v1/watch-folder', { method: 'PUT', body, token }),
    /**
     * Verify a folder for the scanner (0.9.0, O1), in the worker: `202` and
     * the check, asked after with `settingsCheck`. `422
     * watch_folder_path_refused` outside the folders it may be chosen
     * inside, or one of the vault's own.
     */
    verifyWatchFolder: (token: string, path: string) =>
      request<SettingsCheckView>('/api/v1/watch-folder/verify', {
        method: 'POST',
        body: { path },
        token,
      }),
    /** The folders inside one that may be chosen (O1), from the worker: `202` and the check. */
    browseWatchFolder: (token: string, path: string) =>
      request<SettingsCheckView>('/api/v1/watch-folder/browse', {
        method: 'POST',
        body: { path },
        token,
      }),
    /** A Verify, a browse or a Test of the mailbox (O1), as the worker answered it: an owner's. */
    settingsCheck: (token: string, id: string) =>
      request<SettingsCheckView>(`/api/v1/settings-checks/${enc(id)}`, { token }),
    /** "A scanned file couldn't be added": the caller's own. */
    watchNotices: (token: string) =>
      request<{ items: WatchNoticeView[] }>('/api/v1/watch-folder/notices', { token }),
    /** One of those, dismissed (`204`). */
    dismissWatchNotice: (token: string, id: string) =>
      request<void>(`/api/v1/watch-folder/notices/${enc(id)}/dismiss`, {
        method: 'POST',
        token,
      }),

    // ----------------------------------------------------- email in (S4)
    /**
     * An owner's view of email in (`features.email_ingest`, or to say why it is
     * not offered): the household mailbox as the worker has it, on or off,
     * the last problem, and the mail it left alone.
     */
    mailIn: (token: string) => request<MailInView>('/api/v1/mail-in', { token }),
    /** On or off: an owner's. `409 mail_in_unavailable` while it is not offered. */
    setMailIn: (token: string, body: MailInInput) =>
      request<MailInView>('/api/v1/mail-in', { method: 'PUT', body, token }),
    /**
     * The household mailbox, set up in Settings (0.9.0, O1): it overrides
     * the server's FDV_MAIL_IN_*. `password` left out keeps the one set; it
     * is never returned.
     */
    setMailInMailbox: (token: string, body: MailInMailboxInput) =>
      request<MailInView>('/api/v1/mail-in/mailbox', { method: 'PUT', body, token }),
    /** The household's own mailbox gone, password and all: the server's again (O1). */
    removeMailInMailbox: (token: string) =>
      request<MailInView>('/api/v1/mail-in/mailbox', { method: 'DELETE', token }),
    /** Test the mailbox (O1), in the worker, read-only: `202` and the check, asked after with `settingsCheck`. */
    testMailInMailbox: (token: string) =>
      request<SettingsCheckView>('/api/v1/mail-in/mailbox/test', { method: 'POST', token }),
    /** Where the caller emails documents, from which address, and whether it is confirmed. */
    myMailIn: (token: string) => request<MailInMine>('/api/v1/mail-in/me', { token }),
    /** A new code to confirm the caller's address, shown once; lasts a day. */
    newMailInCode: (token: string) =>
      request<MailInCode>('/api/v1/mail-in/me/code', { method: 'POST', token }),
    /** A code emailed to the caller's own address (with the operator's mail server), to type in. */
    emailMailInCode: (token: string) =>
      request<MailInEmailed>('/api/v1/mail-in/me/email-code', { method: 'POST', token }),
    /** That code, typed in: the address confirmed (`204`); `422` wrong, `410` expired or used up. */
    confirmMailIn: (token: string, code: string) =>
      request<void>('/api/v1/mail-in/me/confirm', { method: 'POST', body: { code }, token }),
    // ------------------------------------------- text messages (0.9.0, SMS1)
    /**
     * Whether the vault sends texts now (`features.sms_texts`): set up by an
     * owner, and a test passed. Anybody signed in; offer a mobile number only
     * when `ready`.
     */
    smsStatus: (token: string) => request<SmsStatusView>('/api/v1/sms/status', { token }),
    /**
     * Who sends the household's texts — SMS Gate, or (0.9.0-dev.71) Twilio,
     * `settings.provider` — and this month's texts: an owner's (`403` for
     * anybody else).
     */
    smsSettings: (token: string) => request<SmsSettingsView>('/api/v1/sms/settings', { token }),
    /**
     * SMS Gate, or (0.9.0-dev.71) Twilio with `provider: 'twilio'`, set up
     * or changed (the step-up first): saved untested when anything that
     * reaches the provider changed, the provider itself included, and the
     * other provider's settings cleared. `password` (SMS Gate) or
     * `auth_token` (Twilio) left out keeps the one set (`422
     * sms_password_needed` for a new address, sign-in or Account SID, or
     * another provider); neither is ever returned.
     */
    setSmsSettings: (token: string, body: SmsSettingsInput) =>
      request<SmsSettingsView>('/api/v1/sms/settings', { method: 'PUT', body, token }),
    /** The provider forgotten, password or Auth Token and all: no text is sent after. */
    removeSmsSettings: (token: string) =>
      request<SmsSettingsView>('/api/v1/sms/settings', { method: 'DELETE', token }),
    /**
     * A test text to `number`, through the settings saved: `ok` once the
     * provider has sent it (up to 20 seconds); then the vault sends other texts.
     */
    testSms: (token: string, number: string) =>
      request<SmsTestResult>('/api/v1/sms/settings/test', {
        method: 'POST',
        body: { number },
        token,
      }),
    /**
     * Settings → Backups (0.9.0-dev.76, `features.backup_offsite`): where the
     * nightly backups are copied off-site, and what became of the last copy.
     * An owner's (`403` for anybody else). Never the secret key, only
     * whether one is set.
     */
    offsiteBackup: (token: string) => request<OffsiteView>('/api/v1/backups/offsite', { token }),
    /**
     * The bucket saved (a passkey or a code first, `change_backups`): untested
     * and off when anything that reaches it changed. `secret_access_key` left
     * out keeps the one set (`422 offsite_secret_needed` for a new address,
     * bucket or access key).
     */
    setOffsiteBackup: (token: string, body: OffsiteInput) =>
      request<OffsiteView>('/api/v1/backups/offsite', { method: 'PUT', body, token }),
    /** Turned on (`409 offsite_untested` until a test passed) or off (`change_backups`). */
    setOffsiteBackupEnabled: (token: string, enabled: boolean) =>
      request<OffsiteView>('/api/v1/backups/offsite/enabled', {
        method: 'PUT',
        body: { enabled },
        token,
      }),
    /** A small file written under the prefix, listed and deleted: it must pass before turning on. */
    testOffsiteBackup: (token: string) =>
      request<OffsiteTestResult>('/api/v1/backups/offsite/test', { method: 'POST', token }),
    /** The bucket forgotten, secret and all (`change_backups`). Copies already there stay. */
    removeOffsiteBackup: (token: string) =>
      request<OffsiteView>('/api/v1/backups/offsite', { method: 'DELETE', token }),
    /**
     * Settings → System health (0.9.0, `features.security_health`): the
     * last backup and its copy off-site, the last restore drill, the
     * activity log's last check, and the day's failed sign-ins and sign-ins
     * used from two places. An owner's (`403` for anybody else); no passkey
     * or code asked. `securityHealthLines` (@fdv/shared) says it in words.
     */
    securityHealth: (token: string) =>
      request<SecurityHealthView>('/api/v1/household/health', { token }),
    /** Somebody's mobile number, masked: their own, or an owner's for anybody (`403` otherwise). */
    memberPhone: (token: string, memberId: string) =>
      request<MemberPhoneView>(`/api/v1/members/${encodeURIComponent(memberId)}/phone`, { token }),
    /**
     * A mobile number saved, unconfirmed, and a code texted to it (`409
     * sms_not_set_up`, `422 phone_number_invalid`, `429 phone_code_limit`).
     */
    setMemberPhone: (token: string, memberId: string, number: string) =>
      request<MemberPhoneView>(`/api/v1/members/${encodeURIComponent(memberId)}/phone`, {
        method: 'PUT',
        body: { number },
        token,
      }),
    /**
     * The code texted, typed back: the number confirmed (`422 phone_code_wrong`,
     * `409 phone_code_expired` or `phone_code_too_many`).
     */
    confirmMemberPhone: (token: string, memberId: string, code: string) =>
      request<MemberPhoneView>(`/api/v1/members/${encodeURIComponent(memberId)}/phone/confirm`, {
        method: 'POST',
        body: { code },
        token,
      }),
    /** A new code to the number saved, while it is unconfirmed. */
    resendMemberPhoneCode: (token: string, memberId: string) =>
      request<MemberPhoneView>(`/api/v1/members/${encodeURIComponent(memberId)}/phone/resend`, {
        method: 'POST',
        token,
      }),
    /** The mobile number removed. */
    removeMemberPhone: (token: string, memberId: string) =>
      request<MemberPhoneView>(`/api/v1/members/${encodeURIComponent(memberId)}/phone`, {
        method: 'DELETE',
        token,
      }),
    // ------------------------------------------- the local AI reader (0.9.0, R4)
    /**
     * The household's reading settings (`features.local_ai`): the local AI
     * on or off, and the server's endpoint as the workers found it — its
     * model and host, never set here (the operator's .env alone). An owner's
     * alone (`403` for anybody else).
     */
    localAiSettings: (token: string) =>
      request<LocalAiSettingsView>('/api/v1/household/reading', { token }),
    /** The local AI on or off for the household; on only while it is set up (`409 local_ai_unavailable`). */
    setLocalAi: (token: string, body: Pick<LocalAiSettingsView, 'local_ai'>) =>
      request<LocalAiSettingsView>('/api/v1/household/reading', { method: 'PUT', body, token }),
    /**
     * For whoever adds papers (`features.local_ai`): whether this
     * household's batches are read by the local AI, and on which host.
     */
    localAiNotice: (token: string) =>
      request<LocalAiNotice>('/api/v1/household/reading/notice', { token }),
    /** Test the local AI, in the worker: `202` and the check, asked after with `settingsCheck`. */
    testLocalAi: (token: string) =>
      request<SettingsCheckView>('/api/v1/household/reading/local-ai/test', {
        method: 'POST',
        token,
      }),
    // ------------------------------------ the AI reader in Settings (0.9.0, AIR1)
    /**
     * The AI reader set in Settings (`features.ai_reader_settings`): where it
     * is set (`source`: here, by .env — locked — or not offered), the kinds
     * this vault reads with, .env's reader while it wins, and the one saved.
     * Never the key: `set` and its last four. An owner's alone.
     */
    aiReader: (token: string) =>
      request<AiReaderView>('/api/v1/household/reading/ai-reader', { token }),
    /**
     * Saves the reader (step-up `change_ai_reader`). `422
     * ai_reader_kind_not_offered` for a kind this vault doesn't read with yet,
     * `422 ai_reader_address_refused` for an address it won't send to, `409
     * ai_reader_locked` while .env sets one, `409 ai_reader_settings_off` where
     * the operator keeps it out. Saved, it waits for a Test.
     */
    setAiReader: (token: string, body: AiReaderInput) =>
      request<AiReaderView>('/api/v1/household/reading/ai-reader', {
        method: 'PUT',
        body,
        token,
      }),
    /**
     * "Also send sensitive papers" to a cloud reader (`features.ai_reader_send_sensitive`,
     * AIR3): an owner's, step-up `send_sensitive_papers`. `409
     * ai_reader_not_cloud` to turn it on with no cloud reader. Every owner is
     * emailed. The view's `send_sensitive` and `month` (this month's papers
     * of the cap) say where it stands; a phone shows them, read only.
     */
    setAiReaderSendSensitive: (token: string, body: AiReaderSendSensitiveInput) =>
      request<AiReaderView>('/api/v1/household/reading/ai-reader/send-sensitive', {
        method: 'PUT',
        body,
        token,
      }),
    /** Forgets the reader, key and all (step-up `change_ai_reader`). */
    removeAiReader: (token: string) =>
      request<AiReaderView>('/api/v1/household/reading/ai-reader', { method: 'DELETE', token }),
    /** Test the reader saved, in the worker: `202` and the check (`ai_reader`), asked after with `settingsCheck`. */
    testAiReader: (token: string) =>
      request<SettingsCheckView>('/api/v1/household/reading/ai-reader/test', {
        method: 'POST',
        token,
      }),
    /** The saved reader's models, in the worker: `202` and the check (`ai_models`). */
    aiReaderModels: (token: string) =>
      request<SettingsCheckView>('/api/v1/household/reading/ai-reader/models', {
        method: 'POST',
        token,
      }),
    // ------------------------------------------- the Reading check (0.9.0, R0)
    /**
     * The household's Reading checks, newest first (`features.reading_check`):
     * an owner's alone (`403` for anybody else). Numbers only; `filed` is how
     * many documents filed through review the caller can see.
     */
    readingChecks: (token: string) =>
      request<ReadingChecksList>('/api/v1/reading-checks', { token }),
    /**
     * A check started (`202`), the last `n` (10 to 500, default 50) documents
     * filed through review re-read by the worker; `409 reading_check_running`
     * while the household's last one waits or runs.
     */
    startReadingCheck: (token: string, body: ReadingCheckInput = {}) =>
      request<ReadingCheckView>('/api/v1/reading-checks', { method: 'POST', body, token }),
    /** One check: its numbers, and — to the owner who ran it alone, for seven days — its misses. */
    readingCheck: (token: string, id: string) =>
      request<ReadingCheckDetail>(`/api/v1/reading-checks/${enc(id)}`, { token }),
    /** A check waiting or running, stopped; `409 reading_check_not_running` once it has finished. */
    cancelReadingCheck: (token: string, id: string) =>
      request<ReadingCheckView>(`/api/v1/reading-checks/${enc(id)}/cancel`, {
        method: 'POST',
        token,
      }),
    /** A check removed, its numbers and misses with it (`204`). */
    deleteReadingCheck: (token: string, id: string) =>
      request<void>(`/api/v1/reading-checks/${enc(id)}`, { method: 'DELETE', token }),
    /**
     * The household's reading settings (`features.reading_model`, 0.9.0 R2):
     * whether the vault's reading model reads batches beside the rules. An
     * owner's alone (`403` for anybody else).
     */
    readingSettings: (token: string) =>
      request<ReadingSettings>('/api/v1/household/reading', { token }),
    /** The reading model turned on or off; an owner's. */
    setReadingSettings: (token: string, body: Pick<ReadingSettings, 'reading_model'>) =>
      request<ReadingSettings>('/api/v1/household/reading', { method: 'PUT', body, token }),
    // ------------------------------------- computers that send scans (0.8.0, D1)
    /**
     * A one-time code for pairing a computer (`features.device_uploads`):
     * whoever may add documents, after the step-up (`403
     * step_up_required` first). Shown once, for 10 minutes; any code the
     * caller had before ends.
     */
    createDevicePairing: (token: string) =>
      request<DevicePairingCode>('/api/v1/device-pairings', { method: 'POST', body: {}, token }),
    /** The caller's own code, if one is waiting, ended: the dialog showing it was closed. `204`. */
    endDevicePairing: (token: string) =>
      request<void>('/api/v1/device-pairings', { method: 'DELETE', token }),
    /**
     * The code traded for a key, by the app on the computer: no sign-in.
     * The dialog shows it with three characters more (`KX7P-3M9Q-R4T`): the
     * check of the address it shows (`pairingAddressCheck` in
     * `@fdv/shared`). The app works them out from the address it was given
     * and refuses to pair when they differ, before it sends anything; the
     * vault takes the code with them or without, and never checks them.
     * `401 pairing_code_invalid` for a code that is wrong, run out, used or
     * ended (five wrong tries end one); `429` past the address's limit. The
     * key is answered once: keep it, with `device_id`.
     */
    pairDevice: (body: DevicePairInput) =>
      request<DevicePaired>('/api/v1/devices/pair', { method: 'POST', body }),
    /**
     * What a computer's key is: its name, its person, why its files are
     * refused if they are, and its limits — `day_resets_at` the next
     * midnight on the household's clock, when its day's batch and its
     * room in bytes start again.
     */
    deviceMe: (device: DeviceKey) =>
      request<DeviceMe>('/api/v1/devices/me', { headers: deviceHeaders(device) }),
    /**
     * One file from a computer into its person's batch for the day, read as
     * it is sent (a stream or a Blob), with an Idempotency-Key the app keeps
     * with the file: sent again, it is answered with the item it made.
     * Refusals: `401 device_revoked`, `403 cannot_add`, `403
     * member_locked`, `403 member_paused`, `422 batch_full`, `413
     * too_large`, `415 unsupported_type`, `409 upload_in_progress`.
     */
    deviceUpload: (
      device: DeviceKey,
      file: DeviceFile,
      idempotencyKey: string,
      opts: { relativePath?: string } = {},
    ) =>
      request<DeviceUploaded>('/api/v1/device-uploads', {
        method: 'POST',
        upload: deviceUploadBody(file, opts.relativePath),
        headers: { ...deviceHeaders(device), 'idempotency-key': idempotencyKey },
      }),
    /** The caller's computers; an owner's, every one in the household (names and people only). */
    listDevices: (token: string) =>
      request<{ items: PairedDevice[] }>('/api/v1/paired-devices', { token }),
    /** A computer's key revoked, for good: the caller's own, or for an owner, anybody's. */
    revokeDevice: (token: string, id: string) =>
      request<void>(`/api/v1/paired-devices/${enc(id)}`, { method: 'DELETE', token }),
    // ------------------------------------------- connected apps (0.9.0, APP1)
    /**
     * Settings → Connected apps (`features.connected_apps`): the apps an
     * owner connects, each acting as one owner or adult, signing its own
     * requests (`@fdv/client/apps` is the app's side). What connects, turns
     * on, widens and resumes asks for a passkey or a code (`connect_app`,
     * never the password: `403 totp_required_for_owner` without one).
     */
    connectedApps: {
      /** An owner's every app; an adult's own; nobody else's any (`items: []`). */
      list: (token: string) => request<ConnectedAppList>('/api/v1/connected-apps', { token }),
      /** An owner connects one: on at once when it acts as them, else waiting for its person. */
      create: (token: string, body: ConnectedAppInput) =>
        request<ConnectedAppView>('/api/v1/connected-apps', { method: 'POST', body, token }),
      /** An owner changes what it may do: a new name alone asks for no code. */
      update: (token: string, id: string, body: ConnectedAppChange) =>
        request<ConnectedAppView>(`/api/v1/connected-apps/${enc(id)}`, {
          method: 'PATCH',
          body,
          token,
        }),
      /**
       * An owner sets what it may read beyond its own (APP2): every grant, a
       * kind or a category and how far back. A kind Sensitive by default asks
       * once: `409 sensitive_confirm`, whose message is the question, until
       * `confirm_sensitive: true`.
       */
      setGrants: (token: string, id: string, body: ConnectedAppGrantsInput) =>
        request<ConnectedAppView>(`/api/v1/connected-apps/${enc(id)}/grants`, {
          method: 'PUT',
          body,
          token,
        }),
      /** Its person turns it on (`404` to anybody else). */
      approve: (token: string, id: string) =>
        request<ConnectedAppView>(`/api/v1/connected-apps/${enc(id)}/approve`, {
          method: 'POST',
          token,
        }),
      /** An owner pauses it: its requests are refused, but for its connection test. */
      pause: (token: string, id: string) =>
        request<ConnectedAppView>(`/api/v1/connected-apps/${enc(id)}/pause`, {
          method: 'POST',
          token,
        }),
      /** An owner turns it back on, after a pause or a restore. */
      resume: (token: string, id: string) =>
        request<ConnectedAppView>(`/api/v1/connected-apps/${enc(id)}/resume`, {
          method: 'POST',
          token,
        }),
      /**
       * An owner generates an API key (APP6), with a passkey or a code: its
       * own permissions (some of the app's scopes) and how long it lasts
       * (`expires_in_days`, or null: never). Two live at most (`409
       * key_limit`). `201`: the client ID and the secret, this once.
       */
      generateKey: (token: string, id: string, body: ConnectedAppKeyInput) =>
        request<ConnectedAppKeyMade>(`/api/v1/connected-apps/${enc(id)}/keys`, {
          method: 'POST',
          body,
          token,
        }),
      /** An owner revokes a key, with a passkey or a code: the app's next request with it is refused. `204`. */
      revokeKey: (token: string, id: string, keyId: string) =>
        request<void>(`/api/v1/connected-apps/${enc(id)}/keys/${enc(keyId)}`, {
          method: 'DELETE',
          token,
        }),
      /** Removed for good — revoked and kept for the activity log — by an owner or its person. `204`. */
      remove: (token: string, id: string) =>
        request<void>(`/api/v1/connected-apps/${enc(id)}`, { method: 'DELETE', token }),
    },
  };
}

/** A computer's key, as `POST /devices/pair` answered it (0.8.0, D1). */
export interface DeviceKey {
  device_id: string;
  key: string;
}

/** The header a computer's key is sent in: `Authorization: Device <id>.<key>`. */
export function deviceHeaders(device: DeviceKey): Record<string, string> {
  return { authorization: `Device ${device.device_id}.${device.key}` };
}

/** Which request a sender's call is about (0.5.21): the `request_id` Open answered. */
export function dropHeaders(requestId: string): Record<string, string> {
  return { 'x-fdv-drop-request': requestId };
}

export type Api = ReturnType<typeof createApi>;
