-- Renewal under way (0.9.0-dev.105; the owner's decisions of 2 Dec 2026): a
-- paper whose new one somebody has applied for — a passport sent off to be
-- renewed — says Renewing, calmly, instead of Expired or Expiring for the
-- months it takes to come. It is the household's to know, so it is kept on
-- the document, not for one person.
--
--   renewal_expected_on   the day the new one is expected, on the household's
--                         calendar; null while no renewal is under way.
--   renewal_marked_at/_by when it was marked, and whose sign-in did it:
--                         somebody signed in marks as themselves, now. A new
--                         expected day (Still waiting) keeps both. A sign-in
--                         removed takes the name off, not the moment.
--
-- Who marks it, moves its day or ends it: whoever may change the document —
-- an owner or an adult who can see it, a teen only their own — as the API
-- asks first, and this holds for whatever else writes
-- (document_renewal_rule). The vault itself (system) and the owning role (a
-- restore, the migrations) are not held to it.
--
-- While it is under way the document's reminders made from its dates wait:
-- `held` — resolved, and said to be held, never deleted — so nothing lists or
-- sends them, and they come back as they were when it is stopped. Nothing
-- writes one of them open meanwhile (reminder_held_while_renewing): the
-- API holds them as it marks, and makes none while it stays so.
--
-- On the expected day one reminder asks whether the new one has arrived: a
-- reminder of the document's own (kind 'manual', `renewal`), at most one open
-- a document (reminder_one_renewal), which never repeats.

alter table document
  add column renewal_expected_on date,
  add column renewal_marked_at timestamptz,
  add column renewal_marked_by uuid references account(id) on delete set null,
  -- Under way with a day and a moment, or neither; by somebody only while it is.
  add constraint document_renewal_whole
    check ((renewal_expected_on is null) = (renewal_marked_at is null)
           and (renewal_marked_by is null or renewal_marked_at is not null));

create index document_renewal_idx on document (household_id)
  where renewal_expected_on is not null;

alter table reminder
  add column renewal boolean not null default false,
  add column held boolean not null default false,
  -- The expected day's question is the document's own reminder, and never repeats.
  add constraint reminder_renewal_shape
    check (not renewal or (kind = 'manual' and recurrence is null and not review
                           and document_id is not null)),
  -- Only a reminder made from a date waits for a renewal, and waits resolved.
  add constraint reminder_held_shape
    check (not held or (kind = 'derived' and status = 'resolved'));

-- One question open a document.
create unique index reminder_one_renewal on reminder (document_id)
  where renewal and status in ('scheduled', 'due', 'snoozed');

create function document_renewal_rule() returns trigger
  language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if app_actor() is distinct from 'account' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.renewal_expected_on is not null or new.renewal_marked_at is not null
       or new.renewal_marked_by is not null then
      raise exception 'a document is marked renewal under way once it is in the vault'
        using errcode = 'insufficient_privilege';
    end if;
    return new;
  end if;
  -- Nothing of it changed.
  if (new.renewal_expected_on, new.renewal_marked_at, new.renewal_marked_by)
     is not distinct from
     (old.renewal_expected_on, old.renewal_marked_at, old.renewal_marked_by) then
    return new;
  end if;
  -- A foreign key's own cascade: the sign-in that marked it removed. Only
  -- that column, to null: every other the same, but the generated ones,
  -- which a BEFORE trigger is not given yet.
  if pg_trigger_depth() > 1
     and new.renewal_marked_by is null and old.renewal_marked_by is not null
     and (to_jsonb(new) - array['renewal_marked_by', 'search_tsv', 'tag_keys', 'tag_labels'])
         = (to_jsonb(old) - array['renewal_marked_by', 'search_tsv', 'tag_keys', 'tag_labels']) then
    return new;
  end if;
  -- Whoever may change it, and sees it: an owner or an adult, a teen only
  -- their own.
  if coalesce(app_role() not in ('owner', 'adult', 'teen'), true)
     or (app_role() = 'teen' and old.owner_member_id is distinct from app_member())
     or not document_seen_by_caller(old.visibility, old.owner_member_id) then
    raise exception 'only whoever may change a document marks its renewal under way, or ends it'
      using errcode = 'insufficient_privilege';
  end if;
  -- Marked (or marked again): as themselves, now. A new expected day alone
  -- keeps who marked it, and when.
  if new.renewal_marked_at is not null
     and (old.renewal_marked_at is null
          or new.renewal_marked_at is distinct from old.renewal_marked_at
          or new.renewal_marked_by is distinct from old.renewal_marked_by)
     and (new.renewal_marked_by is distinct from app_account()
          or new.renewal_marked_at is distinct from now()) then
    raise exception 'a renewal is marked under way by whoever marks it, as they mark it'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;

create trigger document_renewal_rule before insert or update on document
  for each row execute function document_renewal_rule();

-- No reminder made from a date is open while its document's renewal is
-- under way, whoever writes it — made, snoozed again, put back by an Undo,
-- or by the owning role. With the owner's rights, so it holds for a caller
-- the row rules would not show the document to. A trigger's function, which
-- nothing can call but its trigger. Its own SQLSTATE, FDV06: the API answers
-- whatever reaches it as the 409 renewal_under_way its routes give first.
create function reminder_held_while_renewing() returns trigger
  language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if new.kind is distinct from 'derived'
     or new.document_id is null
     or new.status not in ('scheduled', 'due', 'snoozed')
     or not (tg_op = 'INSERT' or old.status is distinct from new.status
             or old.document_id is distinct from new.document_id) then
    return new;
  end if;
  if exists (select 1 from document d
              where d.id = new.document_id
                and d.household_id = new.household_id
                and d.renewal_expected_on is not null) then
    raise exception 'a document whose renewal is under way is reminded of its dates by nothing'
      using errcode = 'FDV06';
  end if;
  return new;
end $$;

create trigger reminder_held_while_renewing before insert or update on reminder
  for each row execute function reminder_held_while_renewing();

-- A trigger's function: nobody calls it but its trigger (0124).
revoke execute on function reminder_held_while_renewing() from public;
