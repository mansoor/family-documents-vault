import { spawn } from 'node:child_process';
import { childEnv, LIBPQ } from './child-env.js';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createReadStream } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { DecryptStream, type ScopeKeys } from '@fdv/crypto';
import { createDb, createPool, listMigrations, migrateUp, tablesMissingRowSecurity } from '@fdv/db';
import { adapterFromRow, StorageError, type StorageAdapter, type VaultRowLike } from '@fdv/storage';
import { libpqConnection, withDatabase } from './libpq.js';
import { markRemovedFiles, type FileStorage, type RemovedFiles } from './removed-files.js';
import { sealPrivateValues } from './seal.js';

// For a backup made before the master key was rotated.
import { backupKeyFor, onCurrentKey, type MasterKeys, type RekeyReport } from './restore-keys.js';

/**
 * Putting a backup back (NFR-07).
 *
 * A backup is a plain `pg_dump`, encrypted (backup.ts). Restoring loads it
 * into an empty database, then does what the vault's own start would: runs
 * any migrations the backup predates, gives the application role its
 * privileges, which the dump does not carry, and seals the Only me notes
 * and details a backup from before 0.5.8 holds plain (seal.ts). Then it
 * checks the result the way the vault will use it — as the application
 * role, through row-level security — rather than counting rows as the
 * owner, which is all the drill did until 0.4.5, and why it never noticed
 * that a restored vault could not read itself.
 *
 * The load is one transaction, and it is committed only after the whole
 * file has decrypted and authenticated: the last chunk carries the flag
 * that proves nothing was cut off, so until it has been read there is
 * nothing to commit. A truncated, altered or foreign file leaves the
 * database as empty as it was. (pg_dump writes row-level security, the
 * policies and the audit log's trigger last, so a partial load would have
 * been a vault without its privacy wall.)
 *
 * A backup is the past: whatever was revoked or ended since it was made
 * comes back with it. So, in the same transaction, every session is ended
 * — everybody signs in again — and what else can be ended safely is (see
 * UNDO). A share link cannot tell whether it was taken back since, so every
 * live one is paused until an owner turns it back on (5.16, A55), and no
 * session opened with one survives; so is every live request to send
 * documents, with its sessions and codes (5.21). What only the family can
 * decide (passkeys, invitations) is reported.
 *
 * A backup holds only the database (backup.ts). A document removed for good
 * after it was made (5.24) comes back as a record whose file is gone: told
 * where the files are kept (`storage`), the restore looks for every
 * version's file, marks each one not there as removed (file_removed_at) —
 * its document then says "The file was removed for good" instead of
 * failing — and the report lists them. A place that holds none of the files
 * it should is left alone, and said (removed-files.ts).
 */

export interface RestoreTarget {
  /** The owning role, on the database to restore into. */
  adminUrl: string;
  /** The application role, on the same database. */
  appUrl: string;
  /**
   * The master key the vault there runs with and, for a backup made before
   * it was rotated, the key the backup was made with (FDV_MASTER_KEY_PREVIOUS).
   * Given it, the restore opens such a backup and moves what it holds onto
   * the current key; without it, the backup is loaded as it was made. The
   * command line always gives it.
   */
  master?: MasterKeys | undefined;
}

export interface RestoreReport {
  schema: number;
  households: number;
  members: number;
  documents: number;
  versions: number;
  /** A backup made before a rotation: what was moved onto the current master key. */
  rekeyed: RekeyReport | null;
  /** Sessions ended, so that everybody signs in again. */
  sessionsEnded: number;
  /** Requests to change who is an owner, withdrawn: they are asked again, with fresh notice. */
  ownerChangesWithdrawn: number;
  /**
   * Share links paused (5.16): each waits for an owner to turn it back on,
   * in After a restore (on Home), since any revoked after the backup was
   * made would otherwise work again.
   */
  linksPaused: number;
  /**
   * Requests to send documents paused (5.21, A55): each waits for an owner
   * to turn it back on, as a link does, and no sender's session or emailed
   * code survives.
   */
  requestsPaused: number;
  /**
   * People's photos that were on their way when the backup was made
   * (5.17c), marked failed: their jobs are gone, and the nightly prune
   * takes them and their uploads away. Ready photos come back as they were.
   */
  photosUnfinished: number;
  /**
   * Owners' requests to remove a document for good (5.24), ended: a filer's
   * Bring it back made since the backup would otherwise be undone, its 24
   * hours perhaps already past. An owner asks again, and the filer is told
   * again.
   */
  purgeRequestsCleared: number;
  /**
   * Notices still waiting, withdrawn (5.26): a wider audience for identity
   * details withdrawn since the backup was made would otherwise come back.
   * An owner asks again, and everybody is told again.
   */
  noticesWithdrawn: number;
  /**
   * Households whose audience for identity details was wider than the
   * narrowest, and what it was (A34): each is back to the owners and each
   * person, and widening it again goes through the notice.
   */
  identityAudiences: Array<{ household_id: string; was: string }>;
  /**
   * Households whose people's emergency information was seen by more than
   * the person and the owners, and how many pages (0.9.0, H4): each such
   * page is back to the person and the owners alone, nobody named — a
   * narrowing made since the backup would otherwise be undone. The person
   * (an owner, for a child) widens it again on their page.
   */
  emergencyAudiences: Array<{ household_id: string; narrowed: number }>;
  /**
   * Exports that could still be downloaded, expired (5.27): each was built
   * from what its requester could see then, identity details included, and
   * a restore narrows who sees those, and can bring back an export a
   * narrowing since the backup had ended. Whoever needs one makes it again.
   */
  exportsExpired: number;
  /**
   * Computers' keys revoked (0.8.0, D1): a key revoked since the backup was
   * made would otherwise send files again, so every one is, and every
   * pairing code is forgotten. Each person pairs their computer again, in
   * Settings → Your computers.
   */
  devicesEnded: number;
  /**
   * Connected apps paused (0.9.0, APP1): every app waits for an owner to
   * turn it back on in Settings → Connected apps.
   */
  appsPaused: number;
  /**
   * Connected apps' API keys revoked (0114, APP6): a key revoked since the
   * backup was made would otherwise work again, so every key is revoked and
   * an owner generates each app a new one.
   */
  appKeysRevoked: number;
  /**
   * Reading checks stopped (0.9.0, R0): one waiting or running when the
   * backup was made has no job here to finish it, and what it had read so
   * far is let go. Its owner starts another, in Settings → Server and reading.
   */
  readingChecksStopped: number;
  /**
   * Off-site backup copies turned off (0.9.0-dev.76): a backup may name a
   * bucket given up since, or a key no longer the household's, so the copy
   * is off and untested, and copies nothing nor tells anybody until an owner
   * sends a test and turns it on again, in Settings → Backups.
   */
  offsiteCopiesOff: number;
  /**
   * Sign-ins waiting for an owner to turn them back on (5.28, A55): every
   * one but the owners', since a backup cannot know of a lock made after it,
   * nor of a sign-in taken away since. Each is turned back on, one tap
   * each, in After a restore (on Home).
   */
  signInsPaused: number;
  /**
   * Sign-ins the backup holds locked by an owner, still locked (5.28): each
   * waits for an owner to unlock it, and a lock that would have ended by
   * itself no longer does — the backup cannot know whether it was made
   * longer since.
   */
  locksKept: number;
  openInvitations: number;
  /**
   * Versions whose file was not where it is kept (5.24): removed for good
   * after the backup was made. Each is marked, and its document says so.
   * Empty when the restore was not told where the files are.
   */
  filesRemoved: Array<{ household_id: string; document_id: string; version_id: string }>;
  /**
   * Versions whose file could not be looked for — where it is kept could not
   * be reached, or held none of the files it should — and so not marked.
   */
  filesUnchecked: number;
  /** Why, a sentence a place. */
  filesUncheckedWhy: string[];
  /**
   * Files sent through a request that were waiting in the backup and whose
   * bytes are gone since — filed, refused, or removed after 30 days (5.23):
   * dropped, since there is nothing left to look at.
   */
  incomingDropped: number;
}

/**
 * Where the files are kept, for a restore to look for each version's file
 * (5.24): the key that opens a vault's bucket credentials, and the folder a
 * local vault's files are in — the worker's own.
 */
export type RestoreStorage = FileStorage;

export type Log = (level: string, msg: string, extra?: Record<string, unknown>) => void;

/** Refused because the target is not empty: nothing was changed. */
export class RestoreRefused extends Error {}

/** The backup was loaded, but what follows the load failed. */
export class RestoreIncomplete extends Error {}

export async function restoreBackup(
  file: string,
  backupKey: Buffer,
  target: RestoreTarget,
  log: Log,
  /** The vault's scope keys, under its master key: what private.seal seals with. */
  keys: ScopeKeys,
  /** Where the files are kept: each version's is looked for (5.24). */
  storage?: RestoreStorage,
): Promise<RestoreReport> {
  await assertEmpty(target.adminUrl);
  const known = (await listMigrations()).reduce((max, m) => Math.max(max, m.version), 0);
  const key = await backupKeyFor(file, backupKey, target.master?.previous);
  const undone = await load(file, key, target.adminUrl, known);
  log('info', 'backup loaded', { file, ...undone });

  try {
    // Before anything reads it: a backup made before the master key was
    // rotated holds its keys and secrets under the key it was made with.
    const rekeyed = target.master ? await onCurrentKey(target.adminUrl, target.master, log) : null;
    const admin = createPool(target.adminUrl, 1);
    let open: StillOpen;
    let signIns: SignInsPaused = { signInsPaused: 0, locksKept: 0 };
    let files: RemovedFiles = { filesRemoved: [], filesUnchecked: 0, filesUncheckedWhy: [] };
    let incomingDropped = 0;
    try {
      // What the vault's own start does: bring an older backup up to date,
      // then give the application role its privileges.
      const applied = await migrateUp(admin, undefined, (m) => log('info', `migrate: ${m}`));
      if (applied.length) log('info', 'backup brought up to date', { migrations: applied.length });
      // And what the worker's start does, before the vault opens: a backup
      // can be older than the sealing of its Only me notes and details
      // (0.5.8), and they are not to be plain in the vault for a moment.
      await sealRestored(admin, target.appUrl, keys, log);
      // A backup older than 0.5.14 has nothing to pause links with until
      // the migrations have run: its links are paused now.
      undone.linksPaused += await pauseLinks(admin);
      // The scans kept since the backup: counted by the worker, never deleted.
      await admin.query(RECONCILE_KEPT);
      // Nor one older than 0.5.30 its sign-ins (0051): paused now, and then
      // counted, every one checked (5.28). A restore fails closed: a sign-in
      // left open, or a household left with no owner who can sign in, fails it.
      signIns = await pauseSignIns(admin);
      // A file waiting in the backup whose bytes have gone since (5.23).
      incomingDropped = await dropPurgedIncoming(admin, storage, log);
      open = await stillOpen(admin);
      if (storage) files = await markRemovedFiles(admin, storage, log);
    } finally {
      await admin.end();
    }
    return {
      ...(await checkRestored(target)),
      ...undone,
      ...signIns,
      ...open,
      ...files,
      rekeyed,
      incomingDropped,
    };
  } catch (err) {
    throw new RestoreIncomplete((err as Error).message, { cause: err });
  }
}

/** private.seal, on the restored database; any document it could not seal fails the restore. */
async function sealRestored(
  admin: ReturnType<typeof createPool>,
  appUrl: string,
  keys: ScopeKeys,
  log: Log,
): Promise<void> {
  const app = createDb(createPool(appUrl, 1));
  try {
    const r = await sealPrivateValues({ admin, app, keys, log });
    if (r.sealed) log('info', 'Only me notes and details sealed', r);
    if (r.failed) {
      // What went wrong, as it went wrong: a connection or a password is as
      // likely as a key (5.9 review), and each document's is in the log.
      throw new Error(
        `${r.failed} Only me document${r.failed === 1 ? "'s" : "s'"} notes and details could not be sealed (${r.firstError ?? 'no reason given'}); each is in the log`,
      );
    }
  } finally {
    await app.destroy();
  }
}

interface Undone {
  sessionsEnded: number;
  ownerChangesWithdrawn: number;
  linksPaused: number;
  requestsPaused: number;
  photosUnfinished: number;
  purgeRequestsCleared: number;
  noticesWithdrawn: number;
  identityAudiences: Array<{ household_id: string; was: string }>;
  emergencyAudiences: Array<{ household_id: string; narrowed: number }>;
  exportsExpired: number;
  devicesEnded: number;
  appsPaused: number;
  appKeysRevoked: number;
  readingChecksStopped: number;
  offsiteCopiesOff: number;
}

interface StillOpen {
  openInvitations: number;
}

interface SignInsPaused {
  signInsPaused: number;
  locksKept: number;
}

/**
 * Every sign-in but the owners', paused for an owner to turn back on (5.28,
 * A55) — a lock still in force on somebody who is no owner stays a lock, and
 * loses any end of its own (the backup cannot know whether it was made
 * longer since); one past its end is over, and is paused like the rest. And
 * what is left of a lock that ran out on somebody who is an owner now — an
 * owner is never paused — is cleared: kept, it could leave a household with
 * no owner who can sign in, and the restore failed for it (the 5.28 review,
 * D528-1). UNDO says it too, in this order, and the restore check asks it
 * again below. Written with no caller named, as the owning role: the rule
 * for who locks lets the restore through, and the owner floor (0051) judges
 * every change at commit.
 */
const PAUSE_SIGN_INS = `update public.account_household
     set suspended_at = now(), suspended_by = null, suspended_until = null,
         suspend_reason = 'restored', suspend_note = null
   where role <> 'owner'
     and suspend_reason is distinct from 'restored'
     and not (suspend_reason = 'locked' and suspended_at is not null
              and (suspended_until is null or suspended_until > now()))`;
const KEEP_LOCKS = `update public.account_household set suspended_until = null
   where suspend_reason = 'locked' and role <> 'owner'
     and suspended_until is not null and suspended_until > now()`;
const CLEAR_LAPSED = `update public.account_household
     set suspended_at = null, suspended_by = null, suspended_until = null,
         suspend_reason = null, suspend_note = null
   where suspend_reason = 'locked' and suspended_until is not null and suspended_until <= now()`;
/**
 * A sign-in that was taken away when the backup was made is paused too, for
 * whenever it is given back (0059, the Phase 5 exit's review): a lock put on
 * it after the backup would otherwise be undone by giving it back. Kept with
 * the person, as a lock taken away with its sign-in is, and by the same
 * rules as the sign-ins above.
 */
const PAUSE_REMOVED = `update public.member
     set former_suspended_at = now(), former_suspended_by = null,
         former_suspended_until = null, former_suspend_reason = 'restored',
         former_suspend_note = null
   where former_account_id is not null
     and former_suspend_reason is distinct from 'restored'
     and not (former_suspend_reason = 'locked' and former_suspended_at is not null
              and (former_suspended_until is null or former_suspended_until > now()))`;
const KEEP_REMOVED_LOCKS = `update public.member set former_suspended_until = null
   where former_suspend_reason = 'locked'
     and former_suspended_until is not null and former_suspended_until > now()`;

/**
 * UNDO pauses the sign-ins in the load's own transaction when the backup has
 * the columns; this does it for a backup from before 0051, once the
 * migrations have added them (after a newer backup it finds nothing left),
 * then counts what waits, and fails the restore — closed — if any sign-in
 * but an owner's is still open, or a household has no owner who can sign in.
 */
async function pauseSignIns(admin: ReturnType<typeof createPool>): Promise<SignInsPaused> {
  const client = await admin.connect();
  try {
    await client.query('begin');
    await client.query(PAUSE_SIGN_INS);
    await client.query(KEEP_LOCKS);
    await client.query(CLEAR_LAPSED);
    await client.query(PAUSE_REMOVED);
    await client.query(KEEP_REMOVED_LOCKS);
    await client.query('commit');
  } catch (err) {
    await client.query('rollback').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
  const { rows } = await admin.query<{
    paused: number;
    locked: number;
    open: number;
    ownerless: string[];
  }>(
    `select (select count(*)::int from account_household where suspend_reason = 'restored') as paused,
            (select count(*)::int from account_household
              where suspend_reason = 'locked'
                and suspension_in_effect(suspended_at, suspended_until)) as locked,
            (select count(*)::int from account_household
              where role <> 'owner' and not suspension_in_effect(suspended_at, suspended_until)) as open,
            array(select h.id::text from household h
                   where exists (select 1 from account_household a where a.household_id = h.id)
                     and not exists (select 1 from account_household a
                                      where a.household_id = h.id and a.role = 'owner'
                                        and not suspension_in_effect(a.suspended_at, a.suspended_until)))
              as ownerless`,
  );
  const r = rows[0];
  if (!r) throw new Error('the sign-ins could not be counted');
  if (r.open > 0) {
    throw new Error(
      `${r.open} sign-in${r.open === 1 ? '' : 's'} other than an owner's could not be paused`,
    );
  }
  if (r.ownerless.length > 0) {
    throw new Error(`household ${r.ownerless.join(', ')} has no owner who can sign in`);
  }
  return { signInsPaused: r.paused, locksKept: r.locked };
}

/** Every live share link, paused for an owner to turn back on (A55). UNDO says it too. */
const PAUSE_LINKS = `update public.share_link set paused_at = now(), paused_reason = 'restored'
   where paused_at is null and revoked_at is null and expires_at > now() and attempts < 10`;

/**
 * UNDO pauses the links in the load's own transaction when the backup has
 * the column; this does it for a backup from before 0.5.14, once the
 * migrations have added it. After a newer backup it finds nothing left.
 */
async function pauseLinks(admin: ReturnType<typeof createPool>): Promise<number> {
  return (await admin.query(PAUSE_LINKS)).rowCount ?? 0;
}

/**
 * A backup is the past, and the files are the present (5.23): a file sent
 * through a request that was waiting when the backup was made may have
 * been filed, refused or removed after 30 days since, and its bytes with
 * it. Such a row is dropped — there is nothing left to look at, and a
 * reviewer shown it could only be told so — and counted for the report. A
 * decided file's bytes found gone are written down as gone.
 *
 * Dropping is for good, so only where the files are kept clearly holds
 * files, as markRemovedFiles asks (D524-02): a vault that cannot be opened
 * or reached, a local folder that is not there, or a place in which not
 * one of these files and not one of its versions' files is found — a
 * volume not mounted yet, the files not copied back yet — keeps every file
 * of it, and says so: their bytes may well be there.
 */
async function dropPurgedIncoming(
  admin: ReturnType<typeof createPool>,
  storage: RestoreStorage | undefined,
  log: Log,
): Promise<number> {
  if (!storage) return 0;
  const { rows: files } = await admin.query<{
    id: string;
    state: string;
    storage_key: string;
    vault_id: string;
  }>(
    `select id, state, storage_key, vault_id from incoming_file
      where state in ('uploading', 'received')
         or (state in ('accepted', 'rejected') and object_removed_at is null)
      order by id`,
  );
  if (files.length === 0) return 0;
  const { rows: vaults } = await admin.query<VaultRowLike & { id: string }>(
    `select * from vault where id = any($1::uuid[])`,
    [[...new Set(files.map((f) => f.vault_id))]],
  );
  const kept = (vault: string, why: string, extra: Record<string, unknown> = {}) =>
    log('warn', `${why}: its files sent in are kept`, { vault, ...extra });
  let dropped = 0;
  for (const v of vaults) {
    const held = files.filter((f) => f.vault_id === v.id);
    if (v.kind === 'local' && !(await isFolder(storage.localRoot))) {
      kept(v.id, `the folder ${storage.localRoot} is not there`);
      continue;
    }
    let adapter: StorageAdapter;
    try {
      adapter = adapterFromRow(v, storage.credentialsKey, storage.localRoot);
    } catch (err) {
      kept(v.id, 'a place files are kept could not be opened', { err: (err as Error).message });
      continue;
    }
    const gone: typeof held = [];
    let found = 0;
    for (const f of held) {
      const there = await isThere(adapter, f.storage_key);
      if (there === true) found++;
      else if (there === false) gone.push(f);
      else
        log('warn', 'could not ask whether a file sent in is still kept: it is kept', {
          file: f.id,
        });
    }
    if (gone.length === 0) continue;
    if (found === 0 && !(await holdsVersions(admin, adapter, v.id))) {
      kept(v.id, `none of the ${gone.length} file(s) sent in, nor of its documents, is there`);
      continue;
    }
    for (const f of gone) {
      if (f.state === 'uploading' || f.state === 'received') {
        dropped +=
          (await admin.query('delete from incoming_file where id = $1', [f.id])).rowCount ?? 0;
      } else {
        await admin.query('update incoming_file set object_removed_at = now() where id = $1', [
          f.id,
        ]);
      }
    }
  }
  if (dropped)
    log('info', 'files sent in whose bytes are gone since the backup, dropped', { dropped });
  return dropped;
}

const isFolder = (dir: string) =>
  stat(dir).then(
    (s) => s.isDirectory(),
    () => false,
  );

/** Whether an object is there: yes, no, or null for could not tell. */
const isThere = (adapter: StorageAdapter, key: string) =>
  adapter.stat(key).then(
    () => true as const,
    (err: unknown) => (err instanceof StorageError && err.code === 'not_found' ? false : null),
  );

/** Whether a place holds any of the files of its documents' versions: a few, looked for. */
async function holdsVersions(
  admin: ReturnType<typeof createPool>,
  adapter: StorageAdapter,
  vaultId: string,
): Promise<boolean> {
  const { rows } = await admin.query<{ storage_key: string }>(
    `select storage_key from document_version
      where vault_id = $1 and file_removed_at is null order by uploaded_at desc limit 20`,
    [vaultId],
  );
  for (const r of rows) if ((await isThere(adapter, r.storage_key)) === true) return true;
  return false;
}

/** What the family decides about, not the restore: counted for the report. */
async function stillOpen(admin: ReturnType<typeof createPool>): Promise<StillOpen> {
  const { rows } = await admin.query<{ invitations: number }>(
    `select (select count(*)::int from invitation
              where accepted_at is null and revoked_at is null and expires_at > now()) as invitations`,
  );
  return { openInvitations: rows[0]?.invitations ?? 0 };
}

/**
 * The newest backup in a folder, by name: the names are timestamps, and a
 * copied file's modification time may not be.
 */
export async function newestBackup(dir: string): Promise<string | null> {
  const last = (await backupNames(dir)).at(-1);
  return last ? path.join(dir, last) : null;
}

/** The backup made before this one, in the same folder, if there is one. */
export async function backupBefore(file: string, dir: string): Promise<string | null> {
  const earlier = (await backupNames(dir)).filter((f) => f < path.basename(file)).at(-1);
  return earlier ? path.join(dir, earlier) : null;
}

/** Oldest first. A backup still being written (".partial") is not one yet. */
async function backupNames(dir: string): Promise<string[]> {
  return (await readdir(dir).catch(() => [] as string[]))
    .filter((f) => /^fdv-.*\.sql\.enc$/.test(f))
    .sort();
}

const DRILL_PREFIX = 'fdv_restore_drill_';

/**
 * Restores a backup into a scratch database on the same server, checks it
 * as the application role, and drops it again — also if the drill fails or
 * is interrupted, because the scratch copy holds the whole household.
 */
export async function restoreDrill(opts: {
  file: string;
  backupKey: Buffer;
  keys: ScopeKeys;
  adminUrl: string;
  appUrl: string;
  log: Log;
  master?: RestoreTarget['master'];
}): Promise<RestoreReport> {
  const name = `${DRILL_PREFIX}${Math.floor(Date.now() / 1000)}_${randomUUID().slice(0, 8)}`;
  const root = createPool(withDatabase(opts.adminUrl, 'postgres'), 1);
  const drop = () => root.query(`drop database if exists ${name} with (force)`);
  const onSignal = (signal: NodeJS.Signals) => {
    void drop()
      .catch(() => undefined)
      .finally(() => process.kill(process.pid, signal));
  };
  try {
    await dropStaleDrills(root, opts.log);
    await root.query(`create database ${name}`);
    process.once('SIGINT', onSignal);
    process.once('SIGTERM', onSignal);
    return await restoreBackup(
      opts.file,
      opts.backupKey,
      {
        adminUrl: withDatabase(opts.adminUrl, name),
        appUrl: withDatabase(opts.appUrl, name),
        master: opts.master,
      },
      opts.log,
      opts.keys,
    );
  } finally {
    process.off('SIGINT', onSignal);
    process.off('SIGTERM', onSignal);
    await drop().catch((err: unknown) =>
      opts.log('error', 'could not drop the drill database; drop it by hand', {
        database: name,
        err: String(err),
      }),
    );
    await root.end();
  }
}

/** A drill that was killed outright leaves its copy behind; the next one removes it. */
async function dropStaleDrills(root: ReturnType<typeof createPool>, log: Log): Promise<void> {
  const { rows } = await root.query<{ datname: string }>(
    `select datname from pg_database where datname like $1`,
    [`${DRILL_PREFIX}%`],
  );
  const hourAgo = Date.now() / 1000 - 3600;
  for (const { datname } of rows) {
    const started = Number(datname.slice(DRILL_PREFIX.length).split('_')[0]);
    if (!/^[a-z0-9_]+$/.test(datname) || !(started < hourAgo)) continue;
    await root.query(`drop database if exists ${datname} with (force)`);
    log('info', 'removed a copy left behind by an earlier drill', { database: datname });
  }
}

/** Nothing in it yet: no tables, no schemas of ours. */
async function assertEmpty(adminUrl: string): Promise<void> {
  const pool = createPool(adminUrl, 1);
  try {
    const { rows } = await pool.query<{ relations: number; schemas: number }>(`
      select
        (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname not in ('pg_catalog', 'information_schema')
            and n.nspname not like 'pg\\_toast%' and n.nspname not like 'pg\\_temp%') as relations,
        (select count(*)::int from pg_namespace
          where nspname not in ('public', 'pg_catalog', 'information_schema')
            and nspname not like 'pg\\_toast%' and nspname not like 'pg\\_temp%') as schemas`);
    const r = rows[0];
    if (r && (r.relations > 0 || r.schemas > 0)) {
      throw new RestoreRefused(
        'The database is not empty, so nothing was restored into it. A backup goes into an ' +
          'empty database only — see "Restoring" in the README for how to get one without ' +
          'touching your files.',
      );
    }
  } finally {
    await pool.end();
  }
}

/**
 * Decrypts the file into psql, in one transaction that is committed only
 * when the whole file has been read and authenticated, and only if the
 * backup is not from a newer release than this one.
 */
async function load(file: string, key: Buffer, adminUrl: string, known: number): Promise<Undone> {
  // The connection goes in the environment, not on a command line other
  // processes can read.
  const conn = libpqConnection(adminUrl);
  const psql = spawn('psql', ['--no-psqlrc', '--quiet', '--set', 'ON_ERROR_STOP=1', ...conn.args], {
    // libpq's own settings and the connection: nothing else of the worker's (F7).
    env: childEnv({ ...conn.env, PGAPPNAME: 'fdv-restore' }, LIBPQ),
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  psql.stdout.on('data', (c: Buffer) => {
    stdout = (stdout + c.toString()).slice(-16000);
  });
  psql.stderr.on('data', (c: Buffer) => {
    stderr = (stderr + c.toString()).slice(-4000);
  });
  const exited = new Promise<number | null>((resolve) => {
    psql.on('close', (code) => resolve(code));
    psql.on('error', () => resolve(null));
  });
  try {
    await once(psql, 'spawn');
  } catch (err) {
    throw new Error(`psql could not be started: ${(err as Error).message}`, { cause: err });
  }
  // Whatever goes wrong writing to psql shows in the pipeline or in its exit.
  psql.stdin.on('error', () => undefined);

  psql.stdin.write('begin;\n');
  try {
    await pipeline(createReadStream(file), new DecryptStream(key), psql.stdin, { end: false });
  } catch (err) {
    // The file did not decrypt to the end, or psql stopped on an error.
    // Nothing has been committed: stop psql before it could see the end of
    // its input, and the open transaction dies with the connection.
    psql.kill('SIGKILL');
    await exited;
    throw new Error(
      stderr.trim()
        ? `the backup could not be loaded: ${stderr.trim()}`
        : `the backup could not be read: ${(err as Error).message}`,
      { cause: err },
    );
  }
  psql.stdin.end(`\n${versionGuard(known)}\n${UNDO}\ncommit;\n`);
  const code = await exited;
  if (code !== 0) {
    throw new Error(`the backup could not be loaded (psql exited ${code}): ${stderr.trim()}`);
  }
  const counted = (what: string) =>
    Number(new RegExp(`fdv-restore:${what}=(\\d+)`).exec(stdout)?.[1] ?? 0);
  return {
    sessionsEnded: counted('sessions'),
    ownerChangesWithdrawn: counted('owner_changes'),
    linksPaused: counted('links_paused'),
    requestsPaused: counted('requests_paused'),
    photosUnfinished: counted('photos_unfinished'),
    purgeRequestsCleared: counted('purge_requests'),
    noticesWithdrawn: counted('notices_withdrawn'),
    exportsExpired: counted('exports_expired'),
    devicesEnded: counted('devices_ended'),
    appsPaused: counted('apps_paused'),
    appKeysRevoked: counted('app_keys_revoked'),
    readingChecksStopped: counted('reading_checks_stopped'),
    offsiteCopiesOff: counted('offsite_copies_off'),
    identityAudiences: [...stdout.matchAll(/fdv-restore-audience:([0-9a-f-]{36})=([a-z_]+)/g)].map(
      (m) => ({ household_id: m[1] as string, was: m[2] as string }),
    ),
    emergencyAudiences: [...stdout.matchAll(/fdv-restore-emergency:([0-9a-f-]{36})=(\d+)/g)].map(
      (m) => ({ household_id: m[1] as string, narrowed: Number(m[2]) }),
    ),
  };
}

/**
 * What a backup brings back that had been ended since it was made, ended
 * again — in the load's own transaction, so that no restored database
 * exists without it. Everybody signs in again (a session revoked since, for
 * a lost phone, would otherwise work); reset links are expired; a request
 * to change who is an owner is withdrawn, to be asked again with fresh
 * notice (one refused since would otherwise be open, and past its seven
 * days); browsers registered for notifications before 0.4.2, which no
 * session ties to, are forgotten; every live share link is paused for an
 * owner to turn back on, since one taken back since would work again, and
 * no session opened with a link survives (5.16), nor a code emailed for one
 * (5.20); and a person's photo that
 * was on its way, whose job the restore did not bring back, is marked
 * failed for the nightly prune to take away with its upload (5.17c). Ready
 * photos come back as they were that night. Every live request to send
 * documents is paused for an owner to turn back on, since one taken back
 * or closed since would open again, and no sender's session or emailed
 * code survives (5.21). And an owner's request to remove a document for
 * good is ended (5.24): a filer's Bring it back made since would otherwise
 * be undone with its 24 hours perhaps already past; an owner asks again,
 * and the filer is told again. Every notice still waiting is withdrawn
 * (5.26): a wider audience for identity details withdrawn since would
 * otherwise come back; and every household's audience for them goes back to
 * the narrowest, the owners and each person, what it was in effect said in
 * the report. Widening it again goes through the notice. And every export
 * still to be downloaded is expired (5.27), as every session is ended: each
 * holds what its requester could see when it was made, identity details
 * included, which the narrowing above may take from them, and one a
 * narrowing since the backup had ended would be served again. And every
 * sign-in but the owners' is paused for an owner to turn back on (5.28,
 * A55): a lock made since, or a sign-in taken away since, is not in the
 * backup; a lock in it stays, with no end of its own. And every computer's
 * key is revoked, and every pairing code forgotten (0.8.0, D1): a key
 * revoked since would otherwise send files again; each person pairs again.
 * Guarded for older schemas.
 */
const UNDO = `create temporary table fdv_restore_undone (what text, n int) on commit drop;
create temporary table fdv_restore_audience (household_id uuid, was text) on commit drop;
create temporary table fdv_restore_emergency (household_id uuid, n int) on commit drop;
do $undo$
declare n int;
begin
  update public.session set revoked_at = now(), revoked_reason = 'restored from a backup'
   where revoked_at is null;
  get diagnostics n = row_count;
  insert into pg_temp.fdv_restore_undone values ('sessions', n);
  if to_regclass('public.password_reset') is not null then
    update public.password_reset set expires_at = now() where used_at is null and expires_at > now();
  end if;
  if to_regclass('public.owner_change_request') is not null then
    -- Only one still running: a lapsed one is over already, and on any
    -- schema (lapsed_at is 0022's) its lapses_at has passed. Nobody
    -- refused it, so it is not written down as a refusal: withdrawn by the
    -- restore (0023), or, on a backup older than that, ended the way a
    -- lapse ends — "no longer counts", which is true.
    if exists (select 1 from pg_attribute where attrelid = 'public.owner_change_request'::regclass
                and attname = 'withdrawn_at' and not attisdropped) then
      update public.owner_change_request set withdrawn_at = now(), withdrawn_why = 'restored'
       where refused_at is null and completed_at is null and withdrawn_at is null
         and lapses_at > now();
    elsif exists (select 1 from pg_attribute where attrelid = 'public.owner_change_request'::regclass
                   and attname = 'lapsed_at' and not attisdropped) then
      update public.owner_change_request set lapses_at = now(), lapsed_at = now()
       where refused_at is null and completed_at is null and lapses_at > now();
    else
      update public.owner_change_request set lapses_at = now()
       where refused_at is null and completed_at is null and lapses_at > now();
    end if;
    get diagnostics n = row_count;
    insert into pg_temp.fdv_restore_undone values ('owner_changes', n);
  end if;
  if exists (select 1 from pg_attribute where attrelid = to_regclass('public.device')
              and attname = 'session_id' and not attisdropped) then
    delete from public.device where session_id is null;
  end if;
  if exists (select 1 from pg_attribute where attrelid = to_regclass('public.share_link')
              and attname = 'paused_at' and not attisdropped) then
    ${PAUSE_LINKS};
    get diagnostics n = row_count;
    insert into pg_temp.fdv_restore_undone values ('links_paused', n);
    -- A link the household's rule on Only me documents had paused (0061)
    -- waits for an owner too (A55): the rule turned back on does not bring
    -- it back by itself.
    update public.share_link set paused_reason = 'restored'
     where paused_reason = 'only_me_not_shared';
  end if;
  if to_regclass('public.share_session') is not null then
    delete from public.share_session;
  end if;
  -- A link's emailed codes (5.20): one sent since the backup is not in it,
  -- and one in it may have been used since; every link that asks for one
  -- is paused above anyway. None survives.
  if to_regclass('public.share_code') is not null then
    delete from public.share_code;
  end if;
  -- A code texted to confirm a number (0084, SMS1): the same. A number it
  -- would have confirmed waits for a new one.
  if to_regclass('public.phone_code') is not null then
    delete from public.phone_code;
  end if;
  -- A code texted to somebody's own number for a reset, a sign-in or a
  -- step-up (0088, SMS3): the same. A new one is asked for.
  if to_regclass('public.sms_code') is not null then
    delete from public.sms_code;
  end if;
  -- Recovery codes and security answers (0134, 0.9.0-dev.104): a code used
  -- since the backup would work again, a set replaced since would come
  -- back, and so would answers changed or removed since. None survives:
  -- each person makes and sets them again.
  if to_regclass('public.recovery_code') is not null then
    delete from public.recovery_code;
    delete from public.security_answer;
  end if;
  if to_regclass('public.upload_request') is not null then
    update public.upload_request set paused_at = now(), paused_reason = 'restored'
     where paused_at is null and revoked_at is null and closed_at is null
       and expires_at > now() and attempts < 10;
    get diagnostics n = row_count;
    insert into pg_temp.fdv_restore_undone values ('requests_paused', n);
    delete from public.upload_session;
    delete from public.upload_code;
  end if;
  if to_regclass('public.member_photo') is not null then
    update public.member_photo set state = 'failed' where state = 'processing';
    get diagnostics n = row_count;
    insert into pg_temp.fdv_restore_undone values ('photos_unfinished', n);
  end if;
  if exists (select 1 from pg_attribute where attrelid = to_regclass('public.document')
              and attname = 'purge_requested_at' and not attisdropped) then
    update public.document set purge_requested_at = null, purge_requested_by = null
     where purge_requested_at is not null;
    get diagnostics n = row_count;
    insert into pg_temp.fdv_restore_undone values ('purge_requests', n);
  end if;
  if exists (select 1 from pg_attribute where attrelid = to_regclass('public.account_household')
              and attname = 'suspend_reason' and not attisdropped) then
    ${PAUSE_SIGN_INS};
    ${KEEP_LOCKS};
    ${CLEAR_LAPSED};
  end if;
  if to_regclass('public.notice_request') is not null then
    -- What each household's audience was in effect: a widening whose notice
    -- had run out counts, as identity_audience_now() counts it.
    insert into pg_temp.fdv_restore_audience
      select h.id, coalesce((select r.subject from public.notice_request r
                              where r.household_id = h.id and r.kind = 'identity_audience'
                                and r.completed_at is null and r.withdrawn_at is null
                                and r.notice_until <= now()),
                            h.identity_audience)
        from public.household h;
    update public.notice_request set withdrawn_at = now()
     where completed_at is null and withdrawn_at is null;
    get diagnostics n = row_count;
    insert into pg_temp.fdv_restore_undone values ('notices_withdrawn', n);
    update public.household set identity_audience = 'owners_and_self'
     where identity_audience <> 'owners_and_self';
  end if;
  -- Somebody's emergency information (0102, H4): seen by the person and the
  -- owners alone again, nobody named, as identity details are — a narrowing
  -- made since the backup would otherwise be undone.
  if to_regclass('public.member_emergency') is not null then
    insert into pg_temp.fdv_restore_emergency
      select e.household_id, count(*)::int
        from public.member_emergency e
       where e.audience <> 'owners_and_self' or cardinality(e.chosen) > 0
       group by e.household_id;
    update public.member_emergency set audience = 'owners_and_self', chosen = '{}'
     where audience <> 'owners_and_self' or cardinality(chosen) > 0;
  end if;
  if to_regclass('public.export') is not null then
    update public.export set expires_at = now()
     where state = 'done' and (expires_at is null or expires_at > now());
    get diagnostics n = row_count;
    insert into pg_temp.fdv_restore_undone values ('exports_expired', n);
  end if;
  if to_regclass('public.upload_device') is not null then
    update public.upload_device set revoked_at = now(), revoked_reason = 'restored'
     where revoked_at is null;
    get diagnostics n = row_count;
    insert into pg_temp.fdv_restore_undone values ('devices_ended', n);
    delete from public.device_pairing;
  end if;
  -- Connected apps (0109, APP1): every one paused for an owner to turn
  -- back on — an API key revoked since the backup would otherwise work
  -- again (0114, APP6) — and the moment noted: its changes feed starts
  -- again from here, so a cursor from before is too old.
  if to_regclass('public.connected_app') is not null then
    update public.connected_app set paused_reason = 'restored'
     where revoked_at is null and paused_reason is distinct from 'restored';
    get diagnostics n = row_count;
    insert into pg_temp.fdv_restore_undone values ('apps_paused', n);
    update public.connected_app set restored_at = now() where revoked_at is null;
  end if;
  -- And every API key revoked (0114, APP6): one revoked since the backup
  -- would otherwise work again. The owners generate new ones.
  if to_regclass('public.connected_app_key') is not null then
    update public.connected_app_key
       set revoked_at = now(), revoked_by = null, revoked_reason = 'restore'
     where revoked_at is null;
    get diagnostics n = row_count;
    insert into pg_temp.fdv_restore_undone values ('app_keys_revoked', n);
  end if;
  -- And their links (0111, APP3): every link and session from before the
  -- restore ends — a token or a cookie used since the backup would
  -- otherwise work again.
  if to_regclass('public.connected_app_link') is not null then
    delete from public.connected_app_link;
  end if;
  -- And their access tokens (0119, 0.9.0-dev.72): every key is revoked
  -- above, which ends them; they go too, as nothing from before the
  -- restore is to work again.
  if to_regclass('public.connected_app_token') is not null then
    delete from public.connected_app_token;
  end if;
  if to_regclass('public.reading_check') is not null then
    update public.reading_check set state = 'failed', failure = 'restored', finished_at = now()
     where state in ('waiting', 'running');
    get diagnostics n = row_count;
    insert into pg_temp.fdv_restore_undone values ('reading_checks_stopped', n);
    delete from public.reading_check_sealed where work_sealed is not null;
  end if;
  -- And the off-site copy of the backups (0123) turned off and untested: a
  -- backup may name a bucket given up since, or a key no longer the
  -- household's. Nothing is copied there, nor anybody told, until an owner
  -- sends a test and turns it on again.
  if to_regclass('public.backup_offsite') is not null then
    update public.backup_offsite
       set enabled = false, status = 'untested', last_tested_at = null,
           test_problem = null, can_delete = null
     where enabled or status <> 'untested';
    get diagnostics n = row_count;
    insert into pg_temp.fdv_restore_undone values ('offsite_copies_off', n);
  end if;
end $undo$;
select 'fdv-restore:' || what || '=' || n from pg_temp.fdv_restore_undone;
select 'fdv-restore-audience:' || household_id || '=' || was from pg_temp.fdv_restore_audience
 where was <> 'owners_and_self' order by household_id;
select 'fdv-restore-emergency:' || household_id || '=' || n from pg_temp.fdv_restore_emergency
 order by household_id;`;

/** What a restore ends again, in the load's own transaction: for the tests, which try it and roll it back. */
export const RESTORE_UNDO = UNDO;

/** Refuses, inside the load's transaction, a backup this release cannot run. */
function versionGuard(known: number): string {
  return `do $guard$
declare made int;
begin
  if to_regclass('public.schema_migration') is null then
    raise exception 'this file is not a backup of a Family Document Vault database';
  end if;
  select max(version) into made from public.schema_migration;
  if made > ${known} then
    raise exception 'this backup was made by a newer release of the vault (database schema %), and this one only knows schema %: restore it with that release or a later one', made, ${known};
  end if;
end $guard$;`;
}

/** The triggers the vault relies on: each by name, table and function. */
const GUARDS = [
  { name: 'audit_event_no_update', table: 'audit_event', fn: 'audit_event_immutable' },
  { name: 'owner_floor', table: 'account_household', fn: 'assert_owner_remains' },
  { name: 'share_link_link_writes', table: 'share_link', fn: 'share_link_link_writes' },
  { name: 'document_type_fixed', table: 'document_type', fn: 'document_type_fixed' },
  // An owner marks deleted a collection nobody can change any more, and nothing else
  // (0036; named so by 0039).
  {
    name: 'doc_collection_owner_writes',
    table: 'doc_collection',
    fn: 'doc_collection_owner_writes',
  },
  // A collection's managers (0095): each somebody who may be one, given only
  // what the writer may do; dropped as the collection is made for fewer
  // people, or as their role moves outside it or their sign-in goes.
  {
    name: 'doc_collection_manager_rule',
    table: 'doc_collection_manager',
    fn: 'doc_collection_manager_rule',
  },
  {
    name: 'doc_collection_drops_managers',
    table: 'doc_collection',
    fn: 'doc_collection_drops_managers',
  },
  {
    name: 'account_household_drops_managers',
    table: 'account_household',
    fn: 'account_household_drops_managers',
  },
  // A link keeps the flow it was made with: a new one never opens on an old route (0037).
  { name: 'share_link_flow_fixed', table: 'share_link', fn: 'share_link_flow_fixed' },
  // Only an owner asks, as themselves and now, to remove a document for good (0045).
  {
    name: 'document_purge_request_owner',
    table: 'document',
    fn: 'document_purge_request_owner',
  },
  // And what it was made for: a document, or a collection as ticked, and
  // whether it keeps up with the collection (0042).
  { name: 'share_link_target_fixed', table: 'share_link', fn: 'share_link_target_fixed' },
  // And a link's lines in the activity log: on its head, one at a time,
  // hashed as every line is (0042, the 5.19 review).
  { name: 'audit_event_link_line', table: 'audit_event', fn: 'audit_event_link_line' },
  // And what protects it: its secret and "this device only" fixed, a device
  // bound once, its code's address cleared only once it has ended (0043).
  { name: 'share_link_factors_fixed', table: 'share_link', fn: 'share_link_factors_fixed' },
  // A code sent keeps what it was: its tries only go up, it is used once (0043).
  { name: 'share_code_writes', table: 'share_code', fn: 'share_code_writes' },
  // An upload link counts its visits, tries and files on its own request,
  // and finishes and sends its own files, and changes nothing else (0044).
  {
    name: 'upload_request_upload_writes',
    table: 'upload_request',
    fn: 'upload_request_upload_writes',
  },
  {
    name: 'incoming_file_upload_writes',
    table: 'incoming_file',
    fn: 'incoming_file_upload_writes',
  },
  // An upload link's lines in the activity log: on its head, hashed as
  // every line is (0044, A74).
  { name: 'audit_event_upload_line', table: 'audit_event', fn: 'audit_event_upload_line' },
  // A request's address is cleared by whatever ends it (0044).
  {
    name: 'upload_request_ended_forgets',
    table: 'upload_request',
    fn: 'upload_request_forgets_address',
  },
  // A person's version moves on with every change to their details, and an
  // owner alone says somebody has passed away (0046).
  { name: 'member_versioned', table: 'member', fn: 'member_versioned' },
  // And nobody recorded as passed away is given a sign-in (0046).
  {
    name: 'account_household_not_deceased',
    table: 'account_household',
    fn: 'account_household_not_deceased',
  },
  // A reviewer files or refuses a waiting file, as themselves, once, and
  // changes nothing else of it: whose key, who reviews it, its bytes (0047).
  {
    name: 'incoming_file_account_writes',
    table: 'incoming_file',
    fn: 'incoming_file_account_writes',
  },
  // A decided file's row going before its bytes leaves them to be removed
  // with the rest of a removal's leftovers (0047, with 0045).
  {
    name: 'incoming_file_leaves_bytes',
    table: 'incoming_file',
    fn: 'incoming_file_leaves_bytes',
  },
  // An item taken back into the queue takes its document with it, held at
  // commit (0064, I3) — or, added as a version, that version (0067, S1).
  {
    name: 'incoming_file_undone_document_gone',
    table: 'incoming_file',
    fn: 'incoming_file_undone_document_gone',
  },
  // Only an owner locks, never their own sign-in nor another owner's, and
  // nobody locked is made an owner by anybody signed in (0051).
  {
    name: 'account_household_suspension',
    table: 'account_household',
    fn: 'account_household_suspension',
  },
  // A notice says what it said, asked now, and ends once (0050).
  { name: 'notice_request_fixed', table: 'notice_request', fn: 'notice_request_fixed' },
  // Nobody widens who sees identity details before its notice runs out (0050).
  {
    name: 'household_identity_audience_guard',
    table: 'household',
    fn: 'household_identity_audience_guard',
  },
  // An identity part's version, and the key of its part: an Only me part
  // under its person's own key (0050).
  {
    name: 'member_identity_versioned',
    table: 'member_identity',
    fn: 'member_identity_versioned',
  },
  // Whatever makes somebody keep something private waits for a reset being
  // spent, and a session that reset ended gains nothing (0052): one each
  // on what can make a row private.
  ...[
    'document',
    'doc_collection',
    'member_identity',
    'upload_request',
    'incoming_file',
    // A batch is its uploader's alone (0062).
    'intake_batch',
    // And so are the rules learned from their corrections (0065).
    'intake_rule',
    // And the shapes learned from their papers (0075, R1).
    'intake_shape',
    'export',
  ].map((table) => ({
    name: `${table}_private_gained`,
    table,
    fn: 'member_private_gained',
  })),
  // A restriction is for a viewer, made for somebody who keeps Only me
  // documents only once an owner has confirmed it, and stays its person's
  // (0054).
  {
    name: 'access_restriction_guard',
    table: 'access_restriction',
    fn: 'access_restriction_guard',
  },
  // A kind granted is a built-in or the household's own (0054).
  {
    name: 'access_restriction_type_household',
    table: 'access_restriction_type',
    fn: 'access_restriction_type_household',
  },
  // A restricted person's sign-in given back: the owners confirm the
  // restriction again (0054).
  {
    name: 'account_household_restriction_reconfirm',
    table: 'account_household',
    fn: 'account_household_restriction_reconfirm',
  },
  // And a restriction never stands beside a role but viewer's (0054, the
  // 5.32 review).
  {
    name: 'account_household_restricted_role',
    table: 'account_household',
    fn: 'account_household_restricted_role',
  },
  // Only a collection for Everyone is named in a grant, and one made for
  // fewer people leaves every grant as it changes (0055, A17).
  {
    name: 'access_restriction_collection_everyone',
    table: 'access_restriction_collection',
    fn: 'access_restriction_collection_everyone',
  },
  {
    name: 'doc_collection_leaves_grants',
    table: 'doc_collection',
    fn: 'doc_collection_leaves_grants',
  },
  // A guest (0056, 5.34): of the family or a guest is fixed once made; a
  // guest owns no document, is a viewer whose sign-in ends within a year,
  // never signs in without a restriction nor loses it while they can, and
  // has no identity details and no member key.
  { name: 'member_kind_fixed', table: 'member', fn: 'member_kind_fixed' },
  { name: 'document_owner_not_guest', table: 'document', fn: 'document_owner_not_guest' },
  { name: 'account_household_guest', table: 'account_household', fn: 'account_household_guest' },
  {
    name: 'account_household_guest_limited',
    table: 'account_household',
    fn: 'account_household_guest_limited',
  },
  {
    name: 'access_restriction_guest_kept',
    table: 'access_restriction',
    fn: 'access_restriction_guest_kept',
  },
  {
    name: 'member_identity_not_guest',
    table: 'member_identity',
    fn: 'member_identity_not_guest',
  },
  { name: 'scope_key_not_guest', table: 'scope_key', fn: 'scope_key_not_guest' },
  // Somebody signed in stamps a note as themselves, now (0057, 5.35).
  { name: 'document_notes_stamp', table: 'document', fn: 'document_notes_stamp' },
  // A lock, or a restore's pause, outlives a sign-in taken away: nobody
  // signed in deletes a suspended sign-in without keeping it with the person,
  // and only an owner changes what is kept (0059).
  {
    name: 'account_household_keep_suspension',
    table: 'account_household',
    fn: 'account_household_keep_suspension',
  },
  { name: 'member_former_suspension', table: 'member', fn: 'member_former_suspension' },
  // Only an owner changes whether Only me documents are shared outside the
  // family (0061, 5.41).
  { name: 'household_only_me_rule', table: 'household', fn: 'household_only_me_rule' },
  // Only an owner changes the family's time zone (0080, 0.9.0 TZ).
  { name: 'household_timezone_rule', table: 'household', fn: 'household_timezone_rule' },
  // Only an owner turns the vault's reading model on or off (0079, R2).
  {
    name: 'household_reading_model_rule',
    table: 'household',
    fn: 'household_reading_model_rule',
  },
  // Only an owner turns the local AI on or off (0081, R4).
  { name: 'household_local_ai_rule', table: 'household', fn: 'household_local_ai_rule' },
  // Only an owner says whether sensitive papers go to a cloud AI reader (0092, AIR3).
  {
    name: 'household_ai_send_sensitive_rule',
    table: 'household',
    fn: 'household_ai_send_sensitive_rule',
  },
  // Only an owner chooses how notifications name documents, and each person
  // their own wording beside it (0093, H2).
  {
    name: 'household_neutral_wording_rule',
    table: 'household',
    fn: 'household_neutral_wording_rule',
  },
  {
    name: 'notification_preference_wording_rule',
    table: 'notification_preference',
    fn: 'notification_preference_wording_rule',
  },
  // Only an owner chooses how long ended links and requests are kept (0106, RQ).
  {
    name: 'household_ended_sharing_rule',
    table: 'household',
    fn: 'household_ended_sharing_rule',
  },
  // Only an owner chooses whether every adult must have two-step sign-in
  // (0120, 0.9.0).
  { name: 'household_two_step_rule', table: 'household', fn: 'household_two_step_rule' },
  // Only an owner chooses whether security questions are offered; a
  // recovery code keeps what it was made as and is used once; and nobody
  // signed in marks a sign-in as recovered, or lifts it (0134, 0.9.0-dev.104).
  {
    name: 'household_security_questions_rule',
    table: 'household',
    fn: 'household_security_questions_rule',
  },
  { name: 'recovery_code_writes', table: 'recovery_code', fn: 'recovery_code_writes' },
  { name: 'account_recovered_writes', table: 'account', fn: 'account_recovered_writes' },
  // Whether a reset link asks for the code by text is said as it is made.
  {
    name: 'password_reset_skip_text_writes',
    table: 'password_reset',
    fn: 'password_reset_skip_text_writes',
  },
  // A batch's uploader changes its name and defaults, and nothing else of
  // it (0062, Phase 6 I1).
  {
    name: 'intake_batch_account_writes',
    table: 'intake_batch',
    fn: 'intake_batch_account_writes',
  },
  // Somebody made a viewer keeps no rules learned from their corrections,
  // nor their count (0065, the I4 review).
  {
    name: 'intake_rules_leave_with_role',
    table: 'account_household',
    fn: 'intake_rules_leave_with_role',
  },
  // An owner turns the scanner folder on or off and chooses whose Inbox it
  // fills, as themselves, somebody who may add documents; what the worker
  // says of it is the worker's (0068, S3).
  {
    name: 'watch_folder_account_writes',
    table: 'watch_folder',
    fn: 'watch_folder_account_writes',
  },
  // An owner turns email in on or off, as themselves; what the worker says
  // of it is the worker's. Somebody writes only their own code; that their
  // address is confirmed is the vault's to say (0069, S4).
  { name: 'mail_in_account_writes', table: 'mail_in', fn: 'mail_in_account_writes' },
  {
    name: 'mail_in_address_account_writes',
    table: 'mail_in_address',
    fn: 'mail_in_address_account_writes',
  },
  // An owner sets up the household mailbox as themselves (0076, O1).
  {
    name: 'mail_in_mailbox_account_writes',
    table: 'mail_in_mailbox',
    fn: 'mail_in_mailbox_account_writes',
  },
  // A computer's key is only ever revoked, once, by its person or an owner
  // as themselves; and the database revokes it, and forgets its person's
  // code, as their sign-in goes or their role can no longer add (0070, D1).
  { name: 'upload_device_writes', table: 'upload_device', fn: 'upload_device_writes' },
  {
    name: 'upload_devices_leave_with_role',
    table: 'account_household',
    fn: 'upload_devices_leave_with_role',
  },
  // A connected app (0109, APP1): whom it acts as never changes, only an
  // owner changes what it may do, and a revoked one never changes again;
  // two live API keys at most, a revoked one never back, and its keys
  // revoked with it (0114, APP6); what became of what it sent followed from the Inbox; and its
  // apps revoked as its person's sign-in goes or their role cannot act.
  { name: 'connected_app_writes', table: 'connected_app', fn: 'connected_app_writes' },
  { name: 'connected_app_revoked', table: 'connected_app', fn: 'connected_app_revoked' },
  {
    name: 'connected_app_key_writes',
    table: 'connected_app_key',
    fn: 'connected_app_key_writes',
  },
  {
    name: 'connected_app_intake_follows',
    table: 'incoming_file',
    fn: 'connected_app_intake_follows',
  },
  {
    name: 'connected_app_intake_follows_state',
    table: 'incoming_file',
    fn: 'connected_app_intake_follows',
  },
  {
    name: 'connected_apps_leave_with_role',
    table: 'account_household',
    fn: 'connected_apps_leave_with_role',
  },
  // Whose its sends are follows whom it acts as, once turned on; its
  // reviewer an owner or adult of the family who signs in; and who added a
  // version never changes (0116, APP8).
  {
    name: 'connected_app_person_moves',
    table: 'connected_app',
    fn: 'connected_app_person_moves',
  },
  {
    name: 'connected_app_reviewer_check',
    table: 'connected_app',
    fn: 'connected_app_reviewer_check',
  },
  {
    name: 'document_version_uploader_fixed',
    table: 'document_version',
    fn: 'document_version_uploader_fixed',
  },
  // A Reading check: an owner only cancels one (0074, R0); and an accepted
  // incoming file says which version was filed through review.
  {
    name: 'reading_check_account_writes',
    table: 'reading_check',
    fn: 'reading_check_account_writes',
  },
  { name: 'incoming_file_filed', table: 'incoming_file', fn: 'incoming_file_filed' },
  // A note keeps no file, a document with one never becomes a note, and the
  // kind of a note is the vault's, not a household's to change (0078, N1).
  {
    name: 'document_version_not_on_note',
    table: 'document_version',
    fn: 'document_version_not_on_note',
  },
  { name: 'document_note_has_no_file', table: 'document', fn: 'document_note_has_no_file' },
  {
    name: 'document_type_setting_not_note',
    table: 'document_type_setting',
    fn: 'document_type_setting_not_note',
  },
  // Whoever may change a document marks it no longer needed, as themselves,
  // now, replaced by one they can see; and nothing reminds of one that is
  // (0082, 0.9.0).
  {
    name: 'document_no_longer_needed_rule',
    table: 'document',
    fn: 'document_no_longer_needed_rule',
  },
  { name: 'reminder_not_for_unneeded', table: 'reminder', fn: 'reminder_not_for_unneeded' },
  // Whoever may change a document marks its renewal under way, as
  // themselves, now; and nothing reminds of its dates while it is (0135,
  // 0.9.0-dev.105).
  { name: 'document_renewal_rule', table: 'document', fn: 'document_renewal_rule' },
  {
    name: 'reminder_held_while_renewing',
    table: 'reminder',
    fn: 'reminder_held_while_renewing',
  },
  // An owner sets up text messages as themselves, and never says a test
  // passed; somebody writes a mobile number as themselves, and never
  // confirms it; a code sent keeps what it was (0084, SMS1).
  {
    name: 'sms_settings_account_writes',
    table: 'sms_settings',
    fn: 'sms_settings_account_writes',
  },
  {
    name: 'member_phone_account_writes',
    table: 'member_phone',
    fn: 'member_phone_account_writes',
  },
  { name: 'phone_code_writes', table: 'phone_code', fn: 'phone_code_writes' },
  // A code texted to one's own number keeps what it was; whether somebody is
  // asked for codes by text is theirs alone to say (0088, SMS3).
  { name: 'sms_code_writes', table: 'sms_code', fn: 'sms_code_writes' },
  {
    name: 'account_text_codes_writes',
    table: 'account',
    fn: 'account_text_codes_writes',
  },
  // An owner sets up the AI reader as themselves, and never says a Test
  // passed, nor where it runs (0089, AIR1).
  { name: 'ai_reader_account_writes', table: 'ai_reader', fn: 'ai_reader_account_writes' },
  // An owner sets up the off-site backup copy as themselves; whether a test
  // passed, and what became of each copy, are the vault's to say; a new
  // bucket, key or secret waits for a test of its own (0123).
  {
    name: 'backup_offsite_account_writes',
    table: 'backup_offsite',
    fn: 'backup_offsite_account_writes',
  },
  // A caregiver grant names its person and caregiver once, is kept by its
  // person alone and revoked once; a caregiver whose role or sign-in goes
  // is one no more; a caregiver changes none of the papers a grant gives
  // them; a turning-18 question is answered once, Only me by the person
  // alone (0098, H1b).
  { name: 'caregiver_grant_rule', table: 'caregiver_grant', fn: 'caregiver_grant_rule' },
  {
    name: 'account_household_ends_care',
    table: 'account_household',
    fn: 'account_household_ends_care',
  },
  {
    name: 'document_not_by_caregiver',
    table: 'document',
    fn: 'document_not_by_caregiver',
  },
  { name: 'grown_up_question_rule', table: 'grown_up_question', fn: 'grown_up_question_rule' },
  // Somebody's emergency information stays theirs, is kept by no guest,
  // names only their family, is wrapped under the identity key, has its
  // audience changed only by whoever chooses it, and is versioned by the
  // database (0102, H4).
  { name: 'member_emergency_rule', table: 'member_emergency', fn: 'member_emergency_rule' },
  // A link keeps the copy it was made with, sealed again only by its maker
  // with a new PIN or password (0085, 0103); a request's copy, password and
  // protection the same (0103).
  { name: 'share_link_copy_kept', table: 'share_link', fn: 'share_link_copy_kept' },
  {
    name: 'upload_request_changes_kept',
    table: 'upload_request',
    fn: 'upload_request_changes_kept',
  },
  // Where the original is, as a place in a cabinet: written by whoever sees
  // where originals are kept, only ever a folder of their own; and its
  // reference let go whole as its person's layout goes (0104, C3).
  {
    name: 'document_original_place_rule',
    table: 'document',
    fn: 'document_original_place_rule',
  },
  // The folder a paper came from: set as it is made, by whoever sees where
  // originals are kept, and only ever forgotten after (0105, C4).
  {
    name: 'document_source_folder_rule',
    table: 'document',
    fn: 'document_source_folder_rule',
  },
  // The household's "Same as" list of issuers stays one level deep, one
  // change at a time (0129, 0.9.0-dev.91).
  {
    name: 'issuer_alias_one_level',
    table: 'issuer_alias',
    fn: 'issuer_alias_one_level',
  },
];

/**
 * The owners' settings (0068, S3): the scanner folder, kept from every
 * other caller signed in by a rule of its own that asks the caller's role.
 */
const OWNERS_SETTINGS = [
  { table: 'watch_folder', what: 'the scanner folder' },
  // Email in, and what the worker says of it (0069, S4).
  { table: 'mail_in', what: 'email in' },
  // The Reading check (0074, R0): an owner's alone — its numbers, its
  // asker's sealed misses, and which documents were filed through review.
  { table: 'reading_check', what: 'the Reading check' },
  { table: 'reading_check_sealed', what: 'a Reading check’s misses' },
  { table: 'review_filing', what: 'which documents were filed through review' },
  // The household mailbox set up in Settings, its password sealed; and what
  // an owner asks the worker from Settings, and its answers (0076, O1).
  { table: 'mail_in_mailbox', what: 'the household mailbox' },
  { table: 'settings_check', what: 'a check of the scanner folder or the mailbox' },
  // The household's SMS Gate, its password sealed; and the texts sent
  // through it (0084, SMS1). Since 0118 (0.9.0-dev.71) a Twilio account
  // instead, its Auth Token sealed the same way: moved onto the current
  // master key with the rest (MASTER_SEALED, twilioTokens) before anything
  // reads it, and skipped for a backup older than its column.
  { table: 'sms_settings', what: 'how the vault sends text messages' },
  { table: 'sms_message', what: 'the texts the vault sent' },
  // The household's AI reader, its key sealed (0089, AIR1).
  { table: 'ai_reader', what: 'the AI reader' },
  // Which paper went to which reader, and the month's 80% email (0092, AIR3).
  { table: 'ai_reader_send', what: 'which papers went to the AI reader' },
  { table: 'ai_reader_cap_warning', what: 'the AI reader’s monthly warnings' },
  // The bucket the nightly backups are copied to, its secret key sealed
  // (0123): moved onto the current master key with the rest (MASTER_SEALED,
  // backupOffsiteSecrets) before anything reads it.
  { table: 'backup_offsite', what: 'where backups are copied off-site' },
];

/**
 * What the vault alone reads (0076, the O1 re-check, 3): the scans it kept
 * in processed/, by the names the family gave them — the only files it
 * deletes there. Nobody signed in, an owner included, is given any.
 */
const VAULTS_OWN = [
  { table: 'watch_kept', what: 'the scans the vault kept' },
  // A code texted to confirm a number (0084, SMS1): between the vault and the phone.
  { table: 'phone_code', what: 'the codes texted to confirm a number' },
  // A code texted to one's own number (0088, SMS3): between the vault and the phone.
  { table: 'sms_code', what: 'the codes texted for a reset, a sign-in or a step-up' },
  // Recovery codes and security answers (0134, 0.9.0-dev.104): their hashes,
  // between the vault and the person.
  { table: 'recovery_code', what: 'the recovery codes' },
  { table: 'security_answer', what: 'the answers to the security questions' },
  // A connected app's access tokens, the networks its keys were used from
  // and its days of requests (0119, 0.9.0-dev.72): the vault's alone.
  { table: 'connected_app_token', what: 'a connected app’s access tokens' },
  { table: 'connected_app_key_network', what: 'the networks a connected app’s key was used from' },
  { table: 'connected_app_day', what: 'a connected app’s requests a day' },
];

/**
 * A restore puts back the record of kept scans as it was when the backup was
 * made (the O1 re-check, 2): scans kept since are in processed/ with no
 * record, never to be deleted by the vault. The worker counts them for the
 * owners at its next look.
 */
const RECONCILE_KEPT = `update watch_folder set kept_reconcile = true`;

/**
 * Unique indexes the vault relies on for a rule, not for speed (0068, S3):
 * one note a scanned file, one household filling Inboxes from the scanner
 * folder, one scanner batch a person a day. Each must be there, unique and
 * valid, on its own table.
 */
const UNIQUE_INDEXES = [
  { name: 'watch_notice_file_idx', table: 'watch_notice', what: 'one note a scanned file' },
  {
    name: 'watch_folder_one_on',
    table: 'watch_folder',
    what: 'one household filling Inboxes from the scanner folder',
  },
  {
    name: 'intake_batch_watch_day_idx',
    table: 'intake_batch',
    what: 'one scanner batch a person a day',
  },
  // One household filling Inboxes from the household mailbox, one email
  // batch a person a day (0069, S4).
  {
    name: 'mail_in_one_on',
    table: 'mail_in',
    what: 'one household filling Inboxes from the household mailbox',
  },
  {
    name: 'intake_batch_mail_day_idx',
    table: 'intake_batch',
    what: 'one email batch a person a day',
  },
  // One batch a computer a day (0070, D1).
  {
    name: 'intake_batch_device_day_key',
    table: 'intake_batch',
    what: 'one batch a computer a day',
  },
  // A connected app (0109, APP1): one batch an app a day and part; an
  // external id once an app; a live key one app's.
  {
    name: 'intake_batch_app_day_key',
    table: 'intake_batch',
    what: 'one batch a connected app a day and part',
  },
  {
    name: 'connected_app_intake_one',
    table: 'connected_app_intake',
    what: 'what a connected app sent, once an external id',
  },
  {
    name: 'connected_app_key_client_id_key',
    table: 'connected_app_key',
    what: 'an API key’s client ID, once',
  },
  // A connected app's read grants (0110, APP2): a kind, or a category, once an app.
  {
    name: 'connected_app_grant_kind_once',
    table: 'connected_app_grant',
    what: 'a kind a connected app reads, once',
  },
  {
    name: 'connected_app_grant_category_once',
    table: 'connected_app_grant',
    what: 'a category a connected app reads, once',
  },
  // A connected app's link (0111, APP3): its token, and its session, once.
  {
    name: 'connected_app_link_token_once',
    table: 'connected_app_link',
    what: 'a connected app’s link, once',
  },
  {
    name: 'connected_app_link_session_once',
    table: 'connected_app_link',
    what: 'a connected app’s link session, once',
  },
  // A connected app's access token (0119, 0.9.0-dev.72): its hash, once.
  {
    name: 'connected_app_token_once',
    table: 'connected_app_token',
    what: 'a connected app’s access token, once',
  },
  // One Reading check waiting or running a household (0074, R0).
  {
    name: 'reading_check_one_running',
    table: 'reading_check',
    what: 'one Reading check a household at a time',
  },
  // One live grant a person and caregiver (0098, H1b).
  {
    name: 'caregiver_grant_live',
    table: 'caregiver_grant',
    what: 'one live caregiver grant a person and caregiver',
  },
  // One open yearly review a document (0101, H3).
  {
    name: 'reminder_one_review',
    table: 'reminder',
    what: 'one yearly review a document',
  },
  // One question open a document on the day its renewal is expected (0135).
  {
    name: 'reminder_one_renewal',
    table: 'reminder',
    what: 'one renewal question a document',
  },
];

/**
 * Check constraints the vault relies on for what it keeps (0074, R0): a
 * Reading check's summary is numbers only, whoever writes it. Each must be
 * there, on its own table, and validated.
 */
const REQUIRED_CHECKS = [
  {
    name: 'reading_check_numbers_only',
    table: 'reading_check',
    what: 'a Reading check’s numbers, numbers only',
  },
  // The off-site copy of the backups on only once tested, with a secret (0123).
  {
    name: 'backup_offsite_on_tested',
    table: 'backup_offsite',
    what: 'an off-site backup copy on only once tested',
  },
  // Why an Only me document is no longer needed is sealed, and plain on
  // no other (0082, 0.9.0).
  {
    name: 'document_no_longer_needed_reason_sealed',
    table: 'document',
    what: 'why an Only me document is no longer needed, kept sealed',
  },
  // An older version's own details are plain or sealed, never both (0083, 0.9.0).
  {
    name: 'version_extra_plain_or_sealed',
    table: 'document_version',
    what: 'an older version’s own details, plain or sealed and never both',
  },
  // A link to somebody's emergency information is to view, for a day at
  // most (0102, H4).
  {
    name: 'share_link_emergency_shape',
    table: 'share_link',
    what: 'a link to emergency information, to view and for a day at most',
  },
  // A place in a cabinet is three names, and its reference a person's folder
  // whole or not at all (0104, C3).
  {
    name: 'document_original_place_path',
    table: 'document',
    what: 'a place in a cabinet, its three names',
  },
  {
    name: 'document_original_place_ref',
    table: 'document',
    what: 'a place in a cabinet’s folder, a person’s whole or none',
  },
  // The folder a paper came from, as a batch's item keeps one (0105, C4).
  {
    name: 'document_source_folder_path',
    table: 'document',
    what: 'the folder a paper came from, as a path of folders',
  },
  // A filed file whose request was removed keeps its row, let go of the
  // request, its item and its session, and only a filed one (0106, RQ).
  {
    name: 'incoming_file_request_removed',
    table: 'incoming_file',
    what: 'a filed file let go of a removed request, and only a filed one',
  },
  // What a connected app may do is from the list (0109, APP1); and an API
  // key's permissions too, its secret kept as a SHA-256 alone (0114, APP6).
  {
    name: 'connected_app_scopes',
    table: 'connected_app',
    what: 'what a connected app may do, from the list',
  },
  {
    name: 'connected_app_key_hash_length',
    table: 'connected_app_key',
    what: 'an API key’s secret kept as its SHA-256',
  },
  {
    name: 'connected_app_key_permissions',
    table: 'connected_app_key',
    what: 'what an API key may do, from the list',
  },
  {
    name: 'connected_app_key_client_id',
    table: 'connected_app_key',
    what: 'an API key’s client ID, as the vault writes them',
  },
  {
    name: 'connected_app_key_expires_after',
    table: 'connected_app_key',
    what: 'an API key expiring after it was made',
  },
  {
    name: 'connected_app_key_revoked_says_why',
    table: 'connected_app_key',
    what: 'a revoked API key saying why',
  },
  {
    name: 'connected_app_visibility',
    table: 'connected_app',
    what: 'who sees what a connected app sends, from the list',
  },
  // Whom it acts as (0116, APP8): itself, or a person with their sign-in;
  // a reviewer only for itself; and a file it added names it or a person.
  {
    name: 'connected_app_acts_as',
    table: 'connected_app',
    what: 'whom a connected app acts as, itself or a person',
  },
  {
    name: 'connected_app_acts_as_person',
    table: 'connected_app',
    what: 'a connected app acting as a person names them, and one acting as itself nobody',
  },
  {
    name: 'document_version_uploaded_by_one',
    table: 'document_version',
    what: 'a file added by a person or by a connected app, never both',
  },
  // The names in its allow-list, as the vault writes them, and how many
  // (0115, APP7): each is looked up as its requests come.
  {
    name: 'connected_app_ip_allow_names',
    table: 'connected_app',
    what: 'the host names a connected app may send from, as the vault writes them',
  },
  {
    name: 'connected_app_intake_external_id',
    table: 'connected_app_intake',
    what: 'an app’s id for what it sent, plain letters and digits',
  },
  {
    name: 'connected_app_intake_state',
    table: 'connected_app_intake',
    what: 'what became of what an app sent, from the list',
  },
  {
    name: 'connected_app_intake_refusal',
    table: 'connected_app_intake',
    what: 'why what an app sent was refused, from the list',
  },
  {
    name: 'intake_batch_app_day',
    table: 'intake_batch',
    what: 'an app’s batch naming its app, day and part together',
  },
  // What a connected app may read (0110, APP2): only the categories an app
  // may ever be given, a kind or a category, at most three years back; and
  // its feed's lines, of two sorts.
  {
    name: 'connected_app_grant_category',
    table: 'connected_app_grant',
    what: 'a category a connected app reads, from the list',
  },
  {
    name: 'connected_app_grant_one',
    table: 'connected_app_grant',
    what: 'a read grant naming a kind or a category',
  },
  {
    name: 'connected_app_grant_lookback',
    table: 'connected_app_grant',
    what: 'how far back a connected app reads, 1 to 36 months',
  },
  {
    name: 'connected_app_grant_sensitive_kinds',
    table: 'connected_app_grant',
    what: 'the sensitive kinds a connected app was allowed, a bounded list',
  },
  {
    name: 'connected_app_change_change',
    table: 'connected_app_change',
    what: 'a connected app’s feed line, changed or unavailable',
  },
  // A connected app's deletes and links (0111, APP3): what a delete does,
  // a bounded number of links an hour, and a link to view or download.
  {
    name: 'connected_app_delete_mode',
    table: 'connected_app',
    what: 'what a connected app’s delete does, unlink or trash',
  },
  {
    name: 'connected_app_links_per_hour',
    table: 'connected_app',
    what: 'the links a connected app makes an hour, 1 to 600',
  },
  {
    name: 'connected_app_link_mode',
    table: 'connected_app_link',
    what: 'a connected app’s link, to view or to download',
  },
  // A connected app's access token (0119, 0.9.0-dev.72): a hash, and minutes long.
  {
    name: 'connected_app_token_hash_length',
    table: 'connected_app_token',
    what: 'a connected app’s access token kept as its hash',
  },
  {
    name: 'connected_app_token_expires_soon',
    table: 'connected_app_token',
    what: 'a connected app’s access token, an hour long at most',
  },
];

/**
 * What was moved to the owners from a requester who can no longer review
 * it (0047): a request and its files, each kept from every other caller
 * signed in by a rule of its own that names the column saying so.
 */
const OWNERS_ONLY = [
  {
    table: 'upload_request',
    column: 'moved_to_owners_at',
    where: 'moved_to_owners_at is not null',
  },
  { table: 'incoming_file', column: 'owners_only', where: 'owners_only' },
  // A removed request's tombstone, as the request was (0106, RQ).
  {
    table: 'upload_request_tombstone',
    column: 'moved_to_owners_at',
    where: 'moved_to_owners_at is not null',
  },
  // A reminder that somebody has turned 13 (0066): the owners' alone.
  { table: 'reminder', column: 'member_id', where: 'member_id is not null' },
];

/**
 * Callers who are given nothing in the tables below, and how the check
 * names them: nobody said, a signed-out page, an upload link, and a share
 * link that is not one of the household's.
 */
const GIVEN_NOTHING: [actor: string, who: string][] = [
  ['', 'a caller who says nothing'],
  ['anonymous', 'a signed-out page'],
  ['upload', 'an upload link'],
  ['link', 'a share link it never made'],
  // A connected app (0110, APP2): one that asks for no app of the
  // household's is given none of its documents.
  ['connected_app', 'a connected app it never connected'],
];

/** A restriction and what it names (0054). */
const RESTRICTION_TABLES = [
  'access_restriction',
  'access_restriction_member',
  'access_restriction_type',
  'access_restriction_collection',
];

/** The tables 0030 and 0031 give a rule for each kind of caller. */
const ACTOR_GUARDED = [
  'document',
  'document_version',
  'document_text',
  'document_text_sealed',
  'reminder',
  'reminder_delivery',
  'share_link',
  'document_link',
  'offline_fill',
  'private_notice',
  'upload_idempotency',
  'export',
  // A household's own types, its changes to the built-ins, and its own
  // fields (0031).
  'document_type',
  'document_type_setting',
  'document_attribute',
  // Collections of documents, and what is in them (0036).
  'doc_collection',
  'doc_collection_item',
  // A collection's checklist (0077, C1): the family's who see the
  // collection — never a viewer's, a guest's or a link's.
  'collection_checklist',
  // A collection's managers (0095): the family's who see the collection.
  'doc_collection_manager',
  // What a share link's Open gives a browser (0037).
  'share_session',
  // People's photos: the family's, and a viewer's own (0040).
  'member_photo',
  // What a session has had of each document, and a view-only link's own
  // pages (0041).
  'share_session_use',
  'share_page',
  // What a collection's link was made with: the documents ticked; and a
  // view-only link's pages that could not be drawn, a version at a time (0042).
  'share_link_item',
  'share_page_failure',
  // A link's emailed codes: its own, and the vault's; nobody else's (0043).
  'share_code',
  // A link emailed to its recipient: whoever is given the link, its sender,
  // and the vault (0094, 0108).
  'share_link_email',
  // A request emailed to its recipient: whoever is given the request, its
  // sender, and the vault (0103, 0108).
  'upload_request_email',
  // Requests to send documents, what they ask for, their senders' sessions
  // and codes, and the files that came in (0044).
  'upload_request',
  'upload_request_item',
  'upload_session',
  'upload_code',
  'incoming_file',
  // Many documents at once (0062): a batch, its uploader's alone; its items
  // are incoming files.
  'intake_batch',
  // What the vault learned from somebody's corrections, and their count
  // (0065): theirs alone; and the shapes learned from their papers (0075).
  'intake_rule',
  'intake_outcome',
  'intake_shape',
  // The scanner folder, the owners'; and what it could not add, its
  // person's alone (0068, S3).
  'watch_folder',
  'watch_notice',
  // Email in, the owners'; and somebody's confirmed address, theirs alone
  // (0069, S4).
  'mail_in',
  'mail_in_address',
  // A mail dealt with but left in place, the vault's alone (0069, F10).
  'mail_in_done',
  // The household mailbox set up in Settings, and what an owner asks the
  // worker: the owners' (0076, O1).
  'mail_in_mailbox',
  'settings_check',
  // The scans the vault kept (the O1 review, M2): the owners'.
  'watch_kept',
  // Text messages (0084, SMS1): the owners' setting and the texts sent;
  // somebody's mobile number, theirs and the owners'; the codes, the vault's.
  'sms_settings',
  'sms_message',
  // The AI reader set in Settings (0089, AIR1): the owners'.
  'ai_reader',
  // Which papers went to it, and the month's warning (0092, AIR3): the owners'.
  'ai_reader_send',
  'ai_reader_cap_warning',
  // The bucket the nightly backups are copied to (0123): the owners'.
  'backup_offsite',
  'member_phone',
  'phone_code',
  // And the codes texted to one's own number, the vault's (0088, SMS3).
  'sms_code',
  // Computers that send scans, and their pairing codes (0070, D1): their
  // person's, an owner's by name; nobody else's.
  'upload_device',
  'device_pairing',
  // The Reading check (0074, R0): an owner's; its misses its asker's alone;
  // and what was filed through review, the vault's.
  'reading_check',
  'reading_check_sealed',
  'review_filing',
  // What a document removed for good leaves behind: who could see it, and
  // the files still to be deleted (0045).
  'document_tombstone',
  'purge_leftover',
  // What an ended request or a collection's link removed leaves behind for
  // the activity log (0106, RQ): their reviewers', those who may share, and
  // the vault's.
  'upload_request_tombstone',
  'share_link_tombstone',
  // People's identity details, and the notices that come before a wider
  // audience for them (0050).
  'member_identity',
  'notice_request',
  // What a restricted viewer may see, and whom, which kinds and which
  // collections it names (0054).
  ...RESTRICTION_TABLES,
  // A person's own cabinet (0097, C1): theirs alone, and the vault's.
  'cabinet_layout',
  // The papers they pinned into its folders (0099, C2): theirs alone too.
  'cabinet_pin',
  // A caregiver for somebody's medical papers, each look they took, and
  // the turning-18 question (0098, H1b): the person's, the caregiver's and
  // the owners'; the looks the person's alone.
  'caregiver_grant',
  'caregiver_view',
  'grown_up_question',
  // A create's Idempotency-Key (0100, 0.9.0-dev.45): its account's alone,
  // and the vault's.
  'create_idempotency',
  // Somebody's emergency information (0102, H4): theirs, the owners', its
  // audience's, a live caregiver's, and its one live clinician's link's.
  'member_emergency',
  // Connected apps, their API keys (0114, APP6) and what they sent (0109,
  // APP1): the owners' and the person's each acts as; what was sent, the
  // vault's and that person's alone.
  'connected_app',
  'connected_app_key',
  'connected_app_intake',
  // What a connected app may read, and its feed (0110, APP2): the owners'
  // and its person's grants; the feed, the vault's alone.
  'connected_app_grant',
  'connected_app_seen',
  'connected_app_change',
  // Its links (0111, APP3): counted by the owners and its person, written
  // by the vault alone.
  'connected_app_link',
  // Its access tokens, its keys' networks and its days of requests (0119,
  // 0.9.0-dev.72): the vault's alone.
  'connected_app_token',
  'connected_app_key_network',
  'connected_app_day',
  // The household's "Same as" list of issuers, and those said to be
  // separate (0129, 0.9.0-dev.91): the family's who are signed in, written
  // by owners and adults, and the vault's.
  'issuer_alias',
  'issuer_apart',
  // The documents somebody opened most recently (0132, 0.9.0-dev.102):
  // theirs alone, and the vault's.
  'document_recent_open',
  // When each tag was put on each document (0133, 0.9.0-dev.103): the
  // family's who are signed in, beside a document they can see, and the
  // vault's.
  'document_tag_use',
  // Recovery codes and security answers (0134, 0.9.0-dev.104): the vault's alone.
  'recovery_code',
  'security_answer',
];

/**
 * The household's other tables, and the sign-ins that belong to no
 * household, each with a rule that takes rows away from a share link (0042,
 * from the 5.6 review): a link reads its household, its sharer and what
 * opens its files, and nothing here but that. Other callers keep what
 * they had, so the check asks only that a link the household never made is
 * given none of them.
 */
const LINK_NARROWED = [
  'account_household',
  'member',
  'scope_key',
  'vault',
  'audit_event',
  'session',
  'household_profile',
  'invitation',
  'owner_change_request',
  'known_device',
  'notification_digest',
  'device',
  'smtp_settings',
  'notification_preference',
  'suggestion_dismissal',
  'client_event_receipt',
  'account',
  'credential',
  'password_reset',
  'webauthn_challenge',
  // People's identity details and the notices (0050): no link, of either
  // kind, is given a row of them.
  'member_identity',
  'notice_request',
  // Emergency information (0102, H4): a link is given its own person's page
  // alone, while it is live; one it never made, nothing.
  'member_emergency',
];

/**
 * The same tables, each with a rule of its own that takes rows away from an
 * upload link (0044, A74): it reads its household, its requester's member
 * row, its one key and its vaults, and nothing here but that. A rule that
 * names the upload link must be there, beside the share link's; and an
 * upload link that asks for no request is given none of them.
 */
const UPLOAD_NARROWED = LINK_NARROWED;

/**
 * The tables where a member's own is theirs alone, by a rule that asks who
 * the member is: an Only me collection is its maker's (0036); a photo is
 * the family's and, to anybody else, only their own (0040); a request to
 * send documents that its requester reviews, and its files, are theirs
 * (0044). Each must have
 * such a rule, and somebody signed in as no member, with no role of the
 * family's, is given none.
 */
const MAKER_ONLY = [
  { table: 'doc_collection', where: "audience = 'only_me'", what: 'an Only me collection' },
  { table: 'member_photo', where: 'true', what: "a person's photo" },
  // A request its requester alone reviews, and what came in through it (0044).
  {
    table: 'upload_request',
    where: "review_by = 'me'",
    what: 'a request for one person to review',
  },
  {
    table: 'incoming_file',
    where: "review_by = 'me'",
    what: 'a file sent for one person to review',
  },
  // A removed request's tombstone, as the request was (0106, RQ).
  {
    table: 'upload_request_tombstone',
    where: "review_by = 'me'",
    what: 'a removed request that one person reviewed',
  },
  // A batch, and its items (above, review-by-me): its uploader's alone (0062, Q3).
  { table: 'intake_batch', where: 'true', what: "somebody's batch of uploads" },
  // The rules learned from somebody's corrections, and their count (0065, I4).
  { table: 'intake_rule', where: 'true', what: "the rules learned from somebody's corrections" },
  { table: 'intake_outcome', where: 'true', what: "somebody's count of corrections" },
  // The shapes learned from somebody's papers (0075, R1).
  { table: 'intake_shape', where: 'true', what: "the shapes learned from somebody's papers" },
  // A scanned file the scanner folder could not add (0068, S3).
  { table: 'watch_notice', where: 'true', what: "somebody's note of a scan not added" },
  // Somebody's address confirmed for email in, and their code (0069, S4).
  { table: 'mail_in_address', where: 'true', what: "somebody's address for email in" },
  // A computer that sends scans, and a code to pair one (0070, D1).
  { table: 'upload_device', where: 'true', what: "somebody's computer" },
  { table: 'device_pairing', where: 'true', what: "somebody's code to pair a computer" },
  // A Reading check, its numbers, and which documents needed typing (0074,
  // R0): its asker's alone.
  { table: 'reading_check', where: 'true', what: 'a Reading check' },
  { table: 'reading_check_sealed', where: 'true', what: 'a Reading check’s misses' },
  // A person's Only me identity details: theirs alone, whoever else asks (0050, A33).
  {
    table: 'member_identity',
    where: "part = 'only_me'",
    what: "a person's Only me identity details",
  },
  // A restriction: the owners', and the person's own (0054).
  { table: 'access_restriction', where: 'true', what: "a person's restriction" },
  // A person's own cabinet (0097, C1).
  { table: 'cabinet_layout', where: 'true', what: "somebody's cabinet" },
  // The papers somebody pinned into their folders (0099, C2).
  { table: 'cabinet_pin', where: 'true', what: "a pin of somebody's" },
  // A caregiver grant: its person's, its caregiver's and the owners' (0098, H1b).
  { table: 'caregiver_grant', where: 'true', what: "somebody's caregiver" },
  // A caregiver's looks at somebody's papers: that person's and the owners' (0098).
  { table: 'caregiver_view', where: 'true', what: "a caregiver's looks at somebody's papers" },
  // Somebody's turning-18 question: theirs, and the owners' (0098).
  { table: 'grown_up_question', where: 'true', what: "somebody's turning-18 question" },
  // The Idempotency-Keys somebody sent with a create (0100, 0.9.0-dev.45).
  { table: 'create_idempotency', where: 'true', what: "somebody's key for a create" },
  // Somebody's emergency information (0102, H4): theirs, and whoever they
  // or the owners let see it.
  { table: 'member_emergency', where: 'true', what: "a person's emergency information" },
  // A connected app, its keys, and what it sent (0109, APP1): the owners'
  // and its person's.
  { table: 'connected_app', where: 'true', what: 'a connected app' },
  { table: 'connected_app_key', where: 'true', what: "a connected app's key" },
  { table: 'connected_app_intake', where: 'true', what: 'what a connected app sent' },
  { table: 'connected_app_grant', where: 'true', what: 'what a connected app may read' },
  // The documents somebody opened most recently (0132, 0.9.0-dev.102).
  { table: 'document_recent_open', where: 'true', what: "somebody's recently opened documents" },
];

/**
 * The tables an owner is given none of but their own (0065, I4): what the
 * vault learned from a person's corrections may say what only their Only me
 * documents taught, so not even an owner is given another's. Tried as an
 * owner who is nobody's member: given none.
 */
const NOT_EVEN_OWNERS = [
  { table: 'intake_rule', what: "the rules learned from somebody's corrections" },
  { table: 'intake_outcome', what: "somebody's count of corrections" },
  // A sender's layout may say what only their Only me papers taught (0075, R1).
  { table: 'intake_shape', what: "the shapes learned from somebody's papers" },
  // Its file's name is of their own scanner's; an owner who is not them is told nothing (0068).
  { table: 'watch_notice', what: "somebody's note of a scan not added" },
  // Somebody's address, and the code they send from it (0069, S4).
  { table: 'mail_in_address', what: "somebody's address for email in" },
  // A code is a way in for whoever holds it: its person's alone (0070, D1).
  { table: 'device_pairing', what: "somebody's code to pair a computer" },
  // A check, its numbers and its misses: its asker's alone, not another
  // owner's (0074, R0; the owner's decision): the misses may name their
  // Only me documents, the numbers their own learning.
  { table: 'reading_check', what: 'a Reading check' },
  { table: 'reading_check_sealed', what: 'a Reading check’s misses' },
  // How somebody files their papers, theirs alone (0097, C1): an owner
  // arranges only their own cabinet.
  { table: 'cabinet_layout', what: "somebody's cabinet" },
  // Which papers somebody pinned where (0099, C2): their arrangement alone.
  { table: 'cabinet_pin', what: "a pin of somebody's" },
  // What somebody made under a key (0100): which document, and when.
  { table: 'create_idempotency', what: "somebody's key for a create" },
  // What a connected app sent into somebody's Inbox, by its external ids
  // (0109, APP1): the person's and the vault's.
  { table: 'connected_app_intake', what: 'what a connected app sent' },
  // What a connected app was told, and its feed (0110, APP2): the vault's.
  { table: 'connected_app_seen', what: 'what a connected app was told' },
  { table: 'connected_app_change', what: "a connected app's feed" },
  // Which papers somebody opened, and when (0132, 0.9.0-dev.102): theirs alone.
  { table: 'document_recent_open', what: "somebody's recently opened documents" },
];

/**
 * The tables a restricted viewer is narrowed in (0054, 5.32), each by a rule
 * that asks whether the caller is restricted: the document and everything
 * that hangs off it, the activity log's lines about one, and the family's
 * people, photos, collections, identity details, answers and kinds. A rule
 * missing here would give a restricted viewer the whole of that table.
 */
const RESTRICTED = [
  'document',
  'document_version',
  'document_text',
  'document_text_sealed',
  'upload_idempotency',
  'document_link',
  'reminder',
  'reminder_delivery',
  'private_notice',
  'offline_fill',
  'share_link',
  'share_link_item',
  // A collection's link removed once it had ended, as the link was (0106).
  'share_link_tombstone',
  'share_session_use',
  'share_page',
  'share_page_failure',
  'doc_collection_item',
  'incoming_file',
  'document_tombstone',
  // When each tag was put on each document (0133, 0.9.0-dev.103).
  'document_tag_use',
  'audit_event',
  'member',
  'member_photo',
  'doc_collection',
  'member_identity',
  'household_profile',
  'document_type',
  // What hangs off a person, and a link's sessions and the exports (the
  // 5.32 review).
  'account_household',
  'account',
  'invitation',
  'scope_key',
  'suggestion_dismissal',
  'session',
  'device',
  'known_device',
  'notification_preference',
  'share_session',
  'export',
  // Where files are kept, and the mail server: a restricted caller is given
  // only the places holding what they are given, and no mail settings
  // (0056, the 5.34 review).
  'vault',
  'smtp_settings',
];

/**
 * The tables whose rows only some of the family may change, by a rule that
 * asks the caller's role: a person's details are changed by an owner, an
 * adult (their own, and those of anybody with no sign-in) or a teen (their
 * own), and by nobody else (A66, 0046).
 */
const CHANGED_BY_ROLE = [
  { table: 'member', what: "a person's details" },
  // The person both parts of their own; an owner anybody's shared part (0050).
  { table: 'member_identity', what: "a person's identity details" },
  // The person and the owners (0102, H4).
  { table: 'member_emergency', what: "a person's emergency information" },
];

/**
 * Rules the vault relies on by name: each on its own table, for its own
 * command, restrictive. Asking for "a rule that names the role" let these
 * go unnoticed (the 5.26 review): member_identity's rule for each kind of
 * caller names the role too, so with the writers' rules gone a teen wrote
 * other people's details. Each is also tried below, where trying is cheap.
 */
const REQUIRED_RULES = [
  // The Reading check (0074, R0): made by an owner as themselves, waiting;
  // its misses, and what was filed through review, written by the vault alone.
  {
    table: 'reading_check',
    name: 'reading_check_actor_insert',
    cmd: 'a',
    what: 'who starts a Reading check',
  },
  {
    table: 'reading_check_sealed',
    name: 'reading_check_sealed_actor_insert',
    cmd: 'a',
    what: 'who writes a Reading check’s misses',
  },
  {
    table: 'reading_check_sealed',
    name: 'reading_check_sealed_actor_update',
    cmd: 'w',
    what: 'who changes a Reading check’s misses',
  },
  {
    table: 'reading_check_sealed',
    name: 'reading_check_sealed_actor_delete',
    cmd: 'd',
    what: 'who removes a Reading check’s misses',
  },
  {
    table: 'review_filing',
    name: 'review_filing_actor_insert',
    cmd: 'a',
    what: 'who says a document was filed through review',
  },
  {
    table: 'review_filing',
    name: 'review_filing_actor_update',
    cmd: 'w',
    what: 'who changes what was filed through review',
  },
  {
    table: 'review_filing',
    name: 'review_filing_actor_delete',
    cmd: 'd',
    what: 'who removes what was filed through review',
  },
  // A collection's checklist is the family's who see the collection, read
  // through the collection's own rules (Only me among them), and written by
  // its maker alone (0077, C1).
  {
    table: 'collection_checklist',
    name: 'collection_checklist_actor',
    cmd: '*',
    what: 'who reads a collection’s checklist',
  },
  {
    table: 'collection_checklist',
    name: 'collection_checklist_collection',
    cmd: '*',
    what: 'whose collection a checklist is read through',
  },
  {
    table: 'collection_checklist',
    name: 'collection_checklist_maker_insert',
    cmd: 'a',
    what: 'who saves a collection’s checklist',
  },
  {
    table: 'collection_checklist',
    name: 'collection_checklist_maker_update',
    cmd: 'w',
    what: 'who changes a collection’s checklist',
  },
  {
    table: 'collection_checklist',
    name: 'collection_checklist_maker_delete',
    cmd: 'd',
    what: 'who removes a collection’s checklist',
  },
  // A collection's managers are the family's who see the collection, and
  // chosen by its maker or a manager who may choose managers (0095).
  {
    table: 'doc_collection_manager',
    name: 'doc_collection_manager_actor',
    cmd: '*',
    what: 'who reads a collection’s managers',
  },
  {
    table: 'doc_collection_manager',
    name: 'doc_collection_manager_collection',
    cmd: '*',
    what: 'whose collection its managers are read through',
  },
  ...(
    [
      ['insert', 'a', 'makes somebody a manager of a collection'],
      ['update', 'w', 'changes what a collection’s manager may do'],
      ['delete', 'd', 'takes a collection’s manager away'],
    ] as const
  ).map(([verb, cmd, does]) => ({
    table: 'doc_collection_manager',
    name: `doc_collection_manager_writer_${verb}`,
    cmd,
    what: `who ${does}`,
  })),
  // A computer that sends scans (0070, D1, the review's F7): made by the
  // vault alone and never removed but with its person; its code made
  // untried by its person, counted by the vault alone; and a day's batch
  // naming only a live computer of its own member.
  {
    table: 'upload_device',
    name: 'upload_device_actor_insert',
    cmd: 'a',
    what: 'who makes a computer’s key',
  },
  {
    table: 'upload_device',
    name: 'upload_device_actor_delete',
    cmd: 'd',
    what: 'who removes a computer’s key',
  },
  {
    table: 'device_pairing',
    name: 'device_pairing_actor_insert',
    cmd: 'a',
    what: 'who makes a code to pair a computer',
  },
  {
    table: 'device_pairing',
    name: 'device_pairing_actor_update',
    cmd: 'w',
    what: 'who counts the tries at a code',
  },
  {
    table: 'intake_batch',
    name: 'intake_batch_device_insert',
    cmd: 'a',
    what: 'which computer a day’s batch names',
  },
  // A connected app (0109, APP1): connected by an owner as themselves, its
  // keys added by an owner or the vault, never removed but by the vault;
  // and a day's batch naming only a live app of its own member.
  {
    table: 'connected_app',
    name: 'connected_app_actor_insert',
    cmd: 'a',
    what: 'who connects an app',
  },
  {
    table: 'connected_app',
    name: 'connected_app_actor_delete',
    cmd: 'd',
    what: 'who removes a connected app',
  },
  {
    table: 'connected_app_key',
    name: 'connected_app_key_actor_insert',
    cmd: 'a',
    what: 'who generates an API key for a connected app',
  },
  // A file a connected app acting as itself added names the app, and only
  // for a file of that app's in the filer's own Inbox (0116, APP8).
  {
    table: 'document_version',
    name: 'document_version_by_app',
    cmd: 'a',
    what: 'which connected app a file names as its uploader',
  },
  {
    table: 'connected_app_key',
    name: 'connected_app_key_actor_update',
    cmd: 'w',
    what: 'who revokes an API key of a connected app',
  },
  {
    table: 'intake_batch',
    name: 'intake_batch_app_insert',
    cmd: 'a',
    what: 'which connected app a day’s batch names',
  },
  // A connected app's read grants (0110, APP2): given, changed and taken
  // away by an owner alone.
  {
    table: 'connected_app_grant',
    name: 'connected_app_grant_actor_insert',
    cmd: 'a',
    what: 'who gives a connected app something to read',
  },
  {
    table: 'connected_app_grant',
    name: 'connected_app_grant_actor_update',
    cmd: 'w',
    what: 'who changes what a connected app reads',
  },
  {
    table: 'connected_app_grant',
    name: 'connected_app_grant_actor_delete',
    cmd: 'd',
    what: 'who takes away what a connected app reads',
  },
  // A connected app's links (0111, APP3): minted, opened and ended by the
  // vault alone, whoever else may count them.
  {
    table: 'connected_app_link',
    name: 'connected_app_link_actor_insert',
    cmd: 'a',
    what: 'who makes a connected app’s link',
  },
  {
    table: 'connected_app_link',
    name: 'connected_app_link_actor_update',
    cmd: 'w',
    what: 'who opens a connected app’s link',
  },
  {
    table: 'connected_app_link',
    name: 'connected_app_link_actor_delete',
    cmd: 'd',
    what: 'who takes away a connected app’s link',
  },
  // A person's Only me identity details are theirs alone, whoever asks (0050, A33).
  {
    table: 'member_identity',
    name: 'member_identity_only_me',
    cmd: '*',
    what: "a person's Only me identity details are theirs alone",
  },
  // Who writes which part: the person, both of their own; an owner, the shared part (0050).
  {
    table: 'member_identity',
    name: 'member_identity_writer_insert',
    cmd: 'a',
    what: 'who writes identity details',
  },
  {
    table: 'member_identity',
    name: 'member_identity_writer_update',
    cmd: 'w',
    what: 'who changes identity details',
  },
  // An owner asks for a notice, in their own name, and an owner ends it (0050).
  {
    table: 'notice_request',
    name: 'notice_request_actor_insert',
    cmd: 'a',
    what: 'who asks for a notice',
  },
  {
    table: 'notice_request',
    name: 'notice_request_actor_update',
    cmd: 'w',
    what: 'who ends a notice',
  },
  // Somebody signed in reaches their own reset links, and an owner those of
  // their household's people, and no other (0052).
  {
    table: 'password_reset',
    name: 'password_reset_account',
    cmd: '*',
    what: 'whose reset links somebody signed in reaches',
  },
  // Somebody signed in reads their own account and those of the household's
  // sign-ins, no other household's (0056, R532-04's remainder).
  {
    table: 'account',
    name: 'account_reach',
    cmd: '*',
    what: 'whose accounts somebody signed in reads',
  },
  // Nobody is removed but a guest who never signed in, by an owner (0056,
  // the 5.34 review).
  {
    table: 'member',
    name: 'member_remove_actor',
    cmd: 'd',
    what: 'who removes somebody from the household',
  },
  // A note that a scan could not be added is the vault's to write; its
  // person only dismisses it. A scanner's batch is made by the vault alone
  // (0068, S3).
  {
    table: 'watch_notice',
    name: 'watch_notice_actor_insert',
    cmd: 'a',
    what: 'who writes a note that a scan could not be added',
  },
  {
    table: 'watch_notice',
    name: 'watch_notice_actor_update',
    cmd: 'w',
    what: 'who changes a note that a scan could not be added',
  },
  {
    table: 'intake_batch',
    name: 'intake_batch_watch_insert',
    cmd: 'a',
    what: "who makes a scanner's batch",
  },
  // An email's batch, and an item saying where it came from, are the
  // vault's; a confirmed address is removed by the vault alone (0069, S4).
  {
    table: 'intake_batch',
    name: 'intake_batch_mail_insert',
    cmd: 'a',
    what: "who makes an email's batch",
  },
  {
    table: 'incoming_file',
    name: 'incoming_file_mail_insert',
    cmd: 'a',
    what: 'who says an item came from an email',
  },
  {
    table: 'mail_in_address',
    name: 'mail_in_address_actor_delete',
    cmd: 'd',
    what: "who removes somebody's address for email in",
  },
  // A check is asked for by an owner as themselves, unanswered; answered,
  // and cleared away, by the vault alone (0076, O1).
  {
    table: 'settings_check',
    name: 'settings_check_actor_insert',
    cmd: 'a',
    what: 'who asks the worker for a check',
  },
  {
    table: 'settings_check',
    name: 'settings_check_actor_update',
    cmd: 'w',
    what: 'who answers a check',
  },
  {
    table: 'settings_check',
    name: 'settings_check_actor_delete',
    cmd: 'd',
    what: 'who clears a check away',
  },
  // A kept scan is recorded, and let go, by the vault alone (the O1 review, M2).
  {
    table: 'watch_kept',
    name: 'watch_kept_actor_insert',
    cmd: 'a',
    what: 'who records a kept scan',
  },
  {
    table: 'watch_kept',
    name: 'watch_kept_actor_update',
    cmd: 'w',
    what: 'who changes a kept scan’s record',
  },
  {
    table: 'watch_kept',
    name: 'watch_kept_actor_delete',
    cmd: 'd',
    what: 'who lets a kept scan go',
  },
  // A restriction, and what it names, are written by an owner or the vault:
  // the person reads theirs and changes none of it (0054).
  ...RESTRICTION_TABLES.flatMap((table) =>
    (
      [
        ['insert', 'a', 'writes'],
        ['update', 'w', 'changes'],
        ['delete', 'd', 'removes'],
      ] as const
    ).map(([verb, cmd, does]) => ({
      table,
      name: `${table}_writer_${verb}`,
      cmd,
      what: `who ${does} a restriction (${table})`,
    })),
  ),
  // A caregiver grant: made by its person, or an owner for somebody with no
  // sign-in; changed by them or its caregiver; removed by nobody signed in.
  // A turning-18 question: asked and removed by the vault alone. And
  // nothing of a paper a grant gives is written through it (0098, H1b).
  {
    table: 'caregiver_grant',
    name: 'caregiver_grant_insert',
    cmd: 'a',
    what: 'who names a caregiver',
  },
  {
    table: 'caregiver_grant',
    name: 'caregiver_grant_update',
    cmd: 'w',
    what: 'who keeps or revokes a caregiver',
  },
  {
    table: 'caregiver_grant',
    name: 'caregiver_grant_delete',
    cmd: 'd',
    what: 'who removes a caregiver grant',
  },
  {
    table: 'grown_up_question',
    name: 'grown_up_question_insert',
    cmd: 'a',
    what: 'who asks the turning-18 question',
  },
  {
    table: 'grown_up_question',
    name: 'grown_up_question_delete',
    cmd: 'd',
    what: 'who removes a turning-18 question',
  },
  // A caregiver's look: written by the vault alone, never by anybody signed
  // in, the person included (0098).
  {
    table: 'caregiver_view',
    name: 'caregiver_view_insert',
    cmd: 'a',
    what: "who writes a caregiver's look",
  },
  {
    table: 'caregiver_view',
    name: 'caregiver_view_update',
    cmd: 'w',
    what: "who changes a caregiver's look",
  },
  {
    table: 'caregiver_view',
    name: 'caregiver_view_delete',
    cmd: 'd',
    what: "who removes a caregiver's look",
  },
  ...(
    [
      ['document_version', 'document_version_not_by_caregiver_insert', 'a'],
      ['document_version', 'document_version_not_by_caregiver_update', 'w'],
      ['document_version', 'document_version_not_by_caregiver_delete', 'd'],
      ['document_text', 'document_text_not_by_caregiver_write', 'w'],
      ['document_text_sealed', 'document_text_sealed_not_by_caregiver_write', 'w'],
      ['document_link', 'document_link_not_by_caregiver_insert', 'a'],
      ['document_link', 'document_link_not_by_caregiver_delete', 'd'],
      ['reminder', 'reminder_not_by_caregiver_insert', 'a'],
      ['reminder', 'reminder_not_by_caregiver_update', 'w'],
      ['reminder', 'reminder_not_by_caregiver_delete', 'd'],
      ['doc_collection_item', 'doc_collection_item_not_by_caregiver_insert', 'a'],
      ['doc_collection_item', 'doc_collection_item_not_by_caregiver_delete', 'd'],
      ['share_link', 'share_link_not_by_caregiver_insert', 'a'],
      ['share_link', 'share_link_not_by_caregiver_update', 'w'],
    ] as const
  ).map(([table, name, cmd]) => ({
    table,
    name,
    cmd,
    what: `that a caregiver writes nothing through a grant (${table})`,
  })),
  // Somebody's emergency information (0102, H4): written by the person and
  // the owners alone; a clinician's link to it made by whoever chooses who
  // sees it, and seen by the person and the owners alone.
  {
    table: 'member_emergency',
    name: 'member_emergency_writer_insert',
    cmd: 'a',
    what: "who writes somebody's emergency information",
  },
  {
    table: 'member_emergency',
    name: 'member_emergency_writer_update',
    cmd: 'w',
    what: "who changes somebody's emergency information",
  },
  {
    table: 'share_link',
    name: 'share_link_emergency_insert',
    cmd: 'a',
    what: "who makes a link to somebody's emergency information",
  },
  {
    table: 'share_link',
    name: 'share_link_emergency_actor',
    cmd: '*',
    what: "who sees the links to somebody's emergency information",
  },
  // The household's "Same as" list of issuers, and those said to be separate
  // (0129, 0.9.0-dev.91): written by owners and adults, and the vault.
  ...(['issuer_alias', 'issuer_apart'] as const).flatMap((table) => {
    const what =
      table === 'issuer_alias'
        ? 'the issuers said to be the same'
        : 'the issuers said to be separate';
    return [
      { table, name: `${table}_actor_insert`, cmd: 'a', what: `who adds to ${what}` },
      { table, name: `${table}_actor_update`, cmd: 'w', what: `who changes ${what}` },
      { table, name: `${table}_actor_delete`, cmd: 'd', what: `who takes from ${what}` },
    ];
  }),
];

/** The rows of a guarded table that are a household's: the built-ins are everybody's. */
const HOUSEHOLD_ROWS: Record<string, string> = {
  document_type: 'household_id is not null',
  document_attribute: 'household_id is not null',
};

/**
 * The rules of 0050 that say who writes, tried as the vault's callers would
 * be, each in a transaction rolled back (the 5.26 review):
 *
 *  - a viewer changes no identity details, not even their own;
 *  - a teen, with the whole family the audience, changes nobody else's;
 *  - nobody but the person writes a part of their own;
 *  - nobody signed in but an owner asks for a notice.
 *
 * Where the household has nothing to try one on — no identity details yet
 * — there is nothing that rule could let through, and it is not tried. The
 * teen's is tried as the application role with the audience widened in the
 * same transaction, which the owning role must be able to SET ROLE to; a
 * database where it cannot (not the vault's own compose) skips that one.
 */
async function probeIdentityWriters(
  admin: ReturnType<typeof createPool>,
  app: ReturnType<typeof createPool>,
  appUrl: string,
  household: string,
): Promise<void> {
  const exists = await admin.query<{ ok: boolean }>(
    "select to_regclass('public.member_identity') is not null as ok",
  );
  if (!exists.rows[0]?.ok) return;
  const settings = `select set_config('app.household_id', $1, true), set_config('app.actor', 'account', true),
                           set_config('app.role', $2, true), set_config('app.member_id', $3, true)`;
  /** One statement as somebody signed in: what it changed, or the error's code. */
  const asCaller = async (
    role: string,
    member: string,
    text: string,
    args: unknown[] = [],
  ): Promise<number | string> => {
    const client = await app.connect();
    try {
      await client.query('begin');
      await client.query(settings, [household, role, member]);
      return (await client.query(text, args)).rowCount ?? 0;
    } catch (err) {
      return (err as { code?: string }).code ?? 'error';
    } finally {
      await client.query('rollback').catch(() => undefined);
      client.release();
    }
  };
  const fail = (what: string) => {
    throw new Error(`household ${household}: ${what}`);
  };

  // A person with identity details of their own, and their member key.
  const { rows: people } = await admin.query<{ member_id: string; key: string | null }>(
    `select i.member_id,
            (select k.id::text from scope_key k
              where k.household_id = i.household_id and k.kind = 'member'
                and k.member_id = i.member_id) as key
       from member_identity i where i.household_id = $1 order by i.member_id limit 1`,
    [household],
  );
  const person = people[0];
  if (person) {
    // A viewer, of their own: read, never written.
    const viewer = await asCaller(
      'viewer',
      person.member_id,
      'update member_identity set filled = filled where member_id = app_member()',
    );
    if (viewer !== 0) fail('a viewer may change their own identity details');
    // Nor added to, as the person's own Only me part (its key is theirs).
    if (person.key) {
      const added = await asCaller(
        'viewer',
        person.member_id,
        `insert into member_identity (household_id, member_id, part, sealed, dek_wrapped, wrapped_by_scope)
         values ($1, app_member(), 'only_me', $2, $3, $4)`,
        [household, Buffer.alloc(28), Buffer.alloc(60), person.key],
      );
      if (added !== '42501') fail('a viewer may write identity details');
    }
  }

  // An adult asks for no notice; only an owner does. An insert the rule
  // refuses is refused before anything else could be (42501).
  const asked = await asCaller(
    'adult',
    '00000000-0000-4000-8000-000000000000',
    `insert into notice_request (household_id, kind, subject, notice_until)
     values ($1, 'identity_audience', 'family', now() + interval '72 hours')`,
    [household],
  );
  if (asked !== '42501') fail('somebody signed in who is no owner may ask for a notice');

  // A teen, the whole family the audience, changes nobody else's details.
  const shared = await admin.query<{ n: number }>(
    "select count(*)::int as n from member_identity where household_id = $1 and part = 'shared'",
    [household],
  );
  if ((shared.rows[0]?.n ?? 0) === 0) return;
  const role = decodeURIComponent(new URL(appUrl).username);
  const client = await admin.connect();
  try {
    await client.query('begin');
    await client.query("update household set identity_audience = 'family' where id = $1", [
      household,
    ]);
    try {
      await client.query(`set local role "${role.replace(/"/g, '""')}"`);
    } catch {
      return; // the owning role may not be the application role here
    }
    await client.query(settings, [household, 'teen', '00000000-0000-4000-8000-000000000000']);
    const changed = await client.query(
      "update member_identity set filled = filled where part = 'shared'",
    );
    if ((changed.rowCount ?? 0) !== 0) fail("a teen may change somebody else's identity details");
  } finally {
    await client.query('rollback').catch(() => undefined);
    client.release();
  }
}

/**
 * Each restricted person of a household, asked as the vault will ask for
 * them — the application role, signed in as them — sees exactly the
 * documents their restriction gives, counted by app_granted_documents() as
 * the owning role (0054). A rule that is there but gives more than the grant
 * fails the restore, as one that is missing does above. A backup from
 * before 0054 has none to ask about.
 */
async function probeRestrictions(
  admin: ReturnType<typeof createPool>,
  app: ReturnType<typeof createPool>,
  household: string,
): Promise<void> {
  const exists = await admin.query<{ ok: boolean }>(
    "select to_regclass('public.access_restriction') is not null as ok",
  );
  if (!exists.rows[0]?.ok) return;
  const { rows: restricted } = await admin.query<{
    member_id: string;
    account_id: string | null;
    role: string | null;
  }>(
    `select r.member_id, a.account_id, a.role
       from access_restriction r
       left join account_household a
         on a.member_id = r.member_id and a.household_id = r.household_id
      where r.household_id = $1
      order by r.member_id`,
    [household],
  );
  const settings = `select set_config('app.household_id', $1, true), set_config('app.actor', 'account', true),
                           set_config('app.member_id', $2, true), set_config('app.role', $3, true),
                           set_config('app.account_id', $4, true)`;
  const count = async (
    pool: ReturnType<typeof createPool>,
    r: (typeof restricted)[number],
    text: string,
  ): Promise<number> => {
    const client = await pool.connect();
    try {
      await client.query('begin');
      await client.query(settings, [
        household,
        r.member_id,
        r.role ?? 'viewer',
        r.account_id ?? '',
      ]);
      return (await client.query<{ n: number }>(text)).rows[0]?.n ?? -1;
    } finally {
      await client.query('rollback').catch(() => undefined);
      client.release();
    }
  };
  for (const r of restricted) {
    const granted = await count(admin, r, 'select count(*)::int as n from app_granted_documents()');
    const seen = await count(app, r, 'select count(*)::int as n from document');
    if (seen !== granted) {
      throw new Error(
        `household ${household}: a restricted person would see ${seen} documents, but their restriction gives ${granted}`,
      );
    }
  }
}

/**
 * What a guest is, held in the backup too (0056, 5.34): no document of a
 * guest's, no sign-in of a guest's without a restriction or an end, nor
 * with an end more than a year from now (the 5.34 review), no guest with
 * a member key or identity details, and no sign-in of the
 * family's with an end. The guards refuse each as it is written; a backup
 * is loaded past them, so each is asked of what came back. A backup from
 * before 0056 has no guests.
 */
async function probeGuests(admin: ReturnType<typeof createPool>, household: string): Promise<void> {
  const exists = await admin.query<{ ok: boolean }>(
    `select exists (select 1 from pg_attribute where attrelid = to_regclass('public.member')
                     and attname = 'kind' and not attisdropped) as ok`,
  );
  if (!exists.rows[0]?.ok) return;
  const { rows } = await admin.query<{
    owned: number;
    unlimited: number;
    endless: number;
    far: number;
    keyed: number;
    identified: number;
    ended_family: number;
  }>(
    `select (select count(*)::int from document d join member m on m.id = d.owner_member_id
              where d.household_id = $1 and m.kind = 'guest') as owned,
            (select count(*)::int from account_household a join member m on m.id = a.member_id
              where a.household_id = $1 and m.kind = 'guest'
                and not exists (select 1 from access_restriction r
                                 where r.member_id = a.member_id
                                   and r.household_id = a.household_id)) as unlimited,
            (select count(*)::int from account_household a join member m on m.id = a.member_id
              where a.household_id = $1 and m.kind = 'guest'
                and (a.access_expires_at is null or a.role <> 'viewer')) as endless,
            -- An end more than a year away (A28): 366 days of 24 hours, as the
            -- API and the guard count them, from now — which is after the
            -- backup was made, so no backup the vault wrote is caught.
            (select count(*)::int from account_household a join member m on m.id = a.member_id
              where a.household_id = $1 and m.kind = 'guest'
                and a.access_expires_at > now() + interval '8784 hours') as far,
            (select count(*)::int from scope_key k join member m on m.id = k.member_id
              where k.household_id = $1 and k.kind = 'member' and m.kind = 'guest') as keyed,
            (select count(*)::int from member_identity i join member m on m.id = i.member_id
              where i.household_id = $1 and m.kind = 'guest') as identified,
            (select count(*)::int from account_household a join member m on m.id = a.member_id
              where a.household_id = $1 and m.kind = 'family'
                and a.access_expires_at is not null) as ended_family`,
    [household],
  );
  const r = rows[0];
  if (!r) return;
  const wrong = [
    r.owned > 0 && `a guest owns ${r.owned} documents`,
    r.unlimited > 0 && `${r.unlimited} guests could sign in with no restriction`,
    r.endless > 0 && `${r.endless} guests' sign-ins have no end, or are not a viewer's`,
    r.far > 0 && `${r.far} guests' sign-ins end more than a year away`,
    r.keyed > 0 && `${r.keyed} guests have a member key`,
    r.identified > 0 && `${r.identified} guests have identity details`,
    r.ended_family > 0 && `${r.ended_family} sign-ins of the family have an end`,
  ].filter((w): w is string => typeof w === 'string');
  if (wrong.length > 0) throw new Error(`household ${household}: ${wrong.join('; ')}`);
}

/**
 * The restored vault, seen the way the vault will see it: as the
 * application role, one household at a time.
 */
export async function checkRestored(
  target: RestoreTarget,
): Promise<
  Omit<
    RestoreReport,
    | keyof Undone
    | keyof StillOpen
    | keyof SignInsPaused
    | keyof RemovedFiles
    | 'rekeyed'
    | 'incomingDropped'
  >
> {
  const admin = createPool(target.adminUrl, 1);
  const app = createPool(target.appUrl, 1);
  try {
    const { rows: counts } = await admin.query<{ id: string; members: number; documents: number }>(
      `select h.id,
              (select count(*)::int from member m where m.household_id = h.id) as members,
              (select count(*)::int from document d where d.household_id = h.id) as documents
         from household h`,
    );
    const { rows: totals } = await admin.query<{
      schema: number;
      versions: number;
      unprotected: string[];
      definer_views: string[];
    }>(
      `select (select max(version)::int from schema_migration) as schema,
              (select count(*)::int from document_version) as versions,
              array(select c.oid::regclass::text from pg_class c
                     where exists (select 1 from pg_policy p where p.polrelid = c.oid)
                       and not c.relrowsecurity) as unprotected,
              array(select c.oid::regclass::text from pg_class c
                      join pg_namespace n on n.oid = c.relnamespace
                     where n.nspname = 'public' and c.relkind = 'v'
                       and not coalesce((select o.option_value in ('true', 'on', '1')
                                           from pg_options_to_table(c.reloptions) o
                                          where o.option_name = 'security_invoker'), false))
                as definer_views`,
    );
    const t = totals[0];
    if (!t) throw new Error('the restored database has no schema_migration');
    // Both directions: a table with policies but row-level security off,
    // and a table in public with neither that is not one of the few the
    // vault keeps without (the installation's own, never a household's).
    const unprotected = [
      ...new Set([
        ...t.unprotected.map((name) => name.replace(/^public\./, '')),
        ...(await tablesMissingRowSecurity(admin)),
      ]),
    ];
    if (unprotected.length) {
      throw new Error(`row-level security is off on ${unprotected.join(', ')}`);
    }
    // A view reads with its owner's rights unless it says otherwise, and
    // the owner is past every household's wall (0031's types).
    if (t.definer_views.length) {
      throw new Error(
        `${t.definer_views.join(', ')} would read with its owner's rights, past the households' walls`,
      );
    }
    // The database's own guards: the audit log refuses changes, a
    // household always keeps an owner, and a link only counts on its share.
    // Each on its own table, calling its own function, and firing for the
    // vault's sessions ('O' or 'A': not only on a replica, not disabled).
    const { rows: guards } = await admin.query<{ tgname: string }>(
      `select t.tgname
         from pg_trigger t
         join pg_class c on c.oid = t.tgrelid
         join pg_proc f on f.oid = t.tgfoid
         join unnest($1::text[], $2::text[], $3::text[]) as g(name, tbl, fn)
           on g.name = t.tgname and g.tbl = c.relname and g.fn = f.proname
        where not t.tgisinternal and t.tgenabled in ('O', 'A')`,
      [GUARDS.map((g) => g.name), GUARDS.map((g) => g.table), GUARDS.map((g) => g.fn)],
    );
    if (guards.length !== GUARDS.length) {
      throw new Error(
        `a guard the vault relies on is missing (found: ${guards.map((g) => g.tgname).join(', ') || 'none'})`,
      );
    }
    // And the unique indexes a rule rests on (0068): there, unique, valid.
    const { rows: uniques } = await admin.query<{ name: string }>(
      `select i.relname as name
         from pg_index x
         join pg_class i on i.oid = x.indexrelid
         join pg_class t on t.oid = x.indrelid
         join pg_namespace n on n.oid = t.relnamespace and n.nspname = 'public'
         join unnest($1::text[], $2::text[]) as u(name, tbl) on u.name = i.relname and u.tbl = t.relname
        where x.indisunique and x.indisvalid`,
      [UNIQUE_INDEXES.map((u) => u.name), UNIQUE_INDEXES.map((u) => u.table)],
    );
    if (uniques.length !== UNIQUE_INDEXES.length) {
      const missing = UNIQUE_INDEXES.filter((u) => !uniques.some((f) => f.name === u.name));
      throw new Error(
        `a unique index the vault relies on is missing: ${missing.map((m) => `${m.what} (${m.name})`).join(', ')}`,
      );
    }
    // And the check constraints it relies on for what it keeps (0074).
    const { rows: checks } = await admin.query<{ name: string }>(
      `select k.conname as name
         from pg_constraint k
         join pg_class t on t.oid = k.conrelid
         join pg_namespace n on n.oid = t.relnamespace and n.nspname = 'public'
         join unnest($1::text[], $2::text[]) as u(name, tbl) on u.name = k.conname and u.tbl = t.relname
        where k.contype = 'c' and k.convalidated`,
      [REQUIRED_CHECKS.map((c) => c.name), REQUIRED_CHECKS.map((c) => c.table)],
    );
    if (checks.length !== REQUIRED_CHECKS.length) {
      const missing = REQUIRED_CHECKS.filter((c) => !checks.some((f) => f.name === c.name));
      throw new Error(
        `a check the vault relies on is missing: ${missing.map((m) => `${m.what} (${m.name})`).join(', ')}`,
      );
    }
    // And the second wall (0030): a rule for each kind of caller on the
    // document, all that hangs off it, and exports — one that governs what
    // is read, and asks who is asking. (What each rule then gives is tried
    // below, household by household.)
    const { rows: unguarded } = await admin.query<{ name: string }>(
      `select t as name from unnest($1::text[]) as t
        where not exists (select 1 from pg_policy p
                           where p.polrelid = to_regclass('public.' || t)
                             and not p.polpermissive
                             and p.polcmd in ('*', 'r')
                             and pg_get_expr(p.polqual, p.polrelid) like '%app_actor()%')`,
      [ACTOR_GUARDED],
    );
    if (unguarded.length) {
      throw new Error(
        `no rule for each kind of caller on ${unguarded.map((u) => u.name).join(', ')}`,
      );
    }
    // And the rule that gives a connected app nothing of a table (0110,
    // APP2): every table with rules but the document and its files, which
    // it reads by its own rule.
    const { rows: openToApps } = await admin.query<{ name: string }>(
      `select c.relname as name
         from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
          and to_regprocedure('public.app_connected_app_documents()') is not null
          and c.relname not in ('document', 'document_version')
          and not exists (select 1 from pg_policy p
                           where p.polrelid = c.oid and not p.polpermissive and p.polcmd = '*'
                             and pg_get_expr(p.polqual, p.polrelid) like '%''connected_app''%')
        order by 1`,
    );
    if (openToApps.length) {
      throw new Error(
        `no rule keeps a connected app out of ${openToApps.map((u) => u.name).join(', ')}`,
      );
    }
    // And the rule that keeps a share link to what its page needs (0042),
    // on the household's other tables and the sign-ins: one that governs
    // what is read, and asks who is asking.
    // (It must name the share link: since 0044 the same tables carry an
    // upload link's rule too, which asks who is asking as well.)
    const { rows: unnarrowed } = await admin.query<{ name: string }>(
      `select t as name from unnest($1::text[]) as t
        where not exists (select 1 from pg_policy p
                           where p.polrelid = to_regclass('public.' || t)
                             and p.polcmd in ('*', 'r')
                             and pg_get_expr(p.polqual, p.polrelid) like '%app_actor()%'
                             and pg_get_expr(p.polqual, p.polrelid) like '%''link''%')`,
      [LINK_NARROWED],
    );
    if (unnarrowed.length) {
      throw new Error(
        `no rule keeps a share link out of ${unnarrowed.map((u) => u.name).join(', ')}`,
      );
    }
    // And the rule that keeps an upload link to what its page needs (0044,
    // A74): its own, beside the share link's, naming it.
    const { rows: unnarrowedUploads } = await admin.query<{ name: string }>(
      `select t as name from unnest($1::text[]) as t
        where not exists (select 1 from pg_policy p
                           where p.polrelid = to_regclass('public.' || t)
                             and not p.polpermissive
                             and p.polcmd in ('*', 'r')
                             and pg_get_expr(p.polqual, p.polrelid) like '%app_actor()%'
                             and pg_get_expr(p.polqual, p.polrelid) like '%''upload''%')`,
      [UPLOAD_NARROWED],
    );
    if (unnarrowedUploads.length) {
      throw new Error(
        `no rule keeps an upload link out of ${unnarrowedUploads.map((u) => u.name).join(', ')}`,
      );
    }
    // And the rule that keeps a member's own theirs (0036): one that
    // governs what is read, and asks which member is asking.
    const { rows: unkept } = await admin.query<{ name: string }>(
      `select t as name from unnest($1::text[]) as t
        where not exists (select 1 from pg_policy p
                           where p.polrelid = to_regclass('public.' || t)
                             and not p.polpermissive
                             and p.polcmd in ('*', 'r')
                             and pg_get_expr(p.polqual, p.polrelid) like '%app_member()%')`,
      [MAKER_ONLY.map((m) => m.table)],
    );
    if (unkept.length) {
      throw new Error(
        `no rule keeps a member's own to them on ${unkept.map((u) => u.name).join(', ')}`,
      );
    }
    // And who may change a person (0046): a rule that governs what is
    // changed, and asks the caller's role.
    const { rows: unruled } = await admin.query<{ name: string }>(
      `select t as name from unnest($1::text[]) as t
        where not exists (select 1 from pg_policy p
                           where p.polrelid = to_regclass('public.' || t)
                             and not p.polpermissive
                             and p.polcmd in ('*', 'w')
                             and pg_get_expr(p.polqual, p.polrelid) like '%app_role()%')`,
      [CHANGED_BY_ROLE.map((c) => c.table)],
    );
    if (unruled.length) {
      const what = CHANGED_BY_ROLE.filter((c) => unruled.some((u) => u.name === c.table));
      throw new Error(`no rule says who may change ${what.map((c) => c.what).join(', ')}`);
    }
    // And the rule that keeps what was moved to the owners theirs (0047):
    // one that governs what is read, asks who is asking, and names the
    // column that says so.
    const { rows: unowned } = await admin.query<{ name: string }>(
      `select t as name from unnest($1::text[], $2::text[]) as o(t, col)
        where not exists (select 1 from pg_policy p
                           where p.polrelid = to_regclass('public.' || o.t)
                             and not p.polpermissive
                             and p.polcmd in ('*', 'r')
                             and pg_get_expr(p.polqual, p.polrelid) like '%app_actor()%'
                             and pg_get_expr(p.polqual, p.polrelid) like '%' || o.col || '%')`,
      [OWNERS_ONLY.map((o) => o.table), OWNERS_ONLY.map((o) => o.column)],
    );
    if (unowned.length) {
      throw new Error(
        `no rule keeps what was moved to the owners theirs on ${unowned.map((u) => u.name).join(', ')}`,
      );
    }
    // And the owners' settings (0068): a rule that governs what is read,
    // asks who is asking, and asks for an owner.
    const { rows: unsettled } = await admin.query<{ name: string }>(
      `select t as name from unnest($1::text[]) as t
        where not exists (select 1 from pg_policy p
                           where p.polrelid = to_regclass('public.' || t)
                             and not p.polpermissive
                             and p.polcmd in ('*', 'r')
                             and pg_get_expr(p.polqual, p.polrelid) like '%app_actor()%'
                             and pg_get_expr(p.polqual, p.polrelid) like '%app_role()%'
                             and pg_get_expr(p.polqual, p.polrelid) like '%''owner''%')`,
      [OWNERS_SETTINGS.map((o) => o.table)],
    );
    if (unsettled.length) {
      const what = OWNERS_SETTINGS.filter((o) => unsettled.some((u) => u.name === o.table));
      throw new Error(`no rule keeps ${what.map((o) => o.what).join(', ')} to the owners`);
    }
    // And what the vault alone reads (the O1 re-check, 3): a rule that governs
    // what is read, asks who is asking, and lets the vault alone.
    const { rows: notVaults } = await admin.query<{ name: string }>(
      `select t as name from unnest($1::text[]) as t
        where not exists (select 1 from pg_policy p
                           where p.polrelid = to_regclass('public.' || t)
                             and not p.polpermissive
                             and p.polcmd in ('*', 'r')
                             and pg_get_expr(p.polqual, p.polrelid) like '%app_actor()%'
                             and pg_get_expr(p.polqual, p.polrelid) like '%''system''%'
                             and pg_get_expr(p.polqual, p.polrelid) not like '%''account''%'
                             and pg_get_expr(p.polqual, p.polrelid) not like '%app_role()%')`,
      [VAULTS_OWN.map((o) => o.table)],
    );
    if (notVaults.length) {
      const what = VAULTS_OWN.filter((o) => notVaults.some((u) => u.name === o.table));
      throw new Error(`no rule keeps ${what.map((o) => o.what).join(', ')} to the vault alone`);
    }
    // And the rules the vault relies on by name (0050, the 5.26 review).
    const { rows: unnamed } = await admin.query<{ name: string }>(
      `select r.name from unnest($1::text[], $2::text[], $3::text[]) as r(tbl, name, cmd)
        where not exists (select 1 from pg_policy p
                           where p.polrelid = to_regclass('public.' || r.tbl)
                             and p.polname = r.name
                             and p.polcmd = r.cmd::"char"
                             and not p.polpermissive)`,
      [
        REQUIRED_RULES.map((r) => r.table),
        REQUIRED_RULES.map((r) => r.name),
        REQUIRED_RULES.map((r) => r.cmd),
      ],
    );
    if (unnamed.length) {
      const what = REQUIRED_RULES.filter((r) => unnamed.some((u) => u.name === r.name));
      throw new Error(
        `no rule says ${what.map((r) => `${r.what} (${r.name} on ${r.table})`).join(', ')}`,
      );
    }
    // And the rules that narrow a restricted viewer (0054): on each table,
    // one that governs what is read and asks whether the caller is restricted.
    const { rows: unrestricted } = await admin.query<{ name: string }>(
      `select t as name from unnest($1::text[]) as t
        where not exists (select 1 from pg_policy p
                           where p.polrelid = to_regclass('public.' || t)
                             and not p.polpermissive
                             and p.polcmd in ('*', 'r')
                             and pg_get_expr(p.polqual, p.polrelid) like '%app_restricted()%')`,
      [RESTRICTED],
    );
    if (unrestricted.length) {
      throw new Error(
        `no rule keeps a restricted viewer to their grant on ${unrestricted.map((u) => u.name).join(', ')}`,
      );
    }

    const { rows: rights } = await app.query<{
      unreadable: string[];
      owned: string[];
      privileged: boolean;
      queue: boolean;
      audit_mutable: boolean;
      tombstones_mutable: boolean;
      grants_readable: boolean;
      tenant_tables: string[];
    }>(
      `with ours as (
         select c.oid, c.relowner from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname in ('public', 'pgboss') and c.relkind in ('r', 'p'))
       select array(select oid::regclass::text from ours
                     where not has_table_privilege(oid, 'select')) as unreadable,
              array(select oid::regclass::text from ours
                     where pg_has_role(current_user, relowner, 'USAGE')) as owned,
              (select rolsuper or rolbypassrls from pg_roles where rolname = current_user) as privileged,
              has_schema_privilege('pgboss', 'usage') as queue,
              has_table_privilege('public.audit_event', 'update')
                or has_table_privilege('public.audit_event', 'delete') as audit_mutable,
              -- What a document removed for good leaves behind (0045).
              has_table_privilege('public.document_tombstone', 'update')
                or has_table_privilege('public.document_tombstone', 'delete')
                -- And what an ended request or link removed leaves (0106).
                or coalesce(has_table_privilege(to_regclass('public.upload_request_tombstone'), 'update')
                  or has_table_privilege(to_regclass('public.upload_request_tombstone'), 'delete')
                  or has_table_privilege(to_regclass('public.share_link_tombstone'), 'update')
                  or has_table_privilege(to_regclass('public.share_link_tombstone'), 'delete'),
                  false)
                as tombstones_mutable,
              -- Anybody's restriction, read whole (0054): the vault's own
              -- rules ask it, and the application role may not.
              case when to_regprocedure('public.app_grant_of(uuid)') is null then false
                   else has_function_privilege(to_regprocedure('public.app_grant_of(uuid)'), 'execute')
              end as grants_readable,
              array(select c.oid::regclass::text from pg_class c
                     join pg_namespace n on n.oid = c.relnamespace
                    where n.nspname = 'public' and c.relkind in ('r', 'p')
                      and exists (select 1 from pg_attribute a where a.attrelid = c.oid
                                   and a.attname = 'household_id' and not a.attisdropped)) as tenant_tables`,
    );
    const r = rights[0];
    if (!r || r.unreadable.length) {
      throw new Error(`the application role cannot read ${r?.unreadable.join(', ') ?? 'anything'}`);
    }
    // Row-level security does not apply to a table's owner, or to a role
    // that may bypass it: the application role must be neither.
    if (r.owned.length) {
      throw new Error(
        `the application role owns ${r.owned.join(', ')}, so no policy applies to it`,
      );
    }
    if (r.privileged) throw new Error('the application role can bypass row-level security');
    if (!r.queue) throw new Error('the application role cannot use the job queue');
    if (r.audit_mutable) throw new Error('the audit log is no longer append-only');
    if (r.grants_readable) {
      throw new Error("the application role can read anybody's restriction (app_grant_of)");
    }
    if (r.tombstones_mutable) {
      throw new Error(
        "a removed document's, request's or link's tombstone can be changed or removed",
      );
    }

    // Outside withScope, so it says for itself what withSystem would: this
    // household, asked by the vault itself. Since 0030 a transaction that
    // does not say who is asking is given no documents.
    const asHousehold = async <T>(
      household: string,
      sql: string,
      actor = 'system',
    ): Promise<T[]> => {
      const client = await app.connect();
      try {
        await client.query('begin');
        await client.query(
          `select set_config('app.household_id', $1, true), set_config('app.actor', $2, true)`,
          [household, actor],
        );
        const { rows } = await client.query<T & object>(sql);
        await client.query('commit');
        return rows;
      } finally {
        client.release();
      }
    };
    const seen = async (household: string) =>
      (
        await asHousehold<{ members: number; documents: number }>(
          household,
          `select (select count(*)::int from member) as members,
                  (select count(*)::int from document) as documents`,
        )
      )[0] ?? { members: -1, documents: -1 };

    // Somebody else's household sees nothing, in any table that belongs to
    // a household: the policies came back. A row that belongs to no
    // household is everybody's to read — the built-in document types and
    // attributes (0031) — and is not a leak.
    const stranger = randomUUID();
    const leaks = await asHousehold<{ t: string; n: number }>(
      stranger,
      r.tenant_tables
        .map(
          (t) =>
            `select '${t.replace(/'/g, "''")}' as t, count(*)::int as n from ${t} where household_id is not null`,
        )
        .join(' union all '),
    );
    const leaking = leaks.filter((l) => l.n > 0).map((l) => l.t);
    if (leaking.length) {
      throw new Error(`a household can see rows that are not its own in ${leaking.join(', ')}`);
    }
    for (const h of counts) {
      const got = await seen(h.id);
      if (got.members !== h.members || got.documents !== h.documents) {
        throw new Error(
          `household ${h.id}: the vault would see ${got.members} people and ${got.documents} ` +
            `documents, but the backup has ${h.members} and ${h.documents}`,
        );
      }
      // And the rules for each kind of caller (0030) came back doing what
      // they did: nobody who is not signed in or the vault itself is given
      // a row of these tables. (A link here names no share, so it is one
      // the household never made.)
      for (const [actor, who] of GIVEN_NOTHING) {
        const given = await asHousehold<{ t: string; n: number }>(
          h.id,
          ACTOR_GUARDED.map(
            (t) =>
              `select '${t}' as t, count(*)::int as n from ${t}` +
              (HOUSEHOLD_ROWS[t] ? ` where ${HOUSEHOLD_ROWS[t]}` : ''),
          ).join(' union all '),
          actor,
        );
        const where = given.filter((g) => g.n > 0).map((g) => g.t);
        if (where.length) {
          throw new Error(`household ${h.id}: ${who} is given its documents (${where.join(', ')})`);
        }
      }
      // A share link reaches nothing of the household's other tables but
      // what its own page names (0042): one it never made, nothing at all.
      const linked = await asHousehold<{ t: string; n: number }>(
        h.id,
        LINK_NARROWED.map((t) => `select '${t}' as t, count(*)::int as n from ${t}`).join(
          ' union all ',
        ),
        'link',
      );
      const reached = linked.filter((g) => g.n > 0).map((g) => g.t);
      if (reached.length) {
        throw new Error(
          `household ${h.id}: a share link it never made is given ${reached.join(', ')}`,
        );
      }
      // Nor an upload link (0044, A74): one that asks for no request of the
      // household's is given none of them.
      const uploaded = await asHousehold<{ t: string; n: number }>(
        h.id,
        UPLOAD_NARROWED.map((t) => `select '${t}' as t, count(*)::int as n from ${t}`).join(
          ' union all ',
        ),
        'upload',
      );
      const reachedByUpload = uploaded.filter((g) => g.n > 0).map((g) => g.t);
      if (reachedByUpload.length) {
        throw new Error(
          `household ${h.id}: an upload link it never made is given ${reachedByUpload.join(', ')}`,
        );
      }
      // Who writes identity details, and asks for a notice, tried (0050):
      // each in a transaction rolled back, so nothing is kept.
      await probeIdentityWriters(admin, app, target.appUrl, h.id);
      // Each restricted person sees exactly what their restriction gives (0054).
      await probeRestrictions(admin, app, h.id);
      // And every guest is what a guest is (0056).
      await probeGuests(admin, h.id);
      // Somebody signed in who is no member of it — so the maker of none,
      // with no role of the family's — is given no Only me collection (0036)
      // and nobody's photo (0040).
      for (const m of MAKER_ONLY) {
        const [open] = await asHousehold<{ n: number }>(
          h.id,
          `select count(*)::int as n from ${m.table} where ${m.where}`,
          'account',
        );
        if ((open?.n ?? 0) > 0) {
          throw new Error(
            `household ${h.id}: ${m.what} is open to somebody signed in who is not given it`,
          );
        }
      }
      // An owner is given nobody else's rules, nor their count (0065).
      for (const o of NOT_EVEN_OWNERS) {
        const client = await app.connect();
        try {
          await client.query('begin');
          await client.query(
            `select set_config('app.household_id', $1, true), set_config('app.actor', 'account', true),
                    set_config('app.role', 'owner', true), set_config('app.member_id', $2, true)`,
            [h.id, randomUUID()],
          );
          const { rows: shown } = await client.query<{ n: number }>(
            `select count(*)::int as n from ${o.table}`,
          );
          await client.query('commit');
          if ((shown[0]?.n ?? 0) > 0) {
            throw new Error(`household ${h.id}: ${o.what} is open to an owner who is not them`);
          }
        } finally {
          client.release();
        }
      }
      // A collection's checklist (0077, C1): a viewer is given none of
      // them, and an owner who is nobody's member none of an Only me
      // collection's — each tried as that caller.
      // The Only me collections' ids, read as the database's owner: the
      // caller tried is given none of them to name.
      const onlyMe = (
        await admin.query<{ id: string }>(
          `select id from doc_collection where household_id = $1 and audience = 'only_me'`,
          [h.id],
        )
      ).rows.map((r) => r.id);
      for (const [role, ids, what] of [
        ['viewer', null, 'a collection’s checklist is open to a viewer'],
        [
          'owner',
          onlyMe,
          'an Only me collection’s checklist is open to somebody who did not make it',
        ],
      ] as const) {
        const client = await app.connect();
        try {
          await client.query('begin');
          await client.query(
            `select set_config('app.household_id', $1, true), set_config('app.actor', 'account', true),
                    set_config('app.role', $2, true), set_config('app.member_id', $3, true)`,
            [h.id, role, randomUUID()],
          );
          const { rows: shown } = await client.query<{ n: number }>(
            `select count(*)::int as n from collection_checklist
              where $1::uuid[] is null or collection_id = any($1::uuid[])`,
            [ids],
          );
          await client.query('commit');
          if ((shown[0]?.n ?? 0) > 0) throw new Error(`household ${h.id}: ${what}`);
        } finally {
          client.release();
        }
      }
      // An adult — no owner — is given nothing moved to the owners (0047).
      for (const o of OWNERS_ONLY) {
        const client = await app.connect();
        try {
          await client.query('begin');
          await client.query(
            `select set_config('app.household_id', $1, true), set_config('app.actor', 'account', true),
                    set_config('app.role', 'adult', true)`,
            [h.id],
          );
          const { rows: shown } = await client.query<{ n: number }>(
            `select count(*)::int as n from ${o.table} where ${o.where}`,
          );
          await client.query('commit');
          if ((shown[0]?.n ?? 0) > 0) {
            throw new Error(
              `household ${h.id}: what was moved to the owners (${o.table}) is open to an adult`,
            );
          }
        } finally {
          client.release();
        }
      }
      // And what the vault alone reads: an owner is given none (the O1 re-check, 3).
      for (const o of VAULTS_OWN) {
        const client = await app.connect();
        try {
          await client.query('begin');
          await client.query(
            `select set_config('app.household_id', $1, true), set_config('app.actor', 'account', true),
                    set_config('app.role', 'owner', true)`,
            [h.id],
          );
          const { rows: shown } = await client.query<{ n: number }>(
            `select count(*)::int as n from ${o.table}`,
          );
          await client.query('commit');
          if ((shown[0]?.n ?? 0) > 0) {
            throw new Error(`household ${h.id}: ${o.what} is open to an owner`);
          }
        } finally {
          client.release();
        }
      }
      // And the owners' settings (0068): an adult — no owner — is given none.
      for (const o of OWNERS_SETTINGS) {
        const client = await app.connect();
        try {
          await client.query('begin');
          await client.query(
            `select set_config('app.household_id', $1, true), set_config('app.actor', 'account', true),
                    set_config('app.role', 'adult', true)`,
            [h.id],
          );
          const { rows: shown } = await client.query<{ n: number }>(
            `select count(*)::int as n from ${o.table}`,
          );
          await client.query('commit');
          if ((shown[0]?.n ?? 0) > 0) {
            throw new Error(`household ${h.id}: ${o.what} is open to an adult`);
          }
        } finally {
          client.release();
        }
      }
    }
    return {
      schema: t.schema,
      households: counts.length,
      members: counts.reduce((n, h) => n + h.members, 0),
      documents: counts.reduce((n, h) => n + h.documents, 0),
      versions: t.versions,
    };
  } finally {
    await admin.end();
    await app.end();
  }
}
