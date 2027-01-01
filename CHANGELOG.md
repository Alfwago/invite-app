# Changelog — OBH Skate Invites app

Dates are when the work was done, not released. iOS ships through the App
Store (1.8.2 live 2026-11-18); Android ships as a direct-download APK from the
site's Get the App page.

## 2027-01-01 — 1.9.1 (iOS build 46; Android versionCode 20)

Needs invite-server 0.44.3 live first. The live 1.9.0 app keeps working on
0.44.3: its text-message settings just stop doing anything.


- **Player profiles skate groups** (owner 2026-12-16). All + short night
  buttons ("Sunday AM", "Monday"…, server 0.44.3 `short_name`, else the
  name) in a wrapping grid, no sideways scroll. The pick is remembered on
  the device (src/playersNight*.ts) across Back, leaving and restarting,
  until All is tapped.
- **Custom badges** (owner 2026-12-15, server 0.44.3). The Site Director's
  badge shows beside names only on player-facing lists (owner): board and
  skate chat, the skate roster and a player's profile. One cached
  `GET /api/badges/` map (`NameBadge userId=…`). The Site Director sets it
  on a player's profile (Custom badge card: text, None / Circle / Pill,
  colour swatches or a hex code, live preview).
- **SMS removed** (owner 2026-12-15, server 0.44.3). Profile no longer
  shows Text alerts / Provider, and Edit profile drops "Receive SMS
  messages" and Provider. Phone number stays. (Directors' "Text" button
  just opens Messages on the phone and stays.)
- **Player profiles: rating dots** (owner 2026-12-15, server 0.44.3). The
  list shows dots, not numbers: PPV gold, Effort blue, Locker Room
  green / amber / red, gray = Not rated, with a key above the list. Tap a
  player for the values. Older servers send no dots: the number shows.
- **Jerseys wording** (owner 2026-12-14). "Request a Jersey" is now "Order
  Request"; New Request's pick says "Jerseys" and the jersey section notes
  "Jerseys come as a set: one Black and one Gold (2 jerseys)."
- **Jersey status pushes** (owner 2026-12-14, server 0.44.3). Tapping
  "Your Request has been moved to Ordered/Delivered by the Equipment
  Manager." opens Jerseys (refreshed). Equipment Manager's price line reads
  "Jersey set".
- **My Polls on Home** (owner 2026-12-14). Home's Links card has "My Polls",
  like the website's Quick links.
- **Bender Rankings** (owner 2026-12-14, server 0.44.3, Bender Box Beta).
  "Bender Rankings" in Home's Links opens an all-time board: most trips to
  the Bender Box first, ties by chirps taken, with chirps and Bender of the
  Week wins on each row, your own row highlighted. Also a button on the
  Bender Box screen.
- **Directors: Move to goalie / Move to skater** (owner 2026-12-13, server
  0.44.3). On Manage's roster, a Goalie & Skater row has a "Move to goalie"
  (or "Move to skater") link. If that side is full the app asks first; the
  player keeps their spot either way.
- **Goalie & Skater switching sides** (owner 2026-12-13; control by Amy).
  The "Playing goalie" on/off switch is now **Playing as: Skater | Goalie**,
  both sides named, the chosen one in gold, a side that's full for a switch
  marked "Full". On a Yes, a note says what saving does ("Tap Save changes
  to switch to goalie." or "Goalie spots are full. Saving puts you on the
  goalie waitlist and gives up your skater spot.") and the app asks before
  switching to a full side ("Keep my spot" / "Switch"). The locked line
  names the side for Goalie & Skaters: "You're in as YES · Skater". Needs server 0.44.3 for the warning (`rsvp_switch`); the
  switch itself already works from 1.9.0 and the server applies the
  waitlist rule. `src/rsvpSwitch.ts`.
- **Who reacted** (owner 2026-12-12). Touch and hold a reaction pill on a
  message board, an event's messages or a DM: a sheet lists every reaction
  on that message with who made it ("You" first), the held one on top. A
  tap still toggles your reaction. Needs server 0.44.3 for names on board
  and event messages (DMs already had them); an older server shows "2
  people" instead of names. `src/whoReacted.ts` + `WhoReacted` sheet.

## 2026-12-11 — 1.9.0 (iOS build 45; Android versionCode 19)

Build 43 was uploaded to App Store Connect but not sent for review; build 44
replaces it, still 1.9.0 (owner 2026-12-10). 2026-12-11: the jersey picker,
socks colour first and the numbers that aren't allowed went into the same
build 44 (not archived yet). Archived as **build 45** (owner 2026-12-11: App Store Connect is already at 44, so 45 is the next number; set in Xcode and app.json). Android: EAS build 524251db, versionCode 19, commit 1581e29. Pairs with invite-server 0.44.1 (0.44.0 works
too: no picker, 99 the only blocked number; 0.43.0 minus the new jersey form
fields and Locker Room). On an older server it still works: the
The Bender Box stays hidden (no `shame_box` Beta) and the jersey screens show an
error (they need 0.43.0); everything else is app-side.

- **Jersey form (build 44, owner 2026-12-10; needs server 0.44.0 for the
  last two):** Shoulder patch first; the name example says NAME (it said
  MALONE for everyone); a **Leave blank** switch, otherwise the name is
  required; Socks / Shells only show when the Equipment Manager offers them
  (switches at the top of Jersey Order). Jersey Order gets a Delivered tab
  and "Mark ticked as delivered"; the managers' button says Equipment
  Manager, under Submit Jersey Request. Black/Gold sock colours (one or
  both); status colours Submitted white, Ordered amber, Delivered green.
  Equipment Manager prices; the form shows an estimated cost (clearly an
  estimate: the Equipment Manager says what's owed). Jerseys page first
  (Request a Jersey, Equipment Manager, your requests with status and
  estimate); the form is its own screen and returns there (Amy's review).
  Shipping price; collapsible Order form settings; Delete only while
  Submitted.
- **Numbers that aren't allowed** (owner 2026-12-11): the Equipment
  Manager screen has a list (number + pop-up message; add, change, remove).
  The request form pops up that number's message and clears it. Older
  servers: 99 only. Needs server 0.44.1.
- **What are you ordering?** (owner + Amy 2026-12-11): New Request starts
  with Jersey / Socks / Shells chips (Jersey on for a new one; only offered
  ones; none when only jerseys are offered) and shows just the ticked
  items' sections; socks ask colour, then size. No more "No socks" / "No shells" chips; size chips are
  radios for screen readers. Nothing ticked: "Pick at least one: Jersey,
  Socks or Shells." Unticking keeps what was filled in until it's sent.
  Socks / shells no longer offered stay on a request and the form says so.
  Lists say "No jersey" for socks / shells only. Title "New Request",
  button "Submit Request". Needs server 0.44.1.
- **No 99** on a jersey (owner 2026-12-10): typing 99 pops up "99? You
  think you can wear 99? No chance. Pick another number." and clears it
  (server 0.44.1 refuses it too). The hint still says 0–99.
- Locker Room rating on a player's profile, under Effort: Last One Out / Few
  and Screw / Skate & Bolt / Not rated. Locker Room Health card on the event
  Overview tab (server 0.44.0). Behind the Beta "locker_room"; Skate & Bolt
  is red; the Health card shows a green-amber-red scale with a mark at the
  score and what to expect.
- Locker Room Health counts are in their rating's colour when not 0.
- "Not Rated" now reads "Not rated"; Locker Room Health bar ends read Big night
  (green) and Quiet one (red).
- Locker Room picker cleaned up (Amy + Art): even 2x2 grid with colour dots,
  changed in Edit and saved with Save ratings, like the website;
  "Unrated" is now "Not rated"; the Beta · not in PPV note no longer wraps
  (Effort too).

- **Android push works:** the Android build had no Firebase config
  (`google-services.json`), so Android phones never got a push token and
  never registered; the error was swallowed. Now `app.json` points at it
  (project `obh-invites`; FCM V1 key uploaded to EAS 2026-12-09). The
  notification channels are created before the permission prompt (Android 13+
  only prompts once a channel exists).
- **Push problems show:** Profile → Notifications says when notifications are
  off for the app (with an Open phone settings button) or the phone couldn't
  sign up, and the app reports a failed sign-up to the server log.

- **Links** card on Home under Skate Directors: OBH Website, OBH Store
  (open in the browser) and Jersey order.
- **Jersey orders** (live for everyone): Profile → Jerseys → **Order a
  jersey** (name on back, number, size, socks, shells, shoulder patch from
  the skate groups); your requests can be changed or deleted until ordered.
  The Equipment Manager, President, Site Director and admins also get
  **Jersey Order**: open / ordered / all, tap C or A to assign captain
  letters, delete any order, **Download Excel** (the vendor's order sheet, through the share sheet) and mark
  ticked requests ordered.
- **The Bender Box** (Beta `shame_box`, Off to start): a Home card under Polls
  lists who's in the box. Directors send a player in with a reason (140
  characters) for 1 day, 3 days or 1 week, picking from 8 players by name
  or searching; they can let them out early. Each stay has a chirp thread
  with 15 hockey chirps in a sideways row, or your own; authors and
  directors can delete chirps. The boxed player's push opens their stay.
  **Bender Reports** (Home → Links → Bender Report or the Bender Box): pick
  the Bender (yourself too), which skate, the date, what happened and how
  long; your reports show their status. That skate's Night Director and
  Assistant Director get a push and **Bender Reports** on the Directors screen and Home Director
  tools: change anything, then Approve or Reject. **Bender of the Week**
  banner on Home and the box. A report approved while the player is
  already in the box is **queued** (shown under **Up next**) and starts
  when their stay ends; a director's direct send queues the same way (the
  player list marks who's in). **Career Bender** badges
  next to names and a **Bender record** (In the box, Chirps, badge) in
  Profile → Player metrics, and a circled **B** in the badge colour after
  an earner's name on the skate roster and message boards.
- **A tapped message board push opens that board** (Main, Directors or the
  Night), not just the Messages tab on whatever board was last open.
- **Boards and DM threads update on their own:** the board on screen and an
  open DM thread check every 10 s (paused in the background), returning to
  Messages reloads at once, and a board or DM push that lands while the app
  is open reloads that thread. Before, new posts showed only after a pull.

## 2026-12-01 — 1.8.3 (iOS build 42)

Pairs with invite-server 0.42.0 (not deployed yet). On an older server it
still works: Beta features stay hidden (no `beta_features`), effort fields
are absent, and Night status still sorts by date.

- **Night status in date order, one compact row per night** (owner
  2026-12-01, Art + Amy): name; date, time and spots open ("6 spots open",
  "Full · 3 on waitlist", "Invites not out yet", "RSVPs closed"); "Need 1
  goalie" in red only when goalies are short; goalies see goalie spots;
  your own GOING / RESPOND / … on the right; "Not invited" rows are muted
  and don't open. Nights with no date fold into "Nights with no date set".
- **Beta switches** (server 0.42.0): features tagged Beta show only when an
  admin turns them on for you, with a BETA tag; on for everyone = released,
  no tag. The app reloads them when it opens or comes back to the
  foreground. Three Beta features:
  - **Team breakdown** in Team Generator: team health bar, matchup (Even /
    Stronger / Weaker by N), rating points per skill, plus its switch.
  - **Effort rating**: an Effort row on the player screen (not in the PPV);
    in Team Generator a blue bar behind each name and "Effort total · avg"
    per team with ▲/▼.
  - **Guests by email** on a party's Manage › Comms. The Guests count stays
    on the overview while guests are going, even with the Beta off.
- **Team Generator says why a change failed**: a restart, a server error
  (with its number) or the server's reason; "Couldn't reach the server"
  only when there was no answer.
- **Team Generator** (everyone): skater count under each Team Rating, with
  +N on the bigger team.
- **Mute any board** you can see in notification settings, Main and
  Directors included; mentions and DMs still arrive.
- **NEED GOALIE** for one open goalie spot, **NEED GOALIES** for two or more.
- **+1s**: players' extra people are +1s everywhere; Who's Going header
  reads "2 going · 1 +1". Parties: no Beer Guy / Whiskey Guy, Penalty Box,
  PPV or goalie on walk-ons; Guests counted apart from Walk-ons.

## 2026-11-17 — 1.8.2 (iOS build 41, Android versionCode 4)

Works against the live server (0.40.11). The Director board appears once
invite-server 0.41.0 is deployed (held until 1.8.2 is live); until then
older servers send no `directors_board`, so its bar stays hidden.

- **Unanswered invites say RESPOND, not NOT GOING.** The server seeds a new
  invite as No, so an ignored invite read as an answer while the icon badge
  counted it. The card now shows a gold RESPOND badge (neutral NO RESPONSE
  once the skate has started), and the RSVP controls start blank. Matches
  the website (server 0.40.11).
- **Badge drops once a skate starts**, answered or not (owner 2026-11-16).
- **Manage overview: the No count is real answers only**; unanswered
  players count as No reply (server 0.40.11).
- **Director board** (Messages, beside Main, server 0.41.0+): Admin,
  President, Site Directors and every Night Director and Assistant can read
  and post. Lock icon, red edge, its own unread dot; pushes like a night
  board. Players never see it.
- **Reply to a board post** like iOS Messages (server 0.41.0+): long-press
  > Reply, a "Replying to" bar over the box (✕ cancels), and the reply's
  bubble quotes the original (tap it to scroll there). The original's author
  gets "replied to you" instead of the usual board push. Hidden on an older
  server (no `can_reply`). Skate chat is unchanged.
- **Board tiles in one sideways row** (owner 2026-11-17, Art + Amy): with
  every skate group a director's two rows of tiles squeezed the thread.
  Now one row of 52pt tiles that scrolls (unchanged when it all fits); the
  edge fades, a gold arrow with a red dot marks an unread board out of view
  (tap = scroll there), the open board stays in view, and while typing the
  boards give way to one "Main board ▾" line. App-only (the website's phone
  layout matches from server 0.41.0).
- **Skate Directors in night order** like the website's Director contacts:
  by each director's first night (Sundae, Sunday, Monday ... Thursday,
  Saturday), the Night Director above the Assistant on the same night, then
  the President and Site Director. The order comes from the server: deploy
  invite-server branch `feature/app-directors-night-order` together with
  1.8.2 (it reorders older app versions' lists too). No app code change.
- **Invites & approvals: ready to approve first.** In each director's
  group, accounts that finished setup come before unfinished invites, with
  a green "N ready" count on the group and on New accounts. Matches the
  website's Pending Approvals (server 0.40.10). App-only.

## 2026-11-10 — 1.8.1 (iOS build 40, Android versionCode 3)

Build 40 adds: **Invites & approvals grouped by director**, like the
website's Pending Approvals: one section per approving director with a
count, yours first and open, the rest closed ("(you)" needs server 0.40.8;
an older server groups by name). Build 39 was build 38 renumbered. The
invite picker now also lists the skate's own group (server 0.40.7, no app
change). Needs invite-server 0.40.6+ (live). On an older server the new pieces stay
hidden.

- **"New" tag:** players approved in the last 14 days show a green NEW tag
  on the Going list, the director's Manage roster, and Player profiles.
- **Faster posting:** a board or skate-chat post appears from the server's
  reply instead of after reloading the thread (server 0.40.5 also stopped
  holding board posts up while it sent pushes).
- **Full-screen photos:** tap a posted photo to see it full screen; pinch to
  zoom (iPhone); tap or X to close. A long press still opens the menu. The
  viewer stays mounted and toggles visible: one mounted on tap never showed.
- **Site invites:** Invites & approvals shows when an unfinished invite
  expires (30 days, server 0.40.5), and the Invite card says so.
- **Primary night:** Profile and a director's player screen show the
  primary night's attendance above all nights; chips pick it.
- **Night Status:** every night's next skate and how full it is, invited or
  not; an uninvited skate says NOT INVITED and doesn't open.

## 2026-11-02 — 1.8.0 (iOS build 37): the Black team's jersey looks black

- The Black team's jersey icon was light grey, which players read as White.
  It's now a black shirt with a gold outline on "You're on Black", the event
  roster, Manage and the watch; the lock-screen card's dot is black with a
  gold ring. Gold is unchanged. Matches invite-server 0.40.3. Build 37 also
  has build 36's notification-tap crash fix.

## 2026-11-02 — 1.8.0 (iOS build 36): tapping a notification no longer crashes the app

- **Crash fix:** tapping a notification while the app was closed could crash
  it (TestFlight build 35). The tap tried to open its screen while the app was
  still starting up; React Navigation looped ("Maximum update depth
  exceeded") and expo-updates turned that into a crash. The screen now opens
  once sign-in has loaded and the screens are mounted. Checked in the
  simulator: an invite opens its event from a cold start, a DM opens the
  Inbox from the background.

## 2026-10-27 — custom events, walk-on teams, email-only invites (ships in 1.8.0)

**Owner 2026-10-27: 1.8.0 was never released, so everything below (this
entry and the "1.8.1" one) ships together as 1.8.0 (build 35), Sunday
Nov 1, with invite-server 0.40.0.**

- **Non-skating events** (party, golf outing, Hockey Fest): "Who's Going"
  instead of Roster, no goalies / Need Skaters / late-drop bits, guests are a
  − / + count, cost per person, the creator shows as "Host". Admins and
  Presidents create them from New event.
- **Venue details** (any event): arrive-by, venue notes, Directions button,
  a non-usual price ("Cost per player: $45"); family count on away skates;
  Manage → Settings edits them.
- **Walk-ons on pushed teams** are listed under Gold / Black (with the
  jersey icon), not "Not on a team".
- **Site invite is email only** — no first / last name boxes.

## 2026-10-26 — 1.8.1 → ships as 1.8.0: pending-account screen, roster row fix

**Pairs with invite-server 0.39.2** (on prod 2026-10-22).

- **Pending screen** (server 0.39.2 gate): a not-yet-approved or unverified
  account sees "Awaiting director approval" / "Verify your email" with its
  profile, resend verification, delete account, sign out and Check again;
  Home once approved. A 403 `account_pending` from any screen switches to it.
  `src/pendingAccount.ts` (tested).
- **Non-playing members get a title** instead of a PPV (server 0.39.3,
  owner 2026-10-26): Player Profiles shows it in gold ("🍺 Head Bartender";
  "🏒 Front Office" until a director sets one), and the player screen has a
  Member title card to edit it. Older servers send no title, so nothing
  changes there.
- **OBH Notifications: "Clear all"** in the screen's top bar, and clear
  one at a time: swipe a notification left for Clear, or long-press it
  (owner 2026-10-26). Hidden for you only (DELETE /api/dm/messages/<id>/,
  which already allowed it). Swipe-left / long-press on the Inbox row still
  clears them all.
- **"ND G":** a night director playing goalie keeps the ND tag and gets G
  (shared `src/roleTag.ts`, tested; matches the website, server 0.39.3).
- **Manage → Roster rows** (owner 2026-10-26, "O’Donnell, Ben"): the name
  has its own line with tags (Borrowed, Pending, walk-on, comp/charge)
  underneath, so a tagged player's name no longer disappears and the buttons
  no longer run off the right edge.

## 2026-10-21 — 1.8.0 (iOS build 34): Directors tab, invite picker, reserved spots, team order, names, poll privacy

**Pairs with `invite-server` 0.38.0**, which ships first. Folds in 1.7.1
(never released). On an older server each new piece hides itself (no
Reserve mode, no group headers in the invite picker, no sort fields, no
Responses switch). No native change.

- **Home hero fits the screen width** (owner 2026-10-21): it fills the width
  and takes its height from each picture's shape, so nothing is cropped (it
  was a fixed 104pt "cover", which cut the words off wide heroes). The gold
  rule moved to a frame so it doesn't squeeze the picture. `src/heroAspect.ts`
  (tested).
- **Communications tab matches the website** (server 0.39.0, owner
  2026-10-21). Numbered cards: 1 Send invites (status line with "N added
  since, not sent yet"; Schedule and batches fold under Change), 2 Director
  message (with the invite header image), 3 Invite list, 4 Add to invite
  list, 5 Penalty box.
  - Invite list: filter chips with counts and coloured status badges
    (Going / Maybe / Can't make it / Waitlisted / No reply / Not sent).
    `src/inviteList.ts` (tested).
  - Quiet rows: only a not-sent row shows Send; Resend, batch 2 and Remove
    are under ⋯, and Remove asks first (warns when the player is Going).
  - "Add N and send now" once invites are out (only when the server sends
    `can_add_and_send`, so it hides on 0.38.x). Penalty box Remove asks first.
- **Directors tab** (#8): directors get a fifth bottom-bar tab, Directors
  (the dashboard), badged with players waiting for approval. League notices
  for presidents. `src/navTabs.ts` (tested).
- **Invite picker by skate group** (#3): Add to invite list shows each skate
  group with "All of <group>" (all / some / none) and its people, plus a
  search and a count. Anyone can be invited; other groups' players come in as
  Borrowed. `src/invitePicker.ts` (tested).
- **Reserved spots** (#5): Manage → Roster → Add a player → Reserve holds 1-10
  skater or goalie spots with a note only directors see. Reserved rows have
  Fill (pick a player from the group) and Release. Players see "Reserved by
  Director" on the Going list.
- **Team order** (#4): once teams are published the Going list splits into
  Gold Team, Black Team, Not on a team, then reserved spots.
  `src/rosterGroups.ts` (tested).
- **Player profiles sort** (#6/#7): names read "Lastname, Firstname" and sort
  by last name; Sort chips for Name A–Z/Z–A, Rating, Skate group, Join date,
  Last skated. `src/playerSort.ts` (tested).
- **Polls: Anonymous or Names shown** (#1): New poll has a Names shown switch;
  director results list who picked each choice on a Names shown poll and have
  a Responses switch; the poll page tells players which kind it is.

## 2026-10-15 — 1.7.1 (iOS build 32): polls by group, "Can you make it?", PDF logo

**Pairs with `invite-server` 0.36.0** (with 0.35.2) — it ships first. On an
older server every new piece hides itself: no group picker / Notify switch,
no closed-poll results, no promotion card (the RSVP buttons answer it as
before), no Pending badge or "?", and the PDF falls back to the old logo
guess. No native change (expo-notifications was already in) — no new
prebuild needed beyond the usual `--clean` before archiving.

- **Polls by skate group** (owner 1a/1b): Director → Polls → New poll has
  "Who can vote" — Everyone, or Skate groups with a checkbox per group you
  run (presidents/admins: every group) — and a **Notify players** switch
  (on by default: email, phone notification and an OBH Notifications
  message). The toast says how many players it went to. Poll lists show
  "For: Monday Mules" / "For: Everyone". Logic in `src/polls.ts` (tested).
- **Closed polls show results** (owner 1d C): Polls lists "Closed polls";
  tapping one opens Results (bars, counts, percentages, a check on your own
  vote). New screen `app/polls/results/[id].tsx`. A "New poll" push opens
  the poll.
- **"Can you make it?"** (owner 4a–4g): a player promoted off the waitlist
  sees a gold card at the top of the skate — "You've been promoted to the
  roster for Thu Oct 16 · 8:30 PM. Can you make it?" — with **Confirm** and
  **Can't make it**, instead of the RSVP buttons, until they answer. Home
  shows the same card. Can't make it asks once ("Give up your spot?") since
  it gives the spot away; it's never a late drop. `src/components/
  PromotionCard.tsx`; labels in `src/promotion.ts`.
- **Buttons on the notification** (owner 4h C): the promotion push (and its
  reminder) shows Confirm / Can't make it. **Both open the app**: Confirm
  confirms straight away with the saved login and lands on the skate with
  "You're confirmed"; if anything fails (offline, signed out, expired) the
  app posts "Couldn't confirm your spot — tap to open" and opens the card.
  Can't make it only opens the card. Why not confirm silently in the
  background: with expo-notifications on SDK 54 a button that doesn't open
  the app never reaches the app's code when it was swiped away (iOS), and
  Android would need a separate background-task module. Handler logic in
  `src/promotion.ts` (tested), device glue in `src/promotionNative.ts`.
- **Directors:** a promoted player who hasn't answered shows **PENDING** on
  Manage → Roster, and a gold "?" after their name in the Team Generator.
- **Team sheet PDF**: the logo is now the skate's own header art from the
  server (`header_image_url`: the event's upload, else the group's upload,
  else its logo, else the OBH header), downloaded and embedded in the PDF
  (expo-print didn't wait for remote images, so it often came out blank);
  then the old name guess, then the OBH header. The Gold heading is a darker
  gold (#b8860b) that reads on paper. `src/pdfLogo.ts` (tested).
- **Checked (2026-10-16, simulator vs TEST, not a device):** Home and event
  promotion cards, Manage → Roster PENDING, team generator "?", New poll
  with groups + Notify, Polls list "For:" + Closed polls, Results screen, an
  exported PDF with the logo embedded. The prompt's date and time now stay
  together on one line (server 0.36.0 build 96 joins them with no-break
  spaces). Notification buttons need a real device to check.

- **Late Scratches** (server 0.36.0 build 97; owner 2026-10-16, LD1–LD14):
  late drops a director posts show on a "Late Scratches" card above the
  roster — name, No / Maybe / Waitlisted, "Dropped Tue 6:15 PM · 2h 24m
  before", never any money — and everyone invited can chirp them (late-drop
  preset chips from `/api/chirps/` `late_drop_presets`, or free text); the
  dropper sees "You're on the board…" and can chirp back. Manage → Roster →
  Late drops: each row shows **Not posted** + **Post to board** (asks first)
  or **On Late Scratches** + **Un-post**; hidden on a past skate. The
  Penalty Box card moved above the roster too (LD11), matching the website.
  The chirp list + composer is one shared component
  (`src/components/ChirpThread.tsx`); board logic in `src/lateScratch.ts`
  (tested). "You got chirped" / "You're on the Late Scratches board"
  pushes carry `eventId`, so they open the skate. Older server: no
  `late_scratches` / `late_drop_posted` keys → no card, no Post control.

## 2026-10-14 — 1.7.1 (iOS build 32): dark skate-group tiles on Messages

**Pairs with `invite-server` 0.35.1** (`tile_image_url`, `short_label` on
`/api/boards/`) — it ships first. On an older server the tiles fall back to
the original white-background logos (fitted whole, not cropped) and the
label is worked out in the app. Based on `release/1.7.0` @ 5fb43f7.
Native change: the Live Activity's bundled logos — needs a prebuild.

- **Messages → skate-group tiles** (owner chose "Option 1", 2026-10-14):
  each group's logo on a dark rounded tile (#161616, radius 10, 1px border),
  with a short label underneath ("Mon", "Sundae"; 11pt grey). The open board
  gets a gold border and gold wash, and its label turns gold — padding
  shrinks by the border's extra point so nothing shifts. Logos use
  `resizeMode="contain"` (a big custom upload was cropped before). A group
  without a logo gets the same tile with its short label in gold, instead of
  the old half-width text chip.
- **Main stays the full-width bar** (owner, 2026-10-15: "I liked the bar
  button across the top better" — 1.7.1's Main tile with the OBH bear was
  tried and dropped; the website keeps its bear Main tile). The bar now
  speaks the tiles' language: dark with a 1px border; when open, a gold
  border, gold wash and gold "Main"; its unread count in the same red badge,
  on the bar's right. Below it the skate-group tiles are all one size and
  spread evenly across the screen (equal gaps, no big empty margins): as big
  as fits up to 68pt, never under 44pt, up to 6 a row (5 on an iPhone SE),
  and more wrap into balanced rows on the same grid (7 = 4 + 3, 8 = 4 + 4).
  Pure layout maths in `src/boardTiles.ts` (`boardTileLayout`, tested;
  counts the night tiles only).
- **Unread badge** (Amy): darker red (#d93a3f — white digits at 4.5:1), a
  2px black ring so it stands off the tile edge, bolder number.
- **Accessibility**: the Main bar and every tile are buttons with a selected
  state and a label like "Monday Mules board, 3 unread" / "Main board, 2
  unread".
- **Empty board** (Amy): "Nothing on the <group> board yet. Say hi to the
  group." Main keeps "No messages".
- **Live Activity skate card**: the logo now sits on a dark tile
  (#161616 + 1px border) instead of a white plate, with dark-tile versions
  of the seven bundled logos (156px; made by invite-server
  `scripts/make_dark_logos.py --widget`).
- Logic in `src/boardTiles.ts` (+ tests: label rule = the server's
  `Night.short_label`, tile URL fallback, a11y label).

## 2026-10-12 / 14 — 1.7.0 (iOS build 31): skate-group notification switches, late-change warning, late drops on the roster

**Needs `invite-server` 0.34.3 (late-change fee, late-drop times) and 0.35.0
(skate-group switches, Fine late drops, skate fee)** — they ship first. On an older server each piece hides itself.
Based on `release/1.6.2` @ 0a2cb3b (401 retry fix, build 30), so it ships
that fix too. No native change.

- **Profile → Notifications → Skate groups** (owner 1a A / 1b ii): one
  switch per skate group you belong to; off = no invites or board posts /
  chirps from that group, including director and president posts. Pushes
  about your own spot (team picks, waitlist, added/removed, borrowed) still
  come; emails are unchanged. Hidden when the server doesn't send
  `notification_prefs.nights` (before 0.35.0). Saves on each flip
  (`muted_night_ids`).
- **Late-change warning** (owner 2g): changing from Yes to No or Maybe
  inside the skate's late-change window asks first: "You're changing within
  N hours of the skate. You'll still owe the $20 late-change fee." — Keep
  Yes / Change RSVP. Same words as the website. The fee line only when the
  server says they'd owe it (`my_rsvp.late_change.fee`: not goalies, the
  night's director, comped or borrowed players). Older server: directors
  fall back to the event's hours and "goalies don't pay"; players get no
  warning. Logic in `src/lateChange.ts` (+ tests).
- **Late drop, then No ↔ Maybe** (owner 2026-10-14): a player who dropped
  late and still owes gets "You dropped late — You still owe the $20
  late-change fee — only changing back to Yes clears it." (Cancel / Change
  RSVP) when switching between No and Maybe. Text from the server
  (`my_rsvp.late_drop_owed`, 0.35.0 build 89+), sent only when they owe
  (fines on, not exempt); an older server sends nothing → no note.
  `lateDropOwedNote` in `src/lateChange.ts` (+ tests).
- **Manage → Settings on an archived skate** (owner 2026-10-14): only an
  "After the skate" card — Fine late drops + Skate fee + Save — so fines
  can be settled after the skate; everything else is locked (the server
  refuses other changes once archived). Older server (no fine fields): just
  the "locked" note.
- **Manage → Roster → Late drops** (directors; owner 2026-10-13): a list
  under Going of everyone who dropped late, each with when and how close
  to the skate — "Late drop · 6:15 PM (2h 24m before) · No" (server-formatted
  `late_drop_label`, 0.34.3+). A row that owes shows a red **Fine $25** (the
  skate's price, `manage.skate_fee`) and a $ to mark it paid; an exempt row's
  line ends "· no fee" (goalie, the night's director, comped). With Fine
  late drops off the rows show nothing about fines — no label, no $, no
  "no fine" (owner 2026-10-13). Older server: no late-drop fields → no
  list; 0.34.3 → the list without fines. Logic in `src/lateDrop.ts` (+ tests).
- **Manage → Settings → Fine late drops + Skate fee** (owner 2026-10-13:
  "the Skate drop Fine toggle should be on the Settings tab right next to
  the late change warning. And the fine is always the amount of the
  skate."): a switch beside the late-change warning hours (on by default;
  off = nobody on this skate is fined) and the skate's price, which the
  fine always equals. Saved with Save configuration (`fine_late_drops`,
  `skate_fee`, sent only when the server sends them — 0.35.0+). Replaces
  the per-row Fine switch built earlier the same day (`set_late_fine`,
  never released). The late-change warning's amount comes from the server
  (`fee_amount`). iOS build stays 31 (never uploaded). Layout (owner
  2026-10-13): "Fine late drops" label + switch on one line, centred in
  the right half and on the middle of the warning-hours picker (measured
  with onLayout, so a two-line label or a larger text size still lines up).

## 2026-10-12 — 1.6.2 (iOS build 30): a rejected sign-in signs out instead of retrying

Reliability fix; works with any server (no server change needed — server
0.34.2 adds its own protection). JS only, no native change. Android needs a
new APK.

- **When the server stops accepting the app's sign-in** (you logged out on
  another device, or the token was revoked), the app now signs out once,
  says "You've been signed out. Please log in again." and shows the login
  screen. Before, it stayed on the signed-in screens and every screen,
  return to the foreground and refresh asked again — on 2026-10-09 one
  phone sent ~1,000 requests in 30 s and used up the server's database
  connections ("too many clients").
- **Signed out = no account requests at all.** The login screen used to
  fetch Home, the message boards and the inbox in the background without a
  token (each answered 401, in bursts of ~50). Requests that need an
  account now fail on the phone without going to the server.
- **Retries:** never on 401/403/404 or other 4xx; network errors and
  server errors (5xx, 408, 429) retry at most twice with backoff (1 s, 2 s,
  with jitter). Before: every error retried once, 4xx included.
  `src/api/retryPolicy.ts` (+ tests).
- Fixed: right after signing in, the push-notification registration could
  go out without the token (a re-render reset the token ref to null
  mid-sign-in; the server log shows a 401 on /api/push/register/ right
  after a login). The ref is now only changed where the token changes.
- Signing out (either way) clears the cached data, so the next person to
  sign in on the phone never sees the previous one's screens.

## 2026-10-11 — 1.6.1 (iOS build 29): Lock button shows the teams' state

Styling + label only; same server (0.34.0). Builds 28 may already be
archived/uploaded, so this is build 29; Android is a new APK.

- **Team generator lock button shows the state, not the action** (owner):
  unlocked = dark button, white text **"Teams Unlocked"**, open padlock;
  locked = solid gold, black text **"Teams Locked"**, closed padlock (before:
  "🔒 Lock Teams" / "🔓 Unlock Teams", and the locked look was black text on
  near-black, unreadable). Tapping still toggles (unlock still asks first);
  toasts "Teams locked" / "Teams unlocked". VoiceOver: a switch, label = the
  state, hint "Double-tap to lock/unlock teams". The website matches
  (server 0.34.1).
- "Present only: On" is solid gold like the website's; Pair / Split while
  picking show gold text on the dark gold outline (were unreadable the same
  way). The busy spinner uses the button's text colour.
- (Build 28, 1a9525f, had the colour fix with the old labels — superseded.)

## 2026-10-10 — 1.6.1 re-cut (iOS build 27): shared teams, Acting ND / Comp, goalie ratings

Held 1.6.1 (26, never submitted) re-cut as build 27; Android needs a new
APK (versionCode 8). **Needs `invite-server` 0.34.0** — it ships first.
No native change (no prebuild needed for the simulator).

- **Team generator = one shared lineup with the website.** The server owns
  each event's teams (Gold/Black, goalie slots, pairs, splits, locks, Lock
  Teams, Present only). The app no longer balances on the phone
  (`src/teams/balance.ts` removed): opening the screen shows the saved
  lineup (the server balances it the first time), and every tap — Auto-
  balance, move, lock, pair/split, Present only, Refresh, Swap, Clear locks,
  Lock/Unlock — is one POST to `/api/teams/events/<id>/lineup/` with the
  version on screen. Hand moves show instantly, then save.
- **Sync both ways.** While the screen is focused and the app is in the
  foreground it polls `lineup/version/` every 5 s; a change made on the
  website, another phone or a new RSVP reloads the teams with an "Updated
  by <name>" toast and the gold flash on moved rows. A stale edit gets 409
  → the current teams + "Teams changed on another device — reloaded."; it
  never overwrites silently. No server → a clear error, nothing balanced
  locally (also on a pre-0.34 server: "needs the 0.34 update").
- Behaviour now matches the website: a pair or split change re-balances
  right away; Refresh re-balances unless the teams are locked; rows in
  roster order; players who RSVP after balancing appear on the smaller team
  with a small "new" tag. Save to history / Push to players use the shared
  lineup (`lineup/save/`, `lineup/publish/`).
- **Manage → Roster: "Acting ND" and Comp.** The night's AD shows "Acting
  ND" (and doesn't pay) when the ND isn't on the roster as Yes. New price-
  tag button per row: Default / Comp (doesn't pay) / Charge (pays) for this
  skate; a "COMP"/"CHARGE" tag shows when set. Hidden on an older server.
- **Player profiles list shows goalie ratings**: "3.10 · G 2.40" for G/S,
  "G 2.40" for goalies; goalies first by goalie rating, then skaters by
  PPV, Not Rated last in each group (same as the website). Each row keeps
  its role mark: "G/S" for Goalie & Skater (also when only the G/S box is
  ticked), "G" for goalies, none for skaters.
- Tests: `src/teams/lineup.test.ts` (moves from before/after, 409 handling,
  optimistic move, roster-order rows), goalie list text + sort + role mark.
- iOS `buildNumber` 27.

## 2026-10-08 — 1.6.1: team generator fixes, tap feedback, keyboard, What's New

Version 1.6.1 (iOS build 26). Works with `invite-server` 0.33.0; the
What's New link needs 0.33.1 (`/whats-new/`, 404 before it), which ships
to prod first. Native dependency added (`expo-haptics`) — store build +
prebuild.

- **Team generator: a split player could vanish.** After pair → remove pair
  → split → Auto-balance, one of the two split players disappeared from
  both teams and the swap partner showed up on both. Cause: the split swap
  in `src/teams/balance.ts` compared a string id to a numeric id, so
  `findIndex` returned -1 and `splice(-1)` removed the wrong player. All id
  comparisons in the balancer now go through `String(id)` (the deselected-
  goalie set too), and the swap replaces both players in place. A draft
  locked on the website (numeric pair/split ids) is normalized to strings
  when the app loads it, so its pair/split chips and checks match.
- Tests: the owner's sequence over 200 seeded rosters, a 300-roster sweep
  with pairs, splits and locks asserting every player appears exactly once
  and team sizes stay within one, split players end up apart (numeric and
  string edges). All four fail on 1.6.0.
- **Every tap looks like a tap** (owner: "no confirmation" on Auto-balance).
  New `Tap` (`src/components/Tap.tsx`) wraps Pressable with one pressed
  look from `src/pressFeedback.ts`: buttons and chips dim to 60% and shrink
  to 96%; list rows dim only; small icons/text links dim to 40% and shrink
  to 88%; modal backdrops/sheets none. Every Pressable in the app now goes
  through it. `Button` keeps its look; disabled/loading now dims further
  (45%) than pressed.
- **Haptics** (new dependency `expo-haptics` ~15.0.8 — needs a prebuild):
  a light tap on `Button`, the team generator's toolbar buttons and lock
  icon, and the roster row's tiny buttons ($, ✓, beer, edit, ×); a
  selection tick on segmented controls; a success buzz with every success
  toast, an error buzz with error toasts. `src/haptics.ts` swallows every
  failure and does nothing on web.
- **Toasts** (`src/components/Toast.tsx`): a short pill above the bottom
  bar, gone after 2 s, never blocks taps, read out by VoiceOver/TalkBack.
  Team generator: Auto-balance ("Teams balanced: 4 players moved" — moved
  rows also flash gold for 1 s; a tap-to-move flashes its row too), Present
  only, Refresh, Swap teams, Swap goalies, Clear locks, per-player
  lock/unlock, Lock/Unlock Teams, pair/split added or removed, Clear
  pairs/splits, and Save to history (was an Alert). Push to players and
  Reset jerseys keep their Alerts. Manage → Add a player: Skate Group adds
  and walk-ons toast on success; Borrow keeps its confirm/result Alerts.
- **No double fire:** Refresh, Lock/Unlock Teams and Save to history show a
  spinner and ignore taps while their request runs (`src/hooks/useBusy.ts`,
  checked synchronously so a fast second tap is refused too).
- Tests: `movedIds` / `balanceMessage` (`src/teams/moves.test.ts`) and the
  pressed-style table (`src/pressFeedback.test.ts`).
- **"Vibration on tap" switch** (Profile → new App card, on by default;
  owner request). Off = no haptics at all: taps, segmented ticks and the
  toast success/error buzz. Per phone, not per account — saved in the
  device's secure store (`obh.hapticsOnTap`, "on"/"off"; anything but
  "off" counts as on) and read at startup in `app/_layout.tsx`. Gate in
  `src/hapticsPref.ts` (pure, tested in `hapticsPref.test.ts`), load/save
  + hook in `src/hapticsSetting.ts`. No server change.
- **What's New** row on the same card opens `<server>/whats-new/` in the
  browser (server 0.33.1).
- **Team generator: Auto-balance stays put.** It's now a full-width row of
  its own, then Present only + Refresh; Lock Teams, Swap teams, Swap
  goalies and Clear locks appear in rows below after the first balance.
  Before, Lock Teams was inserted first and pushed Auto-balance from the
  left to the right, under the finger.
- **Borrow search no longer hides under the keyboard.**
  `KeyboardAwareScrollView` now uses the ScrollView's automatic keyboard
  insets on iOS (was a KeyboardAvoidingView with no header offset) and a
  header-height offset on Android. New `useFocusScroll()`: the Borrow
  search box and the Walk-On name/PPV fields scroll near the top when
  focused and stay there while results load in under them.
- **Footer** is just "OBH Invites v1.6.1" (plus the server host on a
  non-prod build). The build number and Expo SDK are gone — Android was
  showing the iOS build number.

## 2026-10-06 — 1.6.0: update pill, invites from the app, login hint, borrow players

Version 1.6.0 (iOS build 25). Needs `invite-server` 0.33.0 on prod
(`/api/app-version/`, `/api/approvals/invite/`, `/api/approvals/<id>/resend/`,
`can_resend`, `/api/events/<id>/borrow-candidates/` + roster actions
`borrow` / `make_permanent`) and 0.32.1 for the login hint. On an older
server the new parts hide themselves: no invite form or Resend, no Borrow
option or Borrowed tags, and the update pill falls back to Home's
`latest_app_version`. JS + TypeScript only; ships as a store build.

- **One "Add a player" card** (Manage → Roster, directors, below the
  roster): a **Skate Group | Borrow | Walk-On** toggle replaces the separate
  "Add from <Night>", "Borrow a Goalie or Skater" and "Add a walk-on"
  sections (owner's call). Skate Group — "Members of <Night>.", Choose
  players as before; Borrow — the picker below, open straight away;
  Walk-On — "Someone without an account. No emails sent.", name / G / PPV
  as before. Opens on Skate Group and keeps your choice while the screen is
  open (tab switches and adds included). Borrow is greyed out with the
  reason when borrowing isn't possible, and left out entirely on a server
  without borrow. Screen readers get a radio group.
- **Borrow** (in "Add a player"): pick Goalie or Skater, search, tap a player from another skate
  group (grouped by their group, each shown once with all their groups;
  Goalie lists every goalie at once, Skater lists nobody until 2+ letters
  are typed — "Type a name to find a skater from another skate group.") →
  "Add Sam Lee as goalie?" → "Add & notify Sam". They go on this skate's
  roster as Yes, for this skate only, and get a push and email. If the
  goalie or skater spots are already full the confirm says so. Result:
  "Sam Lee added as goalie, notified." (or "…by email only." with no app).
- **Borrowed** tag after the G / ND / AD tag on both rosters (everyone sees
  it). Under a borrowed player's name, directors get **Add to <Night>**
  (confirmed) to make them a member. Removing one tells them.
- A borrowed player sees "You're filling in for <Night>, this skate only.
  Added by <director>." above their RSVP, and on a locked roster a confirm
  before dropping out ("you won't be able to rejoin yourself").

- **Update pill** (Home): a small gold "App Update ↑ Available" pill at the
  right end of the "Hi <name>" line when a newer version is out for your
  platform (iOS: "Latest app version"; Android: "Android app version").
  Checked when the app opens and when it comes back to the foreground (at
  most every 3 hours). Tap → App Store / Get the App page; × hides it until
  the app is next started. Replaces the old banner at the bottom of Home.
- **Invites & approvals** (directors and admins; was "Player approvals"):
  an invite card at the top — one or more emails separated by commas,
  optional first and last name (one email only), and for admins the
  approving director. Each address comes back SENT, HAS AN ACCOUNT,
  INVALID or NOT SENT (invited by another director); the good ones are
  sent even when others aren't.
- **Resend invite** on a "setup incomplete" row, for the sponsoring
  director or an admin. Within 2 minutes of the last link it says one was
  already sent.
- **Sign in**: a failed login with an email shows the server's hint about
  finishing an invited account (a fresh setup link is emailed).
- Tests: `npm test` 47.

## 2026-10-04 — 1.5.2: notification settings, Recent events, account deletion

Version 1.5.2 (iOS build 24). Needs `invite-server` 0.32.0 on prod
(`notification_prefs`, `is_past`, archived events in Recent, pending-invite
signup links). JS + TypeScript, plus one Android manifest change
(`RECORD_AUDIO` is now blocked), so it ships as a store build.

- **Notifications** (Profile): "All notifications", or with it off, just
  Skate invites / Director messages / President messages. Push only; emails
  are unchanged. Hidden if the server doesn't send `notification_prefs`.
- **Recent events** now lists finished skates from the last month, newest
  first; they open read-only ("This skate is over"), with no RSVP.
- **Roster card**: the Skaters / Goalies / Waitlist tiles stay visible when
  the card is collapsed.
- **Home**: tapping the "You're on Gold/Black" card opens that skate's roster
  with team shirts.
- **Team generator PDF**: equal-width Gold | Black columns; long names wrap.
- **Account**: Privacy Policy link and **Delete account** (password confirm)
  on Profile — App Store / Google Play requirement.
- **Sign in**: Forgot password copy mentions pending invites (the server now
  emails invitees a fresh signup link).
- Tests: `npm test` 33.

## 2026-09-26 — 1.5.1: Global Score, Not Rated, App Store update button

Version 1.5.1 (iOS build 23). Needs `invite-server` 0.30.0 on prod (the player
directory's Global Score / `rated` fields). JS + TypeScript only — no native
changes — but ships as a store build like 1.5.0.

- **Player ratings (directors)**: the old single per-player rating is gone.
  A player's screen opens on **Global Score** — from their rated nights: one
  night → that PPV, two → average, three or more → average of highest and
  lowest — with the OBH grade and the nights behind it, plus **Global Goalie
  Score** for goalies. Each night shows its PPV or **Not Rated** (no rating,
  or 0.00); the button reads "Rate this player" on an unrated night. The
  Players list shows Global Score (or the picked night's PPV), Not Rated
  players at the bottom. `src/ratings.ts`.
- **Update banner**: on iPhone it now has an **Open App Store** button (the
  listing is live); Android keeps its Update button to the download page.
- Tests: `npm test` 33 (was 29).

## 2026-09-25 — 1.5.0: skate-day lock-screen card, watch stays current, roster taps

Version 1.5.0 (iOS build 22). Needs `invite-server` 0.29.0 on prod (card token
endpoints, Home's night logo + board line, the Home visibility fix). New native
code and a new widget extension, so it can't go out as an over-the-air update —
it needs a store build. Do not bump `SiteConfiguration.latest_app_version` until
1.5.0 is live in the App Store.

- **Skate-day card (iOS 16.2+)**: a Live Activity on the Lock Screen and in the
  Dynamic Island for your next skate, from 7 hours before puck drop to an hour
  after — the night's logo (Monday Mules etc., bundled; custom uploads show the
  default OBH logo), name and time, one status pill (NEED GOALIES / NEED
  SKATERS / FULL, or your own WAITLIST / MAYBE / NOT ANSWERED when you're not a
  Yes), the app's roster fill bar, "13/16 skaters · 1/2 G", your jersey once
  teams are picked ("Jersey: TBA" until then), and the newest post on the
  night's board from the last 24 hours. After puck drop it reads "Started
  9:30 PM" and drops the pill. Tapping opens the event. Goes to everyone
  invited who hasn't said No.
  - Started and kept current by the server over APNs (push-to-start needs iOS
    17.2+). Until the server has its APNs key, the card starts and refreshes
    whenever the app is opened during that window.
  - `targets/skate-card` (widget extension, night logos in its asset
    catalog), `modules/skate-card` (starts the card, reports its ActivityKit
    tokens to `/api/live-activity/register/` natively so a background wake can
    do it), `src/hooks/useSkateCard.ts` + `src/skateCard.ts`.
  - Android's pinned-notification version isn't in this release.
- **Watch stays current without opening it**: the watch now fetches
  `/api/home/` from the server itself — when the watch app opens and in
  background refreshes (every ~15 min on skate day, hourly otherwise; watchOS
  decides the exact timing) — and reloads the complication each time. The
  phone hands the watch its server URL + login token in the existing
  application context and clears it on sign-out. The phone's instant push
  while its app is open is unchanged. `targets/watch/WatchSync.swift`.
- **Director roster: Present / Paid taps are instant**: the tick flips right
  away (rolled back if the save fails) and the other rows stay tappable while
  it saves. The screen no longer jumps under your finger — a background
  refresh used to show the pull-to-refresh spinner, which pushed the list
  down; the spinner now only shows for your own pull. Same spinner fix on
  Home, Events, Messages, event detail and event chat.
- **Home: Night status and Other events** only list skates you can open
  (server-side fix in 0.29.0).
- Tests: `npm test` 29 (was 17).

## 2026-09-20 — 1.4.0: watch no-skate look + sync fix, jerseys, profile locks

Version 1.4.0 (iOS build 3, Android versionCode 2). Needs `invite-server`
0.28.0 on prod for the profile-change screens, roster jerseys and the
attendance fix; the rest works against 0.27.0. Do not bump
`SiteConfiguration.latest_app_version` until 1.4.0 is live in the App Store.

- **Watch sync fix**: the phone dropped pushes made before the session/watch
  app were ready (and swallowed errors), and the watch couldn't decode the
  phone's fractional-second timestamp, so it sat on "Waiting for iPhone".
  Pushes are now retried on activation / watch-state changes, the watch
  accepts both date forms, and both sides log to `com.falcon83.obhinvites`.
- **No-skate look**: gold hockey-figure icon and "No OBH Skate Scheduled" on
  the watch app and every complication size (circular "No OBH / skate",
  rectangular "No OBH Skate / Scheduled", inline, corner).
- **iOS + watch test workflow**: `npm run ios:test` builds the phone app,
  watch app and complication (Release, embedded JS, no Metro) and runs both
  in paired simulators via xcodebuild/simctl; `--archive-check` guards the
  submission (test-server URL from `.env.local`, version/build drift, watch
  device family). See `.claude/skills/ios-watch-test/SKILL.md`.

### Earlier in this release


- **Watch complication, no-skate state**: with nothing scheduled it used to
  show an empty roster ring (reads as "0% full") behind a generic calendar.
  It now shows a hockey figure (`figure.hockey`) in a muted tone on every
  family: circular "No skate", rectangular "No Skate / Nothing scheduled",
  inline "No skate scheduled", corner icon + label. The watch app's own
  `NoSkateView` gets the same icon.
- **Stale skate guard**: the complication now treats a skate whose date has
  passed as "no skate" (`WatchDateFormatting.isPast`) and, while a skate is
  showing, reloads itself at the next local midnight so it flips without the
  phone having to push anything. NOT compiled or run yet: written on the Pi
  (no Swift toolchain), so build it in Xcode first. Steps: `WATCH_SIMULATOR.md`.
- **Roster jersey icons**: the event roster (player view and director manage
  rows) shows a Gold/Black shirt icon per player once teams are published,
  from the new `team` field on `/api/events/<id>/` roster entries.
- **Approval-gated profile changes**: name and username are locked on My
  Profile (greyed out, "Request … change" unlocks the field, Save files a
  request for the approving director); directors decide on the Approvals
  screen. `PATCH /api/me/` no longer accepts first_name/last_name.
- **Select all present/paid** toggle on the director's roster.
- Paired with `invite-server` migrations 0083/0084 and the server changes for
  the attendance %, team field and name/username requests.

## 2026-09-15 (later) — Team Generator sync/balance fixes, signup

Paired with `invite-server` `0.27.0` (server released and live on prod).
Version bumped to 1.3.0 (`app.json`) — `eas.json` has `appVersionSource:
"remote"` and `autoIncrement: true` on the production build profile, so EAS
manages the actual build number at `eas build` time; this bump is just for
the version string itself.

- **Team Generator "Refresh" now actually refreshes the lock state**: it
  used to only re-fetch the roster, so a team lock/publish made on the
  website (or another device) while the screen was open never showed up
  until you left and came back. It now re-fetches both and re-applies a
  locked draft if the server reports one — local edits are left alone if
  the server isn't locked.
- **Pair/split balance fix**, matching the server: when a "keep apart"
  fix-up had no safe player to swap back, it used to move the player anyway
  and leave one team a player heavier. It now leaves that split unresolved
  instead. Same fix, same reasoning, as the website's Team Generator — see
  `src/teams/balance.ts`.
- **Signup screen** (`app/signup.tsx`), reachable from "New here? Create an
  account" on the login screen — mirrors the website's signup form
  field-for-field (director picker, phone, self skill assessment) against
  the new `POST /api/auth/signup/` / `GET /api/auth/signup/directors/`.
  Doesn't sign the new account in — matches the website, where a pending
  account can't do anything until it's both verified and director-approved.
- **Fixed a real bug in `version.ts`** (added last session, never actually
  exercised until today — see below): `compareVersions("", "1.2.0")`
  returned `-1` instead of `0`, because `Number("")` is `0` in JavaScript,
  not `NaN`, so the "unparseable input" guard missed an empty segment.
  Doesn't affect the Update banner in practice (`isNewerVersion` already
  short-circuits on blank input before calling this), but the function's
  own contract was wrong.
- Found the sandbox's Node version (20.19) can't run this project's own
  `npm test` (`node --test --experimental-strip-types`) — `npx tsx --test`
  works as a drop-in substitute and is how everything here was actually
  verified (17/17 `version.test.ts`, 12/12 `balance.test.ts`). Worth
  switching the `test` script to `tsx` if this comes up again.

## 2026-09-15 — Reset jerseys, pair-name fix, update nudge

Paired with `invite-server` `0.25.0` (server released and live on prod).
Verified live against the test stack's API (login, lock, publish,
reset-jerseys, draft-event visibility); not run through a simulator/device
in this session — see PICKUP_NOTES-equivalent conversation notes.

- **Reset jerseys**: a new button next to "Push to players" in the Team
  Generator un-publishes the event's split (players stop seeing the "You're
  on Gold/Black" card) without touching the Lock Teams draft. Only shown
  once something's actually published; a confirmation explains it's silent
  to players and doesn't affect the locked teams/pairs/splits.
- **Pair/split names no longer show "(removed)"**: a `{id: name}` cache is
  captured whenever an id resolves against the live roster (pair/split
  creation, and every render) and carried through the Lock Teams snapshot,
  so a walk-on's id changing (delete + re-add) no longer orphans the chip's
  display name.
- **"Update available" banner** on Home, below Sign Out: a dismissible,
  blue-toned nudge shown when the server's `latest_app_version`
  (`SiteConfiguration`, relayed via `/api/home/`) is newer than the
  installed build. Dismissal is per-version (stored in `expo-secure-store`,
  no new dependency), so a later bump shows it again. Android's button
  opens the existing `/app` APK page; iOS has no button yet (no live store
  URL to link to).

## 2026-09-14 — watchOS: app icon, complication roster ring

- **Watch app icon**: the `watch` target had never had one — added via
  `icon:` in `expo-target.config.js`, same source as the main iOS app
  icon (`assets/icon.png`, the puck/"OBH INVITES" mark), not the
  wordmark used in the header (illegible at icon sizes). This is the
  target's icon, not the complication's — the step-4 attempt to give
  the *complication* an icon failed with "did not have any applicable
  content"; that error turned out to be specific to widget-extension
  targets (which don't use a full multi-size AppIcon set the way an
  `application`-type target like `watch` does), not a problem with the
  source image or icon config in general — confirmed by this one
  succeeding cleanly with the identical mechanism.
- **Complication ring**: the circular complication (`accessoryCircular`)
  now wraps its RSVP-icon + jersey-letter content in a `Gauge` styled
  `.accessoryCircularCapacity` — a colored ring around the edge showing
  roster fullness (skaters filled / capacity, the same number the
  phone's own FillBar and the watch app's "Skaters" bar use), toned
  the same green/amber/red as everywhere else roster health shows up.

Verified: the icon builds correctly as a proper watchOS AppIcon set
(single 1024×1024 "universal" image, confirmed in the generated
Contents.json) and the app still launches and runs normally. The ring
can't be added to a watch face in this sandbox (no touch input), so
its rendering was verified with a temporary harness in the watch
app's own ContentView — an exact copy of the complication's circular
view fed three synthetic states (38% orange, 100% green "roster
full", 0% red) — confirmed the ring fills proportionally and tints
correctly, screenshotted, then reverted (`git diff` clean on that
file before committing).

## 2026-09-14 — watchOS: RSVP refuses to submit when unreachable

Fixes the top finding from today's advisory-board review (Amy and
Logan independently found the same bug from the UX and architecture
angles — see `BoardMeetingNotes.md`): when the phone wasn't reachable
at tap time, the watch fell back to `transferUserInfo`, which has no
reply channel. A real failure (event locked, roster full, server
error) had no way back to the watch, so the optimistic tap just stood
— the watch could show a confirmed "Yes" that was never saved, with
no self-correction.

Decision (discussed with the developer): rather than making the
watch information-only, or trying to hand off to the phone app
(watchOS has no way to force-launch the phone app — Handoff only
places a tappable icon on the phone, doesn't fix reachability, and
still requires a second manual tap), keep one-tap RSVP but make it
live-only:

- `PhoneConnector.sendRsvp`: removed the `transferUserInfo` fallback
  entirely. `sendMessage` (which always replies) is now the only
  delivery path; unreachable means an immediate, honest
  "Can't reach iPhone — try again when nearby." — never silence.
- `NextSkateStore.setRsvp`: checks `isPhoneReachable` *before*
  touching anything, so an unreachable phone never shows an
  optimistic update that's about to be reverted — it just never
  happens.
- `ContentView`: surfaces `isPhoneReachable` ambiently (a small
  "iPhone not connected" line near the RSVP controls) — this was
  already tracked and published, per Amy's finding, just never shown.
  Now the user knows before tapping, not just after a failed one.
- `ExpoWatchConnectivityModule.swift` (phone side): removed the now-
  dead `didReceiveUserInfo` handler that used to receive the queued
  fallback with a discarded reply closure.

**Verified live, with one honest caveat.** Confirmed the reachable
happy path still works correctly against real data (a different live
event this time — "Tuesday Titans," roster full 20/20 skaters + 2/2
goalies, first time the "Roster full" green state was seen live).
Tried to verify the unreachable path by shutting down the phone
simulator entirely (confirmed via watchOS's own system disconnected
icon) — but `WCSession.isReachable`, read directly by the watch app
on a fresh activation, still reported `true`. This looks like a
known limitation of simulator-to-simulator WatchConnectivity (no real
Bluetooth/proximity, so "reachability" isn't faithfully modeled)
rather than a bug in this code — the guard is a straightforward
`session.isReachable` check, the same property the *old* code already
read at the same call site, just with a different (correct) else
branch now. Could not confirm the "iPhone not connected" indicator or
the tap-refusal live; that needs a real device.

## 2026-09-14 — watchOS: tighter header, RSVP badge moved down

Another live-feedback pass: pull everything up so the night name sits
closer to the system time, and move the colored RSVP status pill from
right after the header down to just above "Change RSVP".

- `NightHeaderView`: wordmark down from 26pt to 18pt tall (level with
  the time, not its own banner row), tighter internal spacing.
- `ContentView`: outer stack spacing 8 → 6, top padding 4 → -8 (a
  small negative pull, checked on-device against the actual system
  time position so it tightens up without the logo colliding with or
  going under it).
- Reordered the post-RSVP branch: roster bars → jersey → **RSVP
  status pill → Change RSVP** (previously the pill sat right under
  the header, before roster/jersey).

Verified the same way as the last two passes — real device data
("Thursday Old Fashioneds"), plus a temporary header-hide to bring
the reordered bottom section above the fold for a screenshot,
reverted before committing.

## 2026-09-14 — watchOS: wordmark header, reordered post-RSVP layout

Follow-up to the roster-status/Change-RSVP pass, requested after
seeing it live: swap the app-icon graphic for the actual header
wordmark, use the unused top-left corner (the system time owns the
top-right) instead of a small inline icon, and reorder the
post-RSVP screen to lead with the roster bars.

- `NightHeaderView`: the wordmark (`assets/brand/wordmark.png` — the
  same image `app/(tabs)/index.tsx` uses for the phone Home screen
  header, not `assets/icon.png`) now sits alone at 26pt height in the
  top-left, with the night name/date below it — previously a 22pt
  icon inline with the night name.
- `expo-target.config.js`: `images.obhLogo` source updated to match.
- Reordered the post-RSVP screen in `ContentView.swift`: status badge
  → **roster status bars** → jersey badge (only if a team's been
  assigned) → Change RSVP. Previously: badge → Change RSVP → jersey
  (always, with a "Teams not set yet" placeholder) → roster.
- `JerseyBadge` simplified to take a required (non-optional)
  assignment — the "show nothing when not available" behavior now
  lives at the call site (`if let team = skate.teamAssignment`)
  instead of a placeholder-text branch inside the view.

Verified on the simulator with the same live "Thursday Old
Fashioneds" data as before. Confirmed the reordered roster → jersey →
Change RSVP block by temporarily hiding the header/badge to bring it
above the fold for a screenshot (reverted after, `git diff` clean
before committing).

## 2026-09-14 — watchOS: roster status, "Change RSVP", OBH logo

Requested after trying the app live: once the player has RSVP'd, show
the skate's roster status (skaters/goalies filled, as bars); a
"Change RSVP" button instead of the always-open Yes/No/Maybe row once
already answered; the OBH puck logo somewhere on screen; scrolling
explicitly embraced now that there's more to show.

- `WatchRosterStats` (new shared model, `targets/_shared/
  WatchModels.swift`) mirrors the slice of `RosterStats`
  (src/api/types.ts) the watch needs: skaters, goalies, capacity,
  goalies_needed, skater/goalie spots open, is_full.
- `RosterStatusView` + `RosterFillBar`
  (`targets/watch/Views/`): a Skaters bar and a Goalies bar, toned
  green/amber/red by the *same* logic as the phone's roster tiles
  (`src/roster.ts`'s `rosterHealth`, split into its two independent
  halves and ported to Swift in `WatchDisplay.swift` — the phone
  tones Skaters and Goalies separately, not with one shared value).
  Shown once `myRsvp != .noResponse`, since it isn't specific to the
  player before that.
- `RsvpActionArea` replaces the always-visible `RsvpButtonRow` on the
  main screen: before a response, the row is immediately tappable;
  after, it collapses to "Change RSVP" (tap to reveal the row again)
  — mirrors `RsvpControls.tsx`'s locked/editing pattern on the phone.
- `NightHeaderView` now leads with the OBH puck logo (`assets/
  icon.png`, added to the watch target via `images:` in
  `expo-target.config.js`) next to the night name.
- `useWatchConnectivity.ts`: `watchPayloadFromHome` now also sends
  `rosterStats`, built the same null-key-omitting way as the rest of
  the payload (WCSession's application context doesn't accept
  NSNull).
- Loosened the tight, no-scroll-required spacing from the earlier
  layout pass — there's now more content than fits on the smallest
  watch, and that's fine; a `Divider` separates RSVP/jersey from
  roster.

**Verified live**, not just build-verified — Metro was still
connected to a real logged-in session from testing step 3, so this
landed on real data: watch received a live push for "Thursday Old
Fashioneds" (RSVP already YES, team Black) and correctly showed
"Change RSVP" instead of the picker, matching the phone's own
"GOING" / "You're on Black" state exactly. Confirmed the roster bars
against the *same* live numbers the phone showed (8/21 skaters,
amber; 1/2 goalies, red) by temporarily reordering them above the
fold for a screenshot (reverted after) — real ScrollView clipping,
not a rendering bug, is why they don't fit in a single unscrolled
screenshot otherwise. Also temporarily forced the editing state to
confirm the revealed Yes/No/Maybe row highlights the current
selection correctly (reverted after).

## 2026-09-13 — watchOS companion, step 4: complication

Not yet visually confirmed on a watch face — see note below. Builds on
steps 1–3.

- New target `targets/watch-widget/` (`OBH Invites Complication`,
  `type: "watch-widget"`) — a WidgetKit extension embedded in the
  watch app, supporting all four accessory families: circular,
  rectangular, inline, corner. Shows the RSVP status icon/color and
  jersey team letter/name; a neutral "No Skate Scheduled" state when
  there's nothing upcoming.
- `targets/_shared/WatchSharedStorage.swift`: App Group
  (`group.com.falcon83.obhinvites.watch`) UserDefaults read/write for
  the `WatchPayload` — shared between the watch app and the
  complication only (App Groups don't cross devices, so this has
  nothing to do with the phone). `NextSkateStore` now writes through
  it and calls `WidgetCenter.shared.reloadAllTimelines()` on every
  real change (a live payload, or a tap's optimistic update/rollback).
- Added `symbolName` (SF Symbol per RSVP status) and `shortWeekday`
  to the shared `WatchDisplay.swift` helpers, and moved the one
  sample/preview `WatchNextSkate` from the watch app into
  `WatchModels.swift` as `.preview` so both the watch UI's previews
  and the complication's placeholder/gallery snapshot use the same
  one.
- **A real bug caught and fixed**: the complication's default bundle
  identifier (`com.falcon83.obhinvites.watch-widget`, a sibling of the
  watch app) doesn't nest under the watch app's own bundle id
  (`com.falcon83.obhinvites.watch`) the way an embedded extension
  must — the simulator refused to install with "Mismatched bundle
  IDs" until it was set explicitly to
  `com.falcon83.obhinvites.watch.widget`.

**Verified**: all three schemes (main app, watch app, complication)
build clean; the complication installs as a properly embedded
extension (confirmed via the simulator's app-group container listing)
and the watch app itself shows no regression. Wrote a standalone
Swift check (outside the Xcode project, compiled with plain `swiftc`)
that round-trips a `WatchPayload` — including the nil-`nextSkate`
case — through the exact `WatchSharedStorage` code the app uses: pass.
**Not verified**: what the complication actually looks like pinned to
a watch face. That requires either Xcode's Canvas or manually adding
it to a face in the Simulator (long-press the face → Edit → swipe to
complications → tap a slot → "OBH Invites"), both of which need
interactive/GUI access this sandbox doesn't have — same category of
gap as steps 2's tap-gesture and 3's login round trip.

## 2026-09-13 — watchOS companion, step 3: WatchConnectivity

Not yet device-tested with a live login — see note below. Builds on
steps 1–2.

- **Watch -> phone**: an RSVP tap sends `{type: "rsvp", requestId,
  eventId, status}` to the phone over WCSession (`sendMessage` when
  reachable, `transferUserInfo` as a queued fallback otherwise).
  `targets/watch/PhoneConnector.swift` owns the watch-side WCSession.
- **Phone side**: a new local Expo Module,
  `modules/watch-connectivity/` (`ExpoWatchConnectivity`), holds the
  WCSession replyHandler open, fires `onRsvpRequest` into JS, and
  completes the reply only once JS calls back. JS
  (`src/hooks/useWatchConnectivity.ts`, wired into `app/_layout.tsx`
  alongside `useNotificationHandling`) performs the RSVP through
  `api.submitRsvp` — the same function `useRsvp` calls, not a new
  path — then replies success/failure. On success it invalidates the
  same query keys `useRsvp` does, so the phone UI updates too.
- **Phone -> watch**: whenever Home's next skate / RSVP / jersey
  changes, `useWatchConnectivity` pushes a `WatchPayload` to the watch
  via `updateApplicationContext` — delivered even if the watch app
  isn't running. The watch also reads any cached context on
  activation, so a cold launch shows real data immediately instead of
  waiting for a fresh push.
- Watch UI: taps apply optimistically, then roll back with a small
  red error line if the phone reports failure. Added a "Waiting for
  iPhone…" state, distinct from "no skate scheduled", for before the
  first payload ever arrives.

**Verified**: both the watch and main app schemes build clean
(including the new native module and its CocoaPods integration via
`pod install`); `tsc --noEmit` and the existing `npm test` suite pass.
The watch app correctly shows "Waiting for iPhone…" on a fresh
install rather than crashing. **Not verified**: the live tap ->
phone -> submitRsvp -> watch-update round trip, which needs a logged-in
session — this sandbox has no touch-simulation tool (no `idb`, no
accessibility access for UI scripting) to drive the login screen or
tap the watch's Yes/No/Maybe row, so that needs your own device test
(`npx expo start`, connect the dev client, log in, pair Watch app).

## 2026-09-13 — watchOS companion, step 2: main watch screen

Not yet functional — RSVP taps update local state only, no phone sync yet
(that's step 3). Builds on step 1's target scaffold.

- Main screen (`targets/watch/ContentView.swift` + `Views/`): night name +
  date/time, current RSVP status as the dominant color-coded element
  (green Yes / red No / amber Maybe / gray No Response — matches the
  selected-choice colors in `RsvpControls.tsx`, not the muted roster-badge
  convention), a one-tap Yes/No/Maybe row, and a jersey color badge
  ("You're on Gold — wear your gold jersey") or "Teams not set yet".
- `targets/_shared/WatchDisplay.swift`: SwiftUI color/label/date-formatting
  helpers on the step-1 shared model types, reused as-is by the
  complication in step 4.
- `targets/watch/NextSkateStore.swift`: the view model RSVP taps go
  through. Its public surface won't change in step 3 — only the body of
  `setRsvp` does, swapping the local-only update for a WatchConnectivity
  round-trip to the phone's real `submitRsvp`.
- Verified on the simulator: built both the watch and main app schemes
  clean, then ran all four RSVP colors plus the Gold/Black/no-team jersey
  states and the no-next-skate state by swapping the sample data and
  reinstalling — screenshotted each on the paired Apple Watch Series 11
  (46mm) simulator.

## 2026-09-13 — watchOS companion, step 1: target scaffold (in progress)

Not yet functional — this is the Xcode plumbing only, done first so later
steps build on a working target.

- Added a `watch` Xcode target (`OBH Invites Watch`) via the
  `@bacons/apple-targets` Expo config plugin, so `expo prebuild --clean`
  regenerates it instead of losing it. Source lives in `targets/watch/`
  (committed); the generated `ios/` project is unaffected in git, as before.
- `targets/_shared/WatchModels.swift`: Swift mirrors of `RsvpStatus`,
  `TeamAssignment`, and the next-skate slice of `EventSummary`
  (`src/api/types.ts`), linked into the main app, watch app, and (later)
  complication target via the plugin's `_shared` convention.
- Placeholder watch screen only, to prove the target builds and links the
  shared types. Verified: watch scheme builds clean, main app scheme still
  builds clean (embeds the watch app), both launch on a paired iPhone
  16e + Apple Watch Series 11 (46mm) simulator pair.
- Installed the `apple-targets` agent skill (`.agents/skills/`,
  `skills-lock.json`) — per-target Swift reference docs for the
  WatchConnectivity and WidgetKit complication work in later steps.

## 2026-09-13 — Team Generator: Lock Teams (branch work, not merged)

Paired with `invite-server` `0.24.0` (server released and live on prod;
this app work is on branch `feature/team-generator-lock`, authored on the
Pi, NOT typechecked or merged to `main` yet).

- **Lock Teams**: pins every player's current team plus the
  pairs/splits/present-only filter and saves it to the server per event —
  reopening the generator (this app or the website, either device) restores
  it instead of resetting to a fresh auto-balance. Every edit made after
  locking autosaves. Unlock releases it.
- **Push to players auto-locks the split** server-side regardless of
  whether Lock was hit first; the app now syncs its Lock button to match
  right after a successful push.

## 2026-09-11 — Messaging + roster batch, deep links, app-icon badge

Paired with `invite-server` `0.23.0` (server released; this app work is
pending its own store/EAS submission).

- **@mentions in the message board composer** — typeahead suggests board
  members after typing `@`; tagged players get a push.
- **DM reactions + edit/delete, swipe-delete inbox, message-directors
  button** — direct messages get the same tapback reactions as boards, the
  sender can edit/delete their own message, inbox rows swipe to delete, and
  a "Contact Directors" button messages a night's directors as private 1:1s.
- **Penalty box + chirps** on the player event screen — see who's boxed and
  clap back with a chirp, mirroring the website's public card.
- **Tappable links in message bubbles.**
- **Walk-on rating**: set on add, edit later (items 9/10).
- **Contact Directors** promoted to a real card with a gold button, a
  monochrome mail icon (2x larger), moved below "Manage event".
- **Universal Links / App Links**: the app now claims `invites.falcon83.com`
  `/event/*`, `/messages/*`, `/inbox/*` — invite and message emails open
  straight into the app instead of the browser.
- **App-icon badge**: the Home Screen icon now shows pending invites +
  unread messages, kept in sync with the server's own count on every push.
  Fixed along the way: `registerForPush()` was skipping the notification
  permission request entirely on any build without real push-token hardware
  (including the Simulator), so badge authorization was never granted there;
  and a badge set while permission was still `"undetermined"` (the request
  takes real time to answer) never reached the Home Screen once granted —
  the last-requested count is now replayed right after permission flips to
  granted.

## 2026-09-02 — App/Web cleanup: goalie marks, settings grid (branch work, not shipped)

Paired with `invite-server` `feature/mobile-director-roster` changes of the same
date (bold-gold "G", `is_goalie_skater` on roster/night-member API rows, and the
`beer_guy_pays` field removed server-side — migration `0078`).

- **Goalie mark is now a bold gold "G"** — Skate-group members
  (`app/night/[id]/members.tsx`) dropped the solid gold chip. On the roster the
  mark follows the slot: a Goalie & Skater added as a skater shows nothing, as a
  goalie shows "G" (`RoleTag`). Where the slot is still open — waitlist,
  skate-group membership, add / invite candidate lists — it reads "G/S".
- **Manage → Settings is a 4-across toggle-button grid** (`app/event/[id]/manage.tsx`)
  — Guests · Auto Waitlist · Beer Guy · Whiskey Guy, then a conditional
  "WG Pays", then Roster Lock / Goalie Lock and the auto-lock note. Replaces the
  switch list.
- **"Beer Guy pays" removed** — beer guy never pays; the toggle and the
  `beer_guy_pays` field/patch key are gone.
- ND / AD roster tags: no app change (already rendered from the API's
  `is_director` / `is_assistant_director`) — the web caught up to match.

## 2026-09-01 — P1 parity + director tools + UI polish (branch work, not shipped)

Server work: `invite-server` `feature/mobile-director-roster` (Pi test stack,
`~/invite-server-test`), now **~32 commits ahead of `origin/main`**, plus the
uncommitted G+S role-picker changeset from the website agent. App work: `main`,
**59 commits ahead of GitHub, still not pushed.** See `SAVESTATE.md` →
"Going to production".

**P1 director/player features**
- **Director dashboard** (`app/director.tsx`) — your nights, other events you
  manage, pending-approval alert, a Tools list. Reached from Home → Director
  tools. ("Need an event" card removed — it listed nights you don't manage.)
- **Player approval queue** (`app/approvals.tsx`, `api/approvals.py`) — approve
  sign-ups; disabled until the account has a usable password.
- **Polls** — player view & vote (`app/polls/`, `api/polls.py`); director
  authoring (`app/polls/manage.tsx`, `app/polls/new.tsx`, `api/poll_admin.py`)
  with per-choice result bars, close/reopen/delete.
- **Direct messages / inbox** (`app/inbox/`, `api/dm.py`) — person-to-person +
  an OBH-system bucket; compose is a full-screen sheet with working recipient
  search; recipients gated by `messageable_players_qs`.
- **Waitlist reorder** + roster extras in Manage → Roster (`reorder_waitlist`,
  `set_beer_guy` / `set_whiskey_guy`, guest present/paid/remove).
- **Team Generator** (`app/teams/`, `src/teams/balance.ts`) — port of the web
  `autoBalance` with unit tests; pairs/splits, event picker, saved-split
  history, PDF export. Unrated skill = 3 (never 0), matching the web.
- **Player profiles + skill ratings** (`app/players/`, `api/players.py`) —
  directory, per-night ratings edited directly (rating-request workflow dropped
  server-side too).

**Team Generator → "Push to players"** (`f565b38`, `70b9f68`;
server `de2bb9b`)
- New `POST /api/teams/events/<id>/publish/`, `TeamHistory.published_at/by`
  (migration `0077`), `team_assignment` on `/api/home/` + `/api/events/<id>/`.
- `TeamAssignmentCard` on Home (below the next skate) and the event screen —
  "You're on Gold", jersey glyph, posted time, amber "Updated" badge on a
  re-push. Push `data.type === "team_assignment"` deep-links to the event.

**Roster: Goalie & Skater prompt** (`f5804d5`; server = website agent's
changeset)
- Adding a G+S player to the roster now prompts **Goalie or Skater?** per
  player (`src/components/RolePicker.tsx`), cancel aborts the whole add;
  `POST add { roles: {id: "goalie"|"skater"} }`. Promoting a G+S waitlist row
  prompts too (`role`). No prompt on waitlist-add — matches the web.
  Candidates rows now carry `is_goalie_skater`.
- Roster tags: gold **G** (goalie), **ND** (night director), **AD** (assistant
  director — `is_assistant_director`, server `8d6fced`) on both the manage and
  player-facing rosters.

**Navigation & shell**
- **Persistent bottom bar** on every screen (`src/components/BottomBar.tsx`) —
  the native Tabs bar is hidden; a custom bar at the root drives it.
- **One flat header** for every Stack screen (`src/components/NavHeader.tsx`),
  killing iOS 26's glass bar-button capsule. Consistent "Back".
- Refresh on foreground (`focusManager` ↔ `AppState`) and on a foreground push
  (`addNotificationReceivedListener` → invalidate home / inbox / event).

**Form pickers** (`src/components/pickers.tsx`) — pure-JS calendar / time /
number dropdowns (`DateField` / `ClockField` / `NumberField` / `DateTimeField`;
`@react-native-community/datetimepicker` didn't work under Expo Go's New
Architecture). Used on new-event (date / puck drop / roster limit), event
settings, and schedule-invites. New-event now shows the **effective** preset
time/capacity, not the raw night defaults.

**Smaller UI**
- Login: "Keep me signed in" checkbox. App renamed "OBH Invites"; version/build
  footer.
- Manage tab bar: fixed 5-across, no horizontal scroll.
- Invite list: one-line rows, icon buttons (gold envelope / +2 / red ✕); batch-2
  controls hidden unless "Send in two batches" is on.
- Roster admin rows: single line, web pay rules (goalie / director / beer &
  whiskey guy exemptions), beer/wine icons instead of emoji.
- Gold text on the "Manage event" buttons.
- Native deps added (need a dev build, work in Expo Go): `react-native-svg`,
  `@react-native-community/slider`, `expo-print` / `expo-sharing` /
  `expo-file-system`.

## 2026-08-31 — website parity rollout (branch work, not shipped)

Server work is on `invite-server` branch `feature/mobile-director-roster`,
deployed to the **test** stack only. App work is on `main`. Not merged to
prod, not pushed to GitHub. Full detail in `SAVESTATE.md`.

**Expo Go boot fixes** (`e9c2408`…`7891014`)
- Pinned to **Expo SDK 54** (only Expo Go build available for the test iPhone).
- `app.json` cleanup; Expo Go-safe push code (lazy `require`, `pushSupported`).

**Restructure — director vs. player** (`180c691`…`d1fc248`)
- Split event screen into a player view (`event/[id]/index`) and a separate
  director "Manage event" screen (`event/[id]/manage`, 5 tabs).
- New-event form matches the web (night + optional puck drop + roster limit,
  pulls night defaults / presets). Create-next auto-dates to the night's
  next weekday.

**P0 parity items 1–7** (`b32d5fe`…`5a1d81d`)
1. Forgot password on the sign-in screen
2. Resend email verification (`VerifyBanner` on Home + Profile)
3. Guest RSVP (add / name guests; shown on the roster)
4. Per-event message thread — shared `src/components/chat/ChatThread.tsx`,
   also used by the boards; reactions w/ full emoji picker, edit/delete,
   email-the-group, unread badges
5. Invite-list management in Manage → Comms (send/resend, batch 2, remove)
6. League notices post & manage — president only (`app/notices.tsx`)
7. Skate-group members — director (`app/night/[id]/members.tsx`)
- Director-only screens reached from a "Director tools" section on Home.
- Profile rebuilt to match the web (all fields, metrics, inline edit, password
  reset). Message board redesigned RCS-style with night board art.
- Item 8 (iOS dev build so push works) — still blocked on Apple Developer login.

**UI cleanup batch** (`c2c3087`…`28e3955`)
- Home: Night status in a card; "Director tools" gold label outside it; Sign
  out as a button.
- Event: collapsible Roster / RSVP cards (`CollapsibleCard`); roster
  Yes/Waitlist/Maybe/No/No-reply tabs; RSVP locks after submit with a
  "Change RSVP" button.
- 12-hour times everywhere; `TimeField` free-text time entry.
- `KeyboardAwareScrollView` on the forms; `ChatThread` composer keyboard
  offset via `useHeaderHeight()`.
- "Back" header label; fixed-size message-board night tiles.

## 2026-08-27 — initial build

**Skeleton** (`81db9fa`)
- Expo SDK 53, Expo Router, React Query, TypeScript. Token auth via
  `expo-secure-store`. `src/api/` = fetch wrapper + typed endpoints.
- Screens: Login, Events list, Event detail + RSVP controls, director panel
  (edit message / send invites / send batch), create-next-event modal, Profile.

**Fixes found while getting it running**
- `react-jsx` + `ReactNode` types; dropped `React` namespace refs (`872dd2d`)
- `.npmrc` `legacy-peer-deps=true`; deps aligned to SDK 53 (`1c31dfd`, Mac)
- Login now waits for `/api/me/` to succeed before navigating in; API errors
  no longer dump raw HTML error pages (`181784e`)
- Event detail crash — leftover `useNavigation` / `useEffect` refs (`0e687ad`)

**Home + Messages tabs** (`1905f5d`)
- 4 tabs: Home · Events · Messages · Profile
- Home: league-notices banner, "your next skate" card, night-by-night list
  with need-skaters / need-goalies / full badges (`GET /api/home/`)
- Messages: board switcher (Main + your skate groups), post text or a photo
  (`expo-image-picker`), delete your own; directors delete any
- Profile: "Log out" moved into the header (always visible)
- Shared `EventCard` component

**Push notifications** (`0eb59be`, `cf84788`) — code in place, not yet testable
- `src/push.ts`: permission → Expo push token → `POST /api/push/register/`;
  unregister on logout. No-ops on simulator and in Expo Go without an EAS
  project id.
- `AuthContext` registers after login + on cold-start restore
- `app/_layout.tsx`: tapping a notification opens `/event/<eventId>`
- deps: `expo-notifications`, `expo-device`; `eas.json` build profiles stubbed
- **Remote push needs a development build** — Expo Go on SDK 53 can't get a
  token. See SAVESTATE.md for the build steps.
