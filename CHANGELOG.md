# Changelog

All notable changes to Family Document Vault. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.9.0-dev.107] - 2026-12-03 — tidier cabinet cards

### Changed

- **One icon on a cabinet card.** A cabinet for a category — Identity, Financial and the rest — shows that category's icon where the cabinet icon was, instead of both. Cabinets for a person or a year keep the cabinet icon.
- **"Own arrangement" is a small mark on the card**, beside the cabinet's name, its words shown when you point at it or reach the card with the keyboard, and read out by a screen reader. Arrange my cabinet still says it in full.

### Fixed

- **The document flyout's Show details, Hide details, Side by side, Add a third, Scroll together and One at a time buttons** have their icon and words side by side, centred, with a little space between them.
- **The worker image builds again** with Alpine's ImageMagick 7.1.2-36, whose policy listing no longer names refused formats; the build still proves the policy is in force by having a drawing script refused.

## [0.9.0-dev.106] - 2026-12-03 — categories in sight

### Added

- **A Category filter in Documents.** Choose one category or several, as you choose kinds or statuses; each is a chip you can take off. A cabinet folder opened in the table ticks its category here, so it is said once, not twice.
- **A Category column**, beside Kind, with its icon: show it from **Columns** (it starts hidden, so the table at a wide window keeps every column it had whole) and sort by it, A to Z or Z to A.
- **An icon for each of the twelve categories**, before its name wherever the name is shown: the Documents column and filter, a document's page, the Home tiles, the cabinet's topic drawers, folders and dividers, Kinds of document, and a connected app's choices.
- **For apps:** `features.category_sort` (`sort=category`), the category icons' names in `@fdv/shared`, and several categories on the list as before; see the API changelog.

### Changed

- **Kinds of document are listed under their categories** wherever you choose one — the Add and Edit card, a batch's kind, the Inbox, the checklist, what a viewer may see, the Documents and collection filters, and what a connected app may read — Identity first and Other last. "Not sure yet" stays at the top.
- **A document's page says its category first**, just above its kind, and so does its printed details sheet.

## [0.9.0-dev.105] - 2026-12-02 — a renewal under way

### Added

- **Renewal under way.** When you have sent a paper off to be renewed — a passport, a licence, a visa — choose **Renewal under way** on its page or in its ⋯ (while it is expiring or has expired), or beside its reminder on Needs attention, and answer "When do you expect the new one?". The day starts three months from today; pick another if you know better. Only whoever may change the document can do this, and only for papers with an Expires date: never for bills, whose due date brings the next reminder.
- **Renewing, calmly.** While it waits the paper says **Renewing** everywhere, with "expected by 3 Mar" on its page, instead of Expired or Expiring. It leaves Needs attention and the bell, and nobody is reminded that it expires. The Documents filter has a **Renewing** choice.
- **On the expected day the vault asks "Has the new passport arrived?"**, with **Add the new one** (its page, where you add the new version), **Still waiting** (it asks again a month later) and **Not needed any more**. Done on it from an older phone app counts as Still waiting.
- **It ends by itself** when the new one's later Expires date is used — from its pages, an edit, or a new version added from a batch — when its kind is changed to one that doesn't expire, or when the paper is marked no longer needed. **Stop: renewal not under way** on its page or in its ⋯ ends it by hand, and its reminders come back as they were, a snooze included. Marking it, a new day and stopping each have an Undo on its page, and an Undo of the new dates puts the renewal back.
- **Activity** says when a renewal was marked, when the expected day moved, and when and why it ended. An export includes it.
- **For apps:** `features.renewal_under_way`, the `renewing` status (connected apps see it too) and the routes the phone app will use; see the API changelog.

## [0.9.0-dev.104] - 2026-11-25 — getting back in without your second step

### Added

- **Recovery codes.** Ten one-time codes, made when you set up two-step sign-in — an authenticator app, a passkey or codes by text — and again whenever you ask in Settings → Your account, which replaces the old set. They are shown once, with Download, Print and Copy, and kept only as hashes. The card says how many are left, and warns when two or fewer are.
- **Security questions, if you want them.** Three questions you choose in Settings → Your account — one in your own words if you like — answered once, and never shown again. Capitals, spaces and punctuation don't matter. The page says plainly that relatives may know such answers. An owner can turn them off for the family in Settings → Security.
- **If you lose your second step**, sign in with your password and choose **Use a recovery code** or **Answer your security questions**, and choose a new password in the same step; if you lost your password as well, use the emailed reset link first. Neither ever works on its own. Using one takes away your authenticator app, passkeys and codes by text, signs out every other device, and stops your scanning computers and exports, as a reset does; you then set up two-step sign-in again on that device, keep the new recovery codes, and go on. Until you do, signing in anywhere else with your password is refused; a password reset is the way out. You are emailed, and when you are an owner the other owners are too. Five wrong answers to the questions refuse them for a day.
- **Activity** says when recovery codes are made or used, when security questions are set, changed, removed or used, and when a sign-in or a reset was refused because its code by text couldn't be sent.
- **For apps:** `features.recovery_codes` and `features.security_questions`, with the routes the phone app will use; see the API changelog.

### Changed

- **A code by text that can't be sent now refuses the sign-in**, for everybody, instead of letting the password alone in: "We couldn't send your code by text. Use a recovery code or your security questions, or ask an owner to send you a password reset." The owners are still told that texts aren't going out, as something to fix. A password reset that asks for a code by text is refused the same way unless a recovery code or the security questions stand in. A reset link an owner makes asks for the code by text as the person's own would, unless the owner ticks **They've lost their phone — don't ask for the code by text** (in Activity; `--lost-phone` on the command line), which also turns codes by text at sign-in off unless the person has an authenticator app.
- **A restore deletes every recovery code and security answer**: each person makes and sets them again. Rotating the master key removes recovery codes too.

## [0.9.0-dev.103] - 2026-11-25 — recently used tags

### Added

- **A tag field offers the tags used most recently as soon as you click into it.** Before you type anything, the five tags put on a document most recently show as pills under "Recently used", so the ones you are using this week are a click away. Start typing and the pills change to the tags that fit what you typed, as before. Tags the document already has are never offered. A tag you have just added is first the next time. They are offered wherever you add tags: on a document's or a note's page, when adding a tag to several documents at once, on a card in the Inbox, and in Add many documents' "Tags". There, picking one puts it in the field with a comma after it, ready for the next.
- **The Documents filter by a tag lists the most recently used first**, and a tag you have just added is there straight away, without going to another page. Opening the filter also picks up tags added in another tab or by somebody else.
- Only tags on documents you can see are offered or listed, and a tag's place in the list only counts the documents you can see: a tag somebody keeps on an Only me document is never shown to anybody else, and does not move a tag up their list either. A tag you delete in Settings → Tags, or that is no longer on anything you can see, drops out.
- **For apps:** `GET /api/v1/tags?sort=recent` lists the tags put on a document most recently first. The vault says it has it with `features.recent_tags`, so the phone app can offer recently used tags later.

## [0.9.0-dev.102] - 2026-11-24 — Recent on Home, with what you opened; and Print from Home and the cabinet

### Added

- **Home's "Recently added" is now "Recent", with two tabs: Added and Opened.** Added shows what it always did. Opened shows the documents you opened most recently, on their own page or beside the list, newest first and each once. It only shows documents you can still open, so nothing in the Trash and nothing kept from you since. Notes are left out, as they are no longer in Documents. Your list is yours alone: nobody else, owners included, can see what you opened. With nothing opened yet it says "Nothing opened yet." Home opens on the tab you chose last in this browser. The tabs work with the arrow keys too.
- **Print is in each document's ⋯ on Home and in the cabinet**, as in the Documents table: on both of Recent's tabs, and on a folder's papers, its pinned papers and the papers in no folder. It is the document's own Print, with "What to print", the reminder first for anything Sensitive, and "Confirm it's you" wherever its page asks.
- **For apps:** `GET /api/v1/me/recently-opened` lists the documents the person signed in opened most recently, and `POST /api/v1/me/recently-opened` says they opened one. The vault says it has them with `features.recently_opened`, so the phone app can show the Opened tab later.

## [0.9.0-dev.101] - 2026-11-24 — connected apps use access tokens only, and what they list shows on each document

### Added

- **A document's Activity now says when a connected app was given it in a list**: "Acme Money listed “October bill”" (or "Ahmed via Acme Money …" for an app acting as a person). An app syncing every few minutes adds one such line a day to each document it is given, so the family can see which papers each app has received. In the household's Activity log, the documents an app was given at once are one line: "Acme Money listed 12 documents". The line is shown to whoever may see the document, as "read the details of" is. Being listed by an app never stops you from undoing what you just did — filing a document or a new version from your uploads, or a renewal's new details; an app reading its details still stops an Undo of filing, as before.

### Removed

- **A connected app can no longer send its API key on every request.** It sends its key to `POST /api/v1/apps/token` alone, for a 15-minute access token, and sends that token (`Authorization: Bearer`) on every other request, as the README shows. The key sent anywhere else is refused (`401 app_key_required`). This was announced in 0.9.0-dev.72; apps built with `@fdv/client` already work this way.

## [0.9.0-dev.100] - 2026-11-24 — smaller filter badges, and tabs that don't scroll up and down

### Changed

- **The filters you have chosen show as small badges** on Documents, a collection's documents and Activity: each its words and a small × to take it off, and **Clear all** a link after them, no longer a row of buttons. They still answer a finger's press around them.

### Fixed

- **The tabs on People (Family, Outside the family) and the Inbox no longer show a scroll bar** beside them. They still scroll sideways when there are too many to fit.

## [0.9.0-dev.99] - 2026-11-24 — Print from the Documents table

### Added

- **Print is in each document's ⋯ in the Documents table**, straight after Download, and in a collection's table and the Documents list on a narrow screen too: a document or a note prints without being opened first. It is the document's own Print: "What to print" with its pages and a sheet of its details, the reminder first for anything Sensitive, and "Confirm it's you" wherever its page asks. While it is got ready, it says so, and Cancel stops it.

### Fixed

- **Escape now closes the ⋯ menus in the Documents table**, and what they open, and Tab stays inside them: the table had been keeping those keys to itself.

## [0.9.0-dev.98] - 2026-11-24 — password rules

### Added

- **An owner can set what a sign-in password must be**, in Settings → Security, first on the page: at least how many characters (10 to 64, 10 unless you choose more); whether to refuse common and easily guessed passwords (on unless you turn it off); and whether it must have an uppercase letter, a lowercase letter, a number or a symbol (each off unless you turn it on; a space between words counts as a symbol). Making the rules looser asks you to confirm it's you first; making them stricter doesn't. Each change is in the Activity log.
- **The rules apply whenever a sign-in password is chosen**: setting up the vault (by the rules every vault starts with), changing your own password, resetting a forgotten one, and joining from an invitation. Each of those forms says the rules before you type, says what a password still lacks as you type it, and shows why the vault refused one. A refused password never uses up a code's tries or a reset link. Passwords already chosen are not affected.
- **Common passwords are refused from a list of about 49,000 kept inside the vault**, never sent anywhere, with a year or a few symbols added at the ends ("Dragon2024!") refused too, as is a password that is just your own email address or name. Long passphrases are welcome.

## [0.9.0-dev.97] - 2026-11-24 — a tidier Documents toolbar, and Security in Settings

### Changed

- **Table and Cabinet sit at the right of the Documents heading**, and **Arrange my cabinet is in a small ▾ beside Cabinet**, from the table as well as the cabinet. The ▾ is part of Cabinet: when Cabinet is chosen it is highlighted with it. While you are arranging, the ▾ is not offered again.
- **Columns is at the end of the row of filters**, where the number of documents was, and **the number of documents is in the bar at the foot of the table**, just before what it is sorted by. A collection's table is the same.
- **Every button that opens a menu has the same small arrow**, on the same line as its words and a little apart from them: Add in the top bar, your name, the filters on Documents and Activity, Tags when documents are ticked, and Cabinet. Add and Lock in the top bar now have their icon and words lined up.
- **Settings has a Security section, just before Privacy.** It holds whether every adult must use two-step sign-in (an owner's choice, until now in Privacy) and Lock after a while away: the family's time (an owner's, until now in Privacy) and your own shorter time (until now in Your account), side by side in one card and saved with one Save. Everybody may choose their own time there; the family's is shown beside it.
- **Security & health is now called System health**, so it is not confused with Security. It is in the same place, under Server and reading.

## [0.9.0-dev.96] - 2026-11-24 — Visibility, a note's Essential and Sensitive, and printing what is Sensitive

### Changed

- **"Who can see it" is now called Visibility**, everywhere it means who in the family may open a document or a note: the button under a document or a note and the panel it opens, the ⋯ menu, the Documents table's column, sort and filter, the Visibility button when you choose several documents, adding and editing a document, a batch's review, a file sent to you in the Inbox, the kinds of document editor ("Visibility of a new one") and a printed details sheet. Who can see your emergency information and who can see identity details keep their own names: they are about something else.
- **Messages that send you to it use the new name too**, such as "Change its visibility first." when an Only me document can't be shared outside the family, "You can change its visibility before you save." on a sensitive paper of your own, and "Choose this one’s visibility." for a kind kept private to its person.
- **The Visibility button no longer shows Everyone, Adults or Only me beside its name.** The document's details already say it, under its title, and so does a note's line under its name.
- **A note is made Essential the way a document is.** Make it Essential, or Stop it being Essential, now sits in the note's row of actions beside Print, and acts at once. Stopping it being Essential still asks you to confirm it's you first. Anybody who can read the note sees "Essential" in the line under its name.
- **A note's Sensitive switch is now under its words while you write it**, at the far end of the row with Save and Cancel. It is saved when you press Save, together with the words, and Cancel puts it back as it was. If you reload the page before saving, your choice comes back with the rest of your unsaved note, and saving never undoes Sensitive that somebody else set while you were writing. When you are only reading the note, "Sensitive" is shown in the line under its name. The rules are the same as before: a teen can make their own note sensitive but only an adult can make it not sensitive, and if links outside the family still give the note, you are told so after saving.
- **The "Essential and sensitive" button under a note is gone**, as both now live where you would look for them.

### Added

- **Printing something Sensitive says so.** A Sensitive note or document still prints, with nothing more asked of you, but first it says: "This is marked Sensitive. Keep the printout somewhere safe and shred it when you no longer need it." For a note this is a small question with Print and Cancel; for a document it is at the top of the dialog where you choose what to print. Cancel prints nothing. The printout's heading says Sensitive too ("Note · Everyone in the family · Sensitive", "Document · Sensitive"), even when only a document's pages are printed.

## [0.9.0-dev.95] - 2026-11-24 — turn a PDF's pages with the wheel and keys

### Added

- **Turn the pages with the mouse wheel.** When a document with several pages is shown at **Fit page**, one turn of the mouse wheel, or one swipe on a trackpad, goes to the next page or back to the one before — one page each time, however fast the wheel spins. At **Fit to width**, the wheel scrolls down the page as before; once you are at the bottom, scroll again and the next page opens at its top. At the top of a page, scroll up again and the page before opens at its bottom, so you carry on reading where you were.
- **Turn the pages with the arrow keys.** Click the page (or Tab to it) first. At Fit page, the arrow keys turn the pages; at Fit to width, the up and down arrows scroll, and turn the page once you are at its bottom or top and press again. Holding a key down never runs on into the next page. **Home** and **End** go to the first and the last page. Page Up and Page Down still turn the pages, as before.
- This works wherever pages are shown: on a document's page, beside the list, and when reviewing files in the Inbox. Screen readers hear the new page number, as with the Previous page and Next page buttons.

### Kept as they are

- **Zoomed in or out to a size of your own**, the wheel and the arrow keys only move around the page, as before. Ctrl (⌘ on a Mac) and the wheel still zoom. Documents with a single page, and typing in a box, are not affected.
- **In a narrow window**, where the page is shown in one column and the whole screen scrolls rather than the page's own box, the wheel and the arrow keys scroll the screen as before; Previous page, Next page, Page Up and Page Down still turn the pages.
- **A page that is still loading is never skipped**: at Fit to width, the wheel and the arrow keys wait until it is shown before they can turn past it.

## [0.9.0-dev.94] - 2026-11-23 — one cabinet structure

### Changed

- **One set of cabinets.** My cabinet now always follows the arrangement you chose in Arrange my cabinet: choose Person › Topic › Year and every cabinet is a person, with their topics and years inside. Cabinets from before you chose levels no longer sit beside them with an "Arranged by hand" badge, and the papers in them are no longer counted twice. Names you gave, folders and drawers you hid, your own date ranges and pinned papers are kept, as before, wherever the same cabinet, drawer or folder is drawn again.
- **A cabinet's own arrangement changes only what is inside it.** From a cabinet's ⋯ menu in Arrange my cabinet, the cabinet level stays the one your default starts with, shown and fixed, and you choose only the levels below it. If you later change the default's first level, every cabinet follows the default again.
- **Cancel and Use this arrangement are always in reach.** They now sit in a bar at the bottom of the screen while you scroll through the levels, your cabinets and "Your cabinet will look like this", on a computer and on a phone.
- **"Keep my folder tree" is no longer offered** for now, because it made a cabinet of its own beside your arrangement. The folder each paper came from is still kept and shown on its page, and you can still find papers by it in Documents.

## [0.9.0-dev.93] - 2026-11-23 — a clean first start

### Fixed

- **The first `docker compose up` of a new install no longer fails now and then** with "mkdir …/vault: file exists". The api and the worker share the vault's files volume, and on the very first start Docker fills that empty volume from the image; when both containers started at the same moment they could trip over each other. The worker now starts once the api has started.

## [0.9.0-dev.92] - 2026-11-23 — filters that take more than one choice

### Added

- **Pick several in one filter.** On Documents, each filter opens a list to tick: two people, Passport and Driving licence, two collections, several statuses or tags. On Activity, Who and What happened work the same way. Within one filter, the choices widen the list (any of them); across filters they narrow it (all of them apply), as before.
- **Your choices are shown as chips** under the filters, each with a × to take it off, and **Clear all**. A filter's button says what it holds: "All people", "Sam", or "Person · 2". Everything works from the keyboard and with a screen reader: the filters are lists of tick boxes, Escape closes one, and the focus never gets lost when a chip goes.
- **Long lists stay easy.** Where a filter has many choices, such as a family's tags, a Find box narrows the list and the list scrolls; Show all at the top clears that filter. You can choose up to 50 in one filter.
- **Bookmark it.** The address keeps every choice, so a filtered view can be bookmarked, shared with someone in the family or reloaded, and Back goes to the view before.
- **Activity's spreadsheet and print follow** the same filters: Download CSV holds the lines for every choice, and Print says them at the top ("Who: Sara or Sam").

### Changed

- **A cabinet folder opened in the table** shows its people, kinds and statuses ticked in the table's own filters, and its topics and issuers as a chip each, so you can take one away and keep the rest.
- **The phone app keeps working** exactly as before; its filters are unchanged. Connected apps sending one value per filter see no difference.

## [0.9.0-dev.91] - 2026-11-22 — arrange your cabinet by who issued each paper

### Added

- **Who issued it is a level you can choose.** In Arrange my cabinet, add Who issued it beside Topic, Person, Year and Kind, and put it where you like. Choose Topic › Year › Person › Kind › Who issued it, say, and your Financial › 2026 › Me folder opens on a divider for each kind and, inside it, one for each bank: Bank statement · Barclays. Put it fourth or fifth, where it makes dividers instead of folders, because most families have many issuers.
- **One bank, however it is written.** "BARCLAYS BANK UK PLC" and "Barclays Bank UK" are the same issuer to your cabinet: capitals, accents, punctuation, "Ltd" and "PLC" at the end, and a "The" at the start make no difference.
- **Say which issuers are the same.** Where two look like one ("Barclays", 14 papers, and "Barclays Bank UK", 3), the level picker and the new Settings › Who issued it ask "Same?". Same puts them together, for everybody in the family; Separate keeps them apart and stops asking. Settings › Who issued it lists every issuer with how many papers it has and the other ways it is written, each with Separate, and Same as… to put one with another yourself. Nothing is ever put together without someone saying so, and no document is changed. Owners and adults decide, and each change appears in the household's activity: "Sam said “Barclays Bank UK” is the same issuer as “Barclays”", "Sam separated “Barclays Bank UK” from “Barclays”". An issuer you can't see any paper of is never named to you there: the line says "an issuer you can't see".
- **Cabinets follow.** Say two issuers are the same and the folders, drawers or cabinets drawn for each become one, keeping the name, the pinned papers (up to the 200 a folder holds) and the dividers you gave them, and where you keep an original stays where it was. Separate them and each gets its own again. Separating an issuer that brought others with it, such as HSBC joined to Barclays with HSBC UK, brings them back with it.
- **A paper whose issuer is only "Ltd" or a dash still counts as having one,** and is never filed behind "No issuer given".
- **Papers with no issuer go behind "No issuer given"** where Who issued it makes cabinets, drawers, folders or dividers, last, so they are never left out. Papers without a topic or kind still wait for their details, as before.

### Changed

- **The Who issued it filter in Documents finds every way the issuer is written,** and every issuer said to be the same: filtering by Barclays finds Barclays Bank UK too, once someone has said they are one.
- **A folder of an issuer opens in the table** with its filter said as "From Barclays", finding every way Barclays is written.
- Every name, count and suggestion comes from the papers you can see: an issuer on somebody else's Only me paper is not shown to you, and is not suggested.
- **The phone app keeps working.** A folder divided by who issued it shows its dividers as one list, named like "Bank statement · Barclays".

## [0.9.0-dev.90] - 2026-11-22 — choose how your cabinet is arranged, level by level

### Added

- **Choose your cabinet's levels yourself.** In Arrange my cabinet, pick from Topic, Person, Year and Kind, and put them in the order you like: the first is your cabinets, the second their drawers, the third the folders. Two levels make one cabinet, as Person › Kind did before. Move a level with its ↑ and ↓ buttons, or drag it by its grip; remove one with ×, add one with its + button. The three ways you could choose before are still there, as one-tap shortcuts: Person › Topic › Year, Topic › Year › Person and Person › Kind.
- **A fourth level makes dividers inside each folder**, so it costs no folders. Choose Topic › Year › Person › Kind, say, and the Financial › 2026 › Me folder opens on a divider for each kind: Bank statement, Payslip and so on. A folder can be divided by two levels too, one inside the other. Year is never a divider when it is already a cabinet, a drawer or a folder.
- **See what your choice makes before you use it.** The page says how many cabinets, drawers and folders it makes, and where a paper would be found. When it is a lot to click through (more than 300 folders, more than 40 in one drawer, or more than 30 drawers in one cabinet) it says so in amber, about the cabinets you are arranging (never one you arranged by hand), and "Move it down for me" moves the level that makes so many down to the dividers, adding a level above it where it is last already. You can still save it. Only past what a cabinet can hold does it turn red, and then it can't be used until a level is moved down.
- **Give one cabinet its own arrangement.** Each cabinet's ⋯ menu in Arrange my cabinet has "Arrange this cabinet": a Financial cabinet can go by Person and then Kind while the others follow your default. Only the levels inside the cabinet change: the cabinet itself always comes from your default's first level. The cabinet is marked "Own arrangement", here and on its card, and "Use the default again" puts it back.
- Who issued it is shown as a level that is coming next.

### Changed

- **Changing levels keeps what you did by hand.** Wherever the same folder is drawn again, it keeps the name you gave it, whether it is hidden, your own date ranges and its pinned papers. Changing only the fourth and fifth levels redraws no folder at all, and a folder whose dividers you set yourself keeps them. You are still asked before any pinned paper is let go, and the page says how many would be.
- **Cabinets you arranged yourself are kept.** A cabinet kept from your folder tree, or arranged by hand, is no longer replaced when you choose levels: it stays beside the drawn ones, marked "Arranged by hand", and is never redrawn or added to. A cabinet arranged before this version reads as arranged by hand until you choose its levels.
- **New papers land where your levels put them**, in a cabinet with its own arrangement too, even when a cabinet you arranged by hand holds them already.
- The line above your cabinets says how it is arranged: "Arranged by Topic › Year › Person", or "Arranged by hand".
- **The phone app keeps working** and shows the dividers of a folder divided by two levels as one list, each named like "Bank statement · Barclays". A later phone app will group them.
- Arranging your cabinet stays yours alone: nothing about it appears in the household's activity.

## [0.9.0-dev.89] - 2026-11-22 — no more needless clicks in My cabinet

### Changed

- **A cabinet with only one drawer opens straight on its folders.** There is no drawer to open first: its folders are there at once, under a line saying which drawer they are in ("In the 2026 drawer."), and the cabinet's card says how many folders it holds.
- **A drawer with only one folder is one row**, such as "2024 › Me", that opens the folder with one click.
- **Your cabinet itself doesn't change.** Only what you see while browsing is simpler: every drawer and folder is still there when you arrange your cabinet, and when a paper brings a second drawer or folder, it simply appears beside the first. The line above a folder's papers still names its cabinet, its drawer and the folder, and Back takes you where you were.
- **No more lone "2026" divider.** A folder that is one year already, such as Me in the 2026 drawer, shows its papers as one list, with no year divider inside it. A folder whose papers are all from one year does the same, in a cabinet you arranged yourself too. A folder with papers from two or more years still has a divider for each year. Dividers you named yourself, such as school stages, are always shown, even when one of them holds everything.
- **The phone app shows those folders as one list too**, as it already does for a folder with its dividers turned off. Nothing else changes in the phone app.

## [0.9.0-dev.88] - 2026-11-22 — a document beside the list as wide as you like

### Added

- **Make a document beside the list wider or narrower.** On a computer or a tablet, drag the edge of the document open beside the list, the one facing the list, with the mouse, a pen or a finger. Press Esc while dragging to give the drag up. Or move to it with Tab and use ← and → (with Shift, further), Home for the narrowest and End for the widest. Double-click it, or press Enter, for the usual width again.
- **It stays as wide as you left it** in this browser, for you, until you change it: the next document you open beside the list opens as wide. Only the width is kept, nothing about any document.
- **The list stays in sight.** A document beside the list is never narrower than 360 pixels, and never so wide that the start of the list is hidden, unless the window is too narrow for that, where it is no wider than it usually is. Make the window narrower and the document narrows with it; make it wider again and it goes back to the width you chose.
- **Side by side starts afresh.** Showing two or three documents side by side gives each its even share, as before, and forgets the width you chose: back to one at a time, the document opens at the usual width.
- **The vault says notes ask before their words.** The vault now tells the phone app that Only me and Essential notes ask you to confirm it's you, and that notes have Essential and sensitive switches, so the next phone app (0.21.0) can offer them.

### Changed

- **The phone app 0.21.0** is listed among the apps the vault works with, so its client is tested against every change too.
- **The phone app's release build refuses plain `http://`.** From 0.21.0 its release build connects only over `https://`; the preview and development builds still accept plain `http://` on the home network. Caddy's own certificate, with `vault-ca.crt` installed on the phone, works with every build. The README's phone section says so.

## [0.9.0-dev.87] - 2026-11-21 — notes that ask, locking after a while away, a wider Share

### Added

- **Notes ask "Confirm it's you", as documents do.** An Only me note and an Essential note ask you to confirm it's you — your passkey, your password, or a code — before their words are shown, and before a change to them is saved. Once you have, nothing asks again for five minutes. A Sensitive note asks nothing, as a Sensitive document doesn't.
- **Until then, only their title and date.** In the Notes list, in search and everywhere else notes are listed, an Only me or Essential note shows its title and when it changed, never its first words, and no search finds it by a word inside it: only by its title. If you choose not to confirm, the note says "This note asks you to confirm it's you before its words are shown", with a button to try again.
- **Essential and Sensitive notes.** A note can be Essential or Sensitive, as a document can: under a note, Essential and sensitive switches each one on or off, and New note offers both. Turning Essential off asks you to confirm it's you, as it does for a document. A teen can make a note sensitive, but only an adult can make it not sensitive. A Sensitive note is never sent to a cloud AI reader.
- **Phones can keep Essential notes.** The vault can now give the family's phones an Essential note's words to keep for when there is no connection, behind the same password the phone's Essentials already ask for; Only me ones only when you choose to keep those too. (The phone app keeps them from a coming version.)
- **Lock after a while away.** A browser nobody has used for a while locks itself, as Lock does: what was on the screen is put away until somebody confirms it's them. Owners choose the family's time in Settings → Privacy: Off, or 5, 10, 15, 30 or 60 minutes — 15 unless an owner chooses otherwise. In Settings → Your account, anyone can choose a shorter time for themselves, never a longer one. Choosing a longer time, or Off, asks you to confirm it's you first.
- **Only real use counts.** Moving the mouse, typing, scrolling and touching the screen keep the vault open, in every tab of the browser at once, so reading a long document counts too. What the page checks by itself, such as the counts in the sidebar, doesn't. A minute before it locks, a quiet line says so: "The vault locks in a minute. Move the mouse, press a key or tap the screen to keep it open." An upload of many documents that is still sending keeps the vault open; if nobody has come back by the time it finishes, it locks then. The phone app is never locked this way.
- **Activity** says when the vault locked itself in one browser after a while away ("was away for 15 minutes or more"), when an owner changes the family's time, and when someone chooses a time of their own.

### Changed

- **Share a link opens wide enough.** Share a link from a document's or a note's ⋯ menu, and a collection's Share, now open wide enough for their form on a computer or a tablet, and use the whole width of a phone's screen.
- In the Notes list, an Only me note no longer shows its first words, and searching notes no longer finds one by its words, even your own: only by its title.
- **The phone app needs its next version for these notes.** Until it is updated, opening or editing an Only me or Essential note on the phone says "Confirm it's you to carry on." and goes no further. Other notes, and everything else, work as before.

## [0.9.0-dev.86] - 2026-11-21 — Lock

### Added

- **Lock.** Stepping away from the vault in a browser? Press Lock, at the top of the page, beside your name. Every document open beside the list is let go of at once — those side by side too — and the page is replaced by "The vault is locked": nothing of the list, the tray or anything else can be read or reached behind it.
- **Back with one confirmation.** Your passkey, your password, or a code from your authenticator app unlocks it, as confirming it's you does. The page comes back where you were: the document in front opens again, and the others wait in the tray. A wrong password or a code used already says so; after five wrong tries it waits, as confirming it's you does — a minute, then five, then fifteen.
- **The vault keeps it.** Reloading the page, or opening the vault in another tab of the same browser, shows the lock screen until it is unlocked; another tab locks as soon as it asks the vault for anything. Lock pressed while the vault can't be reached is sent as soon as it can be. Your other devices, your phone among them, are not locked: Lock is for this browser's sign-in only.
- **Nothing shows while it is locked.** Notifications are not sent to a locked browser until it is unlocked. Notes you haven't saved are not kept: if you have any, Lock asks first. An upload of many documents stops, and Send the rest sends the others once it is unlocked.
- **Sign out** is on the lock screen too.
- **Activity** says when you locked and unlocked the vault in one browser, for whoever sees sign-ins there.

### Changed

- Confirming it's you says when a code from your authenticator app was used already, or when there have been too many tries just now and how long to wait, rather than only that it didn't match.

## [0.9.0-dev.85] - 2026-11-21 — documents side by side

### Added

- **Side by side.** In a window at least 1,100 px wide, two or three open documents can be shown next to each other over the list, each the same width, with the start of the list still in sight at their left. Side by side, on the document showing, opens a list of the other open documents to choose the second from; or press Choose from the list there and click a document in the list (Esc cancels); while you choose, the document showing says so under its name. Above them, Add a third adds a third the same way, Scroll together scrolls their pages together (each as far down its own pages), and One at a time goes back to one at a time, keeping the one you used last and putting the others in the tray.
- **A third.** Add a third is offered only when each of three would be at least 300 px wide: a window about 1,430 px wide with the sidebar open, less with it folded. As the window narrows, three go back to two, the one you used last staying.
- **The one used last.** The document you were last in has a green line along its top; its own Minimise and × do not count as being in it. A document clicked in the list takes its place; the one it replaces goes to the tray, minimised, and nothing else changes. At the 11th, closing one of those side by side puts the new one beside the rest.
- **Keys and focus.** Esc minimises only the document you are in; the others stay side by side. ] and [ go through the open documents as before, each taking the place of the one used last unless it is already showing. Each document keeps its own Hide details / Show details.
- **Kept for this tab.** After a reload, the documents that were side by side come back side by side, in the same order and loaded; the others come back freed, as before.

### Changed

- Every open document still counts towards the 10, those side by side too; the warning from the 8th and the question at the 11th are as before. Those showing are never freed: one leaving side by side for the tray starts its 15 minutes then.
- Below 1,100 px, Side by side is not offered, and documents side by side go back to one at a time as the window narrows.
- Moving to another page puts every document showing in the tray.
- The README no longer describes documents beside the list: this changelog and the keys list (?) do.
- Beside the list, a document's sections (Notes, History, Collections, Other details, an older version's) are named with the document too, so a screen reader's list of places tells two open documents apart.

### Fixed

- Settings → Backups, Text messages, Email in and AI readers: what you typed into the form as it first appeared could be put back to the saved values a moment later. The form now starts from what the vault has as it is drawn.

## [0.9.0-dev.84] - 2026-11-21 — documents open beside the list

### Added

- **A document opens beside the list.** Clicking a document in the Documents table or the cabinet, in Home's lists or in a person's documents opens it on the right, over the list, which stays where it was. It is the same as the document's page: its details, its pages and every action. Hide details shows its pages across the whole width; every document opens with its details shown. Ctrl+click, ⌘+click or a middle click opens the document's own page in a new tab instead, and Shift+click in a new window, as a link would; Alt+click is the same as a plain click. Open as a page, or Edit, takes it from beside the list to its own page. Links inside text — Activity, Emergency, uploads, "replaced by", Notes — and a document just added still go to its page.
- **The tray.** Every open document has an icon at the right edge. Hover over it, or move to it with the keyboard, to see its full name. Click it to bring the document to the front; the small × on its corner (always there on a touch screen), or Delete, closes it without opening it. Close all closes them all.
- **Minimise.** Minimise, or Esc while you are in the document (or in the tray), puts it in the tray, just as it was: going back to it loads nothing again. × closes it. The focus goes back to the row it was opened from.
- **The list keeps up.** Saving a document beside the list, or moving it to the Trash there, updates the list under it; a document moved to the Trash leaves the list at once. A document moved to the Trash elsewhere closes when it is opened again.
- **Up to 10 open at once.** From the 8th, a warning says that many open documents slow the vault down, and the tray's count turns amber. The 11th asks you to close one first, suggesting those freed and then those minimised longest.
- **Freed after 15 minutes.** A document minimised for 15 minutes is freed to save memory: nothing of it is kept on the page, its icon stays in the tray, and clicking it opens it again.
- **Kept for this tab.** After a reload the tray comes back, the document in front opens again and the others are freed. They show as "A document" until you choose them: the vault keeps no names for them, and does not look them up just to label the icons. Signing out, or somebody else signing in, forgets them; closing the tab does too.
- **Narrow windows.** Below 700 px wide the document covers the screen, and nothing behind it can be reached until it is minimised or closed. The tray is an "N open" button with a list, and Back (the browser's, or a phone's) minimises the document rather than leaving the list.
- **Keys.** Esc minimises; ] and [ (or Alt+↓ and Alt+↑) go to the next and the previous open document; Delete on a tray icon closes it; ? lists the keys. ] [ and ? follow the keyboard shortcuts setting.

### Changed

- A section opened in a document beside the list (History, Share a link…) is remembered apart from the one its page opens with.

## [0.9.0-dev.83] - 2026-11-21 — a document view ready to open beside the list

### Changed

- **Nothing changes for anybody yet.** A document's page was taken apart into the page and the view on it, so that the same view can later open beside a list instead of replacing it. On its own page a document looks and works exactly as before.

## [0.9.0-dev.82] - 2026-11-21 — the activity log as a spreadsheet

### Added

- **Download CSV on the Activity page**, beside Print: the lines its filters keep — who, what happened, which days, and the document of its chip — as a spreadsheet, every one the log shows you rather than only those loaded, newest first and in the same words. Each row says when (on the family's clock, its time zone, and in UTC), who did it, what happened, what sort of thing it was, the document it is about (a sensitive one is "a sensitive document", as the line says it) and whether the page marks it. Nothing is in it that your own copy of the log doesn't show: another person's Only me documents, a teen's Adults only ones, another household's anything — and no link, code, PIN or address.
- **Up to 50,000 lines in one file**, and as much of the log as a minute's reading (or a quarter of a million of its entries) reaches: past either, the newest, and both the page and the file's last row say so — choose fewer days or a narrower filter for the rest. A day is the family's, counted as the page counts it, the day of a sitting's last look; a download stops part-way if you're signed out or your role changes meanwhile. The file opens in a spreadsheet as it is (UTF-8 with a byte-order mark), and a cell that would be read as a formula is written as text.
- **Downloading it is in the activity log**, once a download: "Sam downloaded the activity log as a spreadsheet" for whoever reads the log, or, for one document's lines, "… the activity of “Passport” …" for whoever may see the document. Which filters were used and how many lines it held are kept, never shown.
- **The client:** `activityCsv`; `@fdv/shared`: the file's columns, rows and name, `activityLineKept` (the page's filters, now the vault's too) and `ACTIVITY_CSV_MAX_LINES`.

## [0.9.0-dev.81] - 2026-11-21 — printing

### Added

- **Print, on the web.** Beside the other actions on four pages, each printing on its own — black on white, with no bar, sidebar, buttons or toast around it, and the vault's name and when it was printed at the foot. Nothing is printed that the page doesn't show you, and nothing secret: no link, PIN or code.
  - **A document:** Print beside Download asks what to print — its pages, and a sheet of its details (its kind, whose it is, its dates, status, who sees it, where the original is kept for whoever is told that, the kind's own details and its note), each ticked or not. Its pages are the pages the vault drew of it, fetched as its page fetches them: an Essential, Only me or Sensitive document asks to confirm it's you first, just as reading its pages does, and each page printed is in the activity log as each page read is. At most the first 30 pages, as the page shows; it says so for a longer file, and that a file the vault doesn't draw (a Word file, a health record kept as it is) is downloaded to be printed.
  - **A note:** its title, who sees it, when it changed, and its words.
  - **A collection:** what is in it as a table, with the columns its table shows on this device, in its sort and through its filters — everything in it you can see, not only the rows loaded so far — and, if wanted, a box to tick beside each.
  - **Activity:** the lines its filters keep, as a table, with who, what happened and which days said at the top. With a From day further back than the lines loaded, the older lines down to it are loaded first; without one, it says how far back it goes.
- **Printing a page with the browser's own Print** leaves out the app's bars, sidebar, buttons and toasts.

## [0.9.0-dev.80] - 2026-11-21 — small follow-ups

### Added

- **A code from an authenticator app that was used already is said so by a reason, not only in words.** Signing in, confirming it's you, and setting up or turning off two-step sign-in each refuse it as before, now with `error.reason` `code_used`, so an app can tell "wait for the next code" from "that code is wrong" without reading the message. `@fdv/shared`: `CODE_USED_REASON`.
- **The phone app 0.20.0** is listed among the apps the vault works with, so its client is tested against every change too.

### Fixed

- **Shell scripts keep Unix line endings on Windows checkouts** (`.gitattributes`), so a local stack's database set-up script runs as written.

## [0.9.0-dev.79] - 2026-11-20 — the phone app and the vault agree on versions

### Added

- **A phone app too old for the vault is told to update.** The vault works with the phone app's 0.18.0 and later, and says so in its capability document. An older app is answered on every call — signing in included — that it is too old for this vault and must be updated (`426 app_update_required`, with the oldest version that works). It stays signed in and keeps what it holds on the phone: it can still read the capability document, renew its session and sign out. Only the phone app is ever told this, by the version it says it is: the web app, browsers, other programs and connected apps are never refused by it.
- **The client:** `AppUpdateRequired`, thrown when the vault answers `426 app_update_required` to any call, with the vault's words and the oldest app version it works with; `isAppUpdateRequired`. It never ends a session: a renewal answered so is `offline` with `updateRequired`, the session kept. A bare `426` from something in front of the vault stays an ordinary error.
- **A note a phone app 0.13 to 0.17 was still sending** when the vault told it to update stays on the phone, held for its person, rather than sent again by itself once the app is updated. Nothing is lost; only test phones run those versions.

### Changed

- **Every phone app the vault works with is tested against it.** `apps/api/src/phone-apps.json` lists each phone app released with the vault release its client came from, and the oldest the vault works with — the one place that minimum is written. CI runs the client contract with the client of every app at or above it, each as at its own release, side by side in one run; a server change that breaks one fails until it is fixed, or until the minimum is raised on purpose. The fixed runs of the apps 0.2.0 and 0.2.1 are gone with them.

## [0.9.0-dev.78] - 2026-11-20 — security and health at a look

### Added

- **Settings → Server and reading → Security & health**, an owner's: the vault's state at a look, each line fine, a gentle note, or a problem said in plain words with where to fix it. The last backup (late after two days with none, `FDV_BACKUP_LATE_DAYS`, counted from the day the vault was set up until its first; or the last one didn't finish after its retries), and its copy off-site when one is set up (late after `FDV_BACKUP_OFFSITE_LATE_DAYS`, as Settings → Backups says it); the last restore drill (a note, not a problem, when none has been run or the last is over a month old; a problem when it failed); the nightly check of the activity log (not checked yet says nothing wrong); failed sign-ins in the last day (five or more is a problem: a few are mistyped passwords); and sign-ins used from two places in the last day, which the vault signed out. Nothing new is collected about anybody: the worker writes a line to the activity log as it makes a backup (or one fails), checks the log, and as the restore drill is run — lines nobody's Activity shows — and the rest was already there. The owners are emailed once when the backups stop or the activity log fails its check, and not again until it clears. The server's lines — backups, the copy, the drill, and their emails — are the household's that set the vault up; on a server with more than one household the others' cards leave them out. On the hosted edition, whose operator keeps the backups, the card leaves them out too, and says to contact whoever runs the vault rather than restore a backup or run a command.
- **`FDV_BACKUP_LATE_DAYS`** (2): how many days without a backup is late, for the card and the owners' email; API and worker. Raise it if `FDV_BACKUP_CRON` backs up less often than nightly.

### Security

- **The route sweep tries more callers.** Another household's owner on the same server, with two-step sign-in, asks every route that takes an id with this household's ids — in its address, and in its body or query (a document's owner, the documents of a ZIP, a reminder's document, a push address, a code to confirm an address, a cabinet, an app's person and the rest) — and is answered "not there" or "not yours" where the id is in the address, never asked to confirm it's her, with nothing of this household's in any answer and no row of theirs changed; the same routes answer her with her own ids. A revoked or expired app key, the access token of each, a token past its fifteen minutes, a removed app's key and token, and a computer whose key was revoked are each 401 on every route; a viewer who sees every family document and a teen are swept as the other attackers are; and `OPTIONS` on every route answers 404 to anybody, signed in or not, with nothing in its body or headers, while `HEAD` answers each caller as `GET` does.

### Changed

- **Web Push without the `web-push` package.** The worker encrypts each push (RFC 8291, aes128gcm, at most 3993 bytes) and signs it for the push service (RFC 8292, VAPID, ES256) itself, on Node's own crypto, checked against the RFC's published example. The VAPID keys in `.env` and every phone and browser subscribed keep working as they are. `web-push` and what only it brought in (`asn1.js`, `bn.js`, `jws`, `https-proxy-agent` and others) are gone from the server.

### Database

- Migration 0125: an index on the activity log by household, action and line, for the card's lookups; and `app_is_installation_household()`, whether the household acting is the one that set the vault up (a definer function, the application role's alone).

### Upgrading

`docker compose pull && docker compose up -d`. Nothing to change.

## [0.9.0-dev.77] - 2026-11-20 — hygiene before launch

### Security

- **No page asks another site for anything.** The app's fonts, Figtree and Fraunces (SIL Open Font License), are now part of the vault itself, no longer fetched from Google Fonts: the browser of somebody you send a link to, and your own, ask no other site for a stylesheet or a font. The Content-Security-Policy of the app and of the pages people outside the family open now allows stylesheets and fonts from the vault alone (`style-src 'self'; font-src 'self'`).
- **A document's people see what an app read of it.** A connected app reading one document's details, downloading its file, or opening a link to view it was already a line on that document's Activity; an app making a link to view or download a document is now one too ("… via Acme Money made a link to view …"), for whoever may see the document, whether or not the link is ever opened. Reading the list or the changes feed stays one line an hour, for the owners and the app's person, so a sync never buries every document's Activity.
- **SMS Gate's local server is held to the home network.** A private address is still fine, but its port must be one the vault reaches it on — 8080 (SMS Gate's own), 80, 443, 8000, 8443 or 8888, unless whoever runs the server allows others with the new `FDV_SMS_GATE_ALLOWED_PORTS` — and the address can no longer be this machine, a link-local or cloud-metadata address, the machine a container runs on (`host.docker.internal`), or one of the vault's own services by name (`postgres`, `api`, `worker`, `web` and the rest; by name only, so the port list is what really keeps them out). Saving another is refused with the reason, and the same is checked again as each request is made. A test or a text that fails to reach the phone now says one thing, "couldn't reach SMS Gate on the phone", however it failed, but for a port the vault doesn't reach, which is said with the setting; which way it failed is in the API's (or the worker's) log, `"event":"sms_problem"`. The cloud relay and a server of your own say each problem as before.
- **`/readyz` no longer says why the database could not be reached.** It answers `503 not_ready` and nothing more; the reason is in the API's log.
- **Functions that run with the database owner's rights are nobody's by default.** Each is now callable only by the application role (and those only triggers call, by nobody), never by PUBLIC, with `pg_temp` last on its search path; the vault puts this right again as it starts on a restored backup, and a test fails the build if a new one is not.
- **Every table has row-level security, but for an explicit few.** A table without it that is not one of the nine the installation keeps for itself (none of them a household's) now fails the build, and a restore that would bring one back is refused.
- **Two lookups run inside the signed-in person's own scope:** removing a passkey, and the mailbox setting behind the scanner and email notices.

### Database

- Migration 0124: `setup_complete`, `vault_display_name`, `invitation_household` and `share_link_household` written again (bodies unchanged) with `search_path = pg_catalog, public, pg_temp`; EXECUTE taken from PUBLIC on every SECURITY DEFINER function in `public`, and the four granted to `fdv_app`.

### Upgrading

`docker compose pull && docker compose up -d`. **Check an SMS Gate local server on a port other than 8080, 80, 443, 8000, 8443 or 8888** (the app lets you choose 8081, 9090…): the vault no longer reaches it, so no text goes — sign-in codes by text included — until you either change the app's port to 8080 and the address in Settings → Text messages, or allow the port with `FDV_SMS_GATE_ALLOWED_PORTS` in `.env` (for the api and the worker; keep the defaults in the list, e.g. `8080,80,443,8000,8443,8888,9090`). It isn't silent: as soon as an owner opens Settings → Text messages, or a text is tried, the settings show as failed, saying which port and which setting, and texts stop being offered until a test passes. The same for an address now refused (this machine, `host.docker.internal`, one of the vault's own services). A reverse proxy that rewrites the vault's Content-Security-Policy to allow Google Fonts can drop that now.

## [0.9.0-dev.76] - 2026-11-20 — backups off the machine, and a checklist for the server

### Added

- **An off-site copy of the backups.** Settings → Server and reading → **Backups**, an owner's: name a bucket on any S3-compatible service (Amazon S3, Backblaze B2, Wasabi, MinIO…) — address, region, bucket, an optional folder, an access key and its secret — save it, **Send a test** (a small file is written there, read back, listed and deleted), then turn the copy on. After each nightly backup (in a job of its own, given three hours and never retried, so a slow upload never makes the backup again), and each `backup-now`, the worker copies the backup file as it is — the database, already encrypted under the master key, never decrypted to send — and keeps the newest 30 (or as many as you choose) of its own copies there, removing only its own older ones in that folder. A key that may not delete is welcome, and safer: the test says so, the page shows it, and the vault then removes nothing, leaving that to the bucket's lifecycle rule (the README says how to set up such a key, versioning or Object Lock, and the rules). The secret key is sealed under the master key, like the vault's other saved passwords, moved by a key rotation and by a restore of an older backup, and never shown again. Changing anything takes a passkey or a code; a new bucket, key or secret waits for a test of its own. The page says when the last copy went and why the last one did not, and the owners are emailed once when a copy fails or none has gone for two days (`FDV_BACKUP_OFFSITE_LATE_DAYS`, for backups less often than nightly), then not again until one goes or the copy is turned on again; when an owner lowers how many copies are kept while it is on, the other owners are emailed. A restore turns the copy off and untested, as it may name a bucket given up since. Only where the database holds one household (the self-hosted vault), and not on the hosted edition.
- **The page says what a backup holds:** the database — every document's details and notes, the people, the activity log, the settings — and not the document files, which you keep a copy of yourself (the `fdv_vault-data` volume, or your storage bucket).

### Security

- **`FDV_BIND`**: the address `:8080` is published on. Unset, nothing changes: every interface, IPv4 and IPv6, as before. `FDV_BIND=127.0.0.1` keeps it to the machine itself — on a VPS, or behind a reverse proxy of your own — since Docker's published ports go round `ufw` and `firewalld`.
- **The API warns as it starts when `FDV_BASE_URL` is plain `http://` to another machine**: passwords and sign-in tokens would cross the network unencrypted. Not for a Tailscale address (100.64.0.0/10) or name (`*.ts.net`), which Tailscale encrypts. It suggests Tailscale or the bundled Caddy, and starts all the same.
- **README: a Security checklist** for whoever runs the vault — HTTPS rather than port-forwarding, never forwarding `:8080`, Docker and the firewall (`FDV_BIND`, or `DOCKER-USER` rules for IPv4 and IPv6), pinning `FDV_VERSION` and updating monthly, the monthly restore drill, backups and the master key off the machine, two-step sign-in for everyone, and what the vault tells you. "Backups and recovery" says what goes off-site and how to restore from a copy.

### Database

- Migration 0123: `backup_offsite`, a household's bucket for the copy, an owner's alone (row-level security, and a rule that whether a test passed and what became of each copy are the vault's to say). Its secret is one of the master-key-sealed values a rotation and a restore move; the restore check holds the table to owners as it does the other owner settings.

### Upgrading

Nothing to do: `FDV_BIND` and `FDV_BACKUP_OFFSITE_LATE_DAYS` are optional, and the copy stays off until an owner sets it up. If the API now warns about plain http, see the README's Security checklist.

## [0.9.0-dev.75] - 2026-11-19 — sessions you can trust, and failed sign-ins that are noticed

### Security

- **The web app's sign-in can no longer be read by script on the page.** Its refresh token, which keeps a browser signed in for up to 30 days, now lives in an `HttpOnly` cookie, `SameSite=Strict`, sent back only to the vault's sign-in routes. The page keeps only the 15-minute access token, in memory, and renews it with the cookie when it loads. The cookie is `Secure` whenever the vault is reached over https; over plain http on the home network a browser would not keep a `Secure` cookie, so there it is not. A browser signed in before this version spends the token it kept once, for the cookie, and forgets it: nobody is signed out by the upgrade. Renewing or signing out with the cookie is refused to any page but the vault's own. The phone app is unchanged. Signing out when the vault cannot be reached is finished the next time the app loads, before anything is shown.
- **The web app sends what it reads only to the vault.** Its Content-Security-Policy now limits its requests (`connect-src 'self'`), its images (`img-src 'self' data: blob:`) and its forms (`form-action 'self'`) to the vault: a script that ever ran there has far fewer ways to send anything out (not every way: it could still navigate away). Notifications are unaffected.
- **Failed sign-ins are counted per account**, whichever addresses they come from: a wrong password, or a code from an authenticator app or by text that didn't match. After five, signing in to that account with a password or a code waits a minute, then five, then fifteen, never longer; the count starts again 24 hours after its first failure, or when a sign-in succeeds. Each try is reserved before it is checked, so tries sent at once cannot get past the limit. An address with no account is counted and answered exactly the same, so this says nothing about which addresses have accounts.
- **Nobody can keep you out by failing on purpose.** A device that has signed in to an account before keeps a proof of it (a cookie in a browser; `device_proof` for an app that keeps it), and its tries are counted on their own: failures from anywhere else make only unknown devices wait, never the phone or browser you use. A passkey never waits. Confirming it's you, and the current password when you change it, are counted per session, so they never make your sign-in wait either.
- **Failed sign-ins are recorded, and people are told.** Each one is a line in the person's Activity — which step failed, never what was typed — at most ten an hour. After five failures the person is emailed (and pushed to, and sent one text if they asked for alerts by text), once per incident, which lasts until a day passes without a failure; when it is an owner's account, the other owners are emailed too, once. Failures and waits are also in the API's log: see the README, "Security events".
- **A code from an authenticator app works once.** A code already given, or one from before it, is refused at signing in, at confirming it's you, and at setting the app up or turning it off: one seen over a shoulder, or passed on by a copy of the sign-in page, cannot be used again.
- **"Forgot password" answers in the same time** whether or not the address has a sign-in here.
- **An access token is held to its session's own account**: one made with the signing key naming a real session and somebody else's account opens nothing.

### Added

- **Sign out my other devices**, in Settings → Your account, under the devices signed in: every phone and browser signed in as you, but the one you are using, is signed out at once. It asks first, and then for any of your credentials.

### Database

- Migration 0122: `sign_in_failure`, the installation's (no row-level security): failed sign-ins per account, known device, address with no account and session, and each account's notices, kept only as HMACs, never an address; a row quiet for a day is deleted. `account.totp_last_step`: the time step of the last authenticator code taken.

### Upgrading

Nothing to do: `docker compose pull && docker compose up -d`. Browsers stay signed in, with one exception: a tab left open from before the upgrade, and not reloaded, still holds the refresh token the first new page has already moved to the cookie; when that old tab renews with it, the vault takes it for a copied token and signs the browser out, once, in every tab (it says so: the session ended). Sign in again. Reloading old tabs after the upgrade avoids it. Until a browser or app has signed in once after the upgrade it has no proof of being a known device, and is counted with unknown devices. With the vault's own https (`docker-compose.tls.yml`) the cookie is marked `Secure`. Behind an https proxy of your own that reaches the vault on port 8080, the vault is told only that the request came over http, so the cookie is not marked `Secure` (it is still `HttpOnly` and `SameSite=Strict`); never open such a vault over plain http too.

## [0.9.0-dev.74] - 2026-11-19 — containers locked down, and a supply chain you can check

### Security

- **Every container is locked down.** The api, the worker, nginx and Caddy now run with no Linux capabilities (Caddy keeps only the one that lets it listen on ports 80 and 443), can never gain more through a setuid program, and have a read-only root filesystem: each writes only to its own volumes and a small `/tmp`. Each has a ceiling on processes and on memory — generous ones, raised in `.env` (`FDV_WORKER_MEM_LIMIT=4g`, say); CPU is not capped unless you set `FDV_<SERVICE>_CPUS`. PostgreSQL gains `no-new-privileges`. The worker, which reads every upload with Tesseract, poppler and ImageMagick, keeps its scratch space in a volume of its own, `worker-tmp`, and, as it starts, removes what a stopped job left there over 6 hours ago (ImageMagick's pixel cache included). See the README, "Hardened containers".
- **nginx no longer runs as root.** The web container is now `nginx-unprivileged` (nginx 1.28), as its own user, listening on 8080 inside the container (and on 80 still, for older compose files and Caddyfiles). `FDV_PORT` and everything you reach are unchanged.
- **The API no longer holds the database owner's password.** Migrations run in a new one-shot `migrate` service, from the api image, which also checks the master key opens the vault and then exits; the api and the worker start only once it has succeeded. The API runs on the application role alone, which row-level security holds to each household. The worker keeps the owner role, which backups and restores need. As it passes, the migrate service records which master key opened the vault (an HMAC under a key derived for that alone), and the API, which cannot open every household's keys itself, refuses to start on any other key.
- **The master key can be kept in a file**, as a Docker secret, so it is in no container's environment: `docker-compose.secrets.yml` reads it from `./secrets/fdv_master_key`. `FDV_MASTER_KEY` in `.env` keeps working as before. With both set, the vault starts only if they hold the same key. See the README, "Keeping the master key in a file".
- **Every image is pinned by digest.** The Dockerfile's base images (including the Dockerfile syntax image) and every image the compose files run (PostgreSQL, Caddy, Ollama, the development extras) are pinned by `@sha256:` beside their tag, so nothing changes under you when a tag moves upstream. Every GitHub Action is pinned by commit. Dependabot proposes updates to all of them, and to the npm dependencies, weekly, into `develop`.
- **The images are signed.** Each image a release pushes is signed with cosign (keyless, through GitHub's OIDC, logged in Rekor) and carries its build provenance and a software bill of materials; the release's build summary lists each image's digest. The README, "Verifying the images", shows how to check one, and "Pinning a version" how to stay on one.
- **Only argon2 and esbuild may run install scripts** (`pnpm.onlyBuiltDependencies`); no other dependency runs code as it is installed, in CI or in the image build. CI now fails a pull request on a high or critical advisory in a production dependency (`pnpm audit --prod`; a release tag only warns). The images CI's own jobs run in are pinned by digest too.
- **zod 4.6.7**, past a high-severity advisory (memory exhaustion validating oversized collections), and one copy of nodemailer (10.1.0) instead of two.

### Changed

- **Rotating or repairing the master key runs in the migrate service's container**, which has the owner role they need: `docker compose run --rm --no-deps … migrate node apps/api/dist/cli.mjs rotate-master-key` (the README has the full commands). `reset-password` still runs in the api container.
- A wrong master key now stops the **migrate** service, and the api and the worker do not start: `docker compose logs migrate` says what to do.
- `docker compose ps -a` shows `migrate` as `Exited (0)` once it is done: that is how it should look.
- The API's own start migrates only when it is given `DATABASE_ADMIN_URL` (or `FDV_RUN_MIGRATIONS=true`); without it, it refuses to start on a database with migrations still to run. The worker, which never migrates, refuses such a database too: run `docker compose run --rm --no-deps migrate` first.
- `docker-compose.dev.yml` runs VersityGW for its S3 bucket, as CI does, in place of MinIO, which no longer publishes its images.

### Database

- Migration 0121: `master_key_canary`, one row, the installation's: an HMAC saying which master key last opened the vault, written by the owning role (the migrate service, or a worker or API given it) and read by the API. Never the key, nor anything that opens anything.

### Upgrading

Take this release's compose files and `docker compose pull && docker compose up -d`, with your `.env` as it is: nothing new is required in it. **If you start services one by one with `--no-deps`** (an upgrade script, say), run `docker compose run --rm --no-deps migrate` first: nothing else migrates the database now, and the api and the worker refuse to start on one with migrations still to run (saying that command). nginx now listens on `8080` inside its container, and on `80` as before, so an older compose file or Caddyfile still reaches it; a compose override of your own may move to `8080`. To go back to an image from before this one, use that release's compose files too: an older api image has no `migrate` command.

## [0.9.0-dev.73] - 2026-11-19 — security before launch

### Security

- **Pictures are only ever read as what they are.** A file is now stored as a photo, a scan or a PDF only when its own bytes say it is one: what the browser or app said about it no longer counts, and a file the vault does not recognise is refused (Word and Excel files are still taken as sent, and read only as Word and Excel files; a PDF sent as one is taken when its header is within its first 1 KiB, as some scanners and mail programs write them). The worker checks the bytes again before drawing any thumbnail, page or photo, names the kind of file to the drawing tool every time, and the worker image now carries an ImageMagick security policy that turns off the tool's scripting, text, network and PostScript features and limits what one drawing may use. The image is not built, and the worker does not start, unless the policy is in force.
- **Owners must have two-step sign-in.** The README always said so; now it is held to. An owner who signs in with a password and has neither a passkey nor an authenticator app can only set one up, or sign out, and then goes straight on. The first owner sets it up during first-run setup.
- **A password alone never opens the vault for somebody with two-step sign-in.** An owner (or an adult, where asked) whose second step is a passkey is now asked for it after the password — **Use your passkey** — as one with an authenticator app is asked for its code; before, a passkey alone let a password through. A sign-in that has not given the passkey or code, such as one opened before this version, can only confirm it's them with one, or sign out. A code by text never stands in for it.
- **Adding or removing a passkey or an authenticator app, or setting a new password by confirming it's you, takes a passkey or a code** once you have either — never the password alone. Every passkey counts, one made before this version included: it is asked for a PIN or a fingerprint as it is used.
- **Two-step sign-in for adults**, a new setting in Settings → Privacy, an owner's to change. When on, every adult is held to it the same way. It is **on for households made from this version on**, and **off for households that already exist**: their adults may have neither today, and turning it on by upgrading would stop them at their next sign-in with no warning. Owners of an existing household can turn it on once the adults have set it up.
- **Exporting everything takes a passkey or a code**, never the password alone (as connecting an app already did). Somebody with neither is asked to set up two-step sign-in first.
- **First-run setup asks for a setup code.** Until a new vault is set up, whoever reached it first could make themselves its owner. Now setup asks for `FDV_SETUP_TOKEN`, which `scripts/gen-env.mjs` writes to `.env`; with none (a `.env` made earlier), the API makes a code each time it starts, until the vault is set up, and writes it to its log. Two setups at the same moment can no longer both go through. A `FDV_SETUP_TOKEN` too easy to guess is refused at start, however long it is.
- **No starting on the example file's secrets.** The api and the worker now refuse to start with the master key from `.env.example`, a master key that is too easy to guess, or the example's `replace-me` database passwords, and say what to do. (A vault already running on a weak master key can move to a new one with `rotate-master-key`, which still runs — and which now refuses a new key that is a placeholder or too easy to guess.)
- **The app cannot be put inside another site's page.** The signed-in web app is now sent `frame-ancestors 'none'` and `X-Frame-Options: DENY`, with a `Referrer-Policy` of `same-origin` and a `Permissions-Policy` turning off the camera, microphone, location, payments and USB, which it never uses — on plain `:8080` too. The pages people outside the family open had these already.
- **Row-level security is checked at start.** The api and the worker refuse to start if the database role they serve the family with is a superuser, has `BYPASSRLS`, or owns the tables — any of which would quietly switch off every household boundary.
- **Passkeys ask for your PIN, fingerprint or face.** Making a passkey, signing in with one and confirming it's you with one now all require the device to check it is you, not only that it was touched. Passkeys on phones and computers always do. **After upgrading, a passkey-only owner signs in with the passkey; a security key without a PIN needs one set, or the owner reset.** A passkey made earlier on a security key with no PIN set no longer works until a PIN is set on the key; an owner with no other way in is given one by another owner's password reset, or the operator's.

### Changed

- **Settings → Privacy** has **Two-step sign-in for adults** (owners).
- **First-run setup** asks for the setup code first, and has a two-step sign-in step before the questions.
- Phone app before 0.20.0: an owner without two-step must set it up in a browser.

### Database

- Migration 0120: `household.require_two_step_adults`, on for households made from now on and off for those already there, an owner's to change; `credential.user_verified`, a passkey that has asked for a PIN or fingerprint (every one made from now on, and an older one once used with one), kept for the record.

## [0.9.0-dev.72] - 2026-11-19 — connected apps hardened before going live

### Added

- **Short-lived access tokens for connected apps.** An app now sends its API key once, to `POST /api/v1/apps/token` (OAuth 2.0 client credentials: the client ID and secret as HTTP Basic, `grant_type=client_credentials` as a form), and is given an access token that lasts 15 minutes; every other request carries `Authorization: Bearer` with that token, so the secret crosses the network once every few minutes rather than on every request. The vault keeps only a hash of each token, and a token works only as long as its key: revoking or expiring the key, or pausing or removing the app, ends its tokens at once. Each key may be given 10 tokens a minute, and each address 60. The API client (`@fdv/client`) does all of this itself: it asks for a token when first needed, keeps it in memory only, renews it before it ends or when the vault says it has, and never logs it. Against a vault from before tokens it sends the key as before, and checks again every 10 minutes. Requests past an app's rate of 120 a minute are now refused before anything of them is written.
- **Alerts on unusual use.** The owners are emailed, and the activity log says so, the first time an app's key is used from a network it has never been used from before (except its very first), and when an app makes far more requests in a day than usual (more than five times its usual day, and more than 200). Each at most once a day.
- **A nudge towards the allow-list.** While an app's _Addresses it may send from_ is empty, Connect and Change recommend listing them: a stolen key then can't be used from anywhere else.

### Changed

- **A new key lasts 90 days unless you choose otherwise** (it was a year in Settings). _Never expires_ is still there, chosen on purpose, and Settings now warns that such a key works for years if it is ever copied. The API takes a key with no `expires_in_days` as 90 days; `null` still means never.
- **A tidier list of keys.** In _Settings → Connected apps_ the keys that work come first; revoked and expired keys are folded away below them, under _Revoked and expired keys (N)_. Each key that works has its own _What to paste into …_ (the vault's address and that key's client ID, never the secret) with a Copy button; before, only the newest key's was shown.

### Deprecated

- **A connected app's key sent as Basic on every request.** It still works on every app route for now, and each such answer carries a `Deprecation` header; it will be removed in a later 0.9.0 development build. Ask for an access token at `POST /api/v1/apps/token` and send it as Bearer instead (the README shows how, with curl).

### Database

- Migration 0119: an app's access tokens (only their hash, bound to their key, an hour long at most), the networks each key was used from, and each app's requests a day — all three the vault's alone, never shown to anybody signed in. The worker's hourly sweep removes tokens once they end and those of revoked keys, the networks of keys that no longer work or not seen in 90 days (a key keeps 500 at most), and days older than 35. A restore removes every token.

## [0.9.0-dev.71] - 2026-11-19 — text messages through Twilio as well as SMS Gate

### Added

- **Twilio for text messages.** In **Settings → Text messages** an owner now chooses who sends the household's texts: **SMS Gate for Android**, as before, or **Twilio**, a paid service. For Twilio, paste the **Account SID** and **Auth Token** from the Twilio Console, and give either the **From number** or a **Messaging Service SID**. The Auth Token is kept encrypted as SMS Gate's password is, never shown again, and never in an export or a log. Twilio charges your own Twilio account for each text; the month's limit still applies, and links still take half of it at most. Everything the vault texts — codes, alerts, reminders, links — goes through whichever you chose.
- How each text is doing is asked of Twilio, as it is of SMS Gate: no webhooks, nothing that has to reach the vault from the internet. Twilio's reasons a text failed (an unreachable phone, a STOP reply, a number that can't take texts, a sender not registered for the US) are said in plain words by their error code; Twilio's own words, which can hold the number, are never kept. A busy Twilio (429) is tried again, twice, after a short wait. A text is never sent twice: if Twilio answers a send with a server error, or the connection breaks or no answer comes, it may have taken the text, so the vault counts it as sent with its delivery unknown and doesn't send it again by itself. Send a test always answers within its 20 seconds, however slowly Twilio answers.

### Changed

- **Switching provider waits for a test.** Choosing another provider, or a new account, number, Messaging Service, password or token, turns texts off until **Send a test** goes through it. One provider at a time: switching forgets the other's settings, and its password or Auth Token.
- **Turn off text messages** says which provider's secret it forgets.
- `rotate-master-key` and a restore of an older backup move Twilio's Auth Token onto the current key with the other secrets ("text messages (Twilio) Auth Token").

### Database

- Migration 0118: `sms_settings` says which provider sends (`provider`: `sms_gate` or `twilio`); one provider's settings at a time, enforced by the database (SMS Gate's mode, address, username and password are empty for Twilio, and Twilio's columns for SMS Gate); Twilio's Account SID, From number or Messaging Service SID (exactly one), and its Auth Token, sealed with the household and the Account SID bound in. A new provider, sender or token waits for a test of its own, as a new address or password did; `sms_ready()` asks for the chosen provider's secret.

## [0.9.0-dev.70] - 2026-11-19 — the cabinet holds every document

### Fixed

- **A cabinet drawn by Arrange by holds papers added after it was drawn.** A cabinet arranged by topic, then year, then person (or either other way) only had folders for the topics, years and people there were when it was drawn, so a paper of a new topic — a first bank statement or payslip, say — had no folder, and the Cabinet held fewer documents than the Table. Now, each time you open your cabinet, a paper no folder holds gets the folder the arrangement would have given it, in its place: a Financial cabinet before Tax, a new year's drawer, a new person's folder. Everything you renamed, hid or merged stays as it is, and a paper of a topic you merged into another drawer goes into that drawer; folders are added up to what a cabinet can hold, and any past that stay in no folder; a cabinet you arranged by hand is never changed. A name with " › " in it is drawn with " - " instead. Sensitive and Adults-only papers were never the cause.

### Added

- **The Cabinet says how many documents it holds**, in the same words as the Table ("15 documents"): each document once, however many folders hold it, so the two always agree for the same person.
- **"2 aren't in any folder"**, when some papers are in none of your shown folders — no topic or kind yet, only in a hidden folder, or not asked for by a cabinet you arranged by hand — with a link that lists them, newest first.
- **"3 are in more than one folder"**, when a paper is pinned into another folder, or more than one of your folders asks for it, so the folders' numbers adding up to more than the total make sense.

## [0.9.0-dev.69] - 2026-11-19 — Sharing and Ask for documents alike

### Added

- **The vault sends the link.** When you share a document or a collection, or ask somebody for documents, **Who it is for** now asks for their email address and/or their mobile number, and the vault sends them the link as soon as it is made — by email, as before, or by text through your household's own text messages (Settings → Text messages), counted towards the month's texts — links and requests take half of them at most, so sign-in and other codes always have room. Only mobile numbers in your household's country are texted. The message says who it is from and when it stops working; never what it is to, what you ask for, or its PIN or password, which you tell them another way. Copying the link and sending it yourself is still there, after. If text messages aren't set up, the mobile field says so and offers email or copy. Each text is written to the activity log with the number mostly hidden (•••• •••123), never the link; at most 3 texts a link or request, and 20 a person (links and requests together), in a day.
- **Text the link** beside **Email the link**, wherever the link is shown, and **Send** (your device's own share sheet) beside **Copy the link**.
- **A PIN for requests.** Ask for documents offers a four-digit PIN as well as a password, as sharing does: made up by the vault, shown once (and again with Show the link), never both. Ten wrong tries stop the request, however many arrive at once. The page the person sending documents opens asks for the PIN.

### Changed

- **Show the link, the same everywhere.** A link listed on a document's own page now has **Show the link** too, as in Sharing and for requests: the link, Copy, Send, its PIN or password, and Email or Text the link, after confirming it's you.
- **One way to change a link or a request.** **Change** on a link now opens a full page in cards, as changing a request does — a pop-up couldn't hold a long form well — from Sharing, a document's page and the emergency page alike. Both pages have the same layout and buttons (Save the changes first, Cancel last), and say the same when it was changed somewhere else meanwhile (with **Load it again**) or has ended.

### Database

- Migration 0117: a request's secret may be a PIN, and a sender's session may say it was opened with one; a link's and a request's sends say whether they went by email or by text, or were a text not sent (`way`), each counted apart; two new kinds of text message (`share_link`, `request_link`).

## [0.9.0-dev.68] - 2026-11-19 — connected apps: privacy follow-ups

### Changed

- **A connected app's link opens on a deliberate step.** The link an app sends its user's browser to is now a small page, "Open the document", that opens nothing by being fetched or shown: one click on its **Open** button opens the link, and nothing on it does so by itself. A chat's or a browser's preview of the link, or an email scanner that opens it in a browser of its own, no longer uses it up, so the user is no longer told "used or ended" for a link they never opened. Everything else is as before: once, within 2 minutes, for 10 minutes in that browser at that address. The page is sent with strict headers (never stored, indexed or framed, no script at all, a referrer only to the vault itself), and an open sent from another site's page is refused. An app that sends its user's browser to the link needs no change; one that fetched the link itself must send the browser there instead (docs/api-changelog.md).
- **A watermark on a document opened from an app.** The pages a connected app's view link shows now carry a light, repeated watermark — "Opened through Acme Money · 19 November 2026", in the family's date format — over each page. It is drawn over the pages, not into them, lets every click through, and hides nothing.
- **An app's move to the Trash is told.** When a connected app set to move what it deletes to the Trash does so, the document's person and every owner are emailed ("Acme Money moved a document to the Trash") — each only if they may see the document (a teen is never told of an Adults only paper). The email names the app; it names the document only where the household's and the person's own neutral wording allow, never a sensitive document and never to a viewer. At most five such emails an app a day: then one more tells the owners it moved more, and the activity log lists every one. Before, only the activity log said so.
- **Every owner sees what an app sent.** In **Settings → Connected apps**, every owner now sees how many of the files an app sent wait for a look and were filed — the app's totals, whoever's Inbox they went to — not only the person it acts as. Counts alone: nothing of what was sent.

### Kept as they are

Looked at again in this round, and decided to stay:

- **Whether an app's `person` name matched** can still be worked out from whether its file was filed or is waiting (a name that matches one person goes to their Inbox).
- **Household papers may file automatically** from an app, under the same rules as any other.
- **A rule the vault learned** from the family's filing counts as the reading agreeing, for filing automatically.
- **An app's reads** stay one "looked up documents" line an hour in the activity log.
- **A document removed for good** keeps its id in an app's changes feed for 90 days.

## [0.9.0-dev.67] - 2026-11-19 — a document's activity on its page, and every pop-up in one style

### Changed

- **A document's Activity opens on its page.** The **Activity** button in a document's row of actions now opens the document's own activity under the row, as History, Tags, Collections and Share a link open theirs: the same panel, one open at a time, folded again by its button or Escape (the focus back on the button), and `#activity` in the address opens it. It shows the lines the Activity page shows for the document, in the same words — a sensitive document is never named — newest first, with **Show older**, and **See all activity** goes to the Activity page filtered to it. It is read only once it is first opened. As before, only for whoever may read the activity log, never a caregiver, and only on a vault that offers one document's activity.
- **Every pop-up in one style.** **Add managers** (a collection's ⋯), **Print a wallet card** and **Share with a clinician** (the emergency page), and **Show the link** and **Change** in Sharing (for links and for requests' links, and Change on the emergency page too) are now the app's one dialog, as "are you sure?" is: padding, an edge, rounded corners and a shadow, the title as its name, and one row of buttons ending with the one that closes it. The link dialogs and the wallet card are wider, no longer a long narrow panel; a tall dialog scrolls inside, and on a phone it fills the width. Every other pop-up over the page is rounded and lifted the same way. Nothing they do has changed.

### Fixed

- **Who can see emergency information** no longer gets stuck: someone named once who can no longer be chosen (now a viewer or an owner) is taken off when the form opens, and the form says so; before, every save was refused.

## [0.9.0-dev.66] - 2026-11-18 — connected apps over plain http, for development

### Added

- **`FDV_APPS_LOCAL_HTTP`** (off unless set to `on`; development only): connected apps may call a vault whose `FDV_BASE_URL` is `http://localhost` over plain http, even though the API sits behind the web container and never sees them as this machine. Ignored for any other base URL.

## [0.9.0-dev.65] - 2026-11-18 — a connected app acts as itself

### Changed

- **A connected app acts as itself by default.** Connecting an app in **Settings → Connected apps** no longer means choosing a person for it: under _It acts as_, **Itself (Acme Money)** comes first and is the default. Such an app has no sign-in and no hidden account, so it never appears among the family's people, counts or pickers, and it is on at once. The activity log names the app alone — "Acme Money sent a file to Sara's Inbox", "Acme Money opened …", "Acme Money downloaded …", "Filed automatically from Acme Money: …" — never a person as the one who did it. A file it sent names the app as who added it in a document's history. It reads only by what an owner granted it and what it sent itself, never more than an app acting as an adult would, and never anything Only me.
- **Reviewed by.** What an app acting as itself sends about a person still goes to that person's Inbox. Anything else — a paper about nobody in particular, or of a kind that belongs to the household — goes to the Inbox of the person who **reviews** the app: an owner or an adult who signs in, at first the owner who connected it. An owner can choose somebody else in Connect or Change; they are told by email ("You'll review what Acme Money sends") and need not turn anything on.
- **When the reviewer can't take it.** If the reviewer is locked, paused, no longer an adult, or has left, such a send is refused for a moment (the app tries again later) and the owners are told once — an email and a line in the activity log — to choose somebody else. The app is not removed and keeps working for everything else. A reviewer whose sign-in is taken away, or whose role drops below adult, is let go of as reviewer at once.
- **What an owner set up ends with them, as before.** An app acting as itself acts as nobody, so it no longer ends with a person's sign-in; instead, when the owner who connected it leaves the household, stops being an owner, is signed out everywhere or has their password stopped, the apps acting as themselves they connected are removed, and every API key they generated for another owner's such app is revoked — at once, each said in the activity log, and the other owners are emailed once. Apps and keys other owners set up are untouched.
- **The owners hear early when a reviewer can't review.** The hourly sweep notices a reviewer who has been locked, paused, is no longer an adult or has no sign-in, and tells the owners once, before the app's next send is refused.
- **Acting as a person is still there.** An owner may choose that an app acts as themselves or as another owner or adult, as before — another adult turns it on themselves. Apps connected before this version keep acting as their person. Changing whom an app acts as is now possible in Change: to another adult, it waits for them again, and they see what it sent only once they turn it on. A file is named as the app's own by how it was sent, not by what the app acts as when it is filed.

### Database

- Migration 0116: whom a connected app acts as (`acts_as`) and who reviews it; what an app acting as itself sent is the vault's to keep on its behalf; a file's uploader may be the app (`document_version.uploaded_by_app`, the person then empty); an app is revoked by a role change only when it acts as that person, and what an owner connected to act as itself (and the keys they generated for one) ends with them; a reviewer must be an owner or adult of the family with a sign-in; who added a version never changes. A restore checks the new rules too.

## [0.9.0-dev.64] - 2026-11-18 — connected apps: kinds by category, addresses by name

### Changed

- **The kinds a connected app may send are grouped by category** in **Settings → Connected apps** (Connect and Change). Each category has a box of its own with its kinds beneath it: ticking the category ticks all its kinds, unticking it unticks them, and with only some ticked it shows as partly ticked (and says "mixed" to a screen reader). Identity, legal and medical kinds are no longer offered at all, since the vault never lets an app send them; a kind kept as an Essential shows, not to be ticked, saying why; and a category with nothing an app may send is not shown. Change names any kind an app still has that is no longer offered ("Will no longer send: …"), and changing its kinds drops them. The app's kinds are saved as before.

### Added

- **An app's allowed addresses may include host names**, alongside addresses and networks: up to five names (`feeds.example.com`) among the ten entries. A request is let in when its address is one the name points to at that moment (its A and AAAA records; an IPv6 address must match exactly). The vault looks each name up with a two-second limit and keeps the answer for its TTL, five minutes at most; a failed lookup is remembered for 30 seconds. A name that cannot be looked up lets nothing in, unless an answer from the last hour is kept. A name's loopback or unspecified addresses (127.0.0.0/8, 0.0.0.0, ::1, ::) never let anything in, and one name's slow lookup never holds up a request another name already matches. The caller's address is never looked up by name. Settings says so beside the field: apps on large cloud platforms may call from addresses their name doesn't list, so give their published address ranges instead. (Migration 0115.)

## [0.9.0-dev.63] - 2026-11-17 — connected apps use API keys

### Changed

- **Breaking for connected apps: an app now proves who it is with an API key the vault generates, not by signing its requests.** In **Settings → Connected apps**, an owner generates a key for an app — with a passkey or a code — giving it a name if they like, **its own permissions** (some of what the app may do: send, read, download, show its user, delete) and **how long it lasts**: 30, 90 or 365 days, any number of days up to 3650, or never. The vault shows the **client ID** and the **secret** once, with Copy buttons and a connection string to paste into the app (with the secret in it, if the owner ticks so), and keeps only a hash of the secret. The app sends both on every request (HTTP Basic). A request is allowed only what both the key and the app may do.
- **The cutover is immediate.** An app connected with a public key before this version stops working at the upgrade until an owner generates it an API key and gives it to the app: the upgrade removes every public key, and there is no time when both work. Nothing else about an app changes — what it may do, send and read, its limits, what it sent, its links.
- **Only an owner generates or revokes a key**, each time with a passkey or a code; an app can no longer add, renew or retire a key of its own. An app has two live keys at most, so it can move to a new one without a gap; revoking a key stops it at its very next request; removing an app revokes all its keys. Generating a key for an app that acts as somebody else waits for them to turn it on again, as before.
- Settings lists each app's keys: name, client ID, what it may do, when it was made, when it expires (or "Never"), when it was last used, and whether it was revoked or has expired. The public-key field and fingerprints are gone from Connect.
- The connection string starts `fdvapp2.` now; an old `fdvapp1.` one is refused by the client library with a note to generate an API key.
- The API client (`@fdv/client`) makes a connected app's requests with its key — `createAppClient({ url, clientId, secret })`, which refuses an address that is not https (or plain http to this machine), so the secret never travels in the clear — and no longer signs; its fake vault generates, revokes and expires keys as the vault does.
- **A connected app keeps reading what its send made**, for as long as the document is in the vault, out of the Trash and not Only me, even after the family or another app adds a newer version: its changes feed says the document changed, no longer that it is unavailable. It still deletes only a document whose current file is one it sent, so it never trashes a newer file of the family's. Its exact file stays its own by its `external_id` (`GET /api/v1/apps/intake/{external_id}/content`).
- **Revoking a key ends what it opened**: a view or download link it made, and a page opened from one, end at their next request.
- **Replacing a key asks nothing of the person an app acts as**: a new key that may do no more than a live one does not send the app back to them; a key that may do more still does.
- **A restore revokes every API key** (one revoked since the backup would otherwise work again); an owner generates each app a new one, and the restore's summary says so.
- A login of your own in front of the vault (Caddy's `basicauth`, nginx's `auth_basic`) goes through untouched: only a Basic header whose user is a client ID (`fdvc_…`) is taken for an app's key.
- Only guessing locks an address out for the minute — a client ID the vault does not know, or a wrong secret — and an IPv6 address is counted with the rest of its /64; a right secret for a revoked or expired key never counts.

### Added

- **The owners are told before a key expires**: an email and a line in the activity log 14 days before (for a key made to last longer than that), and again once it has expired. An app can ask which key it is using and when it expires, to warn its own users in time.
- A key that does not work is refused alike whether the client ID is unknown or the secret wrong; an address that keeps sending keys that do not work waits a minute.

### Removed

- Request signing for connected apps (HTTP Message Signatures, Ed25519), its one-time values and its body digests, and the routes an app used to add and retire its own keys. (Migration 0114.)

### Security

- Neither the vault's log nor nginx's access log keeps a connected app's `Authorization` header or its secret; nginx no longer logs a user name for a request.

## [0.9.0-dev.62] - 2026-11-17 — the fake vault keeps a file's bytes

### Fixed

- **The client's fake vault no longer alters binary files.** It read an upload's body as text, so a PNG, a JPEG or most PDFs sent to it — by a connected app, a capture, a new version, a batch or a computer — were stored altered, their hash no longer the one of the file sent. It now splits the body on its boundary in bytes and keeps each file exactly, from bytes, a stream, a Blob or a platform FormData, and every download gives those bytes back. The fake also answers the family's ordinary download of a version (`GET /versions/{id}/content`), which it did not before. The real vault was never affected. A contract scenario sends a file of every byte value to the fake and the real vault alike and downloads it back every way there is.

## [0.9.0-dev.61] - 2026-11-17 — the API client, from an app's first use

### Changed

- **The API client no longer pulls vitest into an app's installs.** The tarball's `package.json` declares no peer dependencies: its optional vitest peer made pnpm link an app's own vitest, and with it vite and esbuild, into production installs. The contract scenarios (`@fdv/client/testing/contract`) still use vitest: an app that runs them keeps `vitest` (`>=5 <7`) in its own devDependencies, as the client's README says.
- **A request that gets no answer says why, for a log.** The client's `NetworkError` (`offline` or `timeout`, as before) now carries what the platform's `fetch` threw as its standard `cause`, and a short `detail` such as `ECONNREFUSED`. A connected app's downloads give the same error, where before they let `fetch`'s own through.

### Added

- **The fake vault rotates an app's keys as the vault does.** An app adding its next key, an owner confirming it or adding one in Settings, and retiring keys were answered `404` by the fake; now they follow the vault's rules — the app's own key signs nothing until confirmed, two keys at most, the old key retiring by itself seven days after the new one first signs — and a contract scenario holds the fake and the real vault to the same.

## [0.9.0-dev.60] - 2026-11-17 — connected apps: their own sends again, and the right Inbox

### Added

- **A connected app can download again the exact file it sent**, by its own external id (`GET /api/v1/apps/intake/{external_id}/content`, with _Download documents it is allowed_ ticked), while that file is still in the vault — even once it was filed into a family paper as a new version, or the family added a newer file, and whether or not the app may read the document. Not while the document is in the Trash or Only me, once it is removed for good or made an identity, legal or medical paper, nor once the app let go of it. What it sent says whether it can (`content_available`). It counts against the app's download bytes for the day, and the activity log says "Ahmed via Acme Money downloaded …", as for its other downloads. The database keeps the same rule.
- **Each paper an app sends can go to the Inbox of the person it is about.** In **Settings → Connected apps**, Connect and Change: _Send each paper to the Inbox of the person it's about_. When the app names somebody (by id, or a name that matches one person of the family) who is an owner or an adult of the household with a sign-in, not locked or paused, the file goes to their Inbox, in a batch of their own, for them to review and file as themselves — and filing automatically, when on, files it as them by the same rule. Anything else goes to the Inbox of the person the app acts as, as before: nobody named, the household, a teen, somebody without a sign-in, a guest, a name two people share or nobody has, and any kind that usually belongs to the household. On for an app connected from now on; an app connected before keeps its person's Inbox until an owner switches it on, which, for an app acting as somebody else, waits for them to turn it on again. The app is never told whose Inbox, and its daily limits count everything it sends. The activity log names the Inbox: "Ahmed via Acme Money sent a file to Sara's Inbox". (Migration 0113.)

### Changed

- An app's batch is one a person a day: what it sends to two people never shares a batch.
- Settings' "What it sent you" counts what is in the app's person's own Inbox.

## [0.9.0-dev.59] - 2026-11-17 — the API client on each release

### Added

- **The API client, installable by a release's URL.** Every release now has a GitHub release (a pre-release for a `-dev` or `-rc` version), with the vault's API client for apps attached as `fdv-client-<version>.tgz`: `@fdv/client` (MIT), which signs a connected app's requests and comes with a fake vault to test against. An app installs it by that URL, pinned to the version — `https://github.com/mansoor/family-documents-vault/releases/download/v0.9.0-dev.59/fdv-client-0.9.0-dev.59.tgz` — with npm or pnpm and no token, and needs no signer of its own. It is ESM only, with TypeScript declarations, for Node 22 or later, browsers and React Native, and carries what it uses of `@fdv/shared` inside it. The fake vault is `@fdv/client/testing`; the contract scenarios, which need vitest, are `@fdv/client/testing/contract`. See "The client library, for writing a connected app" in the README.
- `pnpm client:pack` builds that tarball from a checkout, and `pnpm client:smoke` installs it by URL with npm and pnpm into an empty folder and uses it; CI runs both on every pull request, and on a tag uploads the tarball to the tag's release. A tarball once on a release is never replaced: a re-run whose tarball differs fails.

## [0.9.0-dev.58] - 2026-11-17 — connected apps file automatically

### Added

- **A connected app's files can file themselves when everything is sure and complete.** In **Settings → Connected apps**, an owner may switch on _File when everything is sure and complete_ for an app, in Connect and in Change, or for its backfill allowance's window alone (_…, until then_). Once the vault has read a file such an app sent, it files it with nobody looking — as the person the app acts as, as Accept all Ready would — only when the vault read the kind and whose it is from the pages itself and is sure of both, nothing the app said disagrees, the kind is one the app may send and never identity, legal or medical nor one kept as an Essential, nothing the kind requires is missing, and it is not a near match, a renewal or a copy of something here. A suggestion from the app alone is never enough; anything else waits in the Inbox as before. A teen's or a grown-up child's own sensitive paper starts as Only me, as when they add it themselves. The app sees `filed` without anybody looking. Nothing on screen offers to undo an automatic filing: the person changes the document, or moves it to the Trash, as any other. Switching it on, for an app acting as somebody else, waits for them to turn the app on again, as any widening does.
- **In the activity log**: "Filed automatically from Acme Money: …", naming nobody, and never a sensitive paper's title. The card in Settings says whether it files by itself. (Migration 0112.)

### Changed

- **Accept all Ready** now starts a teen's or a grown-up child's own sensitive paper as Only me, as adding it one at a time does; it used to file the card's visibility as it stood.
- A kind kept as an Essential is Check, "Not a kind Acme Money sends", in an app's batch, even one marked so after the app was allowed to send it.
- The API now consumes one job queue, `apps.file_ready`, which the worker sends once it has read such a file; every API instance takes jobs from it, and each file is filed once. The worker still makes the queue.

## [0.9.0-dev.57] - 2026-11-17 — connected apps: links and deletes

### Added

- **A connected app can show its user a document.** In **Settings → Connected apps**, an owner may tick _Show its user documents it may read_ (it needs reading too). The app asks for a link when its user clicks, and sends their browser straight to it: the link works once, within 2 minutes, and gives that browser 10 minutes with the document, at the address it was opened from. The browser sees the pages the vault drew, with "Opened through Acme Money" across the top, on a page of their own — never the vault's screens, never the file. A download link, which saves the file instead, needs _Download documents it is allowed_ too, and its bytes count against the app's own downloads for the day. The vault asks again at every page whether the app may still read the document. 60 links an hour unless an owner changes it (up to 600). Only hashes of a link and of a browser's session are kept, and the logs cut the link out.
- **A connected app can delete what it sent**, if an owner ticks _Delete the documents it sent_, and as they choose for that app: it lets go of the document, which stays in the vault (the default), or it moves it to the Trash, as the person it acts as would, restorable for 30 days. Only a document a file it sent became (never a family paper its file was filed into), while the family has added no newer file — never one it reads through a grant, anything Only me, or anything else it may not read. Either way it lets go: taken out of the Trash, the document is the family's.
- **In the activity log**, on the document's own **Activity** too: "Ahmed via Acme Money opened …", "… let go of …; it is still in the vault" and "… moved … to the Trash". Settings shows how many links each app made this hour and how many were opened this week. (Migration 0111.)

### Changed

- With `FDV_PUBLIC_APPS=on`, the public-only site also serves the links an app makes (`/api/v1/app-links/*`) and the page they open (`/a`).
- A restore ends every link an app made, and every page opened from one.

## [0.9.0-dev.56] - 2026-11-16 — connected apps read

### Added

- **A connected app can read, if you allow it.** In **Settings → Connected apps**, an owner now ticks what each app may do: send, read the details of documents it is allowed, and download them. **What it may read** sets, beyond what the app sent itself, the kinds of papers (bank statements, say) or whole categories (Bills & utilities) it may read, each for so many months back, from 1 to 36, counted on the paper's date. Only categories an app may ever be given are offered: never identity, legal, medical, education or pet papers. Giving it a kind that is Sensitive by default — statements, payslips, tax forms, loans — asks first, kind by kind: "Bank statement is sensitive. Acme Money will be able to read it. Allow anyway?" A kind that becomes Sensitive later, or joins a granted category, is asked about again before the app reads it; a kind kept as an Essential is never read through a grant. Saving asks for a passkey or a code, and an app acting as somebody else waits for them to turn it on again, as before.
- **What it reads is the vault's as it is now**: the kind, title, dates, amount, who issued it, the last 4 digits, the period, the tax year and the status — never whose it is, notes, tags, numbers or where the paper is kept. It reads as its own only a paper its file became — never a family paper its file was filed into as a new version — and only while the paper's newest file is one it sent. It can download the current file, up to 1 GB a day unless an owner changes it (a larger file is taken in parts), and follow a feed of what changed, which says only that a paper is no longer available, never why.
- **Never**: anything the person it acts as can't see, anything Only me (even what it sent), anything Essential or in the Trash, any paper somebody marked Sensitive. The database keeps this rule too, not only the vault's code: a request from an app is given those documents and their current files, and nothing at all of any other table. (Migration 0110.)
- **In the activity log**, as the person via the app: "Ahmed via Acme Money downloaded …" and "… read the details of …", on the document's own **Activity** too, and "… looked up documents" once an hour. Many files an app sent close together are now one line: "Ahmed via Acme Money sent 12 files to their Inbox".

### Changed

- **What an app sent and was filed** is said to be _unavailable_ to it once it can no longer read it (made Only me, say), never why.

## [0.9.0-dev.55] - 2026-11-16 — connected apps

### Added

- **Connected apps.** Another app, such as a money tracker, can send documents into the vault for one person of the family. An owner connects it in **Settings → Connected apps**, confirming it's them with a passkey or an authenticator code: they name the app, choose whom it acts as (an owner or an adult who signs in), paste the app's public key and check its fingerprint, and choose the kinds it may send, who sees what it sends, how much it may send a day and, if they like, the addresses it may come from. The vault then shows a connection string to paste into the app; it holds no secret. When the app acts as somebody else, it waits until they turn it on themselves, and they are emailed.
- **What it sends goes into that person's Inbox**, in a batch a day ("From Acme Money, 16 November 2026"), read and proposed for like any upload, and waits for them to file or remove it. Nobody else sees it until then, not even an owner. What the app says about a file (its kind, whose it is, its dates, an amount, a title) is a suggestion: where the pages say otherwise, the card shows both and waits. A kind the app may not send is refused; one the pages read as a kind it may not send, or as an identity, legal or medical paper, waits for a look. The app can ask what became of each file, and take back one still waiting; the same file sent twice is kept once.
- **Every request is signed** with the app's own key, over what it asks and a digest of what it sends, with the time and a one-time value: a changed or repeated request is refused, and plain http too, but on this machine. Each app may send 100 files and 500 MB a day unless an owner changes it (up to `FDV_APP_DAILY_FILES` and `FDV_APP_DAILY_BYTES`), with a **backfill allowance** for older papers, and 120 requests a minute.
- **Settings → Connected apps** lists each app: whom it acts as, what it may do, its keys and their fingerprints, when it was last used, today's files and refused requests, and what to paste into it. Owners pause it, change it, add or retire a key and remove it; the person it acts as turns it on and removes it. Everything an app does is in the activity log ("Ahmed via Acme Money sent a file to their Inbox"); refused requests are one line a day.
- **`FDV_PUBLIC_APPS=on`** serves the app routes on the public-only site too, for an app on the internet; off, nothing changes there. See "Connected apps" in the README. (Migration 0109.)
- **Keys an app adds wait to be confirmed.** An app may add a second key of its own to change keys, but it signs nothing until an owner, or the person the app acts as, confirms it in Settings; an app may retire only a key it added itself, and everybody concerned is emailed when a key is added or retired. When an owner lets an app acting as somebody else do more, or gives it a key, it waits for that person to turn it on again.

### Changed

- An app is removed by itself when its person's sign-in is taken away or they can no longer act for it, and when they are signed out everywhere or an owner stops their password. A restore pauses every app until an owner turns each back on, and refuses any signature made before it.
- **The public-only site answers 404 to an address that hides a slash or a dot in its encoding** (`%2f`, `%5c`, `%2e`, or a segment starting with a dot), before anything else, and so does nginx: such an address could be read one way by the site and another by what it passes the request to. This covers the share link and request pages too.

### Fixed

- **nginx's access log cut a ZIP's download ticket.** The API's own log already left it out; nginx's kept `/api/v1/downloads/<ticket>` whole. It is cut now, and so is a connected app's id for what it sent.

## [0.9.0-dev.54] - 2026-11-16 — a document's activity

### Added

- **Activity on a document's page.** Next to **History**, **Share a link** and the rest, **Activity** opens the activity log with only the lines about that document: who added, changed, looked at or downloaded it, and its links outside the family — its own links, and links to a collection it was in — including what was opened or downloaded through them, and links that have since been removed. A chip says which document it is (_About ‘Richa’s visa’_; a sensitive one is called _a sensitive document_, as the log calls it), and its **×** shows the whole log again. When nothing is about it yet, the page says so. Owners, adults and teens see it, as they see the log; a viewer doesn't.
- The lines are exactly the ones the whole log shows you about that document, no more: a link's lines are still only for whoever is told of the link, and a document you can't see has no Activity. A document in the Trash keeps its Activity. A collection's link counts only while it gave the document: from when it was made with it ticked, or when it followed it in, until it was left out of the link (as it was made sensitive) or taken out of the collection. When making a document Only me or Adults only ends a collection's link for it, the log says only how many links ended, not which, so that link's own lines (opened, emailed, taken back) aren't shown for the document; what was downloaded or looked at of the document through it still is. (Migration 0107 adds indexes so a collection's links are found without reading the whole log.)

### Changed

- **Where a link or a request was emailed is shown to everyone who can see it.** In **Sharing**, a link or a request the vault emailed says so on its row — _Emailed to j•••@e•••.com by Aisha_ — for everybody who can see that link or request, not only the person who sent it, so the family can tell whether a paper was already asked for or sent, and to which inbox. The address is still only ever shown masked. **Show the link** says _It was last emailed to …_ when somebody else sent it. Each person's limit of emails a day is still counted for them alone. (Migration 0108.)

### Fixed

- **Emailing a collection's link is in the activity log.** When the vault emailed a link to a collection, the line saying so was kept from everybody, the person who sent it included. It is now shown to whoever is told of the link, as its other lines are.

## [0.9.0-dev.53] - 2026-11-16 — requests as a table, and ended links tidied away

### Added

- **Requests to send documents are a table, as links are.** On a wide screen, **Asking for documents** in **Sharing** is a table: what was asked for, who it is for, where it stands, what came in, and who asked (when you see others' requests), with **Show the link**, **Change**, **Turn back on** and **Take it back** on each row. On a phone it's the list it was. Requests are split into **Working now** and **No longer working**, as links are.
- **Ended links and requests are removed after a while.** Each night the vault removes a link outside the family, or a request for documents, that was taken back, closed, or reached its end longer ago than your household keeps them: **90 days** unless an owner chooses 30 days, 1 year or never, in **Settings → Privacy → Links and requests that no longer work**. One that is only paused or used up waits until its end has passed too, and a request waits while a file it brought is still in the Inbox. Choosing a shorter time asks first, and says what will go the next night. (Migration 0106.)
- **Show N more.** What no longer works shows the first 20 and a button for the rest, where before only 20 were ever shown. Sharing says how long they are kept.

### Changed

- **A request that ended with nothing filed from it is kept** like any other, for your household's time, instead of being removed the next night.
- **No longer needed, on a document's page, opens on asking.** The box that says since when, why, what replaced it, **Needed again** and **Change why** is now closed at first: the **ⓘ** beside "No longer needed" under the title opens it, and closes it again.

### Upgrade notes

- **Nothing goes the first night.** For anything that ended before you upgrade — or before you restore a backup made before this version — the 90 days (or whatever an owner chooses) count from the upgrade or the restore, not from when it ended. So the first removals come 90 days after upgrading at the earliest.

### Security

- **The activity log keeps everything.** Every line about a removed link or request stays, shown to exactly the people who saw it before; documents sent through a request stay where they were filed, and their history still says they came through a request link. A link's **Who opened it** list goes with the link; each opening stays in the activity log. With a request go the list of what it asked for and the record of each refused file (the file was deleted when it was refused); a record that the vault emailed a link or request stays, without saying which. Only an owner can change how long they are kept, and the change is in the activity log.

## [0.9.0-dev.52] - 2026-11-16 — bring your folder tree

### Added

- **The folder a paper came from is kept.** A document you file from **Add many** with a folder, from a subfolder of the scanner folder, or from a computer's watched folder now keeps the folders it was in — _Taxes/2025_, never the file's own name. Its page says **Came from the folder**, as a way to the other papers from that folder, and search finds it by the folder's names. Before, the folder was kept only while its batch lasted. Papers filed before this update have none. (Migration 0105.)
- **Keep this folder tree as my cabinet.** Your cabinet has **Keep my folder tree** (or **Use my folder tree** when it's empty), and a batch whose papers came from folders offers it once you've accepted them. It shows your folders first: each one becomes a folder in a cabinet called **My folders**, with a drawer for each top folder, and holds the papers from that folder — now, and as more are added from it. Nothing in your cabinet now changes, a folder you already have is left as it is, and when you have a cabinet already it asks before adding them. Rename, move or hide them afterwards with **Arrange my cabinet**. Only the folders of papers you filed yourself are offered.
- **Papers from one folder, in the table.** The table can show only the papers from one folder (_From the folder ‘Taxes/2025’_), as a cabinet folder does.
- **Forget it.** Whoever may change a document can take the folder off it with **Forget it…**, after confirming. It can't be typed or changed by hand.
- The full export's `index.csv` has a `source_folder` column, and `index.html` says _From the folder ‘Taxes/2025’_ under the document's title.

### Fixed

- **A checklist knows a 1095 and a 1098-T.** A line asking for a _1095-C_ (health coverage) or a _1098-T_ (tuition) finds the tax form whose title names it. A line naming a form without its letters finds each of that number: _1099s for 2025_ finds your _1099-INT_ and _1099-DIV_, where before it found neither. A line with the letters still finds only that one.

### Security

- **The folder a paper came from is the household's, like where it's kept:** owners, adults and teens see it and can search for it; a viewer, a guest, a link and anyone signed out never do, and searching for a folder's name finds nothing for them. The database keeps it as it came, or forgotten — never changed. Forgetting it shows in the activity log as an edit of the document, whose details name the field — never the folder.

## [0.9.0-dev.51] - 2026-11-16 — sharing health papers with doctors, portal formats, and backups

### Added

- **Keep the files your patient portal gives you, as they are.** Besides PDFs and photos, you can now add a C-CDA document (`.xml`), a FHIR export (`.json`), a DICOM image (`.dcm`), or a ZIP of a DICOM folder or a whole portal export — from **Add**, as a new version, or in **Add many**. The vault keeps each sealed like any file and never opens it: no reading, no pages, no thumbnail, and a ZIP is never unzipped. Its page says **No preview** and why; **Download** gives you the file to open in the program it's for. Keep the portal's PDF too: it's the readable copy.
- **Who opened a link, when.** Beside a link in **Sharing** and on a document's Share card, **Who opened it** lists each time it was opened and the browser it was opened in — never an address. Whoever made the link sees it, and so do the owners.
- **Your sensitive papers, shared by someone else.** If a sensitive document is yours — a test result, say — and someone in the family shared it outside, on its own or in a collection, its page shows **Shared outside the family**: every link to it, who made it, and who opened each, when.
- A DICOM image with no ending, like a hospital CD's `IM00001`, is recognised from its contents when you choose it on its own, and a `.json` or `.xml` your computer calls plain text is taken too. Each health record downloads with the ending of what it is. In **Add many**, a folder's XML, JSON and ZIP files are left out — a folder is full of them that aren't health records — and the page says how many: choose health record files one at a time.

### Changed

- **A sensitive document's link starts careful.** Sharing a sensitive document — or a collection with one ticked — starts as **View** only, for a week, and says why. A file the vault can't show (a Word or Excel file, or a health record) starts as download, for a week. You can still choose otherwise.
- **Deleting a sensitive document says what backups keep.** Moving it to the Trash, and removing it for good, say that older backups still hold it until they age out — and for how long: the vault keeps its nightly backups for `FDV_BACKUP_RETAIN_DAYS` days (30 unless you change it). If the vault hasn't been told, it says "until your backups age out".
- **The scanner folder's kept scans** say that fewer days, or 0, keep health papers private sooner. **Email in** says that a medical record you forward has already passed through your email provider.

### Security

- Every file download is sent as an attachment and never sniffed; XML and JSON files go as a type no browser renders, so a file can never run as a page. A health record must be what it says it is: the vault checks a DICOM image's and a ZIP's first bytes, and that XML and JSON are UTF-8 text throughout, and refuses anything else. The scanner folder, email in, request links and a paired computer still take only scans and Office files.

## [0.9.0-dev.50] - 2026-11-16 — where the original is, in your cabinet

### Added

- **Say which folder of your cabinet the paper is in.** On a document's page, **Original is kept** has **File it in my cabinet…**: choose one of your own folders (the ones this paper already fits are offered first), and the page says, for example, _Study cabinet › Drawer 2 › Tax 2025 · behind the blue divider_ — the folder, then anything you wrote about where it's kept. The words you write stay as they were, for everything a folder can't say. **Change folder…** moves it, and **Not in a folder** takes it out.
- **Everyone who sees where originals are kept reads the same place.** Your cabinet is yours alone, so the folder's names are kept with the document: your family read _Study cabinet › Drawer 2 › Tax 2025_ without seeing your cabinet, and only you can open the folder from there. Rename or move the folder and the place follows; take the folder away and the names stay, as words.
- **File it here, after a scan.** When you add a document, its page asks **Where will the paper go?**, with the folders of your cabinet it belongs in, one tap each, or **Another folder…**, or **Not now**.
- **Many at once.** In **Documents**, tick rows and **Set where it's kept** now has **Folder in my cabinet** beside the words: one folder for all of them, or **Take them out of their folders**.
- **Find papers by where they're filed.** Search finds a document by its folder's names; a folder of your cabinet has **Originals filed here**, which opens the table with just those; and the table has a **Filed in** column you can show from **Columns**, sorted like any other.
- **Print folder labels.** A folder has **Print a label**, and your cabinet **Print folder labels**: tick the folders, choose small or large labels on A4 or Letter, and print. Each label has the folder's name and a code. Scan the code with a phone and it opens that folder in the vault — after signing in, if you weren't — showing only what you may see. The code holds nothing but the vault's address for the folder: no password, no names, no titles. (Migration 0104.)

### Security

- **Where a paper is filed is the household's, like where it's kept:** owners, adults and teens see it and can search and sort by it; a viewer, a guest, a link and anyone signed out never do, and searching for a folder's name finds nothing for them. Only whoever may change a document can set its folder, only ever to a folder of their own, and the database holds it. The activity log says the folder changed, never its name.
- A label's code opens a folder only for the person whose cabinet it is in; anyone else is told it isn't in their cabinet. After signing in, a label can only ever land on a folder of the cabinet.
- **A hidden folder's names stay yours.** Hide a folder, or the drawer or cabinet it's in, and the documents filed there keep the names they last showed, instead of following it. The page says plainly that everyone who sees where originals are kept reads the whole path — cabinet, drawer and folder.
- A name with " › " in it — the mark between a cabinet, a drawer and a folder — isn't taken for a new name, so a place always reads one way. Names are kept without spaces before or after them.

### Fixed

- A phone keeps up when you rename a folder: documents filed in it come with the new names in its next catch-up, though the documents themselves weren't edited.

## [0.9.0-dev.49] - 2026-11-16 — change a link after it's made, and see a request's link again

### Added

- **Change a link after you've made it.** In **Sharing**, on a document's Share card, and in a person's links for clinicians, a link you made has **Change**. It opens the form you made it with, filled in: who it's for, when it stops, View or View and download, how many times it can be opened, its PIN or password, and whether its page shows the title. Save, and it's the same link with the new settings. What it's to never changes, nor where its code is emailed or texted, nor "This browser only" — the form says so where it shows them: to change those, take it back and make a new one. A link that has ended, been taken back or been opened as often as it allows can't be changed: make a new one.
- **Owners can change other people's links and requests.** An owner sees **Change** on any link or request they can see, and can change everything but its PIN or password, which stay with whoever made it (only they can see it again). The link stays theirs in Sharing, and the activity log says an owner changed a link somebody else made.
- **A new PIN or password replaces the old one.** Choose **A new four-digit PIN** or **A new password** (made up for you, or typed), and the vault shows the new one once, with Copy; **Show the link** shows it again later. Anyone with the link open has to open it again with the new one.
- **Change a request for documents.** In **Sharing**, a request you made has **Change**, which opens its form filled in: its title and message, who it's for, when it stops, its password, how many visits, files and megabytes, which kinds of file, and whether it closes once they press Finish. The things to send, who looks at what comes in, its emailed code and "This browser only" stay as they are.
- **See a request's link again.** A request you made has **Show the link**, as a share link does: after confirming it's you, it shows the link and the password the vault made up, each with Copy. A request made before this update was shown only once — the vault didn't keep a copy — and says so: take it back and make a new one. (Migration 0103.)
- **Email a request's link from the vault**, as you can a share link: from **Show the link**, or as you make the request, type their address and, if you like, a short message. The email says who is asking and when the link stops — never what you ask for, and never its password, which you tell them another way. Up to 3 emails a request, and 20 a person, in a day. It needs the mail server of whoever runs the vault.

### Security

- **Changes that let a link do more ask you to confirm it's you:** a later end, View to View and download, more opens or no limit, its PIN or password taken away or swapped for a weaker one, its title shown before it's opened; for a request, a later end, its password taken away, more visits, files or room, Word and Excel files too, or no longer closing once sent. Making a link or request do less asks nothing, and takes hold at once — even for a page already open.
- **A new PIN or password closes every page opened with the old one** — even one in the middle of sending a file as you change it — at its very next step.
- A link still can't outlast the longest it was allowed from when it was made: 90 days (or less, if whoever runs the vault set less), 30 days for a link that keeps up with its collection, 24 hours for a link to emergency information. Only whoever made a link or request can see it again, email it, or change its PIN or password; an owner can change the rest, and nobody else can change anything. Every change and every email is in the activity log, saying what changed and never a PIN, a password, a request's title or the link. A request's link is kept sealed under the vault's master key, as a share link's is, and moves with it when the key is rotated.
- A collection's link switched to View is refused if it holds a Word or Excel file, as making one is; a link switched to download has its drawn pages removed.

## [0.9.0-dev.48] - 2026-11-16 — several documents in one download

### Added

- **Download several documents at once.** Tick rows in **Documents** and press **Download**: one document downloads as itself, several as one ZIP. A collection's page has **Download** too, for everything in it. Each ZIP has an **index** (index.html for any browser, index.csv for a spreadsheet) saying what each file is — title, kind, person, issued and expiry dates. A note goes in as its words, a Markdown file. Only what you could download one at a time goes in: a document you can see but that has no file is named in the index with why; one you can't see isn't there at all. If one of them is **Sensitive**, the vault asks you to confirm it's you first, as it does for an Only me or an Essential document. One download holds up to 200 documents or 1 GB; for everything, use **Settings → Export**. Every document in it shows as downloaded in the activity log, as a single download does.
- **A shared collection can be downloaded in one go.** Someone you share a collection with, on a link that lets them download, sees **Download all** and **Download selected** at the top, then the documents — each with a box to tick and its own **Download** — and, below them, any notes, each with **View**, **Download** and a box. A note downloads as a Markdown (.md) file. Each download counts against the link's downloads as it always has, and shows in your activity log. A link to view only offers no downloads. If a download can't be given — too many for one ZIP, or the link's downloads are used up — the page says so in words; when there's more than one download holds, it offers Download selected instead of Download all. A link to emergency information never gives documents or a ZIP.
- **Big downloads go straight to disk.** A ZIP from the Documents table or a collection is saved by your browser as it arrives, rather than held in the tab first.
- **A file missing from storage doesn't spoil the rest.** If a document's file isn't where your files are kept, the ZIP still comes with everything else, and its index says which one wasn't there; that one isn't counted as downloaded.

### Changed

- **A collection's page:** its buttons read **Add documents · Fill from a checklist · Share this collection · Add managers**. **Add managers** opens the managers' sheet; the Managers list on the page shows only once somebody manages it, and sits closer together.
- **Documents:** **Columns** (in the table) and **Arrange my cabinet** (in the cabinet) now sit in the same place, beside Table and Cabinet, so switching views moves neither.
- **File names in downloads and exports keep their letters in any script** — Urdu, Arabic, Chinese and the rest — instead of turning them into underscores. Characters that hide or reverse text are taken out, and names stay safe on Windows.

## [0.9.0-dev.47] - 2026-11-15 — emergency information, a wallet card, and a link for a clinician

### Added

- **Emergency information for each person.** On a person's page, under **Emergency information**: their allergies, medications, conditions, blood type, insurance, doctors and who to call, typed as they would say them, with their advance directive, healthcare proxy and insurance card listed from their documents. The vault keeps and shows what you type — it never reads, checks or advises on any of it.
- **Who can see it.** The person and the owners always can; by default every adult can too, and the person can narrow it to just themselves and the owners, widen it to everyone in the family, or name people besides. For a child — or anybody without their own grown-up sign-in — an owner chooses. A caregiver the person keeps can see it as well. Viewers and guests never can. The person and the owners can change it.
- **A wallet card to print.** Tick what goes on it and print a card the size of a bank card. It needs nothing but the paper: no link and no code to scan.
- **Share with a clinician.** A link that shows only the parts you tick, and none of your documents. It lasts 4 hours unless you choose (24 at most), can ask for a PIN or a password, and can be emailed from the vault. You see each time it was opened — when, from which network and browser — and can take it back at any time. Before it is opened, a link with a PIN or a password says only that something was shared — not what, not whose and not who sent it — and without one it names the person only if you choose. Search engines are told never to keep it. A link an owner makes for a child stops once that child signs in as a grown-up. (Migration 0102.)

### Fixed

- **A page scanned upside down or sideways keeps its turn on a slow server.** The second look now reads the turned page as it is first, and enlarges or cleans it only if that reading is still poor; if its time runs out once the turn is known, the turned reading is kept, never the upside-down one. A cleaned copy that cannot be read leaves the first reading. Only the step, the turn and the time are logged, never a word of the page. (#174)

### Security

- Emergency information is sealed like identity details, and counts as sensitive health information everywhere: no allergy, medication or condition is ever in an email, a notification, a text, the activity log or a search. The activity log says only that someone "updated their emergency information", and only to the owners, the person and whoever did it. A link's email says "some information", never what. Making it seen by fewer people ends the exports of whoever can no longer see it, and a restore sets every page back to the person and the owners, as it does identity details. Every route is tested from the side of a teen, another adult, a viewer, a guest, a caregiver after their grant ends and another household, and a link after it expires, after it is taken back and after a wrong PIN.

## [0.9.0-dev.46] - 2026-11-15 — health papers, and a review every year

### Added

- **Nine kinds for health papers**, under Medical: **Health insurance card**, **Explanation of benefits**, **Lab result**, **Visit summary**, **Imaging report**, **Vaccination record**, **Advance directive / living will**, **Healthcare proxy / power of attorney** and **HIPAA authorization**. Each is kept for the adults and is Sensitive unless you say otherwise, and each asks for the details that paper has: an insurance card its insurer, member ID, group number and when it ends; an explanation of benefits its claim number, date of service and the amount you may owe; a lab result, visit summary or imaging report who it is from and the date of service; a vaccination record the vaccines, the date given and when the next dose is due; an advance directive or a proxy when it was signed and who the agent is; a HIPAA authorization when it was signed, who it lets see your records, and when it ends. The vault files and finds these papers — it never reads what a result means.
- **Reminders for them.** A vaccination record reminds you 30 and 7 days before the next dose is due, an insurance card or a HIPAA authorization before it ends, and a prescription 7 days and a day before its **Next refill** (a new detail) — or, for a prescription with no Next refill, before its expiry date, as before. None of these dates is required: a record with no next dose isn't flagged as missing anything.
- **A review every year.** On an advance directive, a healthcare proxy or a HIPAA authorization, tick **Remind us to review it every year**. The reminder comes on the anniversary of the day it was signed (or a year from today), shows wherever your other reminders do, and **Done** brings the next one a year later — even if you review it early, and on 29 February in a leap year if that's its day. Untick it to stop: whoever turned it on, or an owner, can. It's off until you turn it on, and it ends if the paper is moved to a kind it isn't for.
- **A teen's vaccination record stays visible to their parents**, because schools and doctors ask the family for it. When a teen adds their own, it starts as **Everyone** — everybody in the family who uses the vault, viewers too — and the card says so plainly; the teen can choose Only me there, or later. Any other health paper of theirs still starts as Only me. Someone 18 or over by their date of birth starts as Only me, even if they still sign in as a teen; for them the turning-18 question decides.
- **Reading health papers.** The vault recognises these papers from their pages. When a page could be two kinds — an advance directive that also appoints an agent, a visit summary that lists an X-ray, a GP's letter that is also a vaccination record — it asks you to check rather than guess. A paper that only mentions a health paper stays what it is: a policy schedule that says "your member ID card is enclosed", a will that mentions a living will, an energy statement that says "this is not a bill".
- If your family already had a kind of its own with one of these names ("Vaccinations", "Living will", "EOB"…), you keep using yours: the new one is hidden for you, and you can show it in **Kinds of document**. A name that could mean anything ("Imaging", "Vaccinations") counts only on a kind your family keeps under Medical (or Insurance, for an insurance card): a gym's "Member card" or a school's "Test results" hides nothing. (Migration 0101.)

### Changed

- **Medical record** is now just "Medical record": vaccinations have their own kind.
- **A prescription reminds from its Next refill**, and from its expiry date when it has none, 7 days and a day before either. A prescription you already have goes on reminding from its expiry date until you give it a Next refill. If your family chose its own date for prescriptions in **Kinds of document**, that choice stands.
- **Removing a reminder** says plainly what it can remove: one somebody set by hand, never one made from a date.

### Security

- Health papers follow every rule a sensitive paper does: who sees them is tested from the side of the other adults, a teen, and a grown-up child; a reminder about one, by email or push, says only "A reminder about a document" under the default neutral wording — never the title, the kind, the person or "Yearly review". A yearly review can't be seen, set or changed by anyone who can't see the paper.

### Fixed

- **A repeating reminder is emailed again.** A reminder that repeats, once done and due again, was never in the daily email again. It now is, once each time it comes round — and still never twice for the same day. This includes reminders you already set to repeat monthly or quarterly: they are now emailed every time.
- **A family that moves its time zone west isn't told twice.** A reminder emailed just before the change is not emailed again the next day.
- **A repeating reminder no longer drifts.** One set for the 31st, or 29 February, comes back on the 31st (or the last day of a shorter month) and on 29 February in leap years, instead of creeping to an earlier day for good.

### Client (`@fdv/client`)

- The fake vault's Idempotency-Key on `POST /documents` now behaves as the real vault's: it reads and checks the request (and refuses a role that may not add documents) before it claims or answers a key, so a refused create keeps no key; it keeps keys per household, account, person and key; and its 24 hours run by the fake's own clock, `state.now`, when a test sets one (the real clock otherwise). The client contract checks that a refused create leaves no key behind, against the fake and the real vault.

## [0.9.0-dev.45] - 2026-11-15 — a note sent twice is made once

### Added

- **A note sent twice is made once.** When the phone sends a note written offline and the answer never comes back — the connection drops, or a proxy in front of the vault times out — it can now simply send it again: the vault recognises the second try and answers with the note the first one made, instead of making a second copy. Until now the phone had to ask you whether the note had arrived. (For app developers: `POST /api/v1/documents` takes an `Idempotency-Key`, and `features.idempotent_create` says so; see the API changelog. Migration 0100.)

### Security

- **A retry tells nothing new.** The answer to a repeated send is the note as you may see it now: if it has since been made Only me by the person it belongs to, the answer says only that it was made and isn't there for you any more — never its title. Each person's keys are their own, and stay with the person, not just the sign-in, in the database itself — another person, or another household, sending the same key makes their own note and learns nothing — and the vault keeps no words of the note with the key, only which note it made, for 24 hours. A restored vault is checked for this too.

### Fixed

- **A test that failed by chance now can't.** The check that no texted code ever reaches the request log could find the six random digits of a code inside a time or an id in the log ("024137", once). It, and the same kind of check for emailed codes and PINs, now take the ids, hashes, times and timings out first and ignore digits that are part of a longer number — while still catching a code written straight after a line break or a word, or spaced as the email writes it ("123 456").

## [0.9.0-dev.44] - 2026-11-14 — dividers and pins in My cabinet

### Added

- **Year dividers.** Inside every folder of your cabinet, papers are grouped behind a divider for each year, by the date each is about (when it was issued, or else when it was added), newest first. Each divider says how many papers are behind it; click it to open or close it. A folder can turn its dividers off in **Arrange my cabinet** → **Dividers**.
- **Your own dividers.** A folder can have its own named date ranges instead — "Elementary", "Middle school", "High school", "College" — each from a year or a full date to another, or with no end yet. Each paper goes behind the divider whose dates hold it; anything outside them goes behind **Other years**. What you type is kept as you typed it, and the days each divider covers are shown under it. A year that ends one divider and starts the next belongs to the later one — "Elementary 2014–2020" then "Middle school 2020–2023" means Elementary runs to the end of 2019 and Middle school starts on 1 January 2020. Otherwise two dividers can't share a day: the vault says which two and asks you to end one before the other starts. For a folder about one person with a date of birth, **Use school stages from Sara's birthday** fills in the four school stages for you (school years starting on 1 September), asking first if the folder already has dividers. Years run from 1000 to 9999; a paper dated outside them goes behind **Other years**. (Migration 0099.)
- **Pins.** For a paper that fits no folder's rule, choose **Pin to a folder…** on its page — or for several at once, in the Documents table's bar. A pinned paper shows first in that folder, marked **Pinned here**, and counts in it once; **Unpin** takes it out. Pinning is your own arrangement: the paper itself doesn't change, and nobody else sees it. **Also in** on a paper's page says which folders it is pinned in. Merging folders keeps their pins. A new arrangement that leaves out folders with pins asks first, saying how many pins would go. You can always unpin a paper, even one you can no longer open.

### Security

- A pin never shows more than you can open. If a paper you pinned is made Only me by someone else, kept to the adults while you're a teen, put in the Trash, or was yours to see only as a caregiver and the grant ends, it quietly stops showing and counting — no title, no "1 hidden". A paper removed for good takes its pins with it. Divider counts follow the same rules as the table and search, so a folder's dividers always add up to its count. New tests prove this from the side of each person who must not see, as well as another household, in the database and through the app; pins are each person's own in the database itself, and a restored vault is checked for it. Unpinning answers the same whatever you name, so it tells nobody whether a paper or a pin is there, and a merge is never refused because of pins you can no longer see.

### Fixed

- **Only me means yours.** The Documents table's and search's **Only me** filter, and a cabinet folder that asks for Only me, now show only your own Only me papers — never someone else's medical paper you see as their caregiver. Those still show everywhere else, marked **Shared with you as caregiver**.
- **Search marks a caregiver's papers.** A search result you can see only as someone's caregiver now says so, as the document lists do. Searching writes nothing in their **Who looked** list.

## [0.9.0-dev.43] - 2026-11-14 — caregivers, and turning 18

### Added

- **Caregivers for medical papers.** Anyone can let someone in the family see their medical papers: on your own page, or in **Settings → Caregivers**, choose **Let someone see my medical papers**. Your caregiver then sees your medical papers, your **Only me** ones included, marked **Shared with you as caregiver**. They can read them and save a copy, but can't change them, share them, add them to a collection or set reminders on them. Nothing else of yours is opened to them. You can **Revoke** at any time, and it takes effect at once; a caregiver can stop seeing them too. A caregiver signs in as an owner or an adult. (Migration 0098.)
- **Who looked.** Your Caregivers section lists each time a caregiver opened, previewed or saved a copy of one of your papers, and when. A sensitive paper is said as "a sensitive document", as in the activity log. Owners see the same list on your page, with who looked and when but never which Only me paper.
- **An owner can name a caregiver for someone without a sign-in.** It covers the papers the family already sees; their Only me papers are included only once they keep it themselves, after they sign in.
- **Turning 18.** When someone turns 18 with medical papers the family can see, they are asked once, on Home: **keep them visible to the family, or make them Only me?** Nothing changes until they answer. **Make them Only me** asks first, then makes every one of those papers Only me, those in the Trash too: nobody else in the family can open them, owners included (a caregiver they keep still can). Either answer is final for that question; each paper can still be changed one by one later. If they have no sign-in of their own, the owners are reminded, on Home and in the daily email, to ask them in person — and can record that they want them kept as they are, or name a caregiver. If they still sign in as a teen, the owners are asked to change their role to adult first; then they answer themselves.
- **Everyone already 18 or over is asked too, once.** The first time this version runs, anyone 18 or over with medical papers the family can see gets the same question (or, without a sign-in, the owners' reminder). Nobody is asked twice.

### Security

- The caregiver exception is the database's own rule, asked by every list, count, search, cabinet count and page that shows a document, so they all agree; it never reaches notifications, the daily email, exports or the activity log's lines about a paper. Nothing can be written through a grant, in the database as well as the app. Every grant, revoke and look is written down. A grant to someone whose role changes to a teen's or a viewer's, or whose sign-in is taken away, ends by itself. New tests prove this from the side of each person who must not see: another adult, a teen, an owner, the caregiver after a revoke, the caregiver for a paper that isn't medical, another household. A restored vault is checked for the new tables and rules.

## [0.9.0-dev.42] - 2026-11-14 — My cabinet

### Added

- **My cabinet.** Documents now has two ways to look: **Table**, as before, and **Cabinet**, which lays the same papers out the way you file them at home — cabinets, drawers and folders. Each person arranges their own, and nobody else sees it, an owner included. (Migration 0097.)
- **Folders fill themselves.** A folder is a saved question, such as "Tax papers dated 2025, for Ahmed", not a place papers are moved to. A new paper is in its folders as soon as its details say so, and one paper can sit in several folders without being copied. An empty folder says so plainly.
- **Arrange my cabinet.** Pick how the vault draws it — **by person, then topic, then year**; **by topic, then year, then person** (a Tax cabinet with a drawer for each year); or **by person, then kind** — and see it before you keep it, with how many papers each folder holds. Then rename, hide, reorder and merge drawers and folders (merging 2024 and 2025 makes one folder for both years), and choose **Use this arrangement**. Papers with no topic or kind yet are counted and said, and join their folders once their details are filled in. If your cabinet was changed in another window meanwhile, you can save yours over it or load the newer one instead.
- **Open in the table.** From any folder, the table opens with the whole of the folder's question as its filters, so it shows the same papers. A merged folder's people, kinds or statuses show as one choice in words ("Sara or Tariq"), and what has no filter of its own — a topic, a date range, who issued it, where it's kept, Essential, more tags — shows as its own filter above the table, on a phone too, each taken off by itself. A folder's papers are listed newest first, by the date each is about.
- **Also in.** A document's page lists the folders of your cabinet it is in, each a way to that folder.

### Security

- A cabinet only ever narrows what you can already open. Each folder's count and contents come from the same rules as the Documents table and search: nobody else's Only me papers, nothing kept to the adults from a teen, nothing outside a limited viewer's or a guest's access, and nothing in the Trash. A folder asks only what the Documents list itself accepts, checked by the same code. New tests prove this from the side of each person who must not see.
- Each person's arrangement is theirs alone in the database itself, and a restored vault is checked for it. Two windows saving at once can't overwrite each other: the second is told, and chooses. A cabinet's size is measured in bytes, as it is stored, and folders that ask for a status are counted together in one reading, so no arrangement can make the vault work harder than it should.

## [0.9.0-dev.41] - 2026-11-14 — what Sensitive protects

### Added

- **Only me from the start, for a teen's or a grown child's own sensitive papers.** When a teen (13 to 17), or a grown-up child (18 or over, whose relationship to the family is child, son or daughter), adds a sensitive paper of their own — a passport, a medical record, or anything they mark Sensitive — it starts as **Only me**, and the card says why. They can change who can see it before they save. A parent adding a paper _about_ their teen chooses as before. This holds when adding one paper, scanning on the phone and accepting a batch.
- **Asked before it's shared.** Making a link to a sensitive document asks first, in a plain dialog: "This document is sensitive. A link lets somebody outside the family open it. Share it anyway?" A collection's link with a sensitive document ticked asks the same, and so does putting a sensitive document into a collection whose link keeps up with it. A sensitive document put into such a collection without being asked (from a batch, a checklist or a file sent in) goes into the collection but never out by its link, and you're told so.
- **Made sensitive while it's shared?** When you mark a shared document sensitive, or give it a kind that is, it's saved, and then you're asked: "This paper is shared outside the family by 2 links. Keep them, or end them now?" Ending them takes back its own links, and takes it out of any collection's link while the rest of the collection keeps going; you're told which. Turning a kind's **Sensitive by default** on says how many of its documents are still shared, with the way to Sharing.
- **Turning a paused link back on** after a restore asks first when it gives a sensitive document.
- **"Show its title on the link page."** A new choice when making a link. For a sensitive document it's off: the page the recipient opens says "A document", with no kind and a file simply named "document.pdf". Any other document's title shows as before, unless you untick it. Links made before today follow the same rule, and so does a document marked sensitive after its link was made; for a collection's link it covers sensitive papers put in it later too. A file someone downloads keeps its own details, such as a PDF's title or a photo's data: a link to view only shows the pages. (Migration 0096.)

### Changed

- **Search** shows a sensitive document's title, to whoever can open it, but never a snippet of its words, nor a sensitive note's first words in place of a title.
- A grown child is anyone whose relationship has the word child, son or daughter in it ("adopted son", "eldest daughter"), but not a stepchild, a son- or daughter-in-law or a godchild; with no date of birth, one who signs in as an adult counts.
- **The activity log** says "a sensitive document" in place of a sensitive document's title ("Sarah downloaded a sensitive document"). Anyone who can open it can still tap through to it.
- What **Sensitive** means, where it's chosen, now says all of this.

### Security

- A sensitive paper is read on the server alone: the only outside reader it is ever sent to is one on the household's own network. A new test holds this at the network itself, recording every connection the worker makes while it reads one.
- No count, search, tag list or hint tells anyone who can't open a sensitive document that it exists; new tests prove it for a grown child's Only me papers.
- Older apps that don't know to ask are refused (`409 sensitive_confirm`) when they share a sensitive document, and show that as an error: nothing is shared.

## [0.9.0-dev.40] - 2026-11-13 — collection managers

### Added

- **Collection managers.** On a collection's page, a new **Managers** section lets the person who made it choose others in the family to manage it with them: anyone with a sign-in who can already see the collection (never a viewer or a guest). Every manager can always add and remove documents, fill it from a checklist, change or clear the checklist, and rename it and change its words. Three more things are off until the maker turns them on, for each manager separately: **Can also change who it's for**, **Can also delete it** and **Can also choose managers**. Removing a manager asks first. (Migration 0095.)
- A manager who may choose managers can add and remove managers too, but can only give what they can do themselves, and can never remove the person who made the collection.
- The collection's page offers each person what they may do with it now — Edit, Add documents, the checklist, who it's for, Delete — and says when you manage a collection someone else made.
- Being made a manager, having what you can do changed, and being taken away are in the activity log, with who did it, for everyone who can see the collection — the person concerned included. The person who made the collection is emailed when somebody else makes a person a manager (the email never names the collection).

### Changed

- Making a collection for fewer people removes any manager who could no longer see it, at once; making it Only me leaves only its maker. A manager whose role changes so that they can no longer see it, or whose sign-in is taken away, stops being a manager too, and the activity log says so for each collection. Only the person who made a collection can make it Only me, and a manager can never make it for people its maker is not one of ("That would leave Tia unable to see their own collection.").
- When the person who made a collection can no longer change it (their sign-in is gone, or they are no longer one of the people it is for), an owner who can see it can take its managers away, and can delete it unless a manager may still delete it. Owners can't add managers or give them anything.
- A manager whose sign-in is locked or paused can do nothing with the collection meanwhile, can't be newly chosen, and doesn't stop an owner deleting a collection nobody else may delete.

### Security

- Nothing a manager does widens who sees a document: they add only documents they can open themselves, take out only ones they can see (any other is answered as not there, never counted), and see the collection's documents as they always did. The database itself holds who may write a collection's managers, what a manager may change of a collection and its checklist, and who may be one; the restore checks those guards are in place.

## [0.9.0-dev.39] - 2026-11-13 — email a share link to its recipient

### Added

- **Email the link.** Once a link is made, the share sheet offers "Email the link" beside "Copy the link": type their address, and an optional short message, and the vault emails them the link — "Sent to j•••@example.com". The same is in Sharing, on a link you made, after "Show the link". It is another way to send a link, never in place of copying it. The email names your household and who shared it, says "a document" or "a collection of documents" — never its title — gives the link and when it stops working, and says that if it asks for a PIN or password, the person who sent it will give it to them separately. The PIN, the password and any code are never in it: tell them the PIN or password another way, as before. A link that asks for a code still sends the code in an email of its own when it is opened. (Migration 0094.)
- It goes only through the mail server of whoever runs the vault (`FDV_SMTP_URL`), never the household's own mail settings; without it, the option is not shown. Only the person who made a link can email it; more than 15 minutes after making it, they confirm it's them first. A link can be emailed 3 times a day, and one person can email 20 links a day. Each email is in the activity log with the address masked.

### Fixed

- **A cleared checklist is no checklist.** Clearing a collection's checklist left an empty "Checklist · 0 of 0 found" panel. A checklist kept with no lines now counts as none: the collection offers "Fill from a checklist" again.

### Security

- The vault keeps where a link was emailed only masked — never the address, nor the message. Who emailed which link is held by the database too: only the link's maker writes a line for it, only they read their own, and nobody changes one. A link removed for good leaves its emails counted for the day. A message is sent as plain text, at most 300 characters and five lines, and may not carry a web address or a website's name (`bit.ly/…`, `example.com`), however it is written: wide letters, hidden characters or a foreign full stop are read for what they say. Your name and the household's go in the email the same way, plainly, with any website name left out. A paused link is not emailed; it opens nothing until it works again.

## [0.9.0-dev.38] - 2026-11-13 — neutral wording in notifications and email (H2)

### Added

- **Neutral wording in notifications and email.** Settings → Privacy has a new choice for owners: which documents the vault's emails and notifications leave unnamed. **Off**: every document is named by its title, as before. **Health documents only**: documents in the Medical category (a document's own category, else its kind's — so Health's kinds to come are covered too). **Sensitive documents only** (the default, for new households and for yours as it upgrades): documents marked Sensitive, by their own choice or their kind's default as your household has set it. **All documents**: every document. A document left unnamed is said as "A reminder about a document — Due in 7 days", with no title, kind, person, note or the date it is about. Each choice shows the lines it would send, for a passport, blood test results and car insurance. A change that would name any document the old choice left unnamed (Health to Sensitive or back, either to Off, All to anything else) asks you to confirm it's you; to All, or from Off, never does. Each change is in the activity log. (Migration 0093.)
- **Your own choice, beside the household's.** In Settings → Notifications, each person can choose **Health documents only**, **Sensitive documents only** or **All documents** for what is sent to them, or leave it **As the household says**. A document is left unnamed when the household's choice or theirs says so: the household's always applies as well, so a person's choice can hide more, never less. A change that would name more to them asks them to confirm it's them.
- It covers every channel that can carry a document's words: the email digest and the Sunday summary, the email sent when a text could not go, and a browser's notification. Texts and the phone app's notifications already never name a document, and stay so; the turned-13 reminder keeps its wording, which names nobody. The vault sends no calendar exports, and its other emails (codes, alerts, files waiting) name no document.

### Changed

- **Only me documents stay unnamed in a browser's notification too.** Since 0.5.15 an Only me document's title was left out of email but shown in a browser's notification, which is encrypted to your own device. A lock screen is read by whoever holds the phone, so a browser's notification now says "One of your private documents — Due today" as the email does, whatever the neutral wording choice.

### Security

- The household's choice is an owner's, held by the database too (a guard trigger; the vault itself and a restore may also write it), and the restore checks the guard is in place. Each person's own choice is theirs alone to write or delete, held the same way (a row going with its account or household still goes). What is sent to each person is worked out field by field in one place for every channel, so a detail added to a reminder later stays out of email and notifications until someone decides it may go.

## [0.9.0-dev.37] - 2026-11-13 — Anthropic and OpenAI-compatible readers, and who may be sent (AIR3)

### Added

- **Anthropic and OpenAI-compatible readers.** Settings → Reading → The AI reader now offers three kinds: **Local (Ollama)**, **Anthropic** (Claude: no address to type, an API key from your Anthropic account) and **OpenAI-compatible** (OpenAI itself, or LM Studio, vLLM or llama.cpp's server). Pick the model from those the reader lists. An OpenAI-compatible reader is a cloud service unless you tick **It is on my own network** and its address is a private one.
- **Sensitive and Only me papers stay home.** A cloud reader is never sent a paper marked Sensitive — by its own choice or its kind's default — and never an Only me paper. A paper added many at a time is only what its batch says: one whose batch names no kind counts as sensitive (never the kind the vault's rules guess), and one whose batch names neither its kind nor who can see it is held back as if Only me. It is read on the server alone, and its card says why: "Read here only: sensitive". The rule is asked again right before a paper's words go, so a paper made Only me or sensitive while it was being read is not sent; changing a kind's default changes what is sent from the next paper on.
- **Also send sensitive papers.** An owner can choose to send papers marked Sensitive to a cloud reader too. It is off until turned on, asks you to confirm it's you, and comes with a warning that names the provider, says what is sent (the words the vault read, your kinds' names and your family's display names — never the page or the file) and links to the provider's terms. Every owner is emailed each time it changes, and it is in the activity log. It holds for the reader it was turned on for alone: changing the kind of reader or its address turns it off, and a reader set in `.env` taking over (or its address changing) counts as off. Only me papers are never sent, whatever it says.
- **A monthly limit for a cloud reader.** At most the limit you set (500 unless you change it) papers a calendar month go to a cloud reader, counted on the household's own clock. At 80% the owners are emailed, once that month; past it, papers are read without it ("Read here only: this month's limit reached") until next month. Settings shows how many so far. The vault keeps which paper went to which reader, when and how long it took — never a word. (Migration 0092.)

### Security

- Both new readers are held to the same guards as the local one: the address resolved and checked for every call, no redirects or proxies, only their own paths (`/v1/messages` and `/v1/models` for Anthropic; `/v1/chat/completions` and `/v1/models` for an OpenAI-compatible server), a reply not in their API's shape refused and never shown, the same timeout, queue and rest after failures. The Anthropic key is sent only as `x-api-key` to Anthropic; an OpenAI-compatible key only as `Authorization: Bearer`, and only when one is set. On the hosted edition only Anthropic and OpenAI's own `https://api.openai.com` are allowed.
- An OpenAI-compatible server is asked again for plain JSON only when it refused the answer's format, and that second send counts against the month's limit like any other. A paper that never left the reader's queue is not counted. The 80% email is queued together with the month's mark, so it goes once — even after the limit is lowered below what was already sent. A reader taken to be on your own network (one in `.env` too) is sent nothing if its address turns out to be public. A Test that was running while "on my own network" was unticked never marks the reader as on your network.

### Fixed

- Four tests that checked a phone number, a birth year or a date of birth never leaks no longer fail when a random id happens to contain the same digits.

## [0.9.0-dev.36] - 2026-11-13 — the AI reader set in Settings (AIR1)

### Added

- **Set the AI reader in Settings.** Settings → Reading has a new **The AI reader** card, for owners: the kind of reader (**Local (Ollama)** for now; Anthropic and OpenAI-compatible readers come in a later release), its address, the model, how many seconds one paper may take, an API key if it needs one, and the most papers a month (kept now, counted once the vault reads with cloud services). Changing it asks you to confirm it's you. Until now only whoever runs the server could set the reader, in `.env`.
- **Test before it is used.** Saved, the reader waits for a **Test**: a one-line question of the vault's own — none of your papers — that says how long it took to answer and where it runs. No paper is sent to it until a Test passes, and changing its address, model or key waits for a new one. **Find its models** lists the models it has, by name, to pick one.
- **Where it runs, said plainly.** Each reader is either **on your own network** or **a cloud service**: an address that resolves to a public one counts as a cloud service, and Settings says so in a warning. The card says exactly what the reader is sent — the words the vault read from each paper, never the page or the file, and the household's kinds of document and the family's names — and that whoever runs it may keep what it is sent. Where somebody adds papers many at a time, the note that the local AI reads them now names the kind of reader and where it runs.
- **`.env` still wins.** Where whoever runs the server set `FDV_LOCAL_AI_URL` and `FDV_LOCAL_AI_MODEL`, Settings shows that reader, locked: "Set by whoever runs this server". `FDV_AI_READER_SETTINGS=off` (API and worker) takes the reader out of Settings altogether.

### Security

- An address typed in Settings is guarded as the mailbox's and SMS Gate's are, strictly: http or https and the address alone — no user name or password, path, query or fragment; resolved once a call and connected to at the address checked, never link-local (cloud metadata), "this network" or multicast; redirects and proxies never followed; only the reader's own paths called (`/api/chat` and `/api/tags` for Ollama). A reply that isn't the reader's own shape is a failure, and nothing a reader answers is ever shown back — so the reader can't be used to look at other machines on your network. A reader found to run on your own network is sent nothing if its address later resolves to a public one. On the hosted edition, only https to a public address.
- A reader set in Settings is reached only on the ports whoever runs the vault allows (`FDV_AI_READER_ALLOWED_PORTS`: Ollama's 11434, LM Studio's 1234, 8000, 8080, 80 and 443 unless set), never at the vault's own services (its database, API, web and worker), and — until a Test has passed at its address — a failed Test says only "couldn't reach it" or "reached it, but it isn't an Ollama reader". So Test can't be used to scan your network. On the hosted edition the rule is kept with the reader, so a worker started without `FDV_EDITION` still holds to it; the compose file now gives `FDV_EDITION` to the API and the worker.
- The API key is encrypted under the master key, bound to the reader and address it was typed for — forgotten when the address changes, sent only as `Authorization: Bearer` to that reader — and never shown again, only that one is set and, for a key of 12 characters or more, its last four. It can always be removed, even where whoever runs the server took the reader out of Settings. Rotating the master key and restoring a backup move it with the other secrets. Each change and each Test is in the activity log, and the other owners are emailed when the reader changes.

## [0.9.0-dev.35] - 2026-11-13 — a push address someone else holds is a plain refusal on PostgreSQL 16.16

### Fixed

- **Turning notifications on with somebody else's device address is refused plainly, for everybody.** A guest or a person limited to some documents who turned notifications on in a browser or phone where somebody else's are still on got "Something went wrong on the server" on PostgreSQL 16.16 and later; now everybody is told the device already gets somebody else's notifications, as before, and that person keeps them. (Migration 0091.)

## [0.9.0-dev.34] - 2026-11-12 — Sensitive (AIR2)

### Added

- **Sensitive, for each kind and each document.** Every kind of document has **Sensitive by default** in **Kinds of document** — your household's own choice, a built-in's too — and every document has **Sensitive**: _As its kind says_ (with what that is now, yes or no), **Yes** or **No**, on the add card, **Is this right?** and a batch's defaults for all its files. Change a kind's default and every document left on _As its kind says_ follows it at once; a document set to Yes or No keeps that. A sensitive document's page shows a lock. The Documents table filters by **Sensitive** or **Not sensitive**. Sensitive papers are handled with extra care: never sent to a cloud AI reader, when the vault has those (next). (The owner's ask of 12 Nov 2026.)
- **What starts sensitive.** Passports, driving licences, national IDs, visas and residence permits, birth, marriage and divorce certificates, diplomas, wills, every financial kind (bank, investment and credit card statements, payslips, loans), tax returns and tax forms, and medical records and prescriptions. The rest start not sensitive: bills, insurance, warranties and receipts, vehicle papers, deeds and leases, employment contracts, school reports, pet records and Something else. A kind your household makes starts sensitive — safer until somebody says otherwise — and so do the kinds you had made before.
- A teen may mark their papers sensitive, never not sensitive. Who changed it, and which way, is in the activity log; making a document or a kind not sensitive is marked as worth a look.

## [0.9.0-dev.33] - 2026-11-12 — codes by text (SMS3)

### Added

- **A share link's code by text.** Beside **By email**, the share sheet offers **By text message** once your household's text messages are set up: type their mobile number, and when they open the link we text them a six-digit code — "Family Vault: your code to open the shared documents is 123456. It ends in 10 minutes." — never the link or what it is to. The number is never shown back in full (•••• •••456 in Sharing), and it is forgotten when the link ends. The same 10 minutes, 5 tries and limits as an emailed code; each text counts towards the month's texts. If the household's texts aren't working when they ask, the page says so plainly — the link can't be opened until whoever sent it sorts that out, or sends a new link — and the activity log says why.
- **An invitation's code by text.** An owner inviting somebody may add their mobile number: the code is texted to them as well as shown ("Family Vault: Ahmed invited you to the family vault. Your invitation code is ABCD-EFGH. …"), never the link, which you send as before. Nothing is kept of the number.
- **Codes by text in Your account.** Two switches, each off until you turn it on, for your own confirmed number: **Ask for a code by text when my password is reset** — a reset from an emailed link or an owner's link then also asks for the code we text you (if your number isn't confirmed or texts aren't working then, the reset goes ahead without it and your owners are told, so nobody is locked out) — and **Text me a code when I sign in**, as well as your password. The card says plainly that a text is the weakest second step: somebody who moves your number to their SIM gets your codes.
- **"Text me a code" at sign-in and when confirming it's you.** With a text as your only second step, the code goes as your password is accepted; beside an authenticator app, **Text me a code instead**. If the code can't be sent — the household's texts aren't working, this month's are all sent, or the phone that sends them didn't take it — you're let in with your password alone, and your owners are told by email and push (never by text), as they are of a reset that went ahead without its code; both are in the activity log. Too many codes asked for is not that: it waits. Adults and teens may also confirm it's them with a texted code; it never serves what takes a passkey or an authenticator's code.

### Security

- A text is only ever in addition: an owner can turn on the sign-in code only beside a passkey or two-step sign-in, an owner is never offered a texted code to confirm it's them, and a session opened with a text is not one an owner's powers accept. Codes are kept only as HMACs under a key of their own, 10 minutes, 5 tries, used once; at most 3 to a number in 15 minutes and 10 a day. No code and no number reaches the server's log.

## [0.9.0-dev.32] - 2026-11-12 — The household, and what each kind usually belongs to

### Added

- **The household as a document's owner.** "Whose it is" now has three answers: **The household**, a person, or **Not sure yet**. A gas bill, the deeds or the pet's records can be the household's, and only Not sure yet reads **Needs a person** — so household bills no longer nag, and the needs-info counts and alerts follow. The Documents filters and search offer **The household** and **Not sure yet** beside each person. Choosing a person takes a document off the household, and an older phone that saves a household's document without a person keeps it the household's. (The owner's decisions of 11 Nov 2026.)
- **Each kind says whom it usually belongs to.** In **Kinds of document**, every kind — built-in or your own — has **Usually belongs to**: A person, or The household. A new document of a household's kind starts as The household's (on the web's add card, the phone, a batch and the Inbox); a person's kind starts as before. The built-ins that are the home's: **Utility / bill**, **Property deed / lease** and **Pet records**. Documents of those kinds already filed with nobody chosen become the household's at the upgrade.
- **Rename any field of a kind.** Each field row in Kinds of document has **Rename** beside Show and Required: tick it to give the field your own name on the card, untick it to go back to the app's own word. Every fixed field (Number, Issued by, Issued, Expires, Where the original is, Tags, Notes) and every field of the kind's own — a built-in's too, for your household only.

### Changed

- **A Utility / bill has a Due date.** The bill asks for a **Due date** instead of Expires, and reminds 7 days and 1 day before it, as Expires did; **Amount** is now **Bill amount**. Every bill's expiry date moves to its due date at the upgrade, and its reminders with it — none lost, none sent twice. A household that changed the bill keeps its changes: one that switched Expires on keeps it; one that gave the bill its own fields keeps them, with a Due date added.
- **Editing a document no longer makes it yours.** On the web, a document with nobody chosen opened as the signed-in person's, and saving it gave it to them. It now opens as The household or Not sure yet, as it is.

## [0.9.0-dev.31] - 2026-11-12 — notifications by text (SMS2)

### Added

- **Reminders, alerts and links opened, by text (SMS2).** Settings → Notifications has a **By text** part once text messages are set up and your own mobile number is confirmed (until then it says where to add it). Each is off until you turn it on, and each goes only to your own confirmed number:
  - **The day's reminders, by text:** one text a day with how many things need attention — "Family Vault: 2 documents need attention today. Open the app to see them." — never a document's name.
  - **Security alerts, by text:** the alert's headline and nothing more, such as "Family Vault: a new device signed in to your account." Never a link or a code. A reset link that goes only by the server's own mail is never texted.
  - **A link I shared is opened, by text:** "Family Vault: the link you shared for the letting agent was opened." (or "for someone", when the link has no label). At most once an hour for each link, and never the document's title.
- **Quiet hours,** yours, on the family's clock: 21:00 to 08:00 unless you change them, and they may run past midnight. A text that falls in them waits until they end. Alerts about your own sign-in — a new device, your password, a lock, a change of owner — come at once.
- **Email when a text can't go.** If a text you asked for can't be sent (this month's texts are all sent, SMS Gate refused it, texts aren't set up, or your number isn't confirmed) and nothing else reached you, the vault emails you instead, through the household's mail server: the day's reminders as the usual email. Never both.
- Every text counts against the household's monthly limit, whatever its kind, and appears in the owners' log of texts (`reminders`, `alert`, `share_opened`). The capability is `features.sms_notifications`.

## [0.9.0-dev.30] - 2026-11-11 — a share link shown again, to whoever made it

### Added

- **See a link you made again.** Until now a link to a document, a note or a collection was shown once, with its PIN or the password the vault made up: the vault kept only a scrambled copy it could not show again. Now it also keeps a sealed copy, locked with the vault's own key, and **Sharing** has **Show the link** on each link you made that still works (or is only paused, or opened as often as it allows). It asks you to confirm it's you, then shows the link and its PIN or password, each with Copy; closing hides them again. Only whoever made a link can see it again — not an owner, not anybody else — and each time is written to the activity log, never with the link. A password you typed yourself is never kept. Links made before this version stay shown once, and a link taken back forgets its copy. (The owner's decision of 11 Nov 2026.)
  - Rotating the master key, and restoring a backup made under an older one, move the sealed copies with the vault's other secrets. An export never holds them.
  - For the phone: `POST /api/v1/shares/{id}/reveal`, and `revealable` on each link in the list. The capability is `features.share_reveal`.

## [0.9.0-dev.29] - 2026-11-11 — text messages: SMS Gate, and mobile numbers

### Added

- **Text messages through your own SMS Gate (SMS1).** An owner can set up text messages in Settings → Server and reading → **Text messages**. The vault sends texts through [SMS Gate for Android](https://sms-gate.app), an app on a phone your family owns, reached one of three ways: the phone itself on your home network (**Local server on your network**, recommended), **SMS Gate cloud**, whose relay sees each text (the page says so), or **Your own server**. Type the address, the username and the password the app shows, the country your numbers are in, and the most texts the vault may send in a calendar month (200 unless you change it). Then **Send a test** to a number: no other text is sent until a test has gone, and the page says in plain words why one did not. Changing the address, username or password waits for a new test; changing the limit or the country does not. Saving asks you to confirm it's you, and the other owners are told. The password is kept encrypted with the household, mode, address and username bound in, is never shown again, and moves with `rotate-master-key` and a restore as the other secrets do. The page shows how many texts were sent this month. The capability is `features.sms_texts`.
- **A mobile number on each person's profile.** Once text messages are set up, you can add your own mobile number on your profile, and an owner can add one for anybody, someone without a sign-in included. The vault texts a six-digit code to it: "Family Vault code: 123456. It confirms this number for Sana. It ends in 10 minutes." Type it back to confirm the number. A code works for 10 minutes and 5 tries; at most 3 are sent to a number in 15 minutes and 10 in a day. A changed number waits for its own code, and the old number, if it was confirmed, is told it changed. Removing a number asks first. Numbers are shown masked (•••• •••123), and only you and the owners see yours. Texts never carry a link or a document's details. Reminders by text come next.
- **A log of the texts sent,** for the owners: to whom (the last three digits), what kind, and what became of each. Never what a text said.

## [0.9.0-dev.28] - 2026-11-11 — Documents without the notes, and several tags

### Changed

- **The Documents table keeps to documents.** Notes have their own page, so the web's Documents table no longer lists them, its count leaves them out, and its Kind filter no longer offers Note. A collection's own table still shows the notes in it. (The owner's tidy-up of 11 Nov 2026; the phone's Documents tab does the same.)

### Added

- **Several tags at once** on the documents list and in search: any of them match, whatever their case. Search takes tags for the first time. For the phone's filter panel. The capability is `features.tag_filters`.
- **Notes left out on request** (`notes=exclude`) on the documents list and in search, counted without them. The capability is `features.notes_apart`.

## [0.9.0-dev.27] - 2026-11-11 — reminders you set yourself, for the phone

### Added

- **The client can set and remove your own reminders.** `@fdv/client` gains `createReminder` and `deleteReminder` for the routes the vault already had (`POST /api/v1/reminders`, `DELETE /api/v1/reminders/{id}`), so the phone app can set a reminder on a document and remove one it set. Only reminders somebody set themselves can be removed; those made from a document's dates stay. The client's fake answers both, as the vault does.

## [0.9.0-dev.26] - 2026-11-10 — filters of several values, and of dates

### Added

- **Filters of several values and of dates** on the documents list and on
  search (V1, for the phone's filter panel). Several people, kinds,
  categories, statuses or who-can-see go comma-separated, and any of them
  match: Sam's or Leo's, passports or licences. The days a document was
  added, issued or expires can be given as a range (`YYYY-MM-DD`, both
  ends included); a document without that date is in no range. Search
  also takes kinds, statuses and who can see it. Every filter only
  narrows what the reader may see already.
  - One value is read exactly as before, and older clients are answered
    as before.
  - The capability is `features.document_filters`.

## [0.9.0-dev.25] - 2026-11-08 — each version keeps its own details, a new version's are offered, and older versions can be viewed

### Added

- **A new version's details, offered from its pages (0.9.0).** When you add a new version of a document — from the phone, the web, a batch or a computer — and the vault has read its pages, the document's page now says **The new version says:** with each detail that differs, such as "Expires 1 Mar 2033 (was 1 Mar 2025)" or a new number. Untick any that are wrong, then **Use these**: the dates and number become the document's, its reminders are made again from the new expiry as a renewal's are, and a message offers **Undo** for 5 minutes. A reading the vault is less sure of is shown unticked and marked "check this". **Not now** puts it away for you, for that version. Nothing is ever changed until you choose. Only whoever may change the document is asked.
- **Each version keeps its own details.** A version replaced by a newer one keeps the dates, number, issuer and other details it had, so you can see what the old licence said. A new version starts from the old one's details until you confirm them, with Use these or Edit. Versions replaced before 0.9.0 say plainly that their details weren't kept.
- **View an older version (0.9.0).** In a document's **History**, each older version now has **View** beside Download. It shows that version's pages in the pages pane, with zoom and turning, and its own details under a banner such as "Version 1 of 2: replaced on 6 Nov 2026 — not the current version", with **Back to the current version**. Editing, sharing and the Trash are for the current version, so they are hidden while an older one is shown; its Download stays. The address names the version shown, so Back and a reload keep it. An Essential's or an Only me document's older pages ask you to confirm it's you, as its current ones do.

### Changed

- **People sits just above Sharing in the menu (0.9.0).** The sidebar now reads Home, Documents, Notes, Collections, Needs attention, Inbox, People, Sharing, Activity, Trash: who the documents are for, beside who they are shared with. The phone's bottom bar is unchanged.

## [0.9.0-dev.24] - 2026-10-30 — a balanced Documents table, with columns you can widen

### Changed

- **A balanced Documents table, with columns you can widen (0.9.0).** The table no longer gives the title most of the width while the other columns squeeze onto two lines. Each column now starts as wide as what it usually says, on one line: a kind such as "Visa / residence permit", a first name, a date such as "28 Sept 2026", a status such as "Valid for 1 year 1 month", who can see it, a place, and one collection with a "+2". Its header fits on one line too; **Who can see it** is headed **Who sees it** to save room, and keeps its full name in the Columns menu and the filters. The title takes what is left, from 240 pixels up to a quarter of the table, and on a wide window the rest of the room is shared out among the other columns. Anything longer than its column is cut short with "…", and the whole of it shows when you point at it or move to it. On a window a little too narrow for every column (about 1,530 to 1,630 pixels wide with the sidebar open), the kind, status and place give up a little room first; narrower than that, as at 1,280 or 1,024 pixels, every column keeps its width, nothing is cut, and the table scrolls sideways, with the title and the tick boxes staying where they are. Hiding a column in the **Columns** menu gives its room to the others.
- **Drag the edge of any column's header to make it wider or narrower,** the title's included. You can also press Tab from a header's sort button to reach its edge, then use the arrow keys (Shift moves it further), Home for its narrowest and End for its widest; a double-click, or Enter, fits the column to the widest of what it shows. Your widths are remembered for you on this browser, and **Reset column widths** in the Columns menu puts them back. A collection's table keeps its own widths, apart from the Documents table's. Pressing a header still sorts by it; the edge never does. On a phone the list is unchanged.

## [0.9.0-dev.23] - 2026-10-30 — a switch is a switch everywhere

### Fixed

- **A switch inside a form is drawn as a switch again, not a square (0.9.0).** The yes-or-no switches in a form's fields (**No longer needed** in Edit, **Required** when adding a kind, and the like) took a text box's height and padding, so their rounded track was drawn as a tall, square-cornered box. They worked as before; now they look like every other switch, in both themes.

## [0.9.0-dev.22] - 2026-10-29 — a document's page at full width, a line you can drag, zoom, and the pages beside Edit

### Changed

- **A document's page uses the whole window, with a line you can drag between its details and its pages (0.9.0).** From 768 pixels wide, a document's page now spans the whole width beside the sidebar, where before it stopped at 1,440 pixels and left an empty band on a wide window. Drag the line between the details and the pages, or focus it and use the arrow keys (Shift moves it further, Home and End to either end), to make the details between 280 and 640 pixels wide; the pages always keep about 360 pixels. Your device remembers the width for you, and a width kept on a wider window is narrowed to fit a smaller one. Until you change it, the details start as wide as they were before, so nothing moves. The buttons under the details (Download, History, Who can see it, Tags, Collections, Share a link) now fill each row, so a wider details pane has fewer, even rows; **Move to the Trash** stays at the end. On a phone the page is unchanged.
- **Zoom for a document's pages (0.9.0).** Beside **Previous page** and **Next page** are now **Zoom out (−)**, the zoom as a percentage and **Zoom in (+)**, with **Fit to width** and a new **Fit page**, which shows the whole page. The zoom goes in the steps browsers use, from 25% up to 200%; 100% is the page at the size the vault draws it. Pressing the percentage goes back to Fit to width. You can also hold Ctrl (⌘ on a Mac) and scroll, or pinch on a touch screen or trackpad, over the page; and with the page in focus, **+** and **−** zoom and **0** fits it to the width, while single-key shortcuts are on. The point under your pointer stays where it is, and a page zoomed past the pane scrolls both ways. The zoom stays as you turn the pages, and another document starts at Fit to width. The vault draws pages at 1,600 pixels on their long edge, so the zoom stops at 200%, where a page would start to blur; download the file to see the original. The review step of bulk upload has the same zoom.
- **Edit shows the document's pages beside the form (0.9.0).** From 768 pixels wide, **Edit** keeps the pages beside the form, as the document's page and the review step of bulk upload do, with the same line between them and the same zoom, so you can read the details off the page while you type them. An Essential's pages still ask you to confirm it's you before they are shown, and you can edit and save without opening them. On a phone, Edit is the form alone, as before.

## [0.9.0-dev.21] - 2026-10-29 — every reading within 1 GB, as every PDF drawing is

### Security

- **Reading a page for its words can no longer make the server run out of memory (0.9.0, from 0.8.0-rc.2).** Tesseract, which reads a page's words, had no memory limit of its own. A photo was already safe: it is drawn small and grey under ImageMagick's limits before it is read, and a picture too big, such as a 750 KB PNG of nothing 16,000 pixels square, is refused first ("picture refused"). But a PDF's page was read at the size the PDF gives it: a 3 KB PDF of one page 100 inches square was drawn 15,000 pixels square and took Tesseract 2,354 MB to read. **Each reading now has 1 GB of memory at most,** as each run of the PDF tools already had: such a page is not read ("ocr failed") instead of taking the server's memory. Every reading is held to it, for a filed document, a file in your uploads, a page read again, and the Reading check. No real page comes close: the largest a photo is read at, 4,700 pixels square, takes about 330 MB, and a 108 megapixel phone photo reads as before.

## [0.9.0-dev.20] - 2026-10-27 — a soft dark theme

### Added

- **A soft dark theme, and Auto / Light / Dark (0.9.0).** The web app now has a dark theme in calm slate blues, not black: a slate page, cards a little lighter, soft light text, the family's green lightened for buttons and links, and warm amber and rose for warnings and problems. Every word and control passes WCAG AA in both themes. Choose it in **Settings → You → Appearance**, or quickly from your name's menu at the top right: **Auto** (the default) follows your device's light or dark setting and changes when it does; **Light** and **Dark** stay as chosen. The choice is kept on this browser only, nothing is sent to the vault, and the page is drawn in the right theme from the first moment, with no flash of light. Scans, page previews and the two-step sign-in QR code are always shown as they are, on white. The pages people outside the family open (a share link, a request to send documents) and the sign-in pages follow the device's setting, or this browser's choice if it has one.

### Changed

- **Focus rings are drawn in full colour everywhere.** A few controls (a section's fold, a document's disclosure, the crop frame) drew their keyboard focus ring in a pale green that was too faint to see easily; they now use the same solid ring as everything else.
- **A self-hosted vault's page policy allows one inline script by its hash.** The few lines at the top of the page that choose light or dark before anything is drawn are allowed by their SHA-256 hash in the `Content-Security-Policy` that the web container sends; nothing else inline is allowed. A proxy that rewrites the page's HTML changes that hash, and the dark theme is then drawn light for a moment as a page opens.

## [0.9.0-dev.19] - 2026-10-26 — the row menu above the table header

### Fixed

- **A row's ⋯ menu is no longer hidden under the Documents table's header (0.9.0).** On a row near the bottom of the table, the menu opens upwards, and the table's header row was drawn over part of it, hiding items such as **Who can see it**. The menu is now always drawn on top of the table, its header and its pinned columns. So is every panel and question it opens, such as **Who can see it**, **Add to a collection** and **Move to the Trash?**, together with the shading behind them.

## [0.9.0-dev.18] - 2026-10-25 — Settings in three groups, at full width

### Changed

- **Settings in three groups, a menu you can widen, and every page at full width (0.9.0).** The Settings menu is now three headed groups, each section with an icon: **You** (Your account, Notifications, Your computers, Your data), **Household** (Privacy, Time zone, Kinds of document, Tags) and **Server and reading · owners** (Storage, Email in and out, Scanner folder, Reading and the check). The For owners page is gone: its pages are in the menu itself, and the storage page is now headed **Storage**, with "Where your files are kept" beneath. **Email, in and out** is one page in two parts, where email comes from and email in; **Reading and the check** is one page with the reading model and the local AI, then the Reading check. Every old address still works: `/settings/email`, `/settings/email-in`, `/settings/reading` and `/settings/reading-check` open the page at their part, and `/settings/owners` opens Storage. Someone who isn't an owner opening either part's address is told once for the whole page: "Only an owner can change the vault’s email settings." or "Only an owner can change how the vault reads papers." Each person sees the same sections as before, and a group appears only when it has a section for them. On a phone, Settings lists the three groups with their headings. From 768 px, drag the line between the menu and the page, or focus it and use the arrow keys, to make the menu between 200 and 360 pixels wide; your device remembers the width for you. Until you change it, the menu starts at 200 pixels on a window 768 to 1023 pixels wide, and at 248 from 1024 pixels. Every Settings page now uses the full width beside the menu, as Notes and Documents do. Fields, paragraphs and buttons keep a comfortable width of their own.

### Fixed

- **An end time on the night the clocks go back is the earlier one (0.9.0).** When the clocks go back, one hour of the night happens twice (in London on 25 October 2026, 01:00 to 01:59 comes round again). An end chosen in that hour, for a share link, a request for documents, a lock on someone's access, or anything else set on the family's clock, now means the first time round, which is the shorter and safer reading. Before, it meant the second time round, an hour later, so "in two minutes" could be taken as an hour and two minutes away. On the night the clocks go forward, a time that never happens (01:30 in London on 29 March 2026) is moved on by the missing hour, to 02:30. This now works the same way in every time zone; before, in a time zone behind UTC, such as New York, it was moved back instead.
- **Add a computer no longer names the wrong computer as just paired.** If **Add a computer** was pressed before the list of your computers had loaded, a computer you had already paired could be shown as the new one. The vault now checks which computers are already paired just before it makes the code.
- **A PDF can no longer make the server run out of memory with a picture inside it (0.9.0).** A photo, a scan, a thumbnail and page previews already refuse a JPEG that would have to be held in memory whole (one saved in many passes, such as a progressive JPEG) when it is too big. JPEGs inside a PDF are now held to the same rule before a page is read or drawn: a 3 KB PDF holding such a picture took about 2 GB to draw, and is now refused in about a tenth of a second ("ocr: picture refused", and no previews). The check reads each picture's own bytes rather than what the PDF says about it. It covers the pictures on a page, in the page itself and in the forms and annotations it draws, including PDFs encrypted with an empty password. A PDF whose pictures cannot be listed is refused too. **What protects the server in every case is a new limit: each run of the PDF tools has 1 GB of memory at most.** A picture the check does not see (one inside a pattern or a Type 3 font's glyph, under a second filter, or in JPEG 2000 or JBIG2) draws blank instead of taking the server's memory. That blank is silent, so a page that truly needed more than 1 GB to draw would come out blank with nothing said; no real document comes close (an A0 page drawn for reading takes 250 MB). Ordinary PDFs, scanned or not, read as before.

## [0.9.0-dev.17] - 2026-10-24 — one action row on a note and a document

### Changed

- **One row of actions under a note and under a document (0.9.0).** The controls under a note, and at the bottom of a document's page, are now one row of matching buttons: **Download**, a document's **History** beside it (with how many versions), **Who can see it** (with who, such as "Everyone", on the button), **Tags** and **Collections** (each with how many), **Share a link** (with how many live links, when there are any), and **Move to the Trash** at the far end. Download works straight away; each of the others opens its section in a panel just under the row, one at a time. Press the same button again, or Escape, to close it. Your device remembers which section you left open, for notes and for documents separately. A link ending in `#share`, `#tags`, `#collections`, `#history` or `#who-can-see-it` opens that section. Edit stays where it was. Each person sees only the buttons for what they can already do, and on a phone the row wraps, with Move to the Trash on a line of its own.

### Fixed

- **A collection with no checklist no longer shows an empty Checklist section.** Fill from a checklist is one of the collection's buttons, beside Add documents and Share this collection, until a checklist is kept; then the folded Checklist panel takes its place.

## [0.9.0-dev.16] - 2026-10-24 — a collection as the Documents table

### Changed

- **A collection's documents are now shown in the same table as Documents (0.9.0).** On a wider screen, a collection's page lists what is in it in the Documents table: its columns (with Columns to show or hide them), sorting by a column, filters, boxes to choose several documents, the bar for those chosen, and a ⋯ on each row that stays in view at the right edge. On a phone it is the usual list, with Filters and Select. The vault works out what the table shows: the documents in that collection the reader can see, counted the same way as before. Another member's Only me document is never shown or counted, and nothing in the Trash appears. The person who made a collection still sees which members of its audience can't see each document, now in a **Not seen by** column next to the title. The **Collections** column starts hidden there, since every row is in that collection; it can be shown from Columns, and a collection's columns are remembered separately from Documents'.
- **Every row of the Documents table has a ⋯ (0.9.0).** It stays in view at the right edge and offers what the ⋯ on the phone list offers: Open, Download, Edit details, Share a link, Who can see it, Add to a collection, Essential, a new version and Move to the Trash. What it does is said above the table.
- **A collection's checklist is folded away (0.9.0).** It is now a panel that opens, folded by default, so the documents come first. Its line gives the status, for example "Checklist · 6 of 7 found · 1 new match". Each person's device remembers whether they left it open on that collection. With no checklist yet, **Fill from a checklist** is where it always was.
- **Removing a document from a collection is as easy as adding one (0.9.0).** The collection's maker can choose **Remove from this collection** in a row's ⋯ or in the bar for chosen documents (or Select, on a phone). The document is removed straight away, with no question first, and a message offers **Undo**, which puts it back. Removing never changes the document itself, which stays in the vault and in any other collection. As before, only the collection's maker can remove documents from it.
- **No longer needed is now set with a document's details (0.9.0).** **Edit details** has a **No longer needed** switch. Turning it on shows two optional fields: why, and what replaced it, picked the same way the dialog picks it. Turning it off makes the document needed again. Both are saved with the rest of the card. Edit details is now the only place on a document's page to set it: the setting is no longer on the page itself (beside Download), in the ⋯ menus (Documents, search, collections) or in the Documents bar for chosen documents. Once a document is marked, its page banner still offers **Needed again** and **Change why**. **Not needed any more** beside a reminder, the Documents status filter, the export and the API are unchanged.

### Fixed

- **The Settings menu keeps a focused link on screen.** On a long Settings page, the menu beside it could be taller than the window, so tabbing reached links scrolled out of sight. It now stays no taller than the window and scrolls within itself, bringing the link you tab to into view.

## [0.9.0-dev.15] - 2026-10-24 — an optional local AI reader

### Added

- **An optional local AI reader, off by default, on your own server (0.9.0, R4).** Whoever runs the vault can point the worker at a small language model on the same server or a machine on the network they control (best the same host, or over https) — an Ollama-compatible endpoint, `FDV_LOCAL_AI_URL` and `FDV_LOCAL_AI_MODEL` in `.env`, never set from the web — and the compose file has an optional `ollama` service for it (`docker compose --profile local-ai up -d`, never started otherwise; on a network of its own with the worker alone, no port published, its models in a volume of their own). An owner turns it on for the household in **Settings → For owners → Reading**, which says which model at which address and whether it answered, lists what is sent, and has a **Test** (a one-line question of its own, none of your papers, and how long it took). Turned on, it reads everyone's uploads: whoever adds papers many at a time is told so there ("Read by the household's local AI, on ollama:11434"). **What it is sent:** the start of the words of every paper anybody in the household adds many at a time (6,000 characters at most, fewer for dense text), Only me papers included; when the Reading check runs with it on, the words of the filed documents the owner running it can see; and the household's kinds and the first names of the family the uploader may file for (a teen, themselves alone; whole names where two share a first name). Its server may keep that in its own logs. **It is one more cue, never the decider:** what it suggests is marked "suggested by the local AI" and the card waits at Check; where it reads a paper differently from the rules, the card keeps the rules' reading and says so ("The local AI reads it as a passport"); it never makes a card Ready, alone or with anything else, and on a card the rules make Ready it fills nothing in; accepting what it suggested teaches the vault's rules and layouts nothing — an issuer it suggested included. Its answer is read strictly — one fixed form, a kind and a name from those offered, nothing else, no invisible or control characters — and each value must be on the page, whole word by whole word, and is kept as the page writes it, so instructions written on a paper change nothing. Slow or down, a paper is read without it within its time (`FDV_LOCAL_AI_TIMEOUT_SECONDS`, 120) and says so; after three failures in a row — nothing answering, a server error, or no answer in a paper's whole time — it rests for five minutes. One paper at a time, the family's before the Reading check's, which runs with it when it is on. The vault's log says how long, never a word. Migration 0081. Measured in docs/smart-exit.md, "A local AI (R4)".

## [0.9.0-dev.14] - 2026-10-24 — a document can be no longer needed

### Added

- **No longer needed: keep a document, and silence its expiry (0.9.0).** An EAD card made unnecessary by a green card can stay in the vault — read, found, shared and in its collections as before — without anybody being reminded to renew it. **Mark as no longer needed** is on a document's page, in its ⋯ menu wherever it is listed, in the Documents table's bar for many at once (one reason and replacement for all; those not yours to change are left and named), and beside a reminder in Needs attention (**Not needed any more**, where a reminder's email and notification lead): a small dialog asks why (optional, up to 200 characters) and what replaced it (optional: a document you can see, found as you type, the same person's offered first). Its reminders are resolved at once, with no email, notification or digest line, and none is made while it stays so; it leaves Needs attention, Home's attention cards and the expiring and expired counts, and its status says **No longer needed**. Its page says "No longer needed since 23 Oct 2026 · Replaced by Green card · Needed again"; **Needed again** brings its reminders back as its dates say now. The Documents table filters by it (shown under Any status, never among the expiring or expired). A checklist line asking for a "current" or "valid" document passes it by; a plain line still finds it, with "No longer needed" beside it. Adding a new version to one asks whether it is needed again, and never makes it so by itself. Whoever may change a document marks it (a teen only their own; never a viewer or a guest), and the database holds the same rule. A replacement you may not see — somebody else's Only me document — is shown as "another document", never by its name; on an Only me document, why is kept sealed where its notes are. Changing why later keeps what you did not touch — a replacement you may not see stays as it is. **Needed again** brings back the same reminders, so a snooze is kept and nothing already sent is sent again. A household export says it too: since when, why, and what replaced it where you can see that. Marking it, and marking it needed again, are in the activity log. Older phone apps keep working: they show the document by its new status's words and get no reminders for it, because the vault makes none. Migration 0082.

## [0.9.0-dev.13] - 2026-10-23 — a small reading model for kinds

### Added

- **A small reading model for kinds, run on your server (0.9.0, R2).** Beside its hand-written rules, the vault now reads the papers you add many at a time — Add → Many documents, the scanner folder, email in, a paired computer — with a small text classifier of its own: under a megabyte of weights in the worker, plain arithmetic in a fraction of a millisecond a page, no network, no AI service, nothing sent anywhere. It was trained only on made-up papers written for it (scripts/reading-model-corpus.mjs). It is one more cue, never the decider, and it never makes a card Ready: where the rules cannot tell what kind of document a paper is, it may suggest one — "suggested by the vault's reading model" — always for you to check, with the paper's dates read for that kind; where it reads the paper as something else than the rules do, the card waits for a look ("Kind unsure: the vault's reading model reads it as a bill"). It never overrides the folder a file came from, nor what the vault learned from your own corrections, without the card waiting for you; it knows only the vault's built-in kinds, never your own or a hidden one. On the made-up papers the vault is measured on, papers needing typing fell from 54 to 38 of 115 (with folders) on one held-out set, and from 38 to 33 of 84 on another, where with learning on it is within noise (15 to 14); no card was wrongly Ready (docs/smart-exit.md, "Reading model (R2)", which also says why the first measurement was withdrawn). The Reading check on your own papers is what will say whether it helps: owners can turn it off in **Settings → For owners → Reading** and compare. That page also says when the worker could not load the model. Migration 0079.

### Fixed

- **A payslip that mentions a P60 is no longer Ready as a tax form.** "Keep your P60 safe" on a payslip made the vault read it as a P60, sure of it. Now a P60, a P45, a W-2 or a 1099 named on a page with a payslip's own pay for the period — by its name, or by its title ("Your Form W-2 for 2025 will be available in January") — leaves the card waiting for a look; a certificate without a payslip's pay ("P60 End of Year Certificate") is a tax form, as before.

## [0.9.0-dev.12] - 2026-10-23 — storage keys named plainly, and path style under Advanced

### Changed

- **Adding a place for the files names a key's two halves as your provider does**: "Access key ID" and "Secret access key", or Backblaze's "Key ID (keyID)" and "Application key (applicationKey)", or MinIO's "Access key" and "Secret key". It also says which is which: the first names the key, like a user name; the second is its password, shown once when you make the key and kept encrypted.
- **How the bucket is addressed is shown under Advanced** on the same form: path style (`address/bucket`, as MinIO and "Something else" use) or virtual-hosted style (`bucket.address`, as the hosted providers use). It follows the provider you pick unless you change it, for a MinIO set up with a domain for its buckets, or a provider that needs the other way.

## [0.9.0-dev.11] - 2026-10-23 — the family's time zone

### Added

- **The family's time zone, set in Settings or by `FDV_TIMEZONE`, and every time shown in it (0.9.0, TZ).** Every time the vault shows — when something happened, when a link ends, when a note was edited, when a sign-in is locked until — is on one clock, the family's, for everyone in the family, whatever zone their own browser is in (the times on the share and upload pages people outside the family open are on their own clock, its zone named). Where a browser's zone differs from the family's, each time says which clock it is on, "5:25pm BST" (or its offset, "GMT+5:30", where a zone has no short name); in the same zone nothing is added. Emails and notes read outside the app always name it. A date without a time — an expiry, a birthday, the day a reminder falls due — never moves with any zone. **Settings → Time zone** shows the zone, its offset and its time now, and what it affects; an owner finds another by name or offset, or takes this browser's zone in one click, or goes back to the server's default; everyone else reads it there. Reminders and digests arrive at their hour on the new clock from the next round; a link's end, a lock's, a guest's are moments and keep them, only said on the new clock. The change is in the activity log ("changed the family’s time zone from Europe/London to the server’s default (UTC)"). Whoever runs the vault sets the default for a family that has not chosen one, `FDV_TIMEZONE` in `.env` (an IANA name, for the API and the worker; UTC unless set; a name that is not a zone stops both at start). There is no per-person zone. Migration 0080.

### Changed

- **Only an owner changes the family's time zone.** `PUT /api/v1/profile` with a `timezone` from an adult is now refused; the database holds it too (0080).
- **Upgrading:** a household's time zone was `UTC` unless an owner set another through the API. A household whose activity log shows an owner set it keeps what they set, `UTC` included; any other `UTC` becomes "not chosen", so the family follows `FDV_TIMEZONE` — which is UTC until you set it, so nothing moves until then. A household whose owner chose UTC itself keeps UTC, and does not follow an `FDV_TIMEZONE` set later; an owner there moves it with "Use the server's default". A zone is an IANA name, kept as the server spells it (`europe/london` is `Europe/London`); an abbreviation or an offset (`EST`, `+05:30`) is refused, by the API and in `FDV_TIMEZONE`. A zone changed over a weekend can skip that week's Sunday summary.

## [0.9.0-dev.10] - 2026-10-23 — a checklist finds by title, and knows EAD

### Fixed

- **A checklist finds a paper by its title too, knows an EAD card, and reads "mansoors" as Mansoor's.** A checklist of "mansoors passport / mansoors ead" found the passport and not "Mansoor's EAD Card": "ead" named no kind, and titles were never looked at. Now a line that names no kind — or whose kind finds nothing at all — is looked for by its own words in the titles of the documents you can already see (each word whole, whatever its case, accents or plural; never somebody else's Only me document, never the Trash), keeping to the line's person and years: one found, for a line that asks for one, is ticked and said back as "Found by its title: Mansoor's EAD Card"; several are offered unticked, "Choose which"; none leaves the line Not understood, to choose its kind as before. The saved checklist looks again the same way whenever its page opens. At most 20 lines of a checklist are looked for so, in one load of your newest 2,000 documents. The papers of US immigration are a visa's, in a checklist and in a folder's name: EAD, EAD card, employment authorization (or authorisation), work authorization, I-94, I-797, advance parole, permanent resident card and PR card ("approval notice" and "travel document" are not: they mean a loan's letter or a passport as often). And a name without its apostrophe says whose: "mansoors passport" and "Mansoors EAD" are Mansoor's, as "Mansoors documents" is a heading for him, when "Mansoor" is somebody you may choose and "Mansoors" is nobody; a name that ends in "s" never loses one ("Chris", "James"), and "james passport" is James's when the rest of the line says its kind.

## [0.9.0-dev.9] - 2026-10-23 — Start from a checklist as a panel that opens

### Changed

- **Start from a checklist is a panel that opens,** on Make a collection: a box with a list mark, its name, a line saying what it does, and an arrow at the end, so it reads as something to open rather than a passing link. Its text box is called "Your checklist". Folded again, the list is kept but not used.

## [0.9.0-dev.8] - 2026-10-23 — scans read better

### Changed

- **Scans read better: turned, straightened, cleaned, and read in their columns (0.9.0, R3).** A scanned page or a photo of a paper is now read with where each word is on the page, and laid out in its rows as a PDF's own text is, so a label keeps the value beside it — "Payment due by 29/04/2026" — however far apart the page sets them, two-column pages included; what the vault learns of a sender's layout (R1) sees a scan as it sees a downloaded PDF. A page read well the first time is read once. One read badly is looked at again: a page upside down or on its side is turned the way up Tesseract's orientation model says (the worker image now has it, `tesseract-ocr-data-osd`), or, without it, the way that reads best on a small copy; a crooked one is straightened; a phone photo's shadow and uneven light are evened out; small letters are made bigger; a grainy page is cleaned; and the second reading is kept where it reads clearly more. In dates and sums only, characters OCR reads for digits are put right ("2O26" is 2026, "l2/05" is 12/05) — never in a word, a name or a number like a reference — and a date so put right is never Ready on its own: an expiry is offered unsure, and an issue date says "A date read from unclear digits", so the card waits for a look. And where a page says when it ends but the date could not be read — a fixed-term contract, a will, a logbook or a deed, which need no expiry — the card waits for a look ("Expiry on the page, not read"), never Ready, whichever of those kinds the card is given, by the pages, the batch or by hand; as it does where the pages read an end date for another kind than the card's ("Expiry on the page, read for another kind"). A photo is turned upright by the camera's own orientation before it is read, a phone's high-resolution photo (108 megapixels) is read shrunk as it is decoded, and a picture bigger than the vault's limits — or a JPEG that would take far more memory to decode than its size says, or whose header cannot be read — is refused from its header before it is read ("picture refused" in what the vault says of a filed document); the same check now comes before a person's photo, a thumbnail or page previews are made from an uploaded JPEG. The second look at a page has 45 seconds in all, and a step of it that fails keeps the first reading rather than losing the page's words; after half a filed document's 8 minutes its remaining pages are read once, and past them the pages read are kept, and it says how many were not. A scanner's TIFF is drawn a page at a time as it is read. Slower on pages that read badly, a few seconds each; measured on a new set of made-up scans (docs/smart-exit.md, "Scans (R3)").

## [0.9.0-dev.7] - 2026-10-22 — a note's Edit beside its title

### Changed

- **A note's Edit is on its title's line**, at the right, and a thin line now separates a note's words from what the vault says of it (who edited it and when, Download, the Trash, who can see it, tags, collections and sharing). While the note is being edited, Edit steps aside for Save and Cancel below the editor.

## [0.9.0-dev.6] - 2026-10-22 — Notes, with a real formatting toolbar

### Added

- **Notes (0.9.0, N1).** **Notes** in the left bar: what the family knows and keeps nowhere else — where things are, how things work, who to call — and a safer way than an email to send some of it outside the family. It is not a to-do or chat app, and not a password manager: a note that looks as if it holds a password or a PIN says so before it is saved (never refused). From 768 px the notes are listed beside the one that is open, each with its title, when it changed and its first words; find within them, and **New note**. The list is as wide as you drag it (or move it with the arrow keys), remembered for each person on that browser. A note opens to read; **Edit** writes it, title and words, with **Save** and **Cancel**; leaving with something unsaved asks first, and a note somebody else changed meanwhile is shown beside yours, and saving over it is a choice of its own. On a phone the list and the note are two screens. A note with no title is kept with none (nothing of its words is copied into the title, which is never sealed, should the note be made Only me) and is named by its first words wherever you can read them: on Notes, in Documents and in a search. Beside an Only me note's title, and as a note is made Only me, the app says that titles are not sealed. Saving a note's words never puts back a title somebody else changed meanwhile, and both renaming it is shown as a change of theirs. The browser's Back (and a phone's back button, twice in a row too), the search box and Sign out ask before leaving something unsaved, as links do, and nothing of the note's page is left behind on the history: Back after making a note goes to where you were, not to an empty New note. Words with no-break spaces (which Chrome types for a run of spaces) are found as plain spaces. A note is a document without a file, of the built-in kind "Note", so it has everything a document has: who can see it (Only me sealed as Only me documents are), tags, collections, a link to send it (read on the page: there is no file to download), search (the private pass for Only me too), the activity log, the Trash, export (a Markdown file each, in `Notes/`), backup and restore. It never takes a file: uploads, captures, the Inbox and a request's files are refused for it. A note opened from Documents or a search opens on Notes. A note's kind is never offered or suggested for a paper (not from a folder's name, the pages, an Inbox item, a batch or the Add card), nor listed in Settings → Kinds of document, and a note is offered no "Add a new version". A collection's link gives its notes, read on the page, and never anybody's Only me note; a link with a PIN or a code says nothing of being a note before it is unlocked. In an export, anything a Markdown viewer would draw as HTML is written with a backslash before it (any backslash of the note's own just before it doubled, so it shows as written and never undoes the escape). Migration 0078 adds the kind.
- **A real formatting toolbar**, for notes and for a document's **Add a note / Edit note** alike — one editor, which replaces the row of buttons and the Write/Preview switch. What you see as you write is what the note says. Grouped icon buttons with a line between groups: bold, italic, underline, strikethrough; Normal text or Heading 1–3 (a menu); bulleted list, numbered list, checklist; link, quote; clear formatting. Each has a tip with its shortcut (Ctrl+B, Ctrl+I, Ctrl+U, Ctrl+Shift+X, Ctrl+Shift+0–3 (AltGr is never a shortcut, so @, # and } type on every keyboard), Ctrl+Shift+8/7/9, Ctrl+K, Ctrl+Shift+., Ctrl+\; ⌘ on a Mac) and looks pressed when the words at the caret are so. It is one stop in the tab order; the arrow keys, Home and End move along it. Ctrl+Enter, or a click on its box, ticks a checklist's item, and a screen reader hears each box as a checkbox, "Done", ticked or not. Opened and saved, a note keeps what it says: a plain item in a list of to-dos stays plain, a list numbered from 0 stays so, and addresses with brackets, no-break and zero-width spaces are kept as they were. A link goes only to a web address or an email. Whatever is pasted is read into a note first: its words and a note's marks go in; scripts, styles, pictures, frames and forms do not.

### Changed

- **What a note may say grew by what the toolbar makes:** headings of three levels (`# `, `## `; until now only `### `), quotes (`> `), ~~struck~~ and ++underlined++ words. A note written before reads as it did — a level-3 heading looks as it always has — except that a line of one of those shapes now reads as one (a line starting "# " or "> ", words between `~~` or `++`). The phone shows the new marks as the characters they are until it is updated. Opening a note to edit and saving it unchanged sends the words exactly as they were.

## [0.9.0-dev.5] - 2026-10-22 — the vault learns your repeat senders' papers

### Added

- **The vault learns each sender's papers from your corrections (0.9.0, R1).** Most of a family's papers come from the same senders month after month — the bank, the surgery, the council, the insurer — laid out the same way each time. Beside what it already learned for each sender (the kind, and whose it is), the vault now learns the layout of their papers from the ones you accept: its headings and labels, and which label carries the date or the number you filed — "Payment date" is the due date, for this sender. The next paper laid out the same way is read right, its dates included, marked "suggested · learned from your earlier papers from Northgate Water". It is trusted once you have confirmed it 3 times and never chosen differently, at least once by putting a card right, or by accepting what the pages themselves read on a card that was waiting for a look; **Accept all Ready** teaches it nothing, what the batch's defaults filled in teaches it nothing about whose a paper is, and accepting what it suggested itself, unchanged, teaches it nothing at all — so a paper filed wrongly once is not made right by being accepted as suggested again and again. Whose it is, it is sure of only on a paper with the same account number as the ones you filed for that person (the number is never kept, only a fingerprint of it under your own key), so a second account at the same bank, a husband's or a child's, waits for a look — until it has learned whose that account is: where you file one bank's statements for several of the family, an account filed for one person on 3 papers, and for nobody else, makes the next statement on it theirs, sure. Those are your own uploads' lessons: filing your husband's statements teaches your vault, not his. What it learned for a sender — a person it has been sure of before included — is never sure on a statement whose account was never filed for that person. And a sender may send more than one kind of paper — a surgery's letters and its repeat slips: on a paper laid out as one it has seen before, what it learned of the sender is sure only if it has learned that layout well too, so one slip filed as a letter by mistake does not make the slips after it letters. Anything less, a paper only nearly like the others, or one whose sender is named only in part, is shown unsure, for a look. Where what it learned disagrees with what the page plainly says, the page's stands and the file waits for you, never Ready. A layout keeps only the sender and the labels and headings of the page, in everyday words from a fixed list — never a value beside a label, a name of the family or of a guest, an addressee's lines, a number, an amount or a date from the page — sealed under your own key: yours alone, used only on your uploads, listed under Inbox → What the vault has learned from you, and gone with Forget all. Measured on the Smart exit's papers in the order they came (docs/smart-exit.md, "Learning"). Migration 0075.

### Changed

- **A statement or a bill is no longer offered as a new version of the last one.** Each paper of a kind that comes one after another — a bank, investment or credit card statement, a payslip, a bill, a tax form or tax return, a letter or record from the surgery or hospital, a school report — is a document of its own, so the Inbox no longer says it may be a renewal of the one before (by its account number, or by its kind, person and sender), and no longer waits at Check for that reason. The same file twice is still "Already in the vault". Passports, licences, visas, insurance policies, vehicle papers, prescriptions and the like are still offered as renewals. `GET /document-types` says which kinds are like this (`periodic`).

## [0.9.0-dev.4] - 2026-10-21 — a collection from a checklist

### Added

- **A collection from a checklist (0.9.0, C1).** On a collection's page, **Fill from a checklist**, and on Make a collection, **Start from a checklist (optional)**: paste the list you were given — "Documents for Mansoor / W2 for 2025 and 2024 / Last 3 pay statements / Last 2 bank statements" — and the vault reads it with plain rules (no AI), says back what it understood of each line ("3 most recent pay statements, Mansoor’s"), and shows the documents it found, ticked, with their title, date and person, and what is missing ("Found 1 of 2"). A heading names whose a part is ("Documents for Richa", "Richa:", "Mansoor and Richa:" for either of them, "Joint" or "Family" for anyone's); a name two of the family share, or somebody who is not one of you ("my wife", "Grandma's passport"), is asked about, never guessed. It reads months ("for May and June", "Jan–Mar 2026"), "dated within 3 months", "2024/25", "W-2s" and "Two years of W-2s"; a run of ten years or more, or a count past 24, is said back rather than guessed. A line it cannot read says "Not understood": choose its kind, whose and how many, or skip it. A document with no date — or a tax form with no tax year, in its details or its title — is offered to check, never ticked. A line naming a form ticks only documents whose title names it. An investment line also offers your bank statements, unticked, since investments were filed as bank statements before 0.9.0. Nothing goes in until **Add all found**, and then only what is ticked; for a collection shared outside the family it says so and asks first. An Only me document is found but not added, nor counted as found, for a collection others see. **Ask for the missing ones** shows what the sender will see — the title "Documents we need" and each line, every name changeable — before Ask for documents opens with them. The checklist stays on the collection, for the family who see it (never a viewer, a guest or a link), and is matched again whenever the page opens, offering what newly matches without adding it.
- **Two new kinds:** pay statement / payslip and investment statement, both Financial and Adults only. The vault suggests them from a document's own words only with their own marks (an amount of net or gross pay; holdings and their value), never a payslip for an employment contract, and is unsure — Check, never Ready — when the marks of a bank statement or a tax form are there too. A household that already made a kind of its own by one of these names keeps using it: the new built-in is hidden for it in Kinds of document, where it can be shown again.

### Changed

- The bank's own kind is called **Bank statement** (was "Bank / investment statement"): investment statements are a kind of their own now. Your documents of it are unchanged; move any investment statements yourself if you want. Migration 0077 adds the two kinds and the checklist.

## [0.9.0-dev.3] - 2026-10-21 — the scanner folder and the mailbox set from Settings, and kept scans

### Added

- **The scanner folder chosen in Settings (0.9.0, O1).** Settings → For owners → Scanner folder has a path picker: browse the folders the server set aside for scanners, or type a path inside them, and **Verify** it — the worker says, check by check, whether it is there and is a folder, is inside those folders with no link out of them, is none of the vault's own folders (where it keeps files, its database, its temporary files, the app) nor a folder above one, whether the vault can see into it, make a file in it, move it and delete it (a hidden test file, removed afterwards), and how much room there is. The choice overrides `FDV_WATCH_DIR`, which stays the default. A new setting, `FDV_WATCH_ROOTS` (comma-separated, `/watch` by default), names the folders mounted into the worker that may be chosen inside. A folder outside them, or one of the vault's own, is refused when it is saved and again by the worker every round.
- **Kept scans.** Once a scan is safely in the vault it is moved to the scanner folder's `processed/<date>/` (the household's date, its subfolders kept, never over another file: "scan (2).pdf"), and deleted after the number of days an owner sets, 0 to 365 — **7 unless you change it** (0 for a scanner folder set up before the upgrade); 0 deletes it at once, as before. Settings says beside it: "Scans kept here are not encrypted until they're deleted; anyone who can open the server's folder can read them." `processed/` is made for the vault alone (0700) and never taken from.
- **The email-in mailbox set up in Settings.** Settings → For owners → Email in → Set up the mailbox: the IMAP server and port (993), the sign-in and its app password, the folder (INBOX), what happens to an email once its attachments are in (moved to Filed, or deleted), the provider's authserv-id ("Gmail: mx.google.com") and how often it is checked. It overrides the server's `FDV_MAIL_IN_*`, which keep working. The app password is kept encrypted under a key of its own derived from the master key, and is never shown again (only that one is set), logged, or put in an export. **Test the mailbox** signs in, opens the folder read-only and says how many messages are there, whether the server can move and delete one email alone (MOVE, UIDPLUS), and a hint at the provider's authserv-id from the newest emails' Authentication-Results headers, which are all it reads — without moving or marking any email.

### Changed

- **Kept scans are off for scanner folders set up before the upgrade.** A household that already has the scanner folder set up keeps 0 days after upgrading, so its scans are still deleted at once, as before; an owner can choose to keep them in Settings → For owners → Scanner folder. A scanner folder set up from now on keeps them 7 days unless an owner changes it.
- **`/data` can't be the scanner folder, nor anything under it**: it is the vault's own volume (files and backups). Mount the scanner folder at `/watch`, or under a folder named in `FDV_WATCH_ROOTS`.
- The scanner folder's worker now knows a file by its change time and size as well as its device and inode, before it reads, keeps, moves aside or deletes it: a file given the very inode of one just deleted (Linux reuses them at once) is never taken for it.
- **The O1 review's fixes** (before 0.9.0 is tagged):
  - The mailbox's app password is kept for its server, port and sign-in alone: change any of them and Settings asks for the app password again ("Type the app password again for the new server."), so a saved password is never sent to another server. Saving the mailbox asks you to confirm it is you, and the activity log says whether the server or the sign-in changed, never what to.
  - A mailbox set up in Settings must be on port 993 and at an address outside the server's own network (not loopback, link-local, private, carrier-grade NAT or Docker's): the worker checks every address the name resolves to each time it connects, and connects to the one it checked. Two new settings let an operator allow more: `FDV_MAIL_IN_ALLOWED_PORTS` (comma-separated, `993` by default) and `FDV_MAIL_IN_ALLOW_PRIVATE` (`false` by default). The server's own `FDV_MAIL_IN_*` are not limited. A connection that fails for any reason but a certificate is said as "couldn't reach", whatever answered.
  - Test the mailbox reads the Authentication-Results of the newest three emails, and suggests an authserv-id only when all three name the same one — as a hint, to check against your provider's documentation. It says that those headers were read, gives up after 15 seconds, and runs one at a time. A sign-in or a folder with a line break or a tab in it is refused.
  - The vault deletes only the scans it kept: it records each one, and nothing else saved into `processed` is ever touched, nor added. A `processed` folder the vault didn't make is never used (Settings says so, and scans are deleted once stored); the vault's own has a `.fdv-processed` file in it. Kept scans are deleted in time wherever they were kept, a folder chosen before included, while the vault may still use it; else Settings says how many are left there. Only the household with the scanner folder on decides how long scans are kept, and a folder another household on the server uses can't be chosen, verified or browsed.
  - The scanner folder is checked by its real path, and pinned for the round: a folder swapped for a link after it was checked is not looked in. Folders are compared by device and inode as well as by name, so one of the vault's own folders mounted inside the scanner folder (a bind mount) is never walked, and a folder inside one of the vault's own mounted elsewhere is refused. The worker refuses an `FDV_WATCH_ROOTS` folder that is `/`, or holds the vault's own folders, says so in its log and in Settings: never mount a folder above the vault's data volume into the worker.
  - Migration 0076 (edited in place) adds the records of kept scans (`watch_kept`), and keeps `mail_in_box()` to people signed in and the vault.
- **The O1 re-check's fixes:**
  - A kept scan is known by its device, inode, size and birth time where the file system has one, so a chmod, an antivirus, an extended attribute or Samba's DOS attributes no longer leave it behind. Where there is no birth time and its change time moved, it is left in place, never deleted, its record kept, and Settings says "N kept scans changed since they were kept, left in place".
  - After a restore, the worker counts the files in the vault's own `processed` folders that the restored records don't know (scans kept after the backup was made): Settings says "N scans kept before a restore aren't tracked", and the vault never deletes them.
  - The records of kept scans are the vault's alone: nobody signed in, an owner included, can read their file names. A restore checks it.
  - Test the mailbox closes its connection when it gives up after 15 seconds, and runs one at a time a household, whichever worker answers.
  - A mail server refused for a mailbox set up in Settings is said with the ports the server allows (`FDV_MAIL_IN_ALLOWED_PORTS`).
- Migration 0076 adds the folder chosen and the days kept to the scanner folder's setting, the household mailbox's own table (its password sealed; owners only), and the checks an owner asks the worker for (owners only). `rotate-master-key`, `repair-master-key` and a restore of a backup made under an older master key move the mailbox's password with the other sealed secrets.

## [0.9.0-dev.2] - 2026-10-19 — the Reading check

### Added

- **The Reading check** (0.9.0, R0), in Settings → For owners: see how well the vault reads your family's own papers. It reads again the last 10 to 500 documents someone filed through review (from Many documents or the Inbox, where a person checked the details) that you can see, with the reader as it is now, in the background and behind everything else, and counts how many it would have got right: Ready, Check, Not recognised, how many needed typing and how many were Ready but wrong, by kind — once without the rules it learned from corrections, the honest number, and once with your learning, on the documents you filed (on anybody else's it is the same as without), which is optimistic. Each check is compared with your one before ("Since 0.9.0-dev.2: needs typing 18 → 11"). Only what a person confirmed is scored: everything a Many documents card filed, and of an Inbox file only what its accept set (a detail changed by hand since counts as confirmed). Only the numbers are kept: no word of a document, no suggestion and no detail. A check is yours alone: another owner sees only that one of yours is running or finished, never its numbers nor when, and cannot cancel or remove it; one runs at a time in a household, behind everything else the vault is reading or drawing, its tools at the lowest priority. Cancelling lets go of the document being read at once, and of what it had read. Which documents needed typing is shown only for documents you can still see, and goes after seven days. Nothing is changed on any document, and nothing is learned. Documents filed through review before the upgrade count only while their batch or request is still in the vault (a batch goes 30 days after it was made); those whose batch had gone are not counted. For comparing releases on a test vault: `node apps/worker/dist/cli.mjs reading-check --household <id> [--n 50]` prints the same numbers, and nothing else, read by the general reader alone — no Only me document, anybody's, and no learned rules.
- A restore stops a Reading check that had not finished (an owner starts another).

## [0.9.0-dev.1] - 2026-10-18 — tags you can use

### Added

- **Tags you can use (0.9.0, T1).** A document's tags are chips on its page: add one there, with the tags already used offered as you type, take one off with its ×, and click one to see every document with it. A tag can be a detail too, written "label: value" — "locker: 12", "policy holder: Ahmed", "agent: Sam Lee" — for a one-off fact that does not deserve a field: it is shown "Locker · 12", found by its label, its value or the whole tag, and after "locker: " the field offers the values used before. Documents filters by a detail's label ("every document with a locker") as well as by a tag, and adds a tag to, or takes one off, the documents you choose — those you may change; the rest are left as they are, and named. **Settings → Tags**, after Kinds of document, lists every tag you can see with how many documents carry it, details grouped by their label, finds one as you type, and renames (into one that is there already: merged, once you confirm) or deletes one on the documents you may change, those in the Trash too, so that a deleted tag does not come back with a restore (5,000 documents at a time). Tags are seen and searched by everyone who can see their document, as they always were: the field says so, and a label that looks like a password or a PIN is pointed out before it is saved.

### Changed

- Tags are tidied as they are saved: trimmed, a run of spaces made one, and two that differ only in capitals kept once. A plain tag is still kept in lower case; a detail tag keeps its value as you wrote it ("Ahmed"). Tags already in your vault are unchanged, and one with ": " in it shows as a detail now. Too long a tag (more than 40 characters) or too many (more than 50 on a document) is refused in words. Migration 0073 adds two columns the database works out from the tags, for finding them whatever their case and by a detail's label; it copies nothing that is not in the tags already.

## [0.8.0-rc.1] - 2026-10-17 — the 0.8.0 exit, the release candidate for 0.8.0

The release candidate for 0.8.0, the next release after 0.4.5. There is no 0.6.0 and no 0.7.0: their candidates (0.6.0-rc.1, 0.7.0-rc.1 and 0.7.0-rc.2, below) never became releases, and everything in them is here (the owner's decision of 17 Oct 2026: one demonstration, for 0.8.0). This entry gathers, for someone upgrading from 0.4.5, everything since: the phone release (0.5.0), Phase 5 (0.5.1 to 0.6.0-rc.1), Phase 6 (0.7.0-dev.1 to 0.7.0-rc.2) and 0.8.0 (0.8.0-dev.1 to dev.8). The entries below it are the history, release by release. Once the owner's demonstration passes, 0.8.0 goes to `main` and the `latest` images move to it.

**Upgrading:** read "From 0.4.5 to 0.8.0" in the README first, rehearsed on a real 0.4.5 vault and on a 0.5.35 one. Back up, bring the compose files and the `docker/` folder beside your `.env` up to the release, rehearse the restore, then pull and start. Migrations 0022 to 0072 run by themselves (17 of them, from 0056, on a 0.5.35 vault). Two changes can break a 0.4.5 setup that uses the TLS overlay or a proxy of its own (below, under Changed).

### Added

- **A new layout for the web app.** A sidebar from 1024 px wide (icons alone from 768 px, and the bottom bar on a phone), a top bar spanning the window with search, Add and your account, and pages of their own for Documents, People, Collections, Needs attention, Inbox, Sharing, Activity and the Trash. Every page has its own title, Back returns to where you were, `/` goes to search and `n` to Add. The sidebar can be resized, and collapsed to its icons.
- **Documents as a table:** sort by any column, filter by person, kind, status, who can see it, collection and tag, and choose many to add to a collection, set where the originals are kept, change who can see them, or move them to the Trash. A document's page shows its details and its pages side by side.
- **Many documents at once.** Add → Many documents sends up to 200 files, or a whole folder, into Inbox → Your uploads. The vault reads each file and suggests what it is, whose, its dates, number and issuer, and how sure it is; **Accept all Ready** files the sure ones, with Undo for 5 minutes, and **Accept and next** goes through the rest. Only you see your uploads until you accept them.
- **The vault learns from your corrections** to your uploads, yours alone; **Forget all** removes what it learned.
- **Folder names suggest the details:** "Passports/Ahmed" suggests a passport, and Ahmed's; a folder name you don't use yet is offered as a tag. The folder is kept encrypted, for you alone.
- **Duplicates and renewals.** A file already in the vault says so, with **Discard this copy** first. A renewal — the same kind and number, or the same kind, person and issuer — can be added as a **new version** of the document it renews: the document keeps its history, its dates and number update, and Undo puts them back for 5 minutes.
- **Three new ways in, each optional:**
  - **the scanner folder:** a network scanner saves into a folder on the server, and each scan lands in one person's Inbox (`FDV_WATCH_DIR`; Settings → For owners → Scanner folder);
  - **email in:** the family emails documents to a household mailbox, checked over IMAP, and each attachment from a confirmed family address lands in its sender's Inbox (`FDV_MAIL_IN_*`; Settings → For owners → Email in);
  - **computers:** a family member pairs their own computer with the Family Documents Vault uploader (0.1.0), which sends each new scan from a folder there into their uploads; the computer's key can only send files (Settings → Your computers).
- **Inviting the family:** invite somebody as you add them (13 or over), from their page, or from Invite → Who is it for?; the owners are reminded when a child turns 13.
- **Two new kinds:** credit card statement (reminds you before the payment is due) and school report.
- **Kinds of document of the family's own,** with the fields the card asks for each, and reminders from any date a kind has, such as a bill's due date.
- **Notes** on every document, and **suggestions from a document's pages** for its empty details, one tap each.
- **Collections**, and **links to a whole collection**, which can follow it.
- **Share links that say more:** until a date and time, view only (each page marked with who it is for), a number of opens, and a second lock: a PIN, a password, a code emailed to them, or one browser only. Links keep their secret after `#`, out of every server's logs.
- **A public-only site** for share links and requests (`--profile public-only`, `FDV_PUBLIC_URL`), so people outside your network can open them while the rest of the vault stays inside it.
- **Ask someone for documents:** a write-only link through which the accountant or the solicitor sends files, which wait in Inbox → Files sent to you until you have filed or refused them.
- **People:** a profile for each person with their photo, details, identity details (sealed, with an Only me part) and documents; recording that somebody has passed away.
- **Guests:** someone outside the family, such as an attorney, can have a sign-in of their own, always limited and always with an end.
- **Owner powers,** each asking for two-step sign-in or a passkey: the view of somebody's sign-in, locking it, starting a password reset, signing somebody out everywhere, limiting what a viewer sees, a guest's sign-in, who sees identity details, and whether Only me documents may be shared outside the family.
- **Removing a document for good,** by an owner from the Trash, with a day's notice to whoever filed it.
- **The phone app's side:** scans filed once however the connection behaves, Essentials kept on the phone for when there is no signal, pages the vault draws itself, and notifications through UnifiedPush that name nothing. The phone app's 0.3.x adds **Send to my Inbox**, which needs 0.7.0 or later.
- **New settings,** none of them needed: `FDV_PUBLIC_URL`, `FDV_PUBLIC_HOSTNAME`, `FDV_PUBLIC_HTTPS_PORT`, `FDV_PUBLIC_HTTP_PORT`, `FDV_SHARE_MAX_DAYS`, `FDV_RATE_LIMIT_PER_MINUTE`, `FDV_OFFLINE_MAX_DAYS`, `FDV_PUSH_ALLOW_PRIVATE_ENDPOINTS`; and in 0.8.0 `FDV_WATCH_DIR`, `FDV_WATCH_STABLE_SECONDS`, `FDV_WATCH_INCOMPLETE_GRACE_SECONDS`, the `FDV_MAIL_IN_*` settings, `FDV_DEVICE_DAILY_BYTES` and `FDV_DESKTOP_DOWNLOAD_URL`. The README lists every setting with its default.
- **API:** the feature flags, routes and fields of all of the above; see the 0.8.0, 0.7.0 and 0.6.0 summaries in `docs/api-changelog.md`. Nothing an older app calls has gone.
- **Trying it out:** `scripts/demo-seed.mjs` fills a running vault with a made-up household — now with three of the family who don't sign in yet (one too young, one 13 today) — and with `--out` writes made-up files in folders: a Ready passport, two duplicates, next year's car insurance to add as a new version, a blank page, a bill and four clinic letters; with `--corpus`, the Smart exit's 200 papers.
- **The Smart exit, measured** (`docs/smart-exit.md`): no item the vault called Ready was wrong; on the 200 papers its rules were adjusted on, 6 needed something typed; on 115 held back, 53 did. The target, fewer than ten in two hundred, is met only on papers the rules have seen.

### Changed

- **With the TLS overlay, `:8080` answers this machine only,** and Caddy talks to the API directly. It needs Docker Compose 2.24.4 or later. A device that opened `http://<server>:8080` beside the Caddy name uses the `https://` address instead. _(Can break a 0.4.5 setup.)_
- **`FDV_TRUST_PROXY` defaults to `network`:** the vault takes nobody's word for a visitor's address but its own web server's and Caddy's. A reverse proxy of your own in front of `:8080` is recorded as one address for everybody. _(Can break a 0.4.5 setup.)_
- **After a restore,** every share link, request and sign-in but the owners' is paused until an owner turns it back on, in After a restore (from Home), which needs the owner's two-step sign-in or a passkey; every paired computer is removed.
- **Settings → Household is now Settings → Privacy** (the Only me rule, and Family: who sees identity details), and **Kinds of document is a section of its own**, after it. `/settings/household` still opens Privacy.
- **Age decides the role** of an invitation: nobody under 13 is given a sign-in, 13 to 17 only as a Teen.
- **An expiry only if you add one** for wills, vehicle logbooks, employment contracts and title deeds: without one, they are complete.
- **Reading pages is better:** a PDF that carries its own words is read directly and only scans are photo-read; Word files are read too; joint papers, initials, card statements, Direct Debit dates and hard-to-read scans are read better.
- **Only me** goes further: an Only me document's notes and details are sealed under its owner's key; making a document Only me asks what becomes of your own links to it.
- **Viewers** see documents, not the family: no birthdays, household answers, suggestions or where the originals are kept.
- **Sessions last as long as they are used,** 30 days from the last use and 180 days at most. A session that ends says why.
- **The emergency controls stop computers too:** signing somebody out everywhere, an owner stopping their password, and a password changed or reset remove that person's paired computers.
- **Every answer** says `Cache-Control: no-store`, and nothing a link, a reset or an invitation carries is written to a log.
- `FDV_DISPLAY_NAME` is the vault's name only until it is set up; then the family's name is shown.
- `packages/shared` and `packages/client` are MIT, so any app may use them.

### Fixed

- Rotating the master key moves everything it protects, and the vault refuses to start on a key that does not open it (`repair-master-key` mends a vault an older rotation left half-moved).
- A file over the size limit is no longer partly kept; a lost answer to an upload never makes a second copy; an upload cut short keeps nothing.
- An invitation that has expired or been locked no longer stops a new one being made.
- Races in Phase 6 settled: a file sent to a request whose answer was lost, and a share link's page asking for something just as the link ended.
- The many smaller fixes listed in each release below.

### Security

- **The database answers each kind of caller by its own rule,** as a second wall: a share link, an upload request, a guest, a limited viewer and a paired computer each reach only what is theirs.
- **A security test runs every kind of outside or limited caller against every API route** (`apps/api/src/release-exit.test.ts`), and fails for a route added without a rule. For 0.8.0 it covers the scanner folder, email in and computers' routes, and checks that no planted secret — a paired computer's key, the folder a file came from, a scan's or an email's note, a code to confirm an address for email in — reaches anybody else, and that a duplicate or a renewal names and is added to only a document the uploader may change.
- **Email in is careful with what arrives:** only mail from a confirmed family address, an optional provider's check against a forged sender, MIME read in a sandboxed thread, and nothing filed without its person accepting it. Every tool the worker runs is given only the environment it needs, never the master key.
- Password-reset links waiting to be emailed are sealed; a share link's code, a computer's key and an email-in code are kept only as hashes.
- An older release refuses to start on a database a newer one has upgraded (from 0.5.5): going back means restoring the backup taken before the upgrade.

## [0.8.0-dev.8] - 2026-10-17 — the Smart exit, measured; credit-card statements and school reports

### Added

- **Two new kinds: credit card statement and school report.**
  - **Credit card statement:** kept for adults, like a bank statement. Its date is "Payment due", and it reminds you 7 days and a day before, as a bill does.
  - **School report:** in Education, with no expiry. Diplomas and certificates stay diplomas.
  - **Folders that suggest them:** "Credit cards", "Bank/Credit card" and "School reports".
  - **Telling a card from a bank:** the vault tells a card's statement from a bank's by their own marks: a credit limit, a minimum payment and a date it is due, against a sort code, an account number and opening and closing balances. A statement with both, or neither, is offered for you to check.
- **The Smart exit, measured.** We tested how well the vault reads documents on two sets of made-up papers of one family, kept as a family keeps them: tidy folders, a flat `Scans` folder and a few misfiled papers. About four in ten are scans only OCR can read.
  - **No item the vault called Ready was wrong**, in either set, with folder names or without.
  - **On the 200 papers the vault's rules were adjusted on,** 6 still needed something typed or chosen with folder names (16 without).
  - **On a second set of 115, written afterwards with new layouts and kept out of the adjusting,** 53 did (57 without). The target, fewer than ten in two hundred, is met only on papers the rules have seen.
  - `docs/smart-exit.md` has the numbers, what is left, and how to run it again.
  - **Try it yourself:** `node scripts/smart-corpus.mjs --out <folder> [--corpus second]` writes the papers and a manifest of what each one is. `scripts/demo-seed.mjs --out <folder> --corpus` writes the first set for a demo vault it has just filled.

### Changed

- **An expiry only if you add one:** wills, vehicle logbooks, employment contracts and title deeds rarely state an expiry, so the vault no longer asks for one. Without one, such a document is complete: it is not in Needs attention, and the Add card does not wait for the date. Add a review or renewal date and it reminds you as before. Kinds of document show the date as optional for these kinds.
- **Whose a paper is:**
  - **Joint papers:** a joint account, a mortgage or a title in two names now suggests the first person named, for you to check. Until now it suggested nobody.
  - **Initials:** a paper addressed to "Mrs O Khan" or "O. Khan" suggests the one person in the family the initial can only mean, for you to check; with two people it could mean, nobody.
  - **Lead traveller and pupil** are read as whose a paper is; a registered contact is not.
  - **A stray hyphen** from OCR after a name no longer hides it.
  - **A sentence about "the policyholder"** above a list of named drivers no longer counts as saying whose the paper is.
- **What a paper is:**
  - GP letters, dental recalls, ISAs and junior ISAs, hire purchase agreements, letters giving a National Insurance number, registers of title, GCSE certificates, and travel, home, car and pet insurance are recognised.
  - A bill is never suggested for a paper with a credit limit.
- **Dates:**
  - A bill paid by Direct Debit is due on the day it is collected.
  - A card statement is due when its payment is, never when the card itself runs out.
  - Where a card has a row of more dates than labels above it, as when OCR misreads one label, none of those dates is offered.
- **Scans:**
  - A scanned page Tesseract reads almost no words of is enlarged, cleaned of speckle, and read again.
  - A form Tesseract reads as a column of labels and then a column of values is read again row by row.

### Database

- **Migration 0072** adds the two kinds: credit card statement and school report.

## [0.8.0-dev.7] - 2026-10-16 — pair a computer to send scans

### Added

- **Send scans from a computer.** _Settings → Your computers_ pairs a family member's own computer with the Family Documents Vault uploader (coming separately), so a scanner that saves to a folder there sends each new scan straight into their uploads — no network share to set up on the server.
  - **Add a computer** asks for your password again, then shows a one-time code and the vault's address to type into the uploader. The code works once, for 10 minutes; five wrong tries end it.
  - You get an email: "A computer was added to your sign-in", and it is in the activity log.
  - What a computer sends arrives in your uploads as a batch a day, "From _computer_, _date_", read and proposed for like any upload. Nobody else sees it until you accept it.
  - A computer's key can only send files. It cannot open, list or download anything.
  - Each person sees and removes their own computers. Owners also see everybody's, by name and person only, and can remove any. A computer is removed by itself when its person's sign-in is taken away or they can no longer add documents.
  - `FDV_DESKTOP_DOWNLOAD_URL` (optional): where the family downloads the uploader; the pairing dialog links to it.
  - `FDV_DEVICE_DAILY_BYTES` (optional, 2 GB): the most one computer may send in a day.
  - **The emergency controls stop computers too.** Signing somebody out everywhere, an owner stopping their password, and a password changed or reset each remove all of that person's computers, with a line in the activity log; the email says to pair them again.
  - Closing the pairing dialog ends its code.

### Changed

- **A restore removes every paired computer**, as it ends every session: a computer removed after the backup was made would otherwise send again. Each person pairs theirs again.

### Database

- **Migration 0070** adds paired computers and their one-time codes, each kept only as a hash, with the rules that keep them their person's.

## [0.8.0-dev.6] - 2026-10-15 — folder names suggest the details

### Added

- **Folder names suggest the kind, whose it is and tags.** Choose or drop a folder on **Add → Many documents**, and where each file was goes with it: "Passports/Ahmed" suggests a passport, and Ahmed's. A scanner folder's subfolders do the same.
  - **What it reads:** the household’s kinds by their names ("Passports", "Bank statements", "Insurance", "Tax", "Medical", "Bills" and other common words that say one kind only, never "Statements" or "Licences"), with a specific kind under its general one winning ("Tax/P60" is a tax form); the family you can choose by name or first name (a teen only themselves; a name two people share says nobody); and tags you already use. "Car insurance" is an insurance policy, with the tag "car". Any other folder name is offered as a new tag ("new tag from the folder name"), made only if you accept the file with it. Years, dates, the household’s own name and folders like "Scans" or "Documents" are ignored, and the top folder’s name is dropped when it is only a container like those.
  - **How it weighs it:** the folder alone is a suggestion to check, never Ready. When the pages and the folder agree, the vault is surer: a file can be Ready on both together where the pages alone were nearly sure, and an earlier choice of yours that isn’t sure yet never becomes Ready that way. When they disagree, the pages win and the file is Check: "The folder says Passport; the pages look like a driver’s licence". What you chose for the whole batch wins over the folder, which fills only what you left blank. Accepting what the folder suggested counts as needing no change, as accepting the pages’ does.
  - **Tags from the folder** are never added by **Accept all Ready**. On a file’s card, a tag you already use starts ticked only if it is on papers seen at least as widely as this file will be, so a tag from your Only me papers never appears on one everybody sees unless you add it.
  - **Where it shows:** under each file's name on the batch's page ("From the folder ‘Passports/Ahmed’"), and beside each detail on its card ("suggested from the folder ‘Passports/Ahmed’", or "and the folder" where it agrees with the pages).
  - **Private:** the folder is kept encrypted with the file, is never written in the clear to the database or a log, and only the person who uploaded it sees it. It goes when the file is removed.
  - **API:** `features.folder_suggestions`; `relative_path` on `POST /api/v1/batches/{id}/items`; each item's `folder`; `from: "folder"`, `folder: true`, `proposals.tags` and the tag `clash_folder`.

### Database

- **Migration 0071** keeps the folder each upload came from, sealed with it.

## [0.8.0-dev.5] - 2026-10-13 — email documents to the vault

### Added

- **Emailing documents to the vault.** The family emails documents to a mailbox of the household's own, and each attachment goes into the sender's Inbox to look over.
  - **The server:** a dedicated mailbox with an app password (Gmail, Fastmail, iCloud Mail or your own IMAP server; not Outlook.com, which no longer takes app passwords) given to the worker with `FDV_MAIL_IN_HOST`, `FDV_MAIL_IN_USER` and `FDV_MAIL_IN_PASSWORD_FILE` (or `FDV_MAIL_IN_PASSWORD`) (README, "Emailing documents to the vault"). IMAP over TLS on 993, the certificate verified. The password is never logged, sent to a browser or phone, or stored in the database, and leaves the worker's environment once it is read.
  - **The app:** an owner turns it on in **Settings → For owners → Email in**, which says whether the mailbox is set up, when it was last checked, the last problem in plain words, and how much mail was left alone. Everyone who adds documents sees on **Add** and Home where to email from which address, and confirms that address once: by sending a code from it while the mailbox checks senders, or by typing in a code the vault emails to it (`FDV_SMTP_URL`). With neither, nobody can confirm, and both pages say why. Each person sees how many of their emails wait in the mailbox, and from when.
  - **Who:** only mail From the confirmed sign-in address of someone in the family who adds documents (an owner, an adult or a teen) is taken, into that person's Inbox alone, in their batch of the day ("Email, 13 Oct"). Anything else is left unread and untouched in the mailbox, and counted for the owners. An address with anything but ASCII in it never matches.
  - **A forged sender:** with `FDV_MAIL_IN_AUTHSERV_ID` set (`mx.google.com` for Gmail), only mail the provider's own `Authentication-Results` header vouches for is taken: the first such header must be the provider's, read strictly, saying DMARC passed for the From's domain (or, with no DMARC result, DKIM of exactly that domain); anything a sender wrote is ignored. Without it, owners are warned, and every item says "sender not verified". Nothing emailed in is filed without its person accepting it.
  - **What:** attachments whose bytes are a PDF, photo, Word or Excel file, but pictures in the body under 20 KB; those of a forwarded email too. The email's text and subject are not kept. Its MIME is read in a sandboxed thread of the worker. An email over 50 MB, attachments not added (and how many, and why), an email with nothing to add or one that couldn't be read are told to their person in Needs attention.
  - **Afterwards:** once every attachment is in, the email is moved to a `Filed` folder the vault makes, or deleted (`FDV_MAIL_IN_AFTER=delete`); one with anything not added is never deleted. On a server without IMAP MOVE and UIDPLUS nothing is moved or deleted: added mail is left in place, marked read, and Settings says so. A worker that stops halfway adds nothing twice and loses nothing. A refused sign-in is retried less and less often, up to an hour apart.
  - **Every tool the worker runs** (pdftoppm, ImageMagick, Tesseract, pg_dump, psql) is now given only the few environment variables it needs: never the master key.
  - **API:** `features.email_ingest` (reserved since 1.0, false until now); `GET` and `PUT /api/v1/mail-in` (owners); `GET /api/v1/mail-in/me`, `POST /api/v1/mail-in/me/code`, `/email-code` and `/confirm` (whoever adds documents). An email's notes come with the scanner's, from `GET /api/v1/watch-folder/notices`, with `source: "email"`; a batch item from an unverified sender says `sender_unverified: true`.

### Database

- **Migration 0069** adds email in: the mailbox as the worker last had it (never its password), each household's setting (an owner's alone), each person's confirmed address and code (theirs alone, written only by the vault's own functions), the day an email batch is for, and on an item, its mail's key and whether its sender was verified. A note may now be an email's. Mail dealt with but left in place is remembered by a keyed hash.

## [0.8.0-dev.4] - 2026-10-13 — a watched folder for network scanners

### Added

- **Scanning straight into the vault.** Point a network scanner at a folder on the server, and each scan goes into one person's Inbox to look over, as if they had added it.
  - **The server:** mount a folder into the worker and set `FDV_WATCH_DIR` (README, "Scanning straight into the vault"). The compose file has the mount, commented out.
  - **The app:** an owner turns it on in **Settings → For owners → Scanner folder** and chooses whose Inbox it fills: themselves, or anyone in the family who signs in and adds documents, never a viewer. The page says when the folder isn't ready, and why.
  - **Each file** is taken once it has stopped changing (`FDV_WATCH_STABLE_SECONDS`, 10 by default) and looks complete for its kind (or has waited `FDV_WATCH_INCOMPLETE_GRACE_SECONDS`, 120 by default), encrypted into that person's batch of the day ("Scanner, 12 Oct"), read and proposed for as anything they upload, and then deleted from the folder. Files in folders inside it are taken too. A link, to a file or a folder, is never followed, and a file is read, moved or deleted only once it is checked, just before, to be the file listed with its real path inside the folder.
  - **A file the vault can't take** (not a PDF, photo, Word or Excel file, too large, empty, unreadable, or a hard link to a file elsewhere) is moved to `rejected/` (private to the vault), with a note beside it saying why, and that person sees "A scanned file couldn't be added" in Needs attention. One that can't be moved either is left in place, and its person told so. Owners are told how many scans are still in the folder though dealt with: stored but not deleted, or not moved.
  - **It pauses**, and Settings says why, while that person is locked, waits after a restore or can no longer add documents, while the vault can't open their key or has nowhere to keep files, and once the day's batch is full. Files wait in the folder until then.
  - **API:** `features.watch_folder`; `GET` and `PUT /api/v1/watch-folder` (owners); `GET /api/v1/watch-folder/notices` and `POST …/notices/{id}/dismiss` (the person's own).

### Database

- **Migration 0068** adds the scanner folder: the folder as the worker last found it, each household's setting (an owner's alone), the notes of files it couldn't add (their person's alone), and the day a scanner's batch is for.

## [0.8.0-dev.3] - 2026-10-13 — duplicates and renewals as new versions

### Added

- **A file you upload that is already in the vault says so.** On its card: "Already in the vault: Aisha's passport", with a link, and **Discard this copy** first; **Accept anyway** keeps both. A copy of something you cannot see — somebody's Only me, an Adults only document if you are a teen, or the Trash — still says nothing.
- **A renewal can be added as a new version.** When a file's pages give the same kind and number as a document of yours, or the same kind, person and issuer, its card offers **Add as a new version of …** beside Accept, with **or another match…** when there are several. The document keeps its history: the new file becomes its current version, and the dates and number on the card update it. Its reminders are dealt with as a renewal's are. You can undo it for 5 minutes: the dates, number and reminders go back as they were. A teen is offered only their own documents. Such a file is **Check**, never Ready, so **Accept all Ready** never files a renewal as a document of its own.
- **The batch's page says it too:** "Same as …" or "New version of …?", each linking to the document.

### Database

- **Migration 0067** lets an Undo take back an added version without touching the rest of the document, and keeps what it needs sealed. Nothing about a match is stored.

## [0.8.0-dev.2] - 2026-10-12 — invite family members to sign up

### Added

- **Inviting family members to sign up.**
  - **When you add someone** aged 13 or over, tick **Invite them to sign up now** to add their email and the role their age allows. For 13 to 17 that is Teen. For 18 and over it is Adult or Viewer, as you may hand out.
  - **Later, from their page:** use **Invite to sign up**.
  - **On Invite, after Family:** **Who is it for?** lists the family members who don't sign in yet.
- **Owners are reminded when a child turns 13** and could have their own sign-in: "Sara is 13 today", on Home, with Invite and Dismiss. The daily email says only that someone in the family can now have their own sign-in.

### Changed

- **The vault holds the age rules itself.**
  - Nobody under 13 can be given a sign-in.
  - 13 to 17 only as a Teen, and 18 and over never as a Teen.
  - An invitation that suited the person's age when it was made stays good.
  - Only an owner can change the date of birth of a child under 13 who doesn't sign in.
- **An invitation that has expired or been locked no longer stops a new one** being made.

### Database

- **Migration 0066** adds the turned-13 reminder, which only owners can see.

## [0.8.0-dev.1] - 2026-10-12 — after 0.7.0: a light count, and a quicker token

### Added

- **API:** `GET /api/v1/batches/counts` answers `{ waiting }`: how many of your own uploads wait, every batch together, in one count. It is yours alone, an owner's included; a viewer or a guest is refused. `@fdv/client` gains `batchCounts`.

### Changed

- **The Inbox's count in the sidebar, and on the "Your uploads" tab, is one small request** rather than the whole list of your uploads.

### Client

- `@fdv/client`'s session gains `token({ wait: 'join' })`: it joins a token renewal already under way, such as a cold start's, but answers at once (`offline`, `tooMany`) as soon as that renewal starts waiting out a 429, and never waits one out itself. `token()` and `token({ wait: false })` are unchanged.

## [0.7.0-rc.2] - 2026-10-11 — the owner's look at the sidebar

### Changed

- **The top bar spans the whole window** from 768 px, with the vault's name at its left. The sidebar starts below it, so collapsing or resizing the sidebar never moves the name.
- **The vault's name stays on one line.** It takes the room it needs, up to a limit; a longer name ends in "…" and is shown in full on hover and to screen readers.
- **Collapsing and expanding the sidebar is smooth.** The sidebar and the page move together over a fifth of a second, and the sidebar opening on hover eases in and out. Nothing animates if your device asks for reduced motion, and resizing by dragging stays immediate.
- **Moving away from the sidebar with the keyboard closes it at once**, so what you move to is never under it.

## [0.7.0-rc.1] - 2026-10-11 — the Phase 6 exit, the release candidate for 0.7.0

The release candidate for 0.7.0, the next release after 0.4.5. There is no 0.6.0: its candidate (0.6.0-rc.1, below) never became a release, and everything in it is here. This entry gathers, for someone upgrading from 0.4.5, everything since: the phone release (0.5.0), Phase 5 (0.5.1 to 0.6.0-rc.1) and Phase 6 (0.7.0-dev.1 to dev.14). The entries below it are the history, release by release. Once the owner's demonstration passes, 0.7.0 goes to `main` and the `latest` images move to it.

**Upgrading:** read "From 0.4.5 to 0.7.0" in the README first. Back up, bring the compose files and the `docker/` folder beside your `.env` up to the release, rehearse the restore, then pull and start. Migrations 0022 to 0065 run by themselves. Two changes can break a 0.4.5 setup that uses the TLS overlay or a proxy of its own (below, under Changed).

### Added

- **A new layout for the web app.** A sidebar from 1024 px wide (icons alone from 768 px, and the bottom bar on a phone), a top bar with search, Add and your account, and pages of their own for Documents, People, Collections, Needs attention, Inbox, Sharing, Activity and the Trash. Every page has its own title, Back returns to where you were, `/` goes to search and `n` to Add. The sidebar can be resized, and collapsed to its icons, which open over the page when you hover over them.
- **Documents as a table:** sort by any column, filter by person, kind, status, who can see it, collection and tag, and choose many to add to a collection, set where the originals are kept, change who can see them, or move them to the Trash.
- **A document in two panes:** its details on the left, its pages on the right.
- **Wide screens for everything else:** Home as a dashboard of cards; People, Activity (with filters), the Trash (bring back many at once), Sharing, After a restore, Needs attention and "We noticed something missing" as tables.
- **Many documents at once.** Add → Many documents sends up to 200 files into Inbox → Your uploads, with defaults for the batch. The vault reads each file and suggests what it is, whose it is, its dates, number and issuer, and how sure it is; each file is Ready, Check, Not recognised or a Problem (a duplicate, or pages it could not read). **Accept all Ready** files every Ready one at once, with Undo for 5 minutes; **Accept and next** goes through the rest. Only you see your uploads until you accept them; what nobody accepts is removed after 30 days.
- **The vault learns from your corrections** to your uploads: which sender's letters are which kind, and whose. Your rules are yours alone, and **Forget all** removes them.
- **Add documents from a collection's own page:** search or browse, filter, and add many at once.
- **Settings in sections:** Your account, Notifications, Household, Your data and For owners. Old addresses still open, at the new places.
- **Kinds of document of the family's own,** and what the card asks for each: a passport's number, a car's VIN, a will's executor, and fields the family adds. Reminders from any date a kind has, such as a bill's due date.
- **Notes** on every document, with a little formatting, and **suggestions from a document's pages** for its empty details, one tap each.
- **Collections** of documents for whoever they are for, and **links to a whole collection**, which can follow it.
- **Share links that say more:** until a date and time, view only (each page marked with who it is for), a number of opens, and a second lock: a PIN, a password, a code emailed to them, or one browser only. New links keep their secret after `#`, out of every server's logs.
- **A public-only site** for share links and requests (`--profile public-only`, `FDV_PUBLIC_URL`), so people outside your network can open them while the rest of the vault stays inside it.
- **Ask someone for documents:** a write-only link through which the accountant or the solicitor sends files, which wait in Inbox → Files sent to you until you have looked at them and filed or refused them.
- **People:** a profile for each person with their photo, details and documents; identity details (names, IDs, addresses), sealed, with an Only me part; recording that somebody has passed away.
- **Guests:** someone outside the family, such as an attorney, can have a sign-in of their own, always limited and always with an end.
- **Owner powers,** each asking for two-step sign-in or a passkey: the view of somebody's sign-in, locking it, starting a password reset, signing somebody out everywhere, limiting what a viewer sees, a guest's sign-in, who sees identity details, and whether Only me documents may be shared outside the family.
- **Removing a document for good,** by an owner from the Trash, with a day's notice to whoever filed it.
- **The phone app's side** (0.5.0): scans filed once however the connection behaves, Essentials kept on the phone for when there is no signal, pages the vault draws itself, and notifications through UnifiedPush that name nothing. The phone app's 0.3.0 adds **Send to my Inbox**, which needs this vault.
- **New settings,** none of them needed: `FDV_PUBLIC_URL`, `FDV_PUBLIC_HOSTNAME`, `FDV_PUBLIC_HTTPS_PORT`, `FDV_PUBLIC_HTTP_PORT`, `FDV_SHARE_MAX_DAYS`, `FDV_RATE_LIMIT_PER_MINUTE`, `FDV_OFFLINE_MAX_DAYS` and `FDV_PUSH_ALLOW_PRIVATE_ENDPOINTS`. The README lists every setting with its default.
- **API:** the feature flags, routes and fields of all of the above; see the 0.7.0 and 0.6.0 summaries in `docs/api-changelog.md`. Nothing an older app calls has gone.
- **Trying it out:** `scripts/demo-seed.mjs` fills a running vault with a made-up household, and with `--out` writes made-up files to add with Add → Many documents: one that reads as Ready, two duplicates, a blank page, and four letters from one clinic for the vault to learn from.
- **README:** "From 0.4.5 to 0.7.0", rehearsed on a real 0.4.5 vault, and every setting the images read, with its default.

### Changed

- **With the TLS overlay, `:8080` answers this machine only,** and Caddy talks to the API directly. It needs Docker Compose 2.24.4 or later. A device that opened `http://<server>:8080` beside the Caddy name uses the `https://` address instead. _(Can break a 0.4.5 setup.)_
- **`FDV_TRUST_PROXY` defaults to `network`:** the vault takes nobody's word for a visitor's address but its own web server's and Caddy's. A reverse proxy of your own in front of `:8080` is recorded as one address for everybody. _(Can break a 0.4.5 setup.)_
- **After a restore,** every share link, request and sign-in but the owners' is paused until an owner turns it back on, in After a restore (from Home). Turning a sign-in back on needs the owner's two-step sign-in or a passkey.
- **Only me** goes further: an Only me document's notes and details are sealed under its owner's key; making a document Only me asks what becomes of your own links to it; and owners decide whether Only me documents may be shared outside the family at all.
- **Viewers** see documents, not the family: no birthdays, household answers, suggestions or where the originals are kept; and an owner can limit a viewer to some people, kinds or collections.
- **Sessions last as long as they are used,** 30 days from the last use and 180 days at most. A session that ends says why.
- **Reading a PDF that carries its own words** is direct, and only scans are photo-read; Word files are read too.
- **Every answer** says `Cache-Control: no-store`, and nothing a link, a reset or an invitation carries is written to a log.
- `FDV_DISPLAY_NAME` is the vault's name only until it is set up; then the family's name is shown.
- `packages/shared` and `packages/client` are MIT, so any app may use them.

### Fixed

- Rotating the master key moves everything it protects, and the vault refuses to start on a key that does not open it (`repair-master-key` mends a vault an older rotation left half-moved).
- A file over the size limit is no longer partly kept; a lost answer to an upload never makes a second copy.
- A request to take away an owner's role that lapsed can be asked again; a withdrawal is recorded as one.
- Two races in Phase 6: a file sent to a request whose answer was lost settles either way, and a share link's page asking for something just as the link ended is told it no longer works.
- The many smaller fixes listed in each release below.

### Security

- **The database answers each kind of caller by its own rule,** as a second wall: a share link, an upload request, a guest and a limited viewer each reach only what is theirs, in every table.
- **A security test runs every kind of outside or limited caller against every API route** (`apps/api/src/release-exit.test.ts`), and fails for a route added without a rule. For 0.7.0 it covers the Phase 6 routes too, the Documents table's sorts and filters among them, and checks that no planted secret of a batch, a learned rule or an Only me document's tags reaches anybody else.
- Password-reset links waiting to be emailed are sealed; a share link's code is kept only as a keyed hash.
- An older release refuses to start on a database a newer one has upgraded (from 0.5.5): going back means restoring the backup taken before the upgrade.

## [0.7.0-dev.15] - 2026-10-11 — Phase 6: the sidebar resizes and collapses

### Added

- **The sidebar can be resized** on screens 1024 px and wider:
  - Drag its right edge, or focus the edge and use the arrow keys.
  - Home or a double-click puts it back. It can be between 200 and 360 px wide.
  - This device remembers the width.
- **The sidebar can be collapsed** to its icons with the button at its foot:
  - Collapsed, it opens over the page while you hover over it or move into it with the keyboard, and closes when you leave. Escape also closes it.
  - The page doesn't move when it opens.
  - This device remembers whether it was collapsed.
- Middle widths and phones are unchanged.

## [0.7.0-dev.14] - 2026-10-11 — Phase 6: two races fixed, and steadier tests

### Fixed

- **Sending documents to a request:** when the vault's answer about a file was lost and **Check again** was pressed the moment the page said so, the file could stay at "It will be listed here if it arrived" for good, with **Check again** gone. It is now settled either way: listed, or offered to send again.
- **A link you shared, as it stops working:** a page opened from it that asked for something just as the link was taken back, or its collection deleted or made Only me, was told it had been open too long. It is now told the link no longer works, as every other request at that moment is.

## [0.7.0-dev.13] - 2026-10-11 — Phase 6: add documents from a collection

### Added

- **Add documents, from a collection's own page.** Whoever may put documents in a collection (the same people the ⋯ menu's **Add to a collection** offers it to) sees **Add documents** beside its heading. It opens a picker: a wide dialog from 768 px, the whole screen on a phone.
  - Search by title, number or the words inside, as Search does, or browse the list. Narrow either by person, kind, status and tag, as on Documents. From 768 px the results are a table like Documents, with title, kind, person, issued and expires; on a phone, rows. **Show more** brings the next page.
  - What is in the collection already is marked **In this collection** and can't be chosen.
  - Choose as many as you like, across searches, and press **Add N to "the collection"**. They all go in at once, or none do.
  - A collection shared outside the family says so before anything goes in, and asks first. Once they are in, the page says how many went in and who else can now see them, as Add to a collection does.
- **API:** a search result (`GET /api/v1/search`, and its second pass) gives the document's `expires` and `tags`.

## [0.7.0-dev.12] - 2026-10-10 — Phase 6: "We noticed something missing" as a table

### Changed

- **Needs attention's "We noticed something missing"** is a table from 768 px, like the Trash. It shows what is missing, its kind, whose it would be and why, with **Add it** and **Not for us** in their own columns. The ones you hid are in a second table, with **Show it again**. After each, the page says what happened. On a phone it stays a list.
- **"Not for us" and "Show it again"** are offered only to those the vault lets answer them (owners and adults). Anyone who can add documents still sees **Add it**.

## [0.7.0-dev.11] - 2026-10-10 — Phase 6, I4: the vault learns from your corrections

### Added

- **The vault learns from your corrections** when you accept files from Your uploads. If you change a file's kind or whose it is, it remembers small rules for that sender, such as "letters from this clinic are medical records" or "are Sara's", and suggests them next time, marked "learned from your earlier choices". It keeps only the sender's name as you filed it, in a simple form, and what you chose, never the words, numbers or dates. What you've taught stays until you forget it.
  - A rule is trusted enough to make a file Ready only after you have confirmed it three times and never chosen differently for that sender. It never overrides what the pages clearly say; if they disagree, the file goes to Check with both.
  - Your rules are yours alone: nobody else, an owner included, sees them, and they are used only on your own uploads.
  - **Your uploads** says how well it is doing: "Of your last 50 accepted, 31 needed no change." Under it, see what it has learned from you, and **Forget all**, after which your waiting files are read again.
  - Someone made a viewer keeps no rules.
- **API:** `GET` and `DELETE /api/v1/batches/learned`, and the feature flag `features.batch_learning`.

### Database

- **Migration 0065** keeps each person's learned rules and their recent outcomes, readable only by them.

## [0.7.0-dev.10] - 2026-10-10 — Phase 6: the small fixes

### Changed

- **Needs attention when nothing needs attention:**
  - From 768 px it keeps the wide layout: a full-width "Everything is fine" panel.
  - Coming up says when the next reminder is, or that nothing is due in the next 90 days.
- **Signing in again too often:** when the vault turns down renewing your sign-in because of too many tries, the app waits and tries again, showing "Too many tries just now; trying again in N seconds", instead of saying it can't reach the vault. Signing out never waits for it.
- **Your uploads' review queue** moves with the keyboard like the Documents table and the Trash.
- **Moving a document to the Trash from a row's ⋯ menu** now says so, and focus stays on the next row.
- **Settings when the vault can't be reached:** each panel says it couldn't load and offers Try again, instead of showing empty or default values.
- **A screen you can't use, typed into the address bar,** says "This isn't something you can open" and who it is for, instead of an empty or failing page.
- **Sharing and After a restore** are tables from 768 px.

### Client

- `@fdv/client`'s session waits out a short `Retry-After` when a token renewal is answered 429, at most twice, and reports `tooMany`. Signing out cancels the wait.

## [0.7.0-dev.9] - 2026-10-09 — Phase 6: what the owner found trying it

### Changed

- **Your uploads' review queue:** a file's name, its first page, or a click on its row opens it for review. Files that aren't Ready say **Review** rather than Accept.
- **Needs attention** uses the width from 768 px. Two tables, "Needs attention now" and "Coming up", show the document, whose it is, what is due and when, and its status, with the same actions as before.
- **Home** fills the width from 1024 px, like Documents.
- **Other list screens use the full width too:** Activity, the Trash, People, Outside the family, a person's documents, Collections and a collection, Search, Sharing, the Inbox, and After a restore. Forms keep a readable width.
- **Settings is in sections**, each with its own page: Your account, Notifications, Household, Your data, and For owners.
  - From 768 px a menu down the left moves between them. On a phone Settings is a list of the sections.
  - Each person sees only the sections they have something in.
  - Old links still work, and emails and messages now name the section ("Settings → Your account").
- **The Add button** stays on one line at every width.

## [0.7.0-dev.8] - 2026-10-09 — Phase 6, R5: the whole app as one

### Changed

- **Every page has its own title** in the browser tab and history, such as "Documents – Family Document Vault". A title never names a document or a person.
- **Back from a document** returns to where you opened it, and the table's sort, filters and chosen rows are kept. Focus goes back to the row you opened. Opened from a link, Back goes Home. Edit, then Save or Back, no longer sends you round in a loop.
- **Focus no longer drops to the top of the page** when you:
  - go from Welcome to Sign in, sign in, or sign out;
  - choose a file to add;
  - share a link;
  - change who can see a document.
- **The reader's +, − and = keys** follow the single-key shortcuts switch, which is now called "Single-key shortcuts" and lists every key it turns off.
- **Search keeps everything you type**, even typed quickly, and stays in step with Back and Forward.
- **Pages that are loading or couldn't load** say so: Home, Needs attention, the Trash and the Documents count.
- **Moving a document to the Trash from its page** now says so on Home, once.
- **The same words everywhere:** "Move to the Trash", and "Who can see it".
- **At 400% zoom** the phone list's Select bar no longer covers the rows.
- **The "files are waiting" email** links to Inbox → Files sent to you.
- **README:** the Trash is emptied only by an owner, and signed-in devices are under Settings.

### Added

- **End-to-end tests at 1280 × 800** for the sidebar and `/`, the Documents table, a document's two panes, and a batch through the queue.

## [0.7.0-dev.7] - 2026-10-09 — Phase 6, R4: Home, People, Collections, Activity and Trash for wide screens

### Changed

From 768 px wide, these screens use the width. On a phone each stays as it was.

- **Home** is a dashboard of cards: Needs attention, Recently added, Categories, People and Collections, plus Your uploads waiting for those who add many. Its notices stay above the cards.
- **People** is a table of the family, with name, relationship, role, sign-in and number of documents. Owners have Family and Outside the family as tabs.
- **Collections** is a grid of cards: how many documents, whose, who it's for, and who it's shared with.
- **Activity** is a table of when, who and what happened.
  - Filters for who, what happened, and from and to. The dates are the household's days, and the address keeps the filters.
  - Times are on the household's clock.
  - On a phone, Activity gains the filters and links to the documents too.
- **The Trash** is a table where you can choose many and bring them back. Owners can also remove them for good, with the usual asks and one "Confirm it's you" for the whole run. Anything that can't be done is named and stays chosen.

### Added

- **API:** each line from `GET /api/v1/audit` gains `actor_member_id`, given only when the line itself names that member, and a coarse `kind` (added, changed, opened, shared, people, sign-in, trash). Older clients ignore both.

## [0.7.0-dev.6] - 2026-10-09 — Phase 6, R3: a document in two panes

### Changed

- **A document's page has two panes from 768 px.**
  - **The left pane holds the details:** status and who can see it, Download, suggestions, the facts, other details, notes, history, collections, sharing and the Trash.
  - **The right pane holds the pages,** beside them as you scroll. Page 1 shows on arrival. Turn pages with Previous/Next, or with Page Up and Page Down while the pages have focus. Open them full size in the reader.
  - **Essential and Only me documents** ask you to confirm it's you before their pages show.
- **On a phone** the page is one column as before. The pages now come right after the facts, so you no longer scroll to the bottom to reach them.
- **Notes now come before the history** of versions.
- **One page viewer** now serves both the document page and the review queue.
- **Wording:** when the vault couldn't draw a PDF's pages, the page now says so, rather than calling it a kind of file the vault doesn't draw.

## [0.7.0-dev.5] - 2026-10-09 — Phase 6, I3: the review queue

### Added

- **The batch's page is a review queue.**
  - **Filters:** Ready, Check, Not recognised, Problems and Done, each with a count. The address keeps the filter.
  - **Accept all Ready** asks first, then files every file that is Ready at that moment. A toast with **Undo** stays until you close it, and Undo works for 5 minutes. Undo takes the files back into the queue, unless someone else has already done something with the document: opened, downloaded or shared it, added it to a collection, set a reminder, exported it, or changed it.
- **Each file opens in two panes:** the details on the left, already filled from what the pages say, and the pages on the right, with keyboard paging.
  - **Accept and next** (Enter) files it and opens the next one.
  - **Skip** moves on without deciding.
  - **Not a document, remove it** asks first.
  - A duplicate's button reads "Accept anyway".
  - At the end, the queue says what was done.
- **Your uploads in the Inbox** gains "Accept all Ready (n)" and "Review n" for each batch.

### Changed

- **API:** `POST /api/v1/batches/{id}/accept-ready` and `…/accept-ready/undo`, `GET /api/v1/batches?with=levels`, and the feature flag `features.batch_review`.
- **Opening or downloading a document waits for an Undo of it** that is under way, and answers "not found" if the Undo removed it.
- A write that races the removal of what it refers to now answers 409 `gone_meanwhile` instead of failing.
- Removing a storage place that still holds files is refused with 409 `vault_has_files`.

### Database

- **Migration 0064** adds the Undo window for files accepted together, and the database rules that let only their uploader take them back, within it, and only while nobody else has touched the document.

## [0.7.0-dev.4] - 2026-10-08 — Phase 6, I2: the vault reads each upload and suggests

### Added

- **The vault reads each file in your uploads** once its first page is drawn. It reads one file at a time for each household, so a big batch never holds up anyone else.
  - **What it suggests:** the kind, whose it is, the dates, the number and who issued it, each with how sure it is.
  - **Privacy:** what it reads and suggests is sealed, kept only until you decide, and seen only by you. It never draws on documents you cannot see.
- **Each file gets a level and tags** on the batch's page.
  - **Ready:** the kind and person are clear, and nothing the kind needs is missing.
  - **Check:** something is unsure or missing, or the pages disagree with the batch: "The pages say Sara, the batch says Ahmed".
  - **Not recognised.**
  - **Problems:** a duplicate, or pages that couldn't be read (blank, password-protected, too slow, or out of the vault's reach for a day).
  - **Kinds that usually stay narrower:** when the pages look like a medical record or similar, who can see it is kept narrower, and the tag says so.
  - **Teens:** a teen's upload is always their own. When the pages name someone else, the file is not Ready.
- **The "Is this right?" card starts from what the pages say.**
  - Each suggested detail is marked with how sure the vault is ("suggested · 92%"), and the mark goes when you change it.
  - When the pages and the batch disagree, the card shows both values, and the pages' value is one click away.
- **The batch's page says how reading is going**: "Reading 3 of 20…", or "Waiting its turn to be read" behind other uploads.

### Changed

- **API:** batch items gain `read_failure`, `level`, `tags`, `proposals` and `clashes`, behind the feature flag `features.batch_proposals`. Accepting is unchanged: it takes what you send, plus the batch's defaults.

### Database

- **Migration 0063** keeps each upload's read text and suggestions, sealed, until the file is decided. It also tracks reading attempts.

## [0.7.0-dev.3] - 2026-10-08 — Phase 6, I1: many documents at once

### Added

- **Add → Many documents** on a computer. Choose files or a folder, or drop them, up to 200 at a time.
  - **Defaults for the whole batch (optional):** whose documents they are, the kind, who can see them, where the paper copies are kept, a collection, tags, and Essential.
  - **Sending:** files go up one after another. Progress is shown for each file and for the batch. You can stop after the current file, and send the rest later.
  - **Refused files:** a file the vault refuses is listed with the reason, and the rest carry on.
  - **Leaving the page:** the upload carries on while the vault is open in the tab, and a strip at the top shows how far it has got.
  - **Carrying on:** a batch can be carried on later. Files already in it are skipped.
- **Your uploads, in the Inbox.** It sits beside Files sent to you, and lists your batches with how many files wait in each and when the batch ends.
  - **A batch's page** lists its files with their first page, size and any duplicate: a document already in the vault, or a file already in your uploads.
  - **Accept** opens the "Is this right?" card, filled from the batch's defaults where a detail is blank, and files the document with every detail: kind, title, person, dates, number, who can see it, where it is kept, collection, tags and Essential.
  - **Remove** takes a file away, and **Remove the batch** takes away everything not yet accepted.
- **Only you see your uploads until you accept them.** No other member sees them, an owner included: not their names, their number, or a line in the activity log. Files nobody accepts are removed 30 days after the batch was made.
- **Teens get an Inbox** for their own uploads.

### Changed

- **API:**
  - `POST /api/v1/batches`, `GET /api/v1/batches`, and `GET`, `PATCH` and `DELETE /api/v1/batches/{id}`;
  - `POST /api/v1/batches/{id}/items`: one file per request, with an `Idempotency-Key`;
  - `DELETE …/items/{itemId}`, `POST …/items/{itemId}/accept` and `GET …/items/{itemId}/pages/{n}`;
  - the feature flag `features.batches`.

  Everything older clients send is unchanged.

- `/incoming` now opens Inbox → Files sent to you.

### Database

- Migration **0062** adds `intake_batch`, which only its uploader can read, and lets `incoming_file` hold batch items. Restore brings batches back, dropping any waiting file whose bytes have gone. Backups include batches; exports leave out files not yet accepted.

## [0.7.0-dev.2] - 2026-10-07 — Phase 6, R2: documents as a table

### Added

- **Documents is a table** on screens 768 px and wider.
  - **Columns:** title, kind, person, issued, expires, status, who can see it, where the original is kept, and collections.
  - **Sorting:** click a column to sort by it.
  - **Columns menu:** hides columns, and this device remembers your choice.
  - **Long values:** text that is cut short shows in full on hover or focus.
  - **Narrower screens:** from 768 to 1023 px the table scrolls sideways, with the checkbox and title kept in view.
  - **Phones:** under 768 px, Documents is the list it was, with filters and sorting in a sheet.
- **Filters:** person (or nobody's), kind, status, who can see it, collection (or none) and tag. Filters are kept in the address, so a link opens the same view and Back works.
- **Select many, then act on all of them at once.** You can:
  - add them to a collection;
  - set where the originals are kept;
  - change who can see them;
  - move them to the Trash.

  Each action is offered only when it applies to every selected document. A run that fails for some says which documents and why, and keeps them selected. Changing who can see them, and the Trash, ask first.

- **Making many documents Only me at once** asks one question about all your links to them: end them, or keep them.
- **Keyboard:** the table is one stop for Tab. Arrow keys, Page Up and Page Down, Home and End move around inside it.
- **Back from a document** returns to the table as you left it: your sort, what you had loaded, and what you had selected.

### Changed

- **API:** `GET /api/v1/documents` gains:
  - column sorts with a direction;
  - the filters above;
  - signed page markers;
  - a page size of up to 200, and a total.

  Each document carries the collections you may see. Older sorts and older clients are unchanged.

- **Viewers and guests** get no location column, sort, filter or action, and a document's status never asks them where the original is kept.

## [0.7.0-dev.1] - 2026-10-07 — Phase 6, R1: the app's shell

The first step of the new web layout. 0.6.0 continues on `release/0.6.0`, and Phase 6's builds are numbered `0.7.0-dev.N` until 0.7.0. The `latest` images stay on the newest release on `main`.

### Changed

- **The web app has one layout around every screen, at three widths.**
  - **At 1024 px and wider**, a sidebar holds Home, Documents, People, Collections, Needs attention, Inbox (with how many wait for you), Sharing, Activity and Trash, with Settings at the foot. Each shows only where your role has that screen.
  - A bar on top has search, Add, and your account menu (your name, Settings, Sign out).
  - **From 768 to 1023 px**, the sidebar shows its icons alone, each named.
  - **Under 768 px**, the bottom bar stays, with Reminders now called Needs attention. A menu at the top left opens the other sections, Settings and Sign out.
- **Settings holds settings only:** Your account, Notifications, Household and Your data. Where email comes from is a page of its own.
- **Features have their own places:** Inbox (files sent to you), Sharing, Activity, Trash, and People outside the family (a tab on People, for owners). After a restore is reached from a banner on Home while anything is paused.
  - Every old address (`/settings/sharing`, `/settings/trash`, `/settings/activity`, `/settings/guests`, `/settings/after-restore`, `/incoming`, and the rest) goes to its new place, so links in older emails still work.
- **Keys:** `/` goes to the search box and `n` to Add. Neither works while you are typing, and you can turn both off on a device under Settings → Your account.
- **Lists use more of a wide screen;** forms keep a width that is easy to read.
- **Signing out** lands on Sign in.

### Accessibility

- A skip link to the page, landmarks for the navigation, the bar and the page, and focus on each new page's heading.

## [0.6.0-rc.1] - 2026-10-06 — iteration 5.41, the Phase 5 release candidate

The release candidate for 0.6.0, which gathers every 0.5.x release since 0.4.5. It is for the owner's demonstration. Once that passes, 0.6.0 goes to `main` and the `latest` images move to it.

### Added

- **Upgrading from 0.4.5 to 0.6.0** is described step by step in the README. It covers updating the compose files beside your `.env`, the backup and restore rehearsal to do first, and the two changes that can break a 0.4.5 setup.
- The README lists every `FDV_*` setting with its default.
- **Only me and share links.**
  - When you make a document Only me and you have links to it, you choose whether to end them or keep them. Keeping them is for the rare case where you work on a document with someone outside the family before the other adults may see it.
  - Owners decide whether Only me documents may be shared outside the family at all (Settings → Household). It is on by default. When it is off, new links to an Only me document are refused, and the ones that exist pause until it is turned back on.
  - Nobody is told how many links other people have to their Only me documents.

### Changed

- **Where a document's paper original is kept is seen only by owners, adults and teens.**
  - Viewers (family or not), guests, people opening a share link and people sending you files never see it.
  - Searching cannot match on it for them.
  - Emails, notifications and activity lines never mention it to them.
  - A document's status never asks them where it is kept.
- **Taking someone's sign-in away and giving it back keeps any lock or pause.** The other owners are told, and so is the person, including any limits they still have. A locked sign-in can't be deleted out from under its lock.
- **Changing another person's identity details is an owner power.** It needs two-step sign-in, and a passkey or a code to confirm, as showing their numbers already does.
- **Phone notifications:** registering a phone for notifications can't take over another person's phone while they are signed in on it. Once their session has ended, the next person can register it.

### Fixed

- **Sign-in:** a passkey sign-in or confirmation that names no credential is refused properly instead of failing.
- **Worker log levels:** the worker accepts every log level the API does (`trace` and `fatal` used to stop it).
- **Household time zone:** setting it through `PUT /api/v1/profile` alone no longer counts as answering the household questions.

### Security

- **Password-reset links waiting to be emailed are sealed.** A link waiting in the job queue can't be read there; the worker opens it as it sends.
- **A new security test runs every kind of outside or limited caller against every API route.** It fails if a route is added without a rule. It also checks that no planted secret ever appears in an answer, an email, a notification, a queued job or the activity log.

## [0.5.38] - 2026-10-06 — iteration 5.37

The vault reads what it can from a document's pages, and suggests its details.

### Added

- **"We read the pages — is this right?"** A document's page offers a chip for each empty detail the vault could read: what kind it is, whose it is, the issued and expiry dates, the number and the issuer.
  - One tap fills that one detail. Nothing is ever filled without a tap, and nothing you typed is overwritten.
  - Each chip shows how sure the vault is, for example "suggested · 92%". Anything it is less sure of is not offered at all.
  - "Not now" puts the card away for that document. The Edit card offers the same chips under empty fields.
- **The vault reads Word documents too.** Their words are found by search.
- **Only people who may change a document are offered suggestions.**
  - Viewers and guests never are.
  - An Only me document's pages are read only for its owner.
  - Nothing read is stored, logged or sent anywhere.

### Changed

- **PDFs that already carry their words are read directly**, so their search text is ready at once, and only scanned pages are photo-read. A scan with a printed line on it, such as a scanner's header, is still photo-read in full.
- **Tables in PDFs keep each label beside its value**, so search snippets of statements and schedules read better.
- A passport's issuer is suggested as its country.
- **Dates such as 03/04/2031 are read only when their order is clear**, from other dates on the page or the household's country.
- A person is suggested only when the page names them with their surname, never from a first name alone or a payee line.

### Security

- **Reading a Word file, and working out suggestions, each run apart from the rest of the vault**, under a time limit. A file made to be slow is given up on, and reminders, mail, backups and other people's requests carry on.

## [0.5.37] - 2026-10-06 — iteration 5.35

Notes you can write, with a little formatting.

### Added

- **Notes on every document.** Anyone who may change a document can add or edit its one note, and teens can on their own documents.
  - The editor has Bold, Italic, List, Numbered, Checklist and Link, with Ctrl/Cmd+B and I, a Write / Preview switch, and a counter.
  - The note shows who last edited it and when, on the household's clock. Viewers and guests see when, but not by whom.
  - If someone else changed the note while you were writing, you see their version and choose: keep theirs, or save yours over it. A change to anything else on the document saves your note anyway.
  - Drafts are kept in the browser only for documents everyone in the family can see, and only for the person who wrote them. They are gone when you sign out.
  - Links show their full address. An address that hides its real target (invisible characters, or a name before the site) stays plain text.
- The activity log records that a note was added, changed or removed, never what it says.
- "Answer the questions" on an empty Needs attention page opens just the household questions, already filled in with your answers.

### Changed

- Search results show a note's words without its formatting marks.
- Editing only a note no longer also logs "changed the details".
- The web app now tells the browser to run only its own scripts, as a second line of defence.

### Fixed

- "Export everything" is shown only to people who may export.
- A panel could ignore Escape pressed at the very moment it finished saving.

## [0.5.36] - 2026-10-05 — iteration 5.34

Someone outside the family, such as an attorney or an accountant, can have a sign-in of their own: always limited, always with an end, and never shown among the family.

### Added

- **Guests.** The invite form first asks "Is this person family?". For someone from outside, it offers to share a collection with them or ask them to send documents, before giving them a sign-in.
  - A guest always has limits on what they can see, and their access ends on a day an owner chooses, at most a year away. An owner can renew it.
  - A guest owns no documents, has no identity details, and does not appear in People, owner pickers or suggestions.
  - The activity log names them, for example "Guest — Jane Smith, attorney".
  - When their access ends they are signed out, and they cannot sign in again until an owner renews it.
- **People outside the family**, in Settings, for owners: each guest's limits and end, renewing, changing their name and description, signing them out everywhere, taking their sign-in away and giving it back, and removing a guest who never signed in.
- A guest's Home says when their access ends, and the page they accept the invitation on gives the end date on the household's clock.

### Changed

- An owner's invitation for a guest, for a viewer who sees every family document, or that gives adults-only documents or replaces limits already set, now asks for a passkey or a code, never only the password.
- An adult can invite a guest only with limits within what the adult can see, never with adults-only documents, and cannot bring back a guest whose sign-in was taken away.
- Collection warnings say "(guest)" for a guest.

### Security

- Signed-in people can read only the accounts of their own household. Only owners can read the accounts of people whose sign-in was taken away.
- Guests and limited viewers can no longer read the vault's storage and mail-server settings.

## [0.5.35] - 2026-10-05 — iteration 5.33

Owners can now limit what a viewer sees, from the web.

### Added

- **"What they can see"** on a viewer's account card. An owner picks people, kinds of document and Everyone collections, and can include documents that belong to no one, adults-only documents, and an end date. A live count says how many documents the viewer will see before anything is saved. Changing the limits asks for a passkey or a code.
- **Invitations can carry limits.** "Limit what they can see" on the invite form applies the limits the moment the invitation is accepted, so a new viewer is never unlimited, even for a moment.
  - An adult inviting a viewer must limit them, and cannot include adults-only documents. Owners can still invite a viewer who sees every family document.
- **Owners see a banner** while any viewer can see every family document, with a link to limit them.
- **A limited viewer's Home** says what they can see, for example "You can see: Tax return documents for Ahmed and your own." Viewers also get a Collections section for the collections given to them and any they made.
- **Adding a document to a collection that a viewer was given** says who will now see it, for example "Jane (viewer) will be able to see this."
- When someone who keeps Only me documents is limited, an owner is asked to confirm first, and the person is told.
- Limits that need confirming again after a sign-in is given back show "Keep these limits".
- The activity log records when limits are set, changed or removed, for owners, the person and whoever made the change. It records counts only, never what was named.
- The phone gets a plain notice when more people are about to see someone's identity details, beside the in-app notice and the email.

### Changed

- Only Everyone collections can be given to a viewer. A collection that stops being Everyone, or goes to the Trash, stops being given at once, and bringing it back does not give it again.
- If a kind or person that limits named is deleted, the limits stay narrowed to it and the card says so. Saving the card never widens them; "Give every kind instead" does, and says so.
- The email sent when a sign-in is given back says when an owner has limited what the person can see.
- An owner's invitation replaces limits already set on that person only if those limits are older than the invitation. An adult's invitation never replaces them.

### Fixed

- Home's "N things need attention" link is a link again for screen readers, and its count is still announced.
- Someone who cannot add documents no longer sees "Add your first document" on an empty Home; it says "Nothing here for you yet."

## [0.5.34] - 2026-10-05 — iteration 5.32

Limiting what a viewer can see, enforced by the database. The screens for setting limits come in the next release.

### Added

- **A viewer's access can be limited** to the documents of certain people, certain kinds of document, or certain Everyone collections. An owner can also include adults-only documents, and documents that belong to no one.
  - A limited viewer always sees their own documents, never anyone else's Only me documents, and nothing of anyone else's when nothing is named.
  - The limits can end on a date. Once they end, the viewer sees nothing until an owner looks again.
- The limits belong to the person, so taking their sign-in away and giving it back keeps them, and an owner is asked to confirm them again.
- After a restore, the screen that lists the sign-ins to turn back on shows each limited viewer's limits.

### Changed

- The database itself keeps a limited viewer inside their limits. Everything follows them: documents and their files, pages, text, reminders, links, collections, people, kinds, activity lines, sessions and exports.
- A limited person can only be a viewer. To give them another role, an owner removes their limits first.
- A share link lends no more than its maker may see now. A link made by someone whose access was later limited is paused for anything outside their limits.
- Deleting a kind or person that limits named narrows what the viewer sees; it never widens it.

### Fixed

- Document lists no longer read each document's versions one by one.

## [0.5.33] - 2026-10-04 — iteration 5.30

Role changes reach every device; sign out everywhere.

### Added

- **Sign out everywhere**, for owners, from a person's Account card. It ends every session and device that person has, and their phone is told at once. It asks for a passkey or an authenticator code. The person is emailed, and a co-owner signed out this way is pointed to the activity log.
- **Changing someone's role** now opens a dialog that lists what will happen, for example "Their phone removes the Essentials it keeps at its next sync" or "Their upload requests close". Afterwards it says what did happen.

### Changed

- A role change that lets someone see less now reaches their devices: the offline copies their phone keeps are removed at its next sync. Upload requests they can no longer make are closed; only ones that still worked are counted.
- **Stolen sign-ins are caught more reliably.** If any earlier sign-in token of a session is used again, that session ends, not only when it is the most recent one. Sessions open at upgrade join in from their next refresh.
- **The vault takes nobody's word for a visitor's address** except its own web server's. A device on your home network can no longer pretend to be somewhere else, for sign-in limits or in the activity log.
  - The new default is `FDV_TRUST_PROXY=network`.
  - If you run your own reverse proxy in front of the vault, it must replace `X-Forwarded-For` rather than add to it. Otherwise every visitor is recorded at the proxy's address.

### Upgrading

- **TLS overlay (Caddy).** The vault's web port is now bound to this machine only, `127.0.0.1`, and Caddy talks to the API directly. This needs Docker Compose 2.24.4 or later.
- **Update your checkout too.** The Caddyfiles are read from it, so update it along with the images. With an old Caddyfile everything still works, but the API sees Caddy's address for everyone.
- **Without the TLS overlay**, the vault stays reachable on your home network on port 8080, as before.

### Security

- Under the TLS overlay, slow or never-finished requests are cut off, as nginx did before. An upload over the size limit is refused and its connection closed, instead of being read to the end.

## [0.5.32] - 2026-10-04 — iteration 5.29

A password reset an owner starts.

### Added

- **Send a password reset**, for owners, from a person's Account card. It asks for a passkey or an authenticator code. Which way it works depends on the vault and on the person:
  - **If the vault sends its own email**, the link goes only to that person's own address. The owner never sees it.
  - **If it doesn't, and the person keeps nothing private**, the owner is shown a link once, for an hour, to hand to them. Private here means Only me documents, details or collections, files waiting for their review, or an export. The link stops working if they start keeping something private before it is used.
  - **Otherwise**, it can't be done from the vault. The dialog shows the command for whoever runs the server.
- "Stop their current password now" ends their sessions at once and makes them choose a new password through the link. It isn't offered when no link can reach them.
- The person is told, by email and in the app at their next sign-in. The other owners are told too. No owner can reset another owner, or someone who is locked.

### Changed

- **Every password reset now ends the person's exports**, including their own "forgot my password" and the server command.
- After a reset link an owner was handed, the person's next password change removes every passkey, two-step sign-in and share link added since. Whoever used the link could have added them, and the notice lists them.

### Security

- No owner ever holds a working password for someone who keeps anything private. This holds while a link waits, and whoever spends it.
- A sign-in, password change or new passkey that was in flight when a reset or lock happened is refused, rather than slipping in afterwards.

## [0.5.31] - 2026-10-04 — iteration 5.28

Lock a sign-in.

### Added

- **Lock a sign-in**, for owners, from a person's Account card. Locking someone:
  - signs them out everywhere, and their phone is told;
  - takes back the invitations they sent, and any password reset waiting for them;
  - ends their exports;
  - pauses their share links and upload requests, or ends them for good if you choose.
    A lock can end on a date you set, or when you unlock. The person is told by email, and the other owners are told too. It asks for a passkey or an authenticator code.
- Owners can't be locked; ask them to become an adult first. You can't lock yourself, and a locked person can't be made an owner.
- Only owners and the person see that someone is locked. Everyone else just sees their links and requests as paused.

### Changed

- **After a restore, everyone's sign-in except the owners' is paused until an owner turns it back on** on the After a restore screen, one tap each. A backup can't know about a lock made after it, so this keeps a lock from being silently undone.
- While anyone is locked or paused, the audience for identity details can't be widened, because they couldn't be told. Locking someone withdraws a widening that was waiting.
- Reminders, digests and alerts skip people who are locked or paused.

### Security

- A locked person is refused only after their password and code or passkey are proven, so the refusal reveals nothing about which accounts exist. A switched-off account's passkey sign-in is now refused too.
- The database itself keeps at least one owner who can sign in, and only an owner can lock or unlock anyone.

## [0.5.30] - 2026-10-03 — iteration 5.27

Identity details on the web, and in the export.

### Added

- **Identity details** on each person's profile, between About and their documents. ID numbers and hidden fields stay as dots until you press Show, or Copy. Both ask you to confirm it's you, and each is noted in the activity log. Another person's Only me details don't appear at all.
- **Edit identity details.** You can mark any of your own details Only me; nobody else in the family can open those. Owners can edit everyone's shared details. If someone else saved a change first, you are told and shown theirs.
- **Fill from documents** suggests numbers, dates and issuers from the person's identity documents you can see. Nothing is filled until you press Use this, and a number from an Only me document goes into your Only me details.
- **"Add their details now"** when adding someone.
- **Settings → Family → Who can see identity details**, for owners. Letting more people see them waits 72 hours. Everyone is told, and a banner on Home shows the date.
- **The export** now holds each identity record you may read, as JSON and in its page, and the photos of the people you may see. Your own record is complete. Other people's ID numbers stay hidden in it, and their Only me details are never in it.

### Changed

- Exports end early, so they can't be downloaded any more, in three cases:
  - after a restore;
  - when someone's role changes so they see fewer people's identity details;
  - when a person takes details out of what others can see.
- After a restore, the screen says who can see identity details now.

### Fixed

- Some tests that timed out under load have more time.

## [0.5.29] - 2026-10-03 — iteration 5.26

Identity records, sealed. This release adds the server side; the screens come in the next one.

### Added

- **Each person's identity details**, kept sealed in the vault: names, birth, nationalities, government IDs (each with a number, issuer, dates and an optional link to its document), emails, phones, addresses, work, custom fields and notes.
  - Each record has a shared part and an **Only me** part.
  - Nobody else in the family can open your Only me part, owners included.
  - ID numbers and hidden custom fields stay masked until someone reveals them.
- **Who may see them.** By default, owners see everyone's shared details, and everyone sees their own. Owners can let all adults, or everyone in the family, see shared details too. Viewers only ever see their own.
- **Revealing a number.** Revealing your own numbers asks you to confirm it's you. Revealing someone else's needs a passkey or an authenticator code. Each reveal is noted in the activity log, without the values. The person sees a line when someone else reveals their numbers.

### Changed

- Letting more people see identity details waits 72 hours. Everyone with a sign-in is told, in the app and by email if the vault sends mail, and can mark anything Only me first. Making the audience narrower takes effect at once.
- A widening is refused while someone's sign-in is switched off, because they could not be told.
- After a restore, the identity audience goes back to owners and each person, and any widening that was waiting is withdrawn.

### Security

- Each part is sealed with its own key. The Only me part is sealed under that person's own key, and the database itself refuses to show it to anyone else.
- Whoever runs your vault's server holds the master key, and so could open these details. The vault says so where it matters.

## [0.5.28] - 2026-10-03 — iteration 5.22

Ask for documents, and the page that sends them.

### Added

- **Ask someone for documents**, from Sharing or from a person's page. Owners and adults choose:
  - a title, a message, and up to ten named things to send (a W-2, a 1099);
  - when the request ends;
  - how it is protected: a password, an emailed code, or this browser only, and how many visits it allows;
  - how many files, and how big;
  - what kinds of file;
  - who reviews what arrives.
    The link and a made-up password are shown once, to hand over.
- **The sender's page.** Whoever has the link opens it, chooses files for each thing asked for, and sees each one arrive. They can remove one or stop it before Finish, add a note, then Finish. Every problem is said in plain words: a file too large or of a kind not taken, the request full, ended or used up, or the vault busy.
- Sharing lists the requests you review: files received, visits used, and where each stands. You can take one back. After a restore, paused requests are listed with the paused links, and owners can turn them back on.

### Changed

- A password the vault made up for a request is checked the way a share link's is: capitals, spaces and dashes don't matter. A typed password is still checked exactly.
- A sender who loses their connection is never asked to send a file twice. The page checks with the vault what arrived, and if it can't tell yet, says so and checks again.
- The share sheet's "This browser only" note sits right under its label on a phone, and the end's date and time stack on a narrow screen.

### Security

- Every call from the sender's page names its request, and the vault refuses one whose session belongs to another request.
- A request whose visits are used up can still be found only by the browser already in it; everyone else is refused, and nothing is counted.

## [0.5.27] - 2026-10-03 — iteration 5.23

Files sent to you: look before they are filed.

### Added

- **Files sent to you.** What somebody outside the family sends through a request link now waits in its own inbox for whoever reviews that request. You can look at its pages, then file it as a new document or as a new version of one, or refuse it. The form is filled from the request's hints.
- A file the vault could not scan for viruses says so: "Not scanned for viruses".
- Reviewers are told how many files are waiting, by push and by email, once their pages are ready. The message says how many and nothing else.
- A version's history says it was "Sent through a request link", and names the request.
- If whoever asked for the files can no longer review them, the waiting files go to the owners, with a line in the activity log.

### Changed

- A file left waiting for 30 days is removed. So is what is left of a file once it has been filed or refused.
- Refusing a file removes its name, the sender's note and its contents. The dialog says exactly what goes and what stays.
- Removing a document for good also removes the file it was filed from.

### Security

- The database lets a reviewer file a waiting file only once, only as themselves, and only as the version they are making of it. Files moved to the owners are the owners' alone.
- A restore drops waiting files whose contents have gone since the backup. It does so only where the files are clearly kept, and the report says how many.

## [0.5.26] - 2026-10-03 — iteration 5.25

Change a person's details; the owner's view of a sign-in.

### Added

- **Edit details** on a person's profile: their name, date of birth and relationship. Owners can change anybody's; adults their own and those of people who don't sign in; teens their own. If somebody else saved a change first, you are told, and shown what they saved.
- An owner can record that somebody has **passed away** — only someone who no longer signs in — after confirming it's them. Any invitation waiting for that person is taken back, and they can never be given a sign-in.
- **The Account card**, for owners, on each person's profile: their role and sign-in email, whether two-step sign-in is on, how many passkeys, when they last signed in, and the devices they are signed in on — never an address or a secret. It asks for a passkey or an authenticator code; an owner without two-step sign-in is shown how to turn it on. Each look is noted in the activity log, for the owners and the person.

### Changed

- From now on, new powers given to owners need two-step sign-in; what owners could already do is unchanged.
- Adding a person checks that the date of birth is a real day and not in the future, as editing does.
- The activity log says which details changed, never what they were changed to.

### Security

- The database itself refuses to give a sign-in to somebody recorded as passed away, and refuses changes to a person beyond what the role allows.

## [0.5.25] - 2026-10-02 — iteration 5.24

Removing a document for good.

### Added

- **An owner can remove a document for good**, from Settings → Trash: its record, its files, its previews and pages, wherever the vault keeps them. Nothing empties the Trash by itself; that has not changed.
- A document the owner filed goes at once. Anybody else's needs a day's notice: the owner asks, the person who filed it and the other owners are told at once, and the filer can Bring it back, which cancels the request. The owner can remove it 24 hours after asking, if it is still in the Trash. Removing always asks you to confirm it's you.
- The activity log keeps its lines about a removed document, shown only to those who could see the document, with its title as "a document".

### Changed

- A restore from a backup made before a removal brings back the document's record but not its file: the document says "The file was removed for good", and the restore lists them. Put your files back before restoring; `recheck-files` clears the mark from any file that comes back. A restore also clears every request to remove.
- Export everything lists a document whose file was removed, with a note, instead of failing.
- An export made before a removal keeps its copy until it expires (seven days at most), and a phone that kept the document offline deletes it at its next sync.

### Fixed

- An S3 bucket that cannot be reached is given up on after 10 seconds to connect, and 20 to check or delete a file, rather than holding things up for minutes.

## [0.5.24] - 2026-10-02 — iteration 5.21

Ask someone to send documents: the server. The pages for it come in the next releases.

### Added

- **Upload requests, on the server.** An owner or an adult can ask somebody outside the family — the accountant, the solicitor — to send documents in, through a write-only link. A request can say what to send (up to ten things) and carry a message, and is protected the way a share link is: a password, a code emailed to the sender (with operator mail), this browser only, a number of visits, and an end of at most 90 days. It takes PDFs and photos, and Word and Excel files if asked; a file with macros is always refused. Up to 10 files and 200 MB a request, and 2 GB waiting across the household.
- What comes in waits, encrypted and apart from the family's documents, until somebody reviews it and files it. A request marked "review by me" is seen only by whoever made it.
- For now this is the API only (see `docs/api-changelog.md`); the web's pages for making a request, for the sender and for reviewing what came in follow.

### Security

- The sender's link reaches only its own request, its sessions and the files it sends, in every table of the database, and its lines in the activity log are checked as they are written, as a share link's are.
- Files are judged by their bytes, never their names. Word and Excel files are looked inside with limits, so a crafted file cannot tie up the vault.

## [0.5.23] - 2026-10-02 — iteration 5.20

A second factor for someone with no account.

### Added

- **Protect a link** — a document's or a collection's — with more than a PIN:
  - **A password**, either one the vault makes up (three short groups, easy to read out over the phone; capitals, spaces and dashes don't matter when it is typed) or one you type (at least 8 characters).
  - **A code emailed to the recipient**, which they ask for on the page. Each code works once, for 10 minutes, and only the newest one works. The email carries no link, no title and no names. This needs the mail server of whoever runs the vault (`FDV_SMTP_URL`). The household's own mail settings are never used for it, and without operator mail the option is not offered.
  - **This browser only**: the link opens only in the first browser that opens it. The page tells the recipient to use their usual browser, not a private window or their email app's.
- A link has one count of ten wrong tries for its whole life, whatever was wrong — a password, a code or a PIN — and every wrong answer reads the same.
- Codes can be sent three times in 15 minutes and ten times a day per link.

### Changed

- A link's activity notes when a code was emailed, and to which inbox, masked.
- The address a code goes to is cleared as soon as the link ends.
- After a master-key rotation, a browser keeps opening the links it opened before.

### Security

- The cookie that ties a link to one browser is made by the vault and signed. A cookie planted in the browser beforehand is never adopted.
- A code is stored only as a keyed hash. Neither a database dump nor a backup can check one without the master key.

## [0.5.22] - 2026-10-02 — the master key, from 0.5.0-rc.2

The 0.5.0 line's fix for rotating the master key, brought into this line.

### Security

- **Rotating the master key moves everything it protects.** Until now `rotate-master-key` moved only the per-household keys, so after a rotation owners could not finish two-step sign-in, mail and an S3 bucket stopped working, and nobody was signed out. It now moves all of it in one transaction and signs everybody out, and refuses while the vault is running or without `DATABASE_ADMIN_URL`. The API, the worker and every backup check that the master key opens the vault and stop with a plain message when it does not. A vault an earlier rotation left partly under each key is mended with `repair-master-key`; a backup made before a rotation is restored with `FDV_MASTER_KEY_PREVIOUS`. If you rotated the master key on any earlier 0.5 release, read "Rotating the master key" in the README before upgrading: this release will not start on a vault that rotation left half-moved, and says what to do.

## [0.5.21] - 2026-09-28 — iteration 5.19

Share a collection.

### Added

- **Share a collection** with someone outside the family — the solicitor, the mortgage adviser — in one link. The sheet ticks what everyone the collection is for may see; anything else is shown unticked with the reason ("Adults only — include anyway?"), and a private document can never go. The recipient gets exactly what was ticked, each document checked again on every visit, and never learns how many were left out.
- **Keep it up to date**: a collection's link can follow it, so documents an owner or adult puts in later go out too — only those everyone the collection is for, now and when the link was made, may see, never one left unticked, never a teen's. Such a link lasts 30 days at most. Adding to a collection that is shared outside says who it is shared with.
- Sharing a collection always asks you to confirm it's you, and when someone else shares one of your collections you are told by email (who, not what or with whom).
- The end date, view only and "opened so many times" options from 0.5.20 work for a collection's link too.
- Settings → Sharing lists a collection's links to those who may share and can see the collection and everything in it; they can take one back.

### Changed

- Deleting a collection or making it Only me ends its links at once, even while someone is opening them; turning it back does not bring them back.
- A link taken back says who took it back, and a collection's link says when it ended with its collection.
- A recipient whose link ends while a page or a download is on its way is told the link has stopped working, and nothing is counted.
- Activity times now come from the database's clock.

### Security

- A shared link's own activity lines are checked by the database as they are written: its own name, only documents it gives, the log's latest line, and only what a line of its kind may say — so the tamper check always verifies.
- A share link reaches only what its page needs, in every table of the household and none of the sign-in tables.
- A collection's link's activity (opened, downloaded, looked at) is shown only to those who are given the link.

## [0.5.20] - 2026-09-28 — iteration 5.18

Share links: until a date and time, view or download, so many opens.

### Added

- A share link can end at a date and time of your choosing — "Tonight", "Friday 5 pm", "In a week", or any moment, in the household's time zone — up to `FDV_SHARE_MAX_DAYS` days (90 by default).
- **View only**: the recipient sees the document's pages, each marked across the page and along the foot with who it was shared with and when, and cannot download the file. Up to the first 30 pages are shown; both sides are told when a document has more. Word and Excel files cannot be shared this way.
- **Opened so many times**: a link can be opened a set number of times; opening it again in the same sitting, or turning pages, does not count. The family's list says how many opens and downloads are left.
- Watermarks are drawn in the recipient label's own script — Arabic, Devanagari, Chinese, Japanese, Korean, emoji.

### Changed

- A link that has used up its opens tells the recipient so, instead of the general "this link cannot be opened".
- A link made with no end, or by an older app asking for more days than the vault allows, ends at the vault's limit.

### Fixed

- Multi-page TIFF scans show every page (up to 30) instead of the first; counting their pages no longer runs out of memory on large scans.

## [0.5.19] - 2026-09-27 — iteration 5.17c

A person's profile, and their photo.

### Added

- A name on People opens that person's profile: their photo, relationship and birthday, their documents, and — for owners — their sign-in. A name on Home still opens their documents, which now link back to "About" them.
- Profile photos: choose one, frame it, and it is made into a small square with the location and camera details taken out; the photo as sent is not kept. JPEG photos up to 128 megapixels work; HEIC, WebP and PNG up to about 50 (an iPhone's largest). You can set your own; an owner can set anyone's; an adult can set it for someone without a sign-in. Viewers see initials.
- Initials tell people apart: Aisha and Ahmed become "Ai" and "Ah", Sam Khan and Sam Malik "SK" and "SM", Sara and Sam Khan "Sr" and "Sm".
- "Add someone" asks for a relationship (optional).
- Owners see a note on each profile about where SSNs and other ID numbers are kept until they get their own sealed place.

### Changed

- A document a teen files for themselves, of a kind that is Adults only by default (an ID card, say), starts as their own Only me rather than being visible to everyone. A teen can switch the documents they filed between Only me and Everyone; documents an adult filed for them stay as the adult left them.
- A viewer no longer sees other people's relationship, as they already could not see birthdays.
- An address with a malformed id says "Nothing in the vault has that id." instead of a server error.

### Security

- The activity log's tamper check could be broken for good by a request that spelt an id in capital letters; entries are now written exactly as the log stores them, so they always verify.

## [0.5.18] - 2026-09-27 — iteration 5.17b

Lists are called collections.

### Changed

- Lists of documents are now **collections**, everywhere: Home's "Collections", "Add to a collection", "Make a collection", and a document is _in_ a collection rather than on a list. A document can be in several at once, and a collection is what you gather to hand over — for the solicitor, the mortgage, the move.
- The API's `/api/v1/lists` routes are now `/api/v1/collections`, with no aliases: nothing but this vault's own web app used them. The database tables are renamed in place; every collection, its documents and their order are kept.
- Activity lines about lists written before this release are no longer shown; new ones say "collection".

## [0.5.17] - 2026-09-27 — iteration 5.17

Invitation and password-reset links the same way as share links.

### Added

- `FDV_RATE_LIMIT_PER_MINUTE` (300 by default): how many requests one address may make in a minute, beyond the tighter limits on signing in and opening links. Raise it when many devices share one address.

### Changed

- New invitation and password-reset links look like `/join#…` and `/reset#…`: the part after `#` never reaches a server or a proxy on the way, and the page takes it out of the address bar and this tab's history as soon as it has read it, then sends it in the request itself. The browser's own history may still keep the link; what protects it is that it works once and expires — an hour for a reset — and an invitation also needs its code.
- Links made before this release still work until they expire. The old address forms of the vault's routes for these links are deprecated and will be removed in 0.9.0.
- Going back to a reset or invitation page after using its link says the link has been used, instead of asking for it again.
- The email field when joining can be left empty, as its hint says.

### Security

- An invitation's five tries at its code hold however many guesses arrive at once: each try is counted before the code is checked.

## [0.5.16] - 2026-09-27 — iteration 5.16b

Reminders from any date, on the web.

### Added

- Settings → Kinds of document → Reminders: switch reminders on, choose the date to remind from — Expires, Due date, or one of the family's own date fields the kind shows — and how long before, from "On the day" to "9 months". A sentence says exactly what will happen ("We'll remind you 7 days and 1 day before its due date"), and when a kind shows two dates it says which one reminds. Before saving, it says how many documents lack the date and which reminders move or stop — counting only the documents you can see.
- On the card, the reminder sentence sits under the date it is about, and says a due date is reminded of once. On an Only me document it says the vault can read that one date so it can remind you.
- Reminders say what they are about: "Council tax — Due date: 10 Oct, in 7 days", with the day you'll hear of it underneath in Coming up.

### Changed

- The lead-time choices moved from under Expires to the new Reminders section.
- A snooze that would go past a due date becomes "On the day"; which day is "today" follows the household's time zone.

## [0.5.15] - 2026-09-27 — iteration 5.16a

Reminders from any date, on the server: the editor's Reminders section comes in the next release.

### Added

- "Due date" in the field library, for bills, council tax, school fees and anything else that falls due.
- A kind of document can remind before any date it asks for — Expires, Due date, or a date field of the family's own — with the same choices of how long before. One date per kind; nothing repeats.
- Each reminder now says which date it is about, in the kind's own word: "Council tax — Due date: 10 Oct, in 7 days".

### Changed

- A document filed after some of its reminder days have passed gets one reminder due now, the nearest, not one for each day already gone.
- A due date that has already passed when a document is filed makes no reminders; a bill filed after it was paid does not land in Needs attention. An expiry that has passed still does, as before.
- Snoozing a reminder about a due date never puts it off past the due date.
- "Lapsed" in the reminder email follows the date a reminder is about, not the day it was sent.

### Security

- On Only me documents the vault can read the one date a kind reminds from, as it can an expiry date, so it can remind their owner; everything else in their details stays sealed. It opens that date only in its owner's own changes and when a kind's reminders move to it.

## [0.5.14] - 2026-09-26 — iteration 5.16

Share links whose secret stays out of the address a server sees.

### Added

- New share links look like `/s#…`: the part after `#` never reaches a server or its logs, and the page takes it out of the address bar and this tab's history as soon as it has read it. The browser's own history may still keep the link, so put a PIN on anything sensitive.
- Opening a link is always a click: the page first shows who shared it, from which family, what protection it has and until when — nothing is opened, counted or logged until Open. A PIN goes in the request, never in the address.
- An opened link lasts 30 minutes of quiet, and at most four hours or until the link itself ends, whichever is sooner. Every request checks the link again: taking it back, a restore, the tenth wrong PIN, or the document going to the Trash or out of its sharer's sight ends it at once.
- Settings → After a restore: a restore pauses every share link, because a link taken back after the backup was made would otherwise work again. An owner turns back on the ones that should still work; whoever made a link can take it back.
- A public-only site (`docker/caddy/Caddyfile.public-only`, the `public-only` profile) that serves only the share page and what it needs, and answers nothing else — sign-in included. `FDV_PUBLIC_URL` makes new links use its address; it must be https.

### Changed

- Links made before this release keep working through their old address until they expire; no new ones are made that way. Their routes are listed as deprecated and will be removed in 0.9.0.
- The share page's answers tell browsers to send no referrer, not to guess content types, not to be framed and not to be indexed.

### Security

- The session a link opens is a cookie only the vault's share routes receive, kept in the database only as a hash, so a copy of the database or a backup cannot open anything.
- Wrong PINs are counted in the same step that checks them, so parallel guesses cannot get past ten; the tenth locks the link once, and its sharer is told.
- Over a plain-http address the share page does not open a link it could not deliver, so nothing is counted as opened.

## [0.5.13] - 2026-09-26 — iteration 5.15

Lists on the web.

### Added

- Lists on Home and on their own screen: make a list, say who it is for — everyone in the family, teens and up, the adults, or only you — rename it, and delete it. A list's page shows only what you may see on it, and counts only that; its maker is told which documents some of the list's audience can't see. Someone who can only view still sees no lists.
- "Add to a list" in every document's ⋯ menu — on Home, in search, on a person's page, in reminders and on other lists — and on the document page, which also names the lists the document is on.
- "Select" in search: tick several documents and put them on a list at once, up to 200. They all go on, or — if one can't — none do, and it says so. While selecting, tapping a row ticks it.
- Taking a document off a list, and deleting a list, ask first.

### Fixed

- The back button on every screen has its arrow in the middle, and is as large as the app's other buttons.

## [0.5.12] - 2026-09-26 — iteration 5.14

Lists of documents, on the server: the screens come next.

### Added

- Lists of documents — "For the accountant", "The house" — each for everyone in the family, for teens and up, for the adults, or for its maker alone. A list shows each reader only the documents they may see, and counts only those; a list outside someone's reach does not exist for them, name and all. Someone who can only view sees no lists yet.
- Only a list's maker changes it. A maker who is moved to another role, or loses their sign-in, still sees and can delete what they made; an owner can delete a list nobody can change any more, but never reads more of it.

### Fixed

- Reloading a page at the moment it was renewing its sign-in no longer signs you out. The one allowance phones had for an answer lost on the way now holds for a browser too: the same browser, from the same address, within 30 seconds, once.

### Security

- The database itself keeps a list that is for its maker alone invisible to everyone else, and keeps a list's items from anybody the list is not for.

## [0.5.11] - 2026-09-26 — iteration 5.12

### Added

- Settings → Kinds of document: hide a built-in kind the family never needs, add the family's own (an allotment tenancy, a season ticket), and choose what the card asks for each — which fixed fields it shows and what they are called, which details from the shared library, which are required, when to be reminded before it expires, who sees a new one by default, and whether it is usually Essential. A preview shows the card as it will be, and before saving it says what the change would affect — counting only the documents you can see.
- Letting more people see a kind's new documents by default asks an owner to confirm it's them; an adult can make it narrower, not wider.

### Changed

- A kind that is hidden or archived is no longer offered when adding a document; documents already filed under it keep it.
- A kind that is Only me by default starts at Adults only when the document is somebody else's.

## [0.5.10] - 2026-09-26 — iteration 5.11

The family's own kinds of document, on the server: an owner or an adult can make a kind of document, change what the card asks for it, hide a built-in one the family never needs, archive their own, and delete one nobody uses. The screens come in the next release.

### Added

- Making, changing, hiding, archiving and deleting kinds of document, and adding fields to the library they share; every change is in the activity log. What a change would affect is shown first — counting only the documents you can see.
- Letting more people see a kind's new documents by default (for example making wills visible to the whole family) is for an owner only, and asks to confirm it's them; making it narrower is for any adult.
- When a kind's reminder times change, or its expiry is switched on or off, its documents' reminders follow — without reminding anyone of what has already passed.

### Changed

- A scan queued on a phone for a kind that has since been deleted is filed without a kind, and as privately as it can be, rather than refused.
- A kind of document that defaults to Only me no longer files somebody else's document as Only me.
- Someone who can only view reads the kinds of document the documents they can see are filed under, not every kind the family has made.

### Fixed

- The hourly reminder email is no longer sent twice when a kind's reminders change while it is being sent, and one household's trouble no longer stops the others'.

## [0.5.9] - 2026-09-26 — iteration 5.10

### Added

- Adding or editing a document now asks for its kind's own details — a passport's number, a car's VIN and registration plate, a will's executor — each in the kind's own words, with a date, a pick-list or a yes/no switch where that fits. Required ones are marked, and Save says which are still missing (or "Skip for now" when adding).
- A notes box on the card, kept exactly as written, line breaks and all. An Only me document's notes are sealed as they are saved.
- The document page lists its details, and any the kind no longer asks for under "Other details", where they can be removed.

### Changed

- A vehicle registration now asks for its registration plate: cars without one read "Needs a registration plate" until it is added.

### Fixed

- Editing a document no longer turns an expiry of a month or a year (such as "March 2031") into a day.
- An edit refused because someone else changed the document at the same time keeps what you typed, shows their changes, and can be saved again.
- An amount typed with a comma for the decimal point ("12,50") is refused with a word of explanation rather than kept as 1250.

## [0.5.8] - 2026-09-26 — iteration 5.9

### Security

- An Only me document's notes and details are now sealed with its owner's own key, as its pages' words already were: they leave the plain table, the search index and every backup from now on, and only their owner's own requests open them. Existing ones are sealed when the worker starts, and again after a restore, before the vault opens. Backups made before this release keep them unsealed until they rotate out.
- A household export is now locked with the key of the person who asked for it, not the household's, since it holds that person's Only me documents.
- The database itself refuses an Only me note or detail written in plain text, should any path ever try.

### Changed

- Lists of documents, and a phone's offline set, no longer carry the notes and details of Only me documents; they say whether there are notes (`has_notes`), and the document itself shows them to its owner.

## [0.5.7] - 2026-09-26 — iteration 5.8

A kind of document's own details — a car's VIN, a will's executor, a policy's cover — are now kept properly: checked against what the kind asks for, found by search, and in the export. Screens to fill them in come next.

### Added

- Search finds a document by its details, for documents the family or the adults can see. An Only me document's details stay out of the search index.
- The export lists each document's details, a column for each, named as its kind names them, and guarded against spreadsheet formulas like every other cell.

### Changed

- A passport without its number or expiry, a driving licence without its expiry, and an insurance policy without its insurer or expiry now read "Needs a passport number" and the like. Nothing is ever refused for want of one; add it and the document reads as its dates say.
- An edit to a document's details changes only the details it sends, so two people editing different details both keep theirs.

### Security

- A document's details are checked: only the ones its kind asks for, each of its own kind, 16 KB in all at most — also when two edits arrive at once.

## [0.5.6] - 2026-09-26 — iteration 5.7

Groundwork for the family's own kinds of document: a household can now have types of its own, and its own changes to the built-in ones (hiding one, asking for different details), kept behind the same wall as its documents. Nothing in the app makes them yet, so every list of types is as it was.

### Changed

- A kind of document the household has hidden is no longer offered, unless a document you can see still uses it; phones that already have such a document keep finding its kind, offline too.

### Fixed

- Text containing a NUL character is refused as a mistake in the request, instead of failing on the server.
- A phone's offline set, and a page of documents of many kinds, no longer look each kind up separately.

### Security

- The built-in kinds of document can no longer be changed by the application at all, and neither can the record of which upgrades the database has had.
- A restore now also checks that no view reads past the households' walls, and that the rules for the household's own kinds of document came back.

## [0.5.5] - 2026-09-26 — iteration 5.6

### Security

- The database itself now answers each kind of caller by its own rule, as a second wall behind the application's checks. A share link is given only the document it was made for, and the newest scan of it, while the link is live, has not been locked by wrong PINs, its maker can still see the document, and the document is out of the Trash; it can change nothing but its own counts of opens and wrong PINs. Sign-in, invitation and reset pages, and anything that does not say who is asking, are given no documents and no exports at all.
- The activity log shows a line only to those a rule names. Every line shown today is shown to the same people; a kind of line added later stays hidden until its audience is decided.
- A restore now checks that these rules came back with the database.

### Fixed

- A release no longer starts on a database a newer release has upgraded: the API and the worker stop with a message saying to run that release, or to restore the backup taken before the upgrade. Without it, an older image put back after this upgrade would start and show an empty vault. Releases before this one do not have the check: going back past 0.5.5 means restoring the backup taken before the upgrade.

## [0.5.4] - 2026-09-26 — iteration 5.5

Groundwork for sharing lists of documents, upload requests and viewers limited to what they are given: every conversation with the database now says who is asking — somebody signed in, the vault itself, a share link, an upload request, or somebody not yet known. Nothing anybody sees changes yet; the next release lets the database refuse what the asker may not see.

## [0.5.3] - 2026-09-26 — iteration 5.4

### Added

- **Quick actions on every document.** A ⋯ beside each document in a list — on Home, in search, on a person's page and in Reminders — offers what the document's own page offers, without going there first: Open, Download, Read full size, Edit details, Share a link, Who can see, Essential on or off, Add a new version, and Move to Trash. You are offered only what you are allowed to do: a viewer sees Open and Download, and a teen can change only their own documents. Downloading an Only me or Essential document still asks you to confirm it is you. If somebody else changed a document since the list was shown, turning Essential on or off loads the list again and says so, rather than overwriting their change. On a phone the actions rise from the bottom of the screen; on a wider screen they open beside the ⋯. The keyboard works too: the arrow keys move through them, and Escape closes them.

### Security

- **Turning Essential off, or taking a document out of Only me, asks you to confirm it is you.** Opening an Essential or an Only me document asks who is asking, but turning Essential off — one tap from the ⋯ — took that question away without asking it, so a session left open on an unlocked computer could download the document straight after. The vault now asks first, as it does before a download; the web app asks from the ⋯, from Who can see and from the edit page. Turning Essential on and making something Only me ask nothing.

### Fixed

- **"Just checking it is you" has the keyboard.** Over the Share sheet it could not be reached without a mouse: Tab went back into the sheet underneath. Wherever it appears, focus now starts in it, Tab stays in it, Escape answers it (and not the sheet under it), and focus goes back where it was afterwards.
- **A link, its PIN, or "Only you can open this" is never lost to Escape.** While a link is being made or a change to who can see is being saved, Escape and Cancel leave the sheet open, so what comes back is shown. These are shown once, only there.
- **A document made Only me from a search keeps its notice until you have read it.** The search used to run again straight away and take the document, and the notice with it, off the screen; it now runs again after "I understand". Your private documents' results stay on screen while it runs, with what the ⋯ said beside them.
- **The menu beside the ⋯ always fits on the screen.** On a wider screen it could run off the bottom, with Move to Trash out of reach. It now opens on the side with room, and scrolls inside itself when there is not enough.
- Moving the only document in a list to the Trash left the keyboard nowhere; focus goes to the list's heading now. A search result that leaves the results leaves focus on the line that counts them.
- Turning Essential off and on again before the list had come back said the document "was changed somewhere else". The second change is now made on the copy the first one saved.
- **Share a link is offered only for a document with a file**, from the ⋯ and on the document's page. With no file yet, the vault always refused it.

## [0.5.2] - 2026-09-26 — iteration 5.3

### Security

- **A viewer is given documents, not the family.** A viewer — an accountant or an attorney with a sign-in, say — could see everybody's date of birth, the household's answers (whether you own a home, how many cars, a business) and the suggestions worked out from them ("No passport for Aisha"). A viewer now sees only their own date of birth, none of the household's answers, and no suggestions.
- **How email is set up is for whoever may change it.** Anyone signed in could read the mail server's settings through the API — the host, the sign-in (often the owner's own address) and its last error. Only an owner sees them now; everyone else is told whether email works.
- **An invitation link on its own shows the address masked.** Anyone holding the link saw the full email it was sent to; it now reads "j•••@example.com" until the code is entered, and leaving the address empty when joining keeps the one it was sent to.

### Fixed

- **`latest` moved to 0.5.1 anyway.** The tool that names the images adds `latest` by itself for any version without a pre-release part, so 0.5.1 — a development build — became `latest` despite the rule 0.5.1 introduced. That is turned off: only a release on `main` moves `latest` now. A vault that follows `latest` may be on 0.5.1, which has the same database as 0.5.0; it moves to 0.5.0 when that is released.

## [0.5.1] - 2026-09-26 — iterations 5.1 and 5.2

The first of Phase 5, on the development branch. 0.5.0 itself is kept on its own branch until the Phase 4 demonstration.

### Added

- **Settings → Trash** lists the documents moved to the Trash, most recent first, and brings any of them back. The vault could always do this; the web app had no way to ask.

### Changed

- **Move to Trash**, with a trash icon, in place of "Move to the bin". It asks first in the app's own dialog rather than the browser's, with Cancel where Enter lands, and Escape keeps the document too. It no longer says a document can be brought back "within 30 days": nothing empties the Trash by itself, so it can be brought back any time. People who cannot change a document — a viewer, or a teen for somebody else's — are no longer offered a button that would refuse them. The activity log says "moved … to the Trash" and "took … out of the Trash".
- **"We noticed something missing" folds away**, on Home and on Reminders, with the number of things in brackets — "We noticed something missing (3)". Your browser remembers whether you folded it.
- **A document's history says who added each version, and exactly when**: "added 26 Sept 2026, 3:12pm by Sarah". It used to say only the date. A viewer is told when, not who — as with the activity log, which a viewer does not see — and somebody whose sign-in was taken away is still named.
- "Show older" at the bottom of "What has been happening" came back after the last page, and loaded that page again.
- **`latest` means a release.** The `latest` images move only for a release on `main` — a milestone or a fix to one — never for a tag on the development branch (like this one) or a release candidate, which publish their own version only. A vault that follows `latest` gets releases; pin `FDV_VERSION` to be exact.
- Every change to the server is now checked against the client the phone app already in use carries, so an upgrade cannot break a phone in somebody's pocket.
- **"What has been happening" is a table**: exactly when, and what happened, left-aligned. Point at a time to see it in words ("yesterday, 4:12pm").

## [0.5.0] - 2026-09-25 — Phase 4 — Pocket

The vault, ready for the family's phones: a scan filed exactly once however
the connection behaves, with its details sent with it; sessions that last as
long as they are used; pages the vault draws itself; the Essentials a phone
may keep for when there is no signal, and a record of what was opened there;
and notifications to phones through UnifiedPush that name nothing.

### Security

- **Rotating the master key moves everything it protects.** `rotate-master-key` used to rewrap only the per-household keys: the two-step sign-in secrets, an S3 bucket's credentials and the mail password stayed under the old key, so after a rotation owners could not finish signing in and mail and S3 stopped working — and nobody was actually signed out. It now moves all of it in one transaction and signs everybody out; it refuses while the vault is running or without the owning database role (`DATABASE_ADMIN_URL`), and says when an earlier run already finished. The API, the worker and every backup now check that the master key opens the vault, and stop with a plain message when it does not — after a rotation, put the new key in `.env` and run `docker compose up -d`, not `start` or `restart`. A vault left partly under each key by an earlier rotation is mended with the new `repair-master-key`, and a backup made before a rotation is restored with `FDV_MASTER_KEY_PREVIOUS`. See "Rotating the master key" in the README.

- Every phone route was attacked together for the release (`phase4-exit.test.ts`): a capture retried and overlapped a hundred ways makes one document; a second adult gets no title or id of the first adult's private documents from any phone route; signing out a phone ends its session, its permission to keep Essentials and its notifications at once, and tells it; a replayed refresh token loses the session; push addresses aimed inside the vault's network are refused however they are written.
- `localhost` (and any name ending in `.localhost`) is refused as a push address by name, not only when DNS says it is this machine.
- **No working link ends up in a log.** A share link's token, a password reset's and an invitation's were written into the API's and nginx's request logs — with a share's PIN beside it, since a download carries it on the address — so a log pasted into a bug report handed over a working link. Both logs now write `[redacted]` in their place and keep no query string at all (a PIN, or what somebody searched for), and nginx no longer logs the referring page.
- **Only those who may share see where documents were shared.** Any teen or viewer could list every link to a document they could see — who it was for ("the divorce lawyer"), who made it and how often it was opened. The list is now empty for them.
- **Nothing the vault sends is kept in a device's HTTP cache.** A phone's HTTP stack keeps a disk cache of whatever it is allowed to: it could keep lists of documents and people after the phone was signed out; after an upgrade it went on saying the vault was on its old version for five minutes; and the check a phone makes over plain http — that it is still talking to your vault — could be answered from that cache after the phone changed networks. Every API answer now says `Cache-Control: no-store` unless its route says otherwise (the capability document said `public, max-age=300`), and `@fdv/client` asks for nothing to be kept or reused with every request. Thumbnails too: an everyday document's could be kept by a browser, on a shared computer after its sign-out as well. What earlier versions let a browser keep stays in its cache until the browser drops it, so signing out of the web app now tells the browser to clear what it kept of the vault (`Clear-Site-Data`; browsers act on it over https and on `localhost`). On a shared computer reached over plain http, clear the browser's cache once yourself.

### Added

- README: **Phones and other apps** — what a phone needs from the vault and what it checks: https and the certificate a vault makes itself, plain http on the home network and its limits, notifications, Essentials for no signal, and what signing out a lost phone does.
- **Notifications on the phone app, through UnifiedPush** (ntfy or another distributor): the day's reminders, a new device signing in, a change of owner, and "this phone was signed out". What a phone is sent carries no titles and no names — a count and a date, or a word for what happened — encrypted to the phone; the app asks the vault for the rest once it is unlocked. `features.unified_push`.
- _Settings → How you hear about things_ lists every browser and phone that hears from the vault, says which have stopped working and when they were last tried, and which are signed out, and sends a test to any of yours.
- `FDV_PUSH_ALLOW_PRIVATE_ENDPOINTS` for a push distributor on your own network.
- **The phone app can keep the Essentials for when there is no connection** (the app's side comes in its next release). The vault decides which: the Essentials each person can see — a teen only their own, a viewer none — and your own Only me ones only if you choose. It asks for your password once, lasts 30 days at most, and ends when the phone is signed out or your password changes; Settings → Signed-in devices says which devices keep Essentials. What was opened without a connection is in the activity log once the phone is back online. `FDV_OFFLINE_MAX_DAYS` (90 by default) is how long a phone may show them without checking in.
- **Read a document without downloading it.** Tap a document's preview and its pages open full size, one at a time: fit to the window, larger when you want to read the small print, turned with the arrows. The vault draws the pages itself, on your server, and keeps them encrypted like the file; Essentials are ready ahead of time, so the phone app can keep them for when there is no signal. The activity log says who looked at what — once per sitting, not once per page.
- iPhone photos (HEIC) now get a thumbnail and page previews: the worker image includes ImageMagick's HEIC support.
- **A phone that loses a refresh answer stays signed in.** On a network that drops answers, a phone could spend its refresh token without hearing back, and the next try looked like a stolen token — signed out. Now the token just replaced may be tried once more, within 30 seconds, from the same app installation; any other replay still signs the device out, for its owner and for a thief alike.
- **A session that ends says why** — expired, signed out, its token used twice, or the person taken out of the household — so the app can say so plainly (`error.reason`).
- **Documents say who issued them.** A family has a dozen bank statements, bills and letters from the same months; now each says whose it is — "Bank statement · Barclays · Sep 2026" — in lists and search results, without opening it. The card asks for it (with the household's own issuers to pick from, and, for a document already in the vault, a suggestion from its letterhead: "From Barclays?", filled in only if you say so). Search finds documents by who issued them and can narrow to one issuer. Statements, bills and policies are named for their issuer: "Barclays statement, September 2026". What a type used to call its issuer (its institution, provider, lender, insurer…) moves into this field; nothing is lost. Like a title, an Only me document's issuer is never shown to anyone else and never goes by email.
- **Adding a document asks what it is before anything is sent.** Choose the file, fill in the card — what it is, whose it is, who can see it, the dates — and Save; the file and its details go to the vault together. A document marked Only me is locked to you from the moment it arrives, never briefly visible to the rest of the family. Skip saves it with no details, to fill in later. Dates can be typed the way people write them: "14 Mar 2031", "March 2031" or just "2031". The name fills itself in from the person you choose ("Aisha's passport"), not from whoever is filing it, and the card says when you'll be reminded.
- **Adding a document can be retried safely.** If the connection drops or the answer is lost on the way back, trying again never makes a second copy: the vault recognises the same upload and answers with what the first try made. Choosing the same file again after an error in the web app counts as trying again. An upload that fails leaves nothing behind — no empty "Needs info" document — and one that overlaps an earlier try still arriving waits for it rather than doubling up. For apps: `GET /api/v1/uploads/{key}` says what became of an upload (see the API changelog).

### Changed

- Every answer says which version of the vault gave it (`X-FDV-Server-Version`), so the phone app notices an upgrade from what it already asks instead of asking again each time it comes to the front.
- Push addresses must start with `https://`, and the vault will not send a notification to an address inside its own network (loopback, private, link-local, cloud metadata) unless you allow it — however the address is written, an IPv4 address inside an IPv6 one included — checked when a device registers and again, on the address DNS gives then, every time one is sent.
- A push service gets ten seconds to answer, so one that never does cannot hold up everybody's reminders. A "this phone was signed out" message its push service would not take is tried again for about four hours.
- The Sunday summary stays an email: the phone app hears of the day's reminders.
- Every way a session ends — signing out, signing it out from another device, refresh-token reuse, a password change or reset, a removed sign-in — now removes that session's notification devices at once.
- A browser that already has notifications on tells the vault again when you sign in, so its notifications follow the new sign-in.
- A device the push service says is gone (404 or 410) is removed and the removal recorded in the activity log; one refused outright (400, 401, 403, 413) is marked not working; one that fails for a while (429, 5xx, no answer) is marked only after ten failures in a row, and one success resets that.
- Opening an Essential asks you to confirm it is you "to open an Essential document". It used to say "a document only you can see" about a passport the whole family can see.
- The thumbnail of an Essential or an Only me document is no longer kept in the browser's cache.
- **Sessions last as long as they are used, up to six months.** A session now lasts 30 days from when it was last used, and 180 days at most from the sign-in — for browsers and the phone app alike. Before, it ended 30 days after the sign-in however much it was used. Sessions open before the upgrade count their 180 days from when they began, so one older than that asks for the password at its next refresh.
- **Each phone is recognised as itself.** The app sends a random installation id (`X-FDV-Installation`), and new-device alerts go by it: updating the app no longer raises an alert, and a second phone on the same app version does. The alert and the list of signed-in devices name the phone: "the app on a Google Pixel 8a". A phone already signed in raises one alert the first time it signs in again after the upgrade, as the vault meets its installation id for the first time.
- `packages/shared` and `packages/client` are now MIT-licensed, so apps that talk to a vault can use them under any licence. The vault itself — server, worker and web app — stays AGPL-3.0. `pnpm lint` fails if either package starts using anything from the AGPL code.

### Fixed

- **A spreadsheet could run text from an export as a formula.** `index.csv` wrote a title, issuer, note or tag starting with `=`, `+`, `-` or `@` as it was, so opening the file in Excel or LibreOffice could run it — and any member can write a title. Such cells now start with an apostrophe and open as the text they are.
- A file larger than the vault's limit was cut off at the limit, and the part that arrived was kept as a new copy of the document before the vault said it was too big. Nothing is kept now.
- "Too many requests" said the request was wrong and not worth retrying. It now says to try again, and when.
- A new copy of a document uploaded at the moment the document was made private (or un-private) could be kept under the old setting, after which the document could never be moved again. The two now wait for each other, and an upload that finishes after such a change is refused so it can be sent again.
- **Once a request to take away somebody's owner role had lapsed, nobody could ask again.** A request nobody carries out lapses after thirty days, but nothing recorded that it had: the vault went on treating it as waiting, the People screen stopped showing it — so it could not be withdrawn — and asking about that person again said "Somebody has already asked for this". A lapsed request is now recorded as lapsed, including any that lapsed before this release, and asking again starts afresh, with the full seven days' notice and everybody told. A lapsed request can no longer be refused or withdrawn either: nothing will happen, so there is nothing to act on.
- Two owners asking at the same moment to take away the same person's owner role got an error; the second now hears that somebody has already asked.
- **A request about somebody who had stepped down could still be carried out.** An owner under notice who stepped down of their own accord — to a teen or a viewer, say — left the request standing: seven days later "Carry it out" made them an adult and told them they were no longer an owner. Stepping down now closes the requests about you, and a request is only ever carried out on somebody who is still an owner.
- An owner withdrawing a request was recorded as the person refusing it, so its history read "Sam refused" about something Sam never did. A withdrawal is now recorded as one — "You withdrew it" — and the ones made before this release are put right from the activity log.

## [0.4.5] - 2026-09-23

A fix every vault should take before it ever needs a backup, and the work
tagged 0.4.3 and 0.4.4 on the development branch.

### Security

- The nightly backup gave `pg_dump` the database owner's password on its command line, where any user of the machine could read it in the process list while the backup ran. It is passed in the environment now, as the restore's is — unless the connection string uses a setting that has no environment variable, which keeps the old way rather than lose the setting.

### Fixed

- **Restoring a backup gave a vault that could not read itself.** The nightly backup leaves out who may do what in the database, so that it loads anywhere — and nothing put that back, so a vault restored the way the README said could open none of its own data, or queue any work. The vault now gives its database user exactly its rights on every start, so a database restored from any backup already on disk can read itself from the first time the vault starts on it. **If you have restored a backup by hand, upgrade, then have everybody change their password**: a hand restore brings back sessions that had been signed out since the backup, and a password change ends them.
- **Restoring is one command now, and it checks its work.** `restore-backup` loads a backup into an empty database — never over one in use — brings a backup from an older release up to date, refuses one from a newer release, and checks the result the way the vault will read it before it says it is done. A file that was cut short or altered restores nothing at all. Everybody is signed out in the same transaction, and requests to change who is an owner are withdrawn to be asked again: a backup brings back sessions, passwords and refusals that were ended or changed after it was made. The README has a new Restoring section with the steps, for a lost database and for a new machine.
- A backup is written under a temporary name and renamed when it is whole, so one cut short by a restart can never be taken for the newest. The database's health check now waits for the server the vault connects to, not the setup server a new volume starts with first.
- The restore drill counted rows as the database's owner, so it passed backups the vault could not have used. It now restores into a scratch database and checks it as the vault's own database user, through the same privacy rules, then removes the copy, even if it is interrupted. CI now backs up the end-to-end vault, loses its database, restores it as the README says and signs back in, on every change.
- The README said database migrations could be reversed one version back. They cannot; the way back from an upgrade is the backup taken before it, and the README now says to take one.
- **Every vault said it was version 0.0.1.** The capability document now reports the release it actually is, stamped into the image when it is built; a release can no longer be tagged with a different number.
- The capability document said push notifications and share links were switched off, long after both had shipped. They now say what the vault can do: share links are on, and push is on whenever the vault has its notification keys.
- Amber status text — "Expires in 12 days", "Needs a name" — was too pale to read comfortably (3.6:1 against white, below the WCAG AA 4.5:1). It is darker now, and the red is too.
- Text boxes and drop-downs had an edge too faint to find (1.3:1 against white); it is now at least 3.5:1, as WCAG asks of a control's outline.
- **Reloading Settings could sign you out.** Its panels each asked for a fresh sign-in token at once, the vault saw one refresh token presented four times, took it as stolen and ended the session. Every screen now shares one refresh, however many things ask for it together.
- Losing the network looked like having no documents: the household appeared empty. It now says the vault cannot be reached, and you stay signed in for when it comes back.
- Two "confirm it's you" prompts at once could leave one of them waiting for ever. They now share one prompt, and both carry on when it is answered.

### Changed

- The colours, sizes, category names and member colours the apps draw with are now written once, in `@fdv/shared`, for the web and the phone alike; a test fails if the web's stylesheet ever disagrees with them, has a value they lack, or writes a colour outside them.
- The web app now talks to the vault through `@fdv/client`, a new package with no browser code in it, so the phone app can use the same client. The wire types moved to `@fdv/shared`, where the server uses them too.

## [0.4.2] - 2026-09-23

A privacy fix that every vault with more than one person in it should take, and
the password work that was tagged 0.4.1 on the development branch.

### Security

- **The reminder digests leaked titles across the privacy wall.** The daily and weekly digests — push and email alike — were built once for the whole household and sent to everybody in it. So the title of one adult's _Only me_ document reached the other adult's lock screen and inbox, and _Adults only_ titles reached teens and viewers. Titles, due dates and reminder notes were exposed, never a document's contents, but a title is often the sensitive part. Each person now gets their own digest, cut to what they may see by the same rule every list in the app uses, and somebody who may see none of it is sent nothing. Every email now goes to one address, not the whole family on one To: line. Present since 0.4.0, when other people could first be given a sign-in. **Upgrade if anyone besides you signs in to your vault.**
- **An owner could download another adult's export**, and with it that adult's _Only me_ documents: an export is built from what its requester can see, and the download let any owner through. An export is now its requester's alone; nobody else can list it, look it up or download it.
- **Taking somebody's sign-in away and then inviting them again handed their private documents to whoever accepted the invitation** — and whoever makes an invitation holds both its link and its code. A person who has had a sign-in can no longer be invited. An owner gives them their own sign-in back instead, from their page in People, and they sign in with the password only they know.
- **The list of shared links showed teens and viewers the titles of _Adults only_ documents** that had been shared out of the house, and **the tag list applied no rule at all**, so anybody could read the tags on documents they could not open. Both now follow the same rule as every other list.
- **A co-owner could take over another adult's account through the mail server.** The mail server set up in the app is one any owner can change, and password-reset links went through it — so an owner could point it at a mailbox of their own, ask for another adult's reset, and read their private documents. Reset links now go only through a mail server that nobody in the family can redirect: a new `FDV_SMTP_URL` set in `.env` by whoever runs the server, or the household's own, but only to its one owner. Otherwise nothing is sent and whoever runs the vault makes the link. **If more than one person signs in to your vault, set `FDV_SMTP_URL`** — see the README. For the same reason no email names a private document any more, even to the person it belongs to, and every other adult is told when the mail server is changed.
- **A share link outlived the reason it was allowed.** A link made to a family document kept working after its owner made it _Only me_, and after the person who made it was demoted to teen or viewer or had their sign-in taken away. A link now works only while the person who made it could still open the document themselves, asked every time it is opened. An export stops being downloadable once the person who asked for it can no longer see the adults-only documents in it.
- **Anyone could make themselves the owner of another adult's document and then mark it _Only me_**, taking it from the person it belonged to without it showing in their activity. A document that belongs to somebody with their own sign-in is now theirs to hand over, and a private document does not change hands at all.
- **Adding a passkey needed no second look**, so a few unattended minutes with an open session bought permanent access that outlived any later password change. Adding or removing one now asks for your password or an existing passkey, and a password reset removes every passkey. Starting two-step sign-in again no longer quietly switches it off.
- **Whoever sent an invitation chose the address the new person would sign in with — and so where their password resets would go.** An inviter who used an address they could read could later reset the person's password and read their private documents. The person joining now chooses their own sign-in address, and is told why it matters.
- **Switching on two-step sign-in needed no second look**, so a borrowed session could add its own authenticator and then pass every later check with it, up to setting a new password. It now asks for your password or a passkey first, as adding a passkey does.
- **Downloading an export asked nothing**, although asking for one did; it holds every _Only me_ document you have. It now asks too. Making a document private retires the exports other people made while they could see it, and an export that finishes building after its requester was demoted comes out already expired.
- An adult could quietly replace an owner's pending invitation with one of their own. Only whoever sent it, or an owner, can now.
- A person with no sign-in who owns private documents is no longer invited, since whoever accepted would get them.
- Replaying an upload's `Idempotency-Key` against a different document returned the other document's version — which could be somebody else's private upload, with its file name. It is refused now. A retried capture returns what the first attempt made instead of adding an empty document.
- A stored file's name in your storage no longer contains a fingerprint of its contents, which let whoever controls the bucket confirm that a file they already had was among somebody's private documents. Files stored before this keep their names.
- An upload that finishes after its document was made private is refused and asked to try again, rather than stored under the wrong key.
- Making a share link to a private or Essential document now asks who is asking, as opening it does.
- A teen can no longer add a new copy of somebody else's document.
- Several requests about another person's private document — changing who can see it, deleting its reminder, revoking its link, opening its file from a session that had gone cold — answered "not allowed" rather than "not there", which confirmed it existed. They now say it is not there, as everything else does.
- **A browser kept receiving notifications after its person signed out of it** — on a shared laptop, the next person to sit down saw the last one's digest — and a browser used with a stolen session kept receiving them after the password was changed. Notifications now stop when the sign-in that turned them on ends, a password change stops them everywhere else, and signing out of the web app turns them off for that browser.

### Added

- **Change your password**, in Settings. It also rewraps the key to your own _Only me_ documents, so they come with it rather than being left behind, and every other device you are signed in on is signed out. Somebody who signs in with a passkey and never had a password can set one by confirming it is them instead.
- **Forgotten password.** The sign-in page sends a link to the address you sign in with; it works once and stops working in an hour, and using it signs every device out. It does not sign you in, so two-step sign-in is still asked for afterwards. The page answers the same way whether or not the address is known.
- For a household with no mail server, `reset-password <email>` on the command line prints a one-time link for whoever runs the vault to hand over. **No owner or adult can reset anybody else's password**, deliberately: they could then sign in as that person and read their private documents.

### Fixed

- **Forgotten-password emails had no link in them.** The server dropped the link, and the "email only" flag, when it queued the message, so the email's button went to the front page and "your password was changed" was also pushed to lock screens. The tests passed because they used a separate, correct copy of the same code; there is now one copy. The link is also in the plain-text part of the email now, for mail clients that show no buttons.
- One mistyped address in the family no longer stops everybody else's email. Each person's digest is its own message now, and a mail server refusing one recipient used to mark the whole household's mail server as broken, which also silenced the security alerts.
- The API container was never given `FDV_BASE_URL`, `FDV_RP_ID` or `FDV_TRUST_PROXY`, so setting them in `.env` did nothing to it. Passkeys were checked against `http://localhost:8080` whatever address the vault was actually published at, which broke them on any TLS or non-default-port setup; `FDV_TRUST_PROXY` silently stayed on its default. Found while checking where a password-reset link pointed.
- A setting written as an empty string — which is what Compose hands a container for anything optional — is now treated as unset rather than as a value that fails validation at startup.
- A mistyped password inside the app — at the step-up prompt, or in the change-password form — signed you out, because the web app treated every 401 as a dead session. Only the two codes that mean the session is over end it now.

## [0.4.0] - 2026-09-23

Phase 3 — **Family.** The vault stops being one person's and becomes the
household's: other people can be given a way in, what each of them may do is
one enforced table, and the wall around "only me" now has an adversarial test
suite standing against it.

### Added

- The household activity log, in Settings: _Sarah downloaded "Home insurance policy" — yesterday, 4:12pm._ Sentences and times, no ids and no jargon, and nothing in it that the reader could not already see — a private document's lines appear only to the person it belongs to, and are left out of everybody else's list rather than shown with the details removed. An open through a shared link appears as the link, because nobody signed in. Owners, adults and teens can read it; a viewer, who is an outsider, cannot.
- Marking a document _Only me_ now says what that means, at the moment it becomes true and once only: **Only you can open this. Nobody can open it after you, unless you leave a key.** Leaving a key with someone you trust is not built yet, and the message says so rather than implying otherwise. Changing who can see a document is also in the app for the first time, in the three plain choices — Everyone in the family, Adults only, Only me.
- Share one document with somebody outside the family: a read-only link that expires (seven days by default), optionally carries a four-digit PIN to be given some other way, and can be taken back at any moment. No account at the other end, and nothing else in the vault is reachable from it. Every open is counted and shown next to the link, and a link to a document that goes in the bin stops working without anybody having to remember it existed. A PIN withholds even the document's title until it is right; ten wrong PINs and the link is dead.
- Co-owners. Two people can hold the household equally, and the incapacity of one changes nothing. Making someone an owner is immediate and every other adult is told. **Taking an owner's role away is not**: it starts a seven-day notice, everybody is told at once, the person it is about can refuse at any point, and after the seven days an owner still has to come back and carry it out. A shared vault in a bad divorce is a real scenario and a one-tap lockout of a spouse would be a weapon. Stepping down yourself is immediate. At least one owner always remains, and that is a rule in the database rather than in the app, because a household with no owner cannot appoint one.
- Taking away a sign-in leaves the person. Their member record, their documents and their private scope key are untouched; only the way in is gone, their sessions end at once, and an invitation can bring them back.
- You are told when a device you have not used before signs in to your vault, by push and by email if the household has a mail server. It cannot be turned off, because it is about who can get into your vault. The first device an account ever uses is not an alert — there is nobody to tell.
- Invite the rest of the family. An adult makes an invitation and is handed two things: a link and an eight-character code, meant to travel separately — a message and a phone call, say, so that a forwarded message on its own is not a way in. The person who follows the link is told whose vault it is, who invited them and what they will be able to do, before they type anything. They choose their own password, which also unlocks their own private documents. Five wrong codes and the invitation is dead. The vault keeps neither secret, so both are shown exactly once and a lost invitation is replaced rather than recovered.
- The four roles — Owner, Adult, Teen, Viewer — are now one table that the server enforces and the app reads, so a button that would be refused is not shown at all. An owner can hand out any role; an adult can give a teen or a viewer a sign-in but cannot widen the circle of people who see the adults-only documents.
- Step-up: four things now ask you to confirm it is you, once, and then trust the session for five minutes — opening an Essential or an "only me" document, changing where your files are kept, changing who is in the family, and exporting everything. A passkey or your password will do. It defends against one specific thing: a session picked up from a device left unlocked.
- A teen's documents are their own: one they add belongs to them, they can change and bin their own, and they can do neither to anybody else's.
- Passkeys. Sign in with a face, a fingerprint or a screen lock: nothing to remember, and nothing a convincing copy of the sign-in page could take, because the device checks the address itself. Add one per device in Settings, name them, remove them. The server keeps only a public key. A passkey also satisfies the rule that an owner cannot rely on a password alone, so an authenticator app is no longer the only way to meet it.
- HTTPS for the rest of the house: `docker compose -f docker-compose.yml -f docker-compose.tls.yml up -d` puts Caddy in front of the vault, either with a certificate it issues itself for a name on your own network, or a real one from Let's Encrypt for a name you own. Browsers only treat `http://localhost` as secure, so until now a phone on the same wifi could not use passkeys, receive the day's reminders, or install the vault to its home screen. The README explains all three routes, including the one worth taking: Caddy plus a VPN, with nothing exposed to the internet.

### Fixed

- A change of role took up to fifteen minutes to take effect, because the role travelled in the sign-in token. It is now read from the household on every request, so somebody just made an owner is one immediately.
- A teen could move any family document to the trash, and restore it, although they could not edit one. The rule that a teen changes only their own documents now covers the trash as well.

### Changed

- `POST /api/v1/documents/{id}/visibility` answers `200` with the notice instead of `204`. See `docs/api-changelog.md`.
- Permission is now checked before the form is. Someone who is not allowed to change the mail server was told their form had a mistake in it; they are now told who can do it.
- `X-Forwarded-For` is no longer believed from anyone. The API trusted every caller's header, so a request straight to it could write any address into the audit log or dodge the rate limiter. It now trusts the container network and proxies on private addresses (`FDV_TRUST_PROXY=private`, the default); `all` and `none` are there for other arrangements.

## [0.3.0] - 2026-09-22

Phase 2 — **Alive.** The vault stops being a filing cabinet and starts telling you
things: what has expired, what is about to, what is missing, and what it could
not read.

### Added

- Notifications: the day's reminders arrive as one Web Push message on any device that opted in (no account or service needed — the install generates its own keys), and optionally by email through the household's own mail server, with provider presets and a Test that must pass before anything is sent. A summary every Sunday evening. Per-person preferences.
- Reminders: created automatically from each document type's lead times (a passport at 9 and 6 months before, a car registration at 45 and 7 days…), regenerated when dates change; manual reminders with a note and an optional repeat; Later (a week, a month, until expiry) and Done; renewing a document resolves its reminders. One digest per household per day at 9 am local, with a single catch-up summary after downtime, however long. Nightly status refresh. Household time zone.
- Search now reaches inside your own private documents. Their text is sealed under your key and has no index, so it cannot be searched on the server like everything else: the results you can share arrive first, and a second pass then opens your own sealed documents inside your session and adds what it finds under "Also in your private documents". Nobody else's sign-in can run that pass, including the household owner.
- Missing documents: the vault says what is _not_ there. Rules read the answers from the first-run wizard — you own your home, there are two cars, there is a child in the family — and draw an outline for the deed, the registrations and the birth certificate that are not on file yet, each with the reason it is being suggested. Tapping one opens Add with the type and the person already chosen. "Not for us" hides a suggestion and can be undone. A rule stays quiet when the question behind it went unanswered, and a private document belonging to someone else never silently satisfies one.
- A family member can be given a date of birth, in the wizard or when you add them later; the People screen can add someone without going through the wizard.

### Fixed

- Running the test suite against the development database reset the application role's password, locking a running stack out of its own database. Tests now log in as a separate role that inherits the application role.
- A server that was switched off all day and came back in the evening sent no reminder summary until the following morning. The digest now goes out at or after nine in the morning, local time, rather than only during the nine o'clock hour — still once a day, and still never before nine. The same applies to the Sunday summary.

## [0.2.0] - 2026-09-22

Phase 1 — **Vault.** Documents, encrypted per version, searchable, exportable,
and private when you say so.

### Added

- Key hierarchy: household, adults and per-member scope keys minted at setup, wrapped by the master key; member keys additionally wrapped by the member's password. Chunked AES-256-GCM file encryption with range decryption. `FDV_MASTER_KEY_FILE` and a `rotate-master-key` command.
- Storage: a local-disk vault (created and tested at setup) and any S3-compatible bucket, added from the Storage screen with provider presets and a Test that must pass before use. Every write is verified by SHA-256; bucket credentials are stored encrypted.
- Documents: 22 built-in document types; create, read, update (with ETags), soft-delete and restore; dates with day/month/year precision; status derived from the type's rules; list with filters, sorts and cursors; tags with counts. Versions: upload (type detected from the bytes, encrypted per version, idempotent on a client key, size-capped), download byte-identical with `Range` support, and `POST /capture` for a photo with no details yet.
- Search: one query across titles, identifiers, tags, notes and the text inside every document, with highlighted snippets. The worker counts pages, makes an encrypted thumbnail and OCRs each upload (Tesseract, offline); private documents' text is stored sealed and never indexed.
- Web app: the first-run wizard (account, a few quick questions, who is in the family, your starting list), Home with the needs-attention strip, people row, category tiles and recent documents; Add a document from a photo or file; the confirm card; document detail with preview, facts, history, download and new versions; search with filter chips; people; settings with storage and devices. Accessibility checks run in the test suite.
- Household profile and members endpoints.
- Visibility can be changed after upload: file keys are rewrapped under the new scope and the document's text moves in or out of the search index. Only the owning member can make a document private, and no other account — including the owner — can reach it afterwards.
- Two-step sign-in with an authenticator app, required for owners.
- Export everything: a ZIP with every original you can see plus `index.html`, `index.csv` and `index.json`, built in the background and kept for seven days.
- Nightly encrypted database backups (30 days kept) and a restore drill script; `backup-now` and `decrypt-backup` commands.

### Fixed

- A fresh install could deadlock on start (the API waited for the job-queue schema the worker was going to create, and the worker waited for the API). The API now installs it.

## [0.1.0] - 2026-09-22

Phase 0 — **Foundation.** The repository, the containers, the database with its
tenancy, and a household you can sign in to.

### Added

- Repository, pnpm workspace, shared type package, API package skeleton, CI.
- API service (Fastify) with `/healthz`, `/readyz` and `GET /api/v1/capabilities`; one error envelope on every failure.
- SQL migration runner; migrations apply automatically when the API starts. Two database roles so that row-level security is enforced on application queries.
- Background worker on pg-boss with a heartbeat job.
- Web app shell (React) showing the connection state and server version.
- `Dockerfile` with `api`, `worker` and `web` targets, `docker-compose.yml`, `docker-compose.dev.yml` (MinIO, Mailpit), and `scripts/gen-env.mjs`.
- CI runs integration tests against PostgreSQL and builds the three images; tagged releases push to GHCR.
- Households, members and accounts, with row-level security on every tenant table enforced in PostgreSQL.
- First-run setup (`POST /api/v1/setup`), password sign-in (Argon2id), short-lived access tokens with rotating refresh tokens and reuse detection, device list and per-device sign-out.
- Append-only, hash-chained audit log; the worker verifies every household's chain nightly.
- Web app: first-run wizard, sign-in, signed-in devices.
