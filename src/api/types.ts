// Shapes returned by the invite-server mobile API (invitations/api/serializers.py).
// Keep in sync with that module when the server changes.

export type RsvpStatus = "YES" | "NO" | "MAYBE" | "WAITLIST" | "NO_RESPONSE";
export type EventStatus = "DRAFT" | "OPEN" | "CLOSED" | "COMPLETED";

export interface Night {
  id: number;
  name: string;
  weekday: number; // 1=Sun … 7=Sat
  /** Night's board/header art, or null. Present on /api/boards/ and /api/nights/. */
  image_url?: string | null;
  /** Server 0.35.1+: the same art made for a dark tile (transparent, grey
   * edge, 256px), or null — fall back to image_url. */
  tile_image_url?: string | null;
  /** Server 0.35.1+: "Mon" / "Sundae" for under the board tile. */
  short_label?: string;
  /** Unread messages on this board for the caller. Present on /api/boards/. */
  unread?: number;
  // Present on GET /api/nights/ (the create-event picker); absent from board lists.
  default_time?: string | null;
  default_location?: string;
  default_capacity?: number | null;
  default_goalies_needed?: number | null;
  next_default_date?: string; // YYYY-MM-DD — next occurrence of weekday, today included
  default_preset?: {
    id: number;
    name: string;
    start_time: string | null;
    capacity: number | null;
  } | null;
}

/** GET /api/auth/signup/directors/ — the signup screen's approving-director picker. */
export interface SignupDirector {
  id: number;
  name: string;
}

/** POST /api/auth/signup/ — mirrors the website's OpenSignupForm fields exactly. */
export interface SignupBody {
  username: string;
  password: string;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  skill_assessment: "A" | "B" | "C" | "D";
  director_id: number;
}

export interface Me {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  is_director: boolean;
  is_president: boolean;
  /** Jersey requests list + Excel export (server 0.43.0): Equipment
   *  Manager, President, Site Director, admins. Absent on older servers. */
  can_manage_jerseys?: boolean;
  /** My Bender Box record (server 0.43.0); null with the Beta off. */
  bender?: BenderCareer | null;
  /** Bender Reports waiting on me to approve (server 0.43.0). */
  bender_reports_pending?: number;
  is_goalie: boolean;
  is_goalie_skater: boolean;
  is_non_playing: boolean;
  player_type: PlayerType;
  director_approved: boolean;
  email_verified: boolean;
  phone_number: string;
  /** Absent on servers that predate notification settings — hide the card. */
  notification_prefs?: NotificationPrefs;
  skill_assessment: string;
  join_year: number | null;
  metrics: MeMetrics;
  /** Server 0.40.5+: skate groups they can pick as their primary night. */
  primary_night_choices?: { id: number; name: string }[];
  /** Names are locked — this is the caller's own pending request (any
   * director), or null. See POST/DELETE /api/me/name-change/. */
  /** Server 0.42.0+: Beta switches on for this user, e.g. "team_breakdown".
   *  Absent on older servers = none. */
  beta_features?: string[];
  /** Server 0.42.0+: the ones still in Beta (on for chosen people) — show a
   *  BETA tag. On for everyone = released, no tag. */
  beta_tagged?: string[];
  /** Server 0.44.3+: the Site Director may set custom badges. */
  can_assign_badges?: boolean;
  pending_name_change: PendingNameChange | null;
  pending_username_change: PendingUsernameChange | null;
  /** Only present on GET /api/me/, not on the PATCH response. */
  profile_choices?: {
    player_type: ProfileChoice[];
    skill_assessment: ProfileChoice[];
  };
  /** Only present on the PATCH /api/me/ response. */
  email_reverification_sent?: boolean;
}

export interface PendingUsernameChange {
  id: number;
  username: string;
  created_at: string;
  expires_at: string;
}

export interface PendingNameChange {
  id: number;
  first_name: string;
  last_name: string;
  created_at: string;
  expires_at: string;
}

export type PlayerType = "non_playing" | "skater" | "goalie" | "goalie_skater";

export interface ProfileChoice {
  value: string;
  label: string;
}

export interface MeMetrics {
  years_in_obh: number | null;
  invited_count: number;
  yes_count: number;
  present_count: number;
  attendance_pct: number | null;
  beer_guy_count: number;
  whiskey_guy_count: number;
  invites_by_night: { name: string; count: number }[];
  /** Server 0.40.5+: the primary skate group (picked, or invited most) and
   *  its own counts. null = no night to show; absent on older servers. */
  primary_night?: { id: number; name: string; chosen: boolean } | null;
  primary?: {
    invited_count: number;
    yes_count: number;
    present_count: number;
    attendance_pct: number | null;
  } | null;
}

/** Push-notification preferences (Profile → Notifications). `all` on = every
 *  push; off = only the categories switched on. Emails are unaffected. */
export interface NotificationPrefs {
  all: boolean;
  invites: boolean;
  director_messages: boolean;
  president_messages: boolean;
  /** Server 0.35.0+: the caller's skate groups and whether each is muted.
   *  Absent on older servers — hide the "Skate groups" section. */
  nights?: NightMute[];
  /** Server 0.42.0+: Main board muted. Absent on older servers. */
  main_muted?: boolean;
  /** Server 0.42.0+: Directors board muted; null when not on that board. */
  directors_board_muted?: boolean | null;
}

export interface NightMute {
  id: number;
  name: string;
  muted: boolean;
}

/** PATCH /api/me/ notification_prefs: the switches, plus (0.35.0+) the
 *  full list of muted skate-group ids. */
export type NotificationPrefsPatch = Partial<Omit<NotificationPrefs, "nights" | "directors_board_muted">> & {
  muted_night_ids?: number[];
  directors_board_muted?: boolean;
};

export interface ProfilePatch {
  email?: string;
  /** One of their skate groups, or null for "invited most" (server 0.40.5+). */
  primary_night_id?: number | null;
  join_year?: number | null;
  phone_number?: string;
  skill_assessment?: string;
  player_type?: PlayerType;
  notification_prefs?: NotificationPrefsPatch;
}

export interface RosterStats {
  yes: number;
  no: number;
  maybe: number;
  waitlist: number;
  no_response: number;
  guest_yes: number;
  day_players: number;
  skaters: number;
  goalies: number;
  capacity: number | null;
  goalies_needed: number | null;
  skater_spots_open: number | null;
  goalie_spots_open: number | null;
  is_full: boolean;
  rsvp_locked: boolean;
  goalie_rsvp_locked: boolean;
  /** Server 0.40.0+: false = a non-skating event (party, golf outing). Its
   *  goalie numbers and skater_spots_open are null; open spots are in
   *  spots_open. Missing on older servers = a skate. */
  is_skating?: boolean;
  spots_open?: number | null;
}

export interface MyRsvp {
  status: RsvpStatus;
  is_goalie: boolean;
  guest_count: number;
  guests: RsvpGuest[];
  /** Server 0.40.0+: family coming to watch an away skate. */
  family_count?: number;
  is_beer_guy: boolean;
  is_whiskey_guy: boolean;
  responded_at: string | null;
  /** Server 0.34.3+: the late-change window, or null when no change of
   *  theirs could be a late drop. Absent on older servers. */
  late_change?: LateChange | null;
  /** Server 0.35.0+: they dropped late, aren't a Yes and still owe the fine
   *  — the note for switching No ↔ Maybe. Null otherwise; absent on older
   *  servers. */
  late_drop_owed?: LateDropOwed | null;
  /** Server 0.36.0+: promoted off the waitlist and not answered yet — the
   *  Confirm / Can't make it card replaces the RSVP buttons. Null otherwise;
   *  absent on older servers (their RSVP Yes/No answers it). */
  promotion?: PromotionInfo | null;
}

/** `my_rsvp.promotion` / Home `pending_promotions[]` — see src/promotion.ts. */
export interface PromotionInfo {
  pending: true;
  promoted_at: string;
  /** "You've been promoted to the roster for Thu Oct 16 · 8:30 PM. Can you make it?" */
  prompt: string;
  when_label: string;
  confirm_label: string;
  decline_label: string;
}

/** Home `pending_promotions[]` rows (server 0.36.0+). */
export interface PendingPromotion extends PromotionInfo {
  event_id: number;
  event_name: string;
}

/** `my_rsvp.late_drop_owed` — see src/lateChange.ts. */
export interface LateDropOwed {
  fee_amount: string;
  /** "You still owe the $20 late-change fee — only changing back to Yes clears it." */
  message: string;
}

/** `my_rsvp.late_change` — see src/lateChange.ts. */
export interface LateChange {
  hours: number;
  /** ISO datetimes: warn while now is between them. */
  window_start: string;
  starts_at: string;
  /** A drop now would owe the late-change fee. */
  fee: boolean;
  fee_amount: string;
}

export interface EventSummary {
  id: number;
  public_id: string;
  title: string;
  display_name: string;
  /** Bundled night logo for the skate-day card ("Monday"); "" = default. */
  logo_key?: string;
  date: string; // YYYY-MM-DD
  start_time: string | null; // HH:MM:SS
  location: string;
  status: EventStatus;
  night: { id: number; name: string; /** "Tuesday" (server 0.33+) */ weekday?: string } | null;
  roster: RosterStats;
  my_rsvp: MyRsvp | null;
  can_manage: boolean;
  /** Server archived it (6h after start) — shown read-only under "Recent".
   *  Optional: servers before the Recent-events fix don't send it. */
  is_past?: boolean;
  /** Custom events (server 0.40.0+; missing on older servers = a skate).
   *  is_skating false = a party / golf outing: no goalies or hockey, guests
   *  are a count. A skate somewhere else can carry arrive-by, directions,
   *  venue notes and a family count. directions_url falls back to a map
   *  search of the location (or "" for a home-rink skate). cost_per_person
   *  = a party's cost, or a skate's price when it isn't the usual one. */
  is_skating?: boolean;
  arrive_by?: string | null; // HH:MM:SS
  directions_url?: string;
  venue_notes?: string;
  allow_family?: boolean;
  cost_per_person?: string | null;
}

export interface RosterGuest {
  name: string;
  skill: string;
  present: boolean;
  paid: boolean;
}

export interface RosterEntry {
  player_id: number;
  name: string;
  status: RsvpStatus;
  is_goalie: boolean;
  is_director: boolean; // night's primary director
  /** The creator of a non-skating event (server 0.40.0+) — shown as "Host". */
  is_host?: boolean;
  is_assistant_director?: boolean; // night's assistant director
  /** The AD standing in for an ND who isn't on the roster ("Acting ND"),
   *  exempt like the ND. Server 0.34+; missing on older servers. */
  is_acting_director?: boolean;
  /** Approved in the last 14 days: the "New" tag (server 0.40.4+). */
  is_new?: boolean;
  /** Career Bender badge colour (the circled-B mark), or null; only for
   *  viewers with the Bender Box Beta on (server 0.43.0+). */
  bender_color?: string | null;
  pays: boolean; // false = goalie / director / beer-or-whiskey guy who's exempt
  /** Director's per-event pay override: "" (usual rule), "comp" or "charge".
   *  Server 0.34+ (missing before — then the control is hidden). */
  pay_override?: PayOverride;
  guest_count: number;
  guest_names: string[];
  /** Server 0.40.0+: family coming to watch an away skate. */
  family_count?: number;
  guests: RosterGuest[]; // director view only; [] otherwise
  is_beer_guy: boolean;
  is_whiskey_guy: boolean;
  present: boolean;
  paid: boolean;
  added_by_director: boolean;
  /** Gold/Black once a director publishes teams; null before (or for players not on a side). */
  team: "Gold" | "Black" | null;
  /** Borrowed from another skate group for this skate only (server 0.33+;
   *  missing on older servers). Shown to everyone as a "Borrowed" badge. */
  is_borrowed?: boolean;
  borrowed_from_name?: string;
  /** Late drop (Yes → No/Maybe inside the change window). Directors only;
   *  null / "" for players and for every other row. Server 0.34.3+
   *  (missing before — then Manage → Roster shows no late drops).
   *  `late_drop_label` = "6:15 PM (2h 24m before)", server-formatted local time. */
  late_drop_at?: string | null;
  late_drop_minutes_before?: number | null;
  late_drop_label?: string;
  /** The late drop's fine (server 0.35.0+, directors only): "owes" = the
   *  skate's price (`manage.skate_fee`), "waived" = the event's Settings →
   *  "Fine late drops" is off ("no fine"), "none" = exempt (goalie, ND,
   *  comped — "no fee"). null when not a late drop; missing on older
   *  servers. On a late-drop row `pays` = owes. */
  late_fine?: LateFine | null;
  /** Promoted off the waitlist, hasn't answered (server 0.36.0+, directors
   *  only): the roster's "Pending" badge. Missing on older servers. */
  promotion_pending?: boolean;
  /** The late drop is on the public Late Scratches board (server 0.36.0
   *  build 97+, directors only). Missing on older servers → no Post control. */
  late_drop_posted?: boolean;
  /** Directors: a Goalie & Skater they can move to the other side, and
   *  whether that side is at capacity (server 0.44.3+). */
  can_switch_side?: boolean;
  side_full?: boolean;
}

export type PayOverride = "" | "comp" | "charge";

export type LateFine = "owes" | "waived" | "none";

export interface DayPlayer {
  id: number;
  name: string;
  is_goalie: boolean;
  pays: boolean;
  /** See RosterEntry.pay_override. */
  pay_override?: PayOverride;
  present: boolean;
  paid: boolean;
  /** One score, interpreted by is_goalie: 0-3 goalie, 0-5 skater. Feeds
   *  Team Generator. Director view only — null for players. */
  rating_ppv: string | null;
  /** Server 0.38.0+: a spot a director is holding ("Reserved by Director").
   *  Counts toward the limit; no Present/Paid; not in the Team Generator. */
  is_reservation?: boolean;
  /** Directors only ("" for players). */
  reservation_note?: string;
  /** "Gold"/"Black" once teams are pushed (server 0.40.0+), else null. */
  team?: "Gold" | "Black" | null;
  /** Server 0.42.0+: an email guest who said Yes — shown as "guest". */
  is_guest?: boolean;
}

/** Someone with no account invited to a non-skating event by email
 *  (server 0.42.0). Directors only. */
export interface EmailGuest {
  id: number;
  name: string;
  email: string;
  status: "YES" | "NO" | "NO_RESPONSE";
  /** "Going" / "Can't make it" / "No reply" / "Not sent" / "Removed". */
  status_label: string;
  sent_at: string | null;
}

export interface EmailGuestList {
  guests: EmailGuest[];
  /** False once the event is over, closed or archived: no adding/sending. */
  open: boolean;
  /** POST only: whether the invite email went out. */
  sent?: boolean;
}

export interface WaitlistEntry {
  waitlist_id: number;
  player_id: number;
  name: string;
  is_goalie: boolean;
  /** Present on GET /events/<id>/candidates/ rows; true ⇒ prompt Goalie/Skater
   *  before promoting. Not sent on EventDetail.waitlist. */
  is_goalie_skater?: boolean;
  created_at: string;
}

export type PenaltySeverity = "MINOR" | "MAJOR";

export interface PenaltyBoxEntry {
  id: number;
  player_id: number;
  name: string;
  severity: PenaltySeverity;
  delay_hours: number;
  reason: string;
  eligible_at: string | null;
  is_active: boolean;
}

export interface Taunt {
  id: number;
  author: string;
  author_id: number;
  mine: boolean;
  /** The Bender Box (server 0.43.0): the author or a director may delete. Older
   *  payloads leave it out: fall back to `mine`. */
  can_delete?: boolean;
  text: string;
  created_at: string;
}

/** One player's stay in the Bender Box (server 0.43.0, Beta shame_box). */
export interface ShameBoxEntry {
  id: number;
  player_id: number;
  name: string;
  is_me: boolean;
  reason: string;
  days: number;
  sent_by: string;
  created_at: string;
  ends_at: string;
  /** "3 days left", "5h left", "Released", "Time served" */
  time_left: string;
  is_active: boolean;
  chirp_count: number;
  can_release: boolean;
  /** The day of the Bender, from an approved report (server 0.43.0). */
  infraction_date?: string | null;
  /** Waiting its turn behind another stay (server 0.43.0). */
  is_queued?: boolean;
  starts_at?: string | null;
  career?: BenderCareer;
  /** Only on GET /api/shame-box/<id>/ */
  can_taunt?: boolean;
  taunts?: Taunt[];
}

export interface ShameBox {
  title: string;
  entries: ShameBoxEntry[];
  /** Last week's Bender of the Week, shown all this week (server 0.43.0). */
  bender_of_week?: BenderOfWeek | null;
  /** Queued stays, soonest first (server 0.43.0). */
  up_next?: ShameBoxEntry[];
  can_report?: boolean;
  can_send: boolean;
  durations: { days: number; label: string }[];
  reason_max: number;
}

/** Active penalty-box entry as seen by any player on the event (top-level
 *  EventDetail.penalty_box) — carries chirps + whether the viewer may chirp. */
export interface PlayerPenaltyEntry {
  id: number;
  player_id: number;
  name: string;
  is_me: boolean;
  severity: PenaltySeverity;
  reason: string;
  eligible_at: string | null;
  can_taunt: boolean;
  taunts: Taunt[];
}

/** A late drop a director posted to the public Late Scratches board
 *  (EventDetail.late_scratches, server 0.36.0 build 97+). Never carries money.
 *  `label` = "Dropped Tue 6:15 PM · 2h 24m before". `id` = the invitation. */
export interface LateScratchEntry {
  id: number;
  player_id: number;
  name: string;
  is_me: boolean;
  status: RsvpStatus;
  dropped_at: string;
  drop_label: string;
  lead: string;
  label: string;
  can_taunt: boolean;
  taunts: Taunt[];
}

export interface MyPenalty {
  in_box: boolean;
  eligible_at: string | null;
  severity: PenaltySeverity;
  reason: string;
}

export interface InviteeEntry {
  player_id: number;
  name: string;
  status: RsvpStatus;
  sent_at: string | null;
  /** Server 0.38.0+: not in this skate's group — their group ("" if a member). */
  from_group?: string;
  /** Its short label ("Thu"). */
  from_group_short?: string;
}

/** Director-only extras on EventDetail. `null` for non-directors. */
export interface EventManage {
  title: string;
  director_notes: string;
  notes: string;
  date: string;
  rsvp_change_warning_hours: number | null;
  /** Settings → "Fine late drops", next to the warning hours (server
   *  0.35.0+; missing on older servers → the switch is hidden). */
  fine_late_drops?: boolean;
  /** The skate's price in dollars — also the late-drop fine (server 0.35.0+). */
  skate_fee?: number;
  whiskey_guy_pays: boolean;
  /** The directions link as the director typed it (server 0.40.0+); the
   *  event's own directions_url adds a map fallback. Missing on older
   *  servers → the venue fields are hidden. */
  directions_url?: string;
  invite_header_image: string | null;
  invites_send_at: string | null;
  batch_invites_enabled: boolean;
  batch_invites_delay_hours: number;
  batch_invites_send_at: string | null;
  batch_invites_sent_at: string | null;
  batch_invitee_ids: number[];
  invitees: InviteeEntry[];
  penalty_box: PenaltyBoxEntry[];
  /** Locker Room Health for the players going (server 0.44.0+; missing → hidden). */
  locker_room?: LockerRoomHealth;
  /** Show "Borrow a Goalie or Skater" (server 0.33+; missing → hide it). */
  can_borrow?: boolean;
  /** Director-reserved spots (server 0.38.0+; missing → no Reserve mode). */
  can_reserve?: boolean;
  /** Server 0.38.0+: for the "Only newly added / Send to all" prompt. */
  invite_send_counts?: { sent_before: boolean; all: number; new: number };
  /** Server 0.39.0+: "Add N and send now" (true once invites are out). */
  can_add_and_send?: boolean;
}

/** The viewer's "You're filling in for <Night>" card (server 0.33+). */
export interface MyBorrow {
  night_name: string;
  borrowed_from_name: string;
  added_by_name: string;
}

export interface EventDetail extends EventSummary {
  director_message: string;
  director_message_updated_at: string | null;
  capacity: number | null;
  goalies_needed: number | null;
  allow_guests: boolean;
  auto_waitlist_enabled: boolean;
  rsvp_locked: boolean;
  goalie_rsvp_locked: boolean;
  beer_guy_enabled: boolean;
  whiskey_guy_enabled: boolean;
  invites_sent_at: string | null;
  players: RosterEntry[];
  day_players: DayPlayer[];
  /** Server 0.42.0+: the caller can email-invite guests (non-skating event
   *  they manage). Absent on older servers — no Guests card. */
  can_invite_guests?: boolean;
  waitlist: WaitlistEntry[]; // director view only; [] for players
  messages_unread: number; // unseen director posts on the event thread
  team_assignment: TeamAssignment | null; // set once a director publishes teams
  penalty_box: PlayerPenaltyEntry[]; // active entries + chirps, visible to all
  my_penalty: MyPenalty | null; // the viewer's own box status, or null
  /** Late Scratches board (server 0.36.0 build 97+; missing → no card). */
  late_scratches?: LateScratchEntry[];
  /** Set while the viewer is on that board. */
  my_late_scratch?: { on_board: boolean } | null;
  night_directors: { id: number; name: string }[]; // [] if none / can't message
  manage: EventManage | null; // director view only; null for players
  notices?: string[]; // present on the RSVP response
  my_borrow?: MyBorrow | null; // set when the viewer was borrowed onto this skate
  /** Server 0.36.0+: the skate's header art (event upload → night upload →
   *  night logo → default), same as the invite email. */
  header_image_url?: string | null;
  /** Goalie & Skater on a Yes (server 0.44.3): the side they can switch
   *  to and whether it's full (switching then means its waitlist). */
  rsvp_switch?: { to: "goalie" | "skater"; waitlist: boolean } | null;
  /** Present on a `borrow` roster action's response. */
  borrow_result?: { name: string; role: "goalie" | "skater"; pushed: boolean };
  /** Present on a `make_permanent` response: false = already a member. */
  joined?: boolean;
}

/** A player a director can add to an event, from GET /events/<id>/candidates/.
 *  `is_goalie_skater` true ⇒ prompt Goalie/Skater before adding to the roster. */
export interface Candidate {
  id: number;
  name: string;
  is_goalie: boolean;
  is_goalie_skater: boolean;
}

export interface EventCandidates {
  addable: Candidate[];
  /** Server 0.38.0+: everyone not yet invited (other groups come in as Borrowed). */
  invitable: Candidate[];
  waitlist: WaitlistEntry[];
  /** Server 0.38.0+: skate groups for the invite picker, this skate's first. */
  invite_groups?: { id: number | null; name: string; member_ids: number[]; members?: { id: number; name: string }[] }[];
  /** Server 0.38.0+: already on the invite list (not shown in the picker). */
  invited_ids?: number[];
  /** Server 0.38.0+: this skate's own group — hidden in the picker unless searching. */
  own_group_id?: number | null;
}

/** Body for POST /events/<id>/roster/ — one director roster edit. */
export type RosterAction =
  | {
      action: "add";
      player_ids: number[];
      to?: "roster" | "waitlist";
      /** Goalie/Skater choice per Goalie&Skater player (id → role). */
      roles?: Record<string, "goalie" | "skater">;
    }
  | { action: "add_invites"; player_ids: number[] }
  /** Server 0.39.0+ (only when manage.can_add_and_send). */
  | { action: "add_invites_send"; player_ids: number[] }
  | { action: "remove_invite"; player_id: number }
  | { action: "add_batch"; player_ids: number[] }
  | { action: "remove_batch"; player_id: number }
  | { action: "send_invite"; player_id: number }
  | { action: "remove"; player_id: number }
  | {
      action: "promote";
      waitlist_id?: number;
      player_id?: number;
      /** Goalie/Skater choice for a Goalie&Skater player being promoted. */
      role?: "goalie" | "skater";
    }
  | { action: "reorder_waitlist"; waitlist_id: number; direction: "up" | "down" }
  | { action: "set_present"; present: boolean; player_id?: number; day_player_id?: number }
  | { action: "set_paid"; paid: boolean; player_id?: number; day_player_id?: number }
  /** Director's per-event "Comp" control (server 0.34+). */
  | { action: "set_pay_override"; pay_override: PayOverride; player_id?: number; day_player_id?: number }
  /** Post a late drop to the Late Scratches board / take it off (server 0.36.0 b97+). */
  | { action: "set_late_drop_posted"; player_id: number; posted: boolean }
  | {
      action: "add_day_player";
      name: string;
      email?: string;
      is_goalie?: boolean;
      /** 0-3 goalie / 0-5 skater; omitted → server default (2.0 / 3.0). */
      rating_ppv?: number | string;
    }
  | {
      action: "edit_day_player";
      day_player_id: number;
      name?: string;
      email?: string;
      is_goalie?: boolean;
      rating_ppv?: number | string;
    }
  | { action: "remove_day_player"; day_player_id: number }
  | { action: "set_beer_guy"; player_id: number | null }
  | { action: "set_whiskey_guy"; player_id: number | null }
  | { action: "switch_side"; player_id: number; to: "goalie" | "skater" }
  | { action: "guest_present"; player_id: number; guest_index: number; present: boolean }
  | { action: "guest_paid"; player_id: number; guest_index: number; paid: boolean }
  | { action: "remove_guest"; player_id: number; guest_index: number }
  /** A player from another skate group, this skate only (server 0.33+). */
  | { action: "borrow"; player_id: number; role: "goalie" | "skater" }
  /** A borrowed player joins this skate group for good. */
  | { action: "make_permanent"; player_id: number }
  /** Director-reserved spots (server 0.38.0+). */
  | { action: "reserve_spots"; count: number; is_goalie?: boolean; note?: string }
  | { action: "release_reservation"; day_player_id: number }
  | { action: "fill_reservation"; day_player_id: number; player_id: number };

export interface NightMember {
  id: number;
  name: string;
  is_goalie: boolean;
  is_goalie_skater: boolean;
}

export interface NightMembersResponse {
  night: { id: number; name: string };
  members: NightMember[];
  addable: NightMember[];
}

export interface EventPreset {
  id: number;
  night_id: number;
  name: string;
  is_default: boolean;
  start_time: string | null;
  capacity: number | null;
  rsvp_change_warning_hours: number | null;
  beer_guy_enabled: boolean;
  whiskey_guy_enabled: boolean;
  whiskey_guy_pays: boolean;
  roster_player_ids: number[];
}

export interface SendInvitesResult {
  created: number;
  notified: number;
  roster: RosterStats;
}

export interface RsvpGuest {
  name: string;
  skill: "A" | "B" | "C" | "D";
}

export interface RsvpBody {
  status: "YES" | "NO" | "MAYBE";
  is_goalie?: boolean;
  guest_count?: number;
  guests?: RsvpGuest[];
  beer_guy?: boolean;
  whiskey_guy?: boolean;
  /** Server 0.40.0+: family coming to watch (allow_family skates). */
  family_count?: number;
}

export interface LeagueNotice {
  id: number;
  message: string;
  is_active: boolean;
  sort_order: number;
}

export interface HomeNight {
  id: number;
  name: string;
  weekday: number;
  next_event: EventSummary | null;
}

/** Published Team Generator result for the viewer, on /api/home/ and
 *  /api/events/<id>/. `null` unless a director has published teams for that
 *  event AND the viewer is on one of the sides. */
export interface TeamAssignment {
  event_id: number;
  team: "Gold" | "Black";
  jersey: string; // "Wear your gold jersey." / "Wear a dark shirt."
  published_at: string;
  moved_from: "Gold" | "Black" | null; // set when a re-push changed your team
}

export interface HomeData {
  notices: LeagueNotice[];
  next_skate: EventSummary | null;
  nights: HomeNight[];
  custom_events: EventSummary[];
  team_assignment: TeamAssignment | null; // for the viewer's NEXT skate only
  /** Newest post on the next skate's night board from the last 24h, for the
   *  skate-day card. null = none / not a member of that board. `at` = Unix seconds. */
  next_skate_board_message?: { author: string; text: string; at: number } | null;
  /** Newest version submitted to the App/Play Store — see
   *  SiteConfiguration.latest_app_version. "" when nothing's configured.
   *  Since 1.6.0 only the fallback for servers without /api/app-version/. */
  latest_app_version: string;
  /** Server 0.36.0+: waitlist promotions to answer — the Home card. */
  pending_promotions?: PendingPromotion[];
}

/** GET /api/app-version/ (server 0.33+): newest version per platform. iOS =
 *  Site configuration "Latest app version", Android = "Android app version".
 *  "" = not configured. */
export interface AppVersions {
  ios: string;
  android: string;
}

export interface MessageReaction {
  emoji: string;
  count: number;
  mine: boolean;
  /** Who reacted, "You" first (server 0.44.3; DMs had it already). Older
   *  servers leave it out of board and event messages. */
  names?: string[];
}

/** Shape shared by the message boards and per-event threads. */
export interface ChatMessage {
  id: number;
  body: string;
  image_url: string | null;
  author_id: number;
  author_name: string;
  author_is_director: boolean;
  /** Career Bender circled-B colour, or null (server 0.43.0+). */
  author_bender_color?: string | null;
  created_at: string;
  mine: boolean;
  can_delete: boolean;
  can_edit: boolean;
  reactions: MessageReaction[];
  /** @-mentions on this post (board messages only; [] elsewhere). */
  mentions?: { id: number; name: string }[];
  /** The post this one replies to (board messages, server 0.41.0+); null or
   *  missing when it isn't a reply. */
  reply_to?: ReplyQuote | null;
}

/** What a reply shows of the post it answers. `deleted` = that post is gone
 *  (`id` is then null). `body` is one line, already cut short. */
export interface ReplyQuote {
  id: number | null;
  author_id: number | null;
  author_name: string;
  body: string;
  has_image: boolean;
  deleted: boolean;
}

export type BoardMessage = ChatMessage;
export type EventMessage = ChatMessage;

export interface EventMessagesResponse {
  reaction_choices: string[];
  emoji_groups: EmojiGroup[];
  unread: number;
  messages: EventMessage[];
}

export interface EmojiGroup {
  title: string;
  emoji: string[];
}

/** A message board: a skate group's night id, null = Main, "directors" =
 *  the Director board (server 0.41.0+, directors only). */
export type BoardId = number | "directors" | null;

export interface BoardsResponse {
  boards: Night[];
  unread_main: number;
  /** Server 0.41.0+: the Director board for directors, null for players;
   *  missing on older servers. */
  directors_board?: { unread: number } | null;
  unread_total: number;
}

export interface MessagesResponse {
  board: { id: number | "directors"; name: string } | null;
  reaction_choices: string[];
  emoji_groups: EmojiGroup[];
  can_email: boolean;
  /** Server 0.41.0+: the server takes `reply_to`, so the app offers Reply. */
  can_reply?: boolean;
  unread_total: number;
  messages: BoardMessage[];
}

/** null board = the Main site-wide board. */
export interface NewMessage {
  body: string;
  board: BoardId;
  /** local file uri from expo-image-picker */
  imageUri?: string;
  /** director only — also email the board's members */
  notify?: boolean;
  /** ids of @-mentioned board members */
  mentionIds?: number[];
  /** the post this one replies to (server 0.41.0+) */
  replyTo?: number;
}

export interface EditMessage {
  id: number;
  body?: string;
  imageUri?: string;
  mentionIds?: number[];
}

/** POST /api/events/non-skating/ (server 0.40.0+, Admins + Presidents):
 *  a party / golf outing. Times are "HH:MM". */
export interface NonSkatingEventBody {
  title: string;
  date: string;
  start_time: string;
  location: string;
  arrive_by?: string;
  directions_url?: string;
  venue_notes?: string;
  capacity?: number;
  skate_fee?: number;
  allow_guests: boolean;
  notes?: string;
}

export interface CreateNextEventBody {
  night_id: number | null;
  base_date?: string;
  start_time?: string;
  capacity?: number;
}

export interface EventPatchBody {
  title?: string;
  director_message?: string;
  director_notes?: string;
  notes?: string;
  date?: string;
  start_time?: string | null;
  location?: string;
  capacity?: number | null;
  goalies_needed?: number | null;
  rsvp_change_warning_hours?: number | null;
  /** Server 0.35.0+ only — send just when `manage.fine_late_drops` exists. */
  fine_late_drops?: boolean;
  /** Server 0.35.0+ only — send just when `manage.skate_fee` exists. */
  skate_fee?: number;
  allow_guests?: boolean;
  beer_guy_enabled?: boolean;
  whiskey_guy_enabled?: boolean;
  whiskey_guy_pays?: boolean;
  auto_waitlist_enabled?: boolean;
  rsvp_locked?: boolean;
  goalie_rsvp_locked?: boolean;
  batch_invites_enabled?: boolean;
  batch_invites_delay_hours?: number;
  /** Venue details — server 0.40.0+ only (send just when manage.directions_url exists). */
  arrive_by?: string | null;
  directions_url?: string;
  venue_notes?: string;
  allow_family?: boolean;
}

// ---- Player directory + skill ratings (director) ---------------------

export interface SkillRatings {
  hockey_sense: number;
  skating: number;
  defense: number;
  offense: number;
  goalie: number;
  /** Effort 0-5, 0 = not rated. Its own value, not part of the PPV (server
   *  0.42.0+, Beta "effort"; missing before). */
  effort?: number;
  /** Locker Room (server 0.44.0+): "last_out" / "one_done" / "bolt", "" = Unrated. */
  locker_room?: string;
  ppv: number;
  /** false = Not rated (no rating for this night, or a 0.00 PPV). */
  rated: boolean;
}

/** A Global Score (or Global Goalie Score). `score` null = Not rated. */
export interface GlobalScore {
  score: number | null;
  /** How it was reached: "one rated night" / "average of both nights" / … */
  rule: string;
  nights: { name: string; value: number }[];
}

export type PlayerTypeTag = "skater" | "goalie" | "goalie_skater" | "non_playing";

export interface PlayerRow {
  id: number;
  name: string;
  profile_id: string;
  is_goalie: boolean;
  player_type: PlayerTypeTag;
  /** Approved in the last 14 days: the "New" tag (server 0.40.4+). */
  is_new?: boolean;
  /** That night's ratings when ?night= is set (all 0, rated false otherwise). */
  ratings: SkillRatings;
  rating_source: "night" | "none";
  global_score: number | null;
  global_goalie_score: number | null;
  /** Server 0.39.3+, non-playing members only: their title, shown instead
   *  of a PPV ("🏒 Front Office" until a director sets one). */
  member_title?: string;
  /** What a director typed ("" = the default). */
  member_title_raw?: string;
  /** Server 0.38.0+ sort fields (#6/#7). ISO dates; null = none. */
  join_date?: string | null;
  last_skated?: string | null;
  /** Position of the player's first skate group in the usual order (999 = none). */
  group_rank?: number;
  /** Server 0.44.3+: the list's dots — rated or not, never the value.
   *  effort / locker_room only when the viewer has that Beta; null for
   *  non-playing members (they show member_title). */
  dots?: RatingDots | null;
}

export interface RatingDots {
  ppv: boolean;
  effort?: boolean;
  /** "last_out" / "one_done" / "bolt", "" = Not rated. */
  locker_room?: string;
}

export interface PlayersResponse {
  /** Server 0.38.0+: the sort options, default first. */
  sorts?: { key: string; label: string }[];
  night: { id: number; name: string } | null;
  nights: { id: number; name: string }[];
  players: PlayerRow[];
}

export interface PlayerNightRow {
  id: number;
  name: string;
  ratings: SkillRatings;
  rating_source: "night" | "none";
  can_edit: boolean;
}

/** A custom badge beside a name (server 0.44.3+, owner 2026-12-15). */
export interface CustomBadge {
  text: string;
  kind: "letter" | "word" | "emoji";
  /** "" = none; "circle" only for a single letter. */
  border: "" | "circle" | "pill";
  /** #RRGGBB: text and border (an emoji keeps its own colours). */
  color: string;
}

export interface BadgesResponse {
  /** Keyed by user id (as a string). */
  badges: Record<string, CustomBadge>;
  colors: string[];
}

export interface PlayerDetail {
  /** Server 0.44.3+: their custom badge, or null. */
  badge?: CustomBadge | null;
  id: number;
  name: string;
  profile_id: string;
  is_goalie: boolean;
  is_goalie_skater: boolean;
  player_type: PlayerTypeTag;
  /** Approved in the last 14 days: the "New" tag (server 0.40.4+). */
  is_new?: boolean;
  /** Server 0.39.3+, non-playing members only (see PlayerRow). */
  member_title?: string;
  member_title_raw?: string;
  join_year: number | null;
  years_in_obh: number | null;
  skill_assessment: string;
  phone_number: string;
  /** Retired per-player ratings — always null now. */
  global_ratings: null;
  global_score: GlobalScore;
  /** Goalies only. */
  global_goalie_score: GlobalScore | null;
  metrics: MeMetrics;
  /** Bender Box record (server 0.43.0); null without the Beta. */
  bender?: BenderCareer | null;
  nights: PlayerNightRow[];
}

export interface RatingPatch {
  night_id: number;
  hockey_sense?: number;
  skating?: number;
  defense?: number;
  offense?: number;
  goalie?: number;
  /** Server 0.42.0+ (Beta "effort"). */
  effort?: number;
  /** Server 0.44.0+: "last_out" / "one_done" / "bolt", "" = Unrated. */
  locker_room?: string;
}

// ---- Team Generator (director) --------------------------------------

export interface TeamEvent {
  id: number;
  display_name: string;
  date: string;
  start_time: string | null;
  status: string;
  /** Server 0.36.0+: the skate's header art (the invite email's image) for
   *  the team sheet PDF. Missing on older servers. */
  header_image_url?: string | null;
}

export interface TeamHistoryPlayer {
  id: number | string | null;
  name: string;
  ppv: number | null;
  is_goalie: boolean;
}

export interface TeamHistoryGoalie {
  id: number | string | null;
  name: string;
  weight: number | null;
}

export interface TeamHistoryEntry {
  id: number;
  event_id: number;
  event_name: string;
  night: string | null;
  created_at: string;
  created_by: string;
  note: string;
  gold_players: TeamHistoryPlayer[];
  black_players: TeamHistoryPlayer[];
  gold_goalie: TeamHistoryGoalie;
  black_goalie: TeamHistoryGoalie;
  balanced: boolean;
  published_at: string | null; // set on the split that's currently live to players
}

/** One row of the shared lineup (server 0.34+, GET /api/teams/events/<id>/lineup/). */
export interface TeamLineupPlayer {
  /** "123" (profile id), "guest_<inv>_<n>" or "day_<id>" — always a string. */
  id: string;
  name: string;
  /** Server 0.44.3+: the player's user id, for the custom badge (null for guests). */
  user_id?: number | null;
  is_goalie: boolean;
  present: boolean;
  ppv: number;
  /** The four skater skills (0-5) behind the PPV — the bar behind the name
   *  (server 0.42.0+; missing before → no bar). */
  skills?: { hockey_sense: number; skating: number; defense: number; offense: number };
  goalie_rating: number;
  /** What they balance at: goalie rating in a goalie slot, skater PPV otherwise. */
  rating: number;
  team: "Gold" | "Black" | null;
  /** In a goalie slot (then `team` is null). */
  slot: "Gold" | "Black" | null;
  locked: boolean;
  /** RSVP'd after the teams were made — the server added them to the smaller team. */
  is_new: boolean;
  /** Promoted off the waitlist, not confirmed yet — shown with a "?"
   *  (server 0.36.0+; missing before). */
  pending?: boolean;
  /** Effort 0-5, null = not rated (server 0.42.0+, Beta "effort"). Never
   *  part of the balancing — the bar behind the name and the team total. */
  effort?: number | null;
}

export interface TeamLineupGoalie {
  id: string;
  name: string;
  /** Server 0.44.3+: for the custom badge (null for guests). */
  user_id?: number | null;
  rating: number;
  pending?: boolean;
  /** Effort 0-5, null = not rated (server 0.42.0+, Beta "effort"). */
  effort?: number | null;
}

/** The event's one lineup, shared by the website and the app (server 0.34+).
 *  Every edit sends `version`; a stale one gets 409 + the current lineup. */
export interface TeamLineup {
  event_id: number;
  version: number;
  updated_by: string;
  updated_at: string | null;
  balanced: boolean;
  locked: boolean;
  locked_by: string;
  locked_at: string | null;
  published_at: string | null;
  present_only: boolean;
  roster_count: number;
  present_count: number;
  /** Roster order. */
  players: TeamLineupPlayer[];
  gold: string[];
  black: string[];
  gold_goalie: TeamLineupGoalie | null;
  black_goalie: TeamLineupGoalie | null;
  gold_total: number;
  black_total: number;
  pairs: [string, string][];
  splits: [string, string][];
  pair_names: Record<string, string>;
}

export interface TeamLineupVersion {
  version: number;
  updated_by: string;
  updated_at: string | null;
}

/** POST /api/teams/events/<id>/lineup/ — one edit (plus `version`). */
export type TeamLineupAction =
  | { action: "balance" | "refresh" | "clear_locks" | "clear_pairs_splits" }
  | { action: "swap_teams" | "swap_goalies" | "lock_teams" | "unlock_teams" }
  | { action: "move"; player: string; team?: "Gold" | "Black" }
  | { action: "set_lock"; player: string; locked: boolean }
  | { action: "pair_add" | "pair_remove" | "split_add" | "split_remove"; a: string; b: string }
  | { action: "present_only"; on: boolean };

export interface TeamLineupPublishResult extends TeamHistoryEntry {
  recipients: number;
  notified: number;
  lineup: TeamLineup;
}

// ---- Player approval queue (director) ------------------------------

export interface PendingApproval {
  profile_id: number;
  user_id: number;
  name: string;
  email: string;
  sponsor: string;
  /** The approving director's user id (server 0.40.8+): groups the list. */
  sponsor_id?: number | null;
  account_ready: boolean;
  /** Server 0.33+: this user may resend the setup link (sponsor or admin,
   *  setup unfinished). Absent on older servers → no Resend button. */
  can_resend?: boolean;
  /** Server 0.40.5+: when an unfinished site invite runs out (ISO); the
   *  account is deleted after it. null/absent otherwise. */
  invite_expires_at?: string | null;
}

/** GET /api/approvals/invite/ (server 0.33+). */
export interface SiteInviteOptions {
  can_choose_director: boolean;
  directors: { id: number; name: string }[];
  default_director_id: number;
}

export interface SiteInviteResult {
  email: string;
  /** "sent" | "exists" | "invalid" | "other_director" (string: newer servers may add more). */
  status: string;
  message: string;
}

export interface SiteInviteResponse {
  results: SiteInviteResult[];
  sent: number;
  director: { id: number; name: string };
  pending: PendingApproval[];
}

export interface SiteInviteResendResponse {
  sent: boolean;
  detail: string;
  pending: PendingApproval[];
}

export interface PendingUsernameChangeApproval {
  id: number;
  user_id: number;
  name: string;
  current_username: string;
  proposed_username: string;
  created_at: string;
  expires_at: string;
}

export interface PendingNameChangeApproval {
  id: number;
  user_id: number;
  name: string;
  current_first_name: string;
  current_last_name: string;
  proposed_first_name: string;
  proposed_last_name: string;
  created_at: string;
  expires_at: string;
}

// ---- Polls (player) ------------------------------------------------

export interface PollChoice {
  id: number;
  text: string;
}

export interface PollQuestion {
  id: number;
  text: string;
  my_choice_id: number | null;
  choices: PollChoice[];
}

/** A skate group a poll is for (server 0.36.0+). */
export interface PollNight {
  id: number;
  name: string;
  short_label: string;
}

export interface Poll {
  id: number;
  title: string;
  description: string;
  closes_at: string | null;
  total_q: number;
  answered_q: number;
  all_answered: boolean;
  dismissed: boolean;
  /** Server 0.36.0+: [] = everyone (Global). Missing on older servers. */
  nights?: PollNight[];
  /** "Everyone" or "Monday Mules, Thursday Night". */
  audience_label?: string;
  /** Server 0.36.2+: true = directors can see who picked what ("Names shown"). */
  show_names?: boolean;
  questions: PollQuestion[];
}

/** GET /api/polls/closed/ rows and /api/polls/<id>/results/ (server 0.36.0+):
 *  a closed poll's results for the players who could vote. */
export interface ClosedPoll {
  id: number;
  title: string;
  description: string;
  closes_at: string | null;
  created_at: string;
  nights: PollNight[];
  audience_label: string;
  questions: (PollResultQuestion & { my_choice_id: number | null })[];
}

// ---- Direct messages / inbox (player) ----------------------------

export interface DMConversation {
  user_id: number | null; // null = OBH system notifications
  name: string;
  is_system: boolean;
  last_body: string;
  last_at: string;
  unread: number;
}

export interface DMMessage {
  id: number;
  body: string;
  mine: boolean;
  is_system: boolean;
  author: string;
  created_at: string;
  edited_at: string | null;
  can_edit: boolean;
  event_id: number | null;
  reactions: MessageReaction[];
}

export interface DMThread {
  other_id?: number;
  other_name: string;
  is_system: boolean;
  can_reply?: boolean;
  reaction_choices?: string[];
  messages: DMMessage[];
}

// ---- Poll authoring (director) -----------------------------------

export interface PollSummary {
  id: number;
  title: string;
  status: "ACTIVE" | "CLOSED";
  is_open: boolean;
  question_count: number;
  total_votes: number;
  created_at: string;
  closes_at: string | null;
  nights?: PollNight[];
  audience_label?: string;
  /** Server 0.36.2+. */
  show_names?: boolean;
}

/** GET /api/director/polls/. `pickable_nights` / `can_create_global` are
 *  server 0.36.0+ — absent before, so the app hides the group picker. */
export interface ManagePollsResponse {
  polls: PollSummary[];
  pickable_nights?: PollNight[];
  can_create_global?: boolean;
}

export interface PollResultChoice {
  id: number;
  text: string;
  count: number;
  pct: number;
  /** Director results of a Names shown poll (server 0.36.2+): "Last, First" A-Z. */
  voters?: string[];
}

export interface PollResultQuestion {
  id: number;
  text: string;
  total: number;
  choices: PollResultChoice[];
}

export interface PollResults {
  id: number;
  title: string;
  description: string;
  status: "ACTIVE" | "CLOSED";
  is_open: boolean;
  closes_at: string | null;
  nights?: PollNight[];
  audience_label?: string;
  /** Server 0.36.2+: Names shown (true) or Anonymous. */
  show_names?: boolean;
  questions: PollResultQuestion[];
  /** Present when the request asked to notify (server 0.36.0+). */
  notified?: { recipients: number; emailed: number; pushed: number };
}

export interface NewPoll {
  title: string;
  description?: string;
  closes_at?: string | null;
  questions: { text: string; choices: string[] }[];
  /** Server 0.36.0+: [] / missing = everyone. Older servers ignore it. */
  night_ids?: number[];
  /** Server 0.36.0+: email + push + inbox to everyone who can vote. */
  notify?: boolean;
  /** Server 0.36.2+: Names shown (directors see who picked what). Default Anonymous. */
  show_names?: boolean;
}

/** GET /api/directors/ (server 0.38.0+): who the Skate Directors are and
 *  which skate groups each runs. */
export interface DirectoryEntry {
  id: number;
  name: string;
  role: "Director" | "President" | "Site Director";
  nights: { id: number; name: string; role: "Night Director" | "Assistant Director" | "Director" }[];
  email: string;
  phone: string;
}

/** GET /api/home-ads/ (server 0.38.1+): uploaded picture/GIF ads for the top
 *  of Home, from Admin → Home page ads ("Show on" App or Both). */
export interface HomeAdItem {
  id: number;
  name: string;
  image_url: string;
  link_url: string;
  alt_text: string;
  /** Changes on "Show again to everyone". */
  key: string;
  /** How long x hides it; 0 = this app session. */
  hide_seconds: number;
}

/** GET /api/branding/ (server 0.38.2+): the website's current header and Home
 *  hero picks; null = use the app's built-in image. */
export interface Branding {
  header_url: string | null;
  hero_url: string | null;
}

// ---- Jersey orders (server 0.43.0) ----------------------------------

export interface JerseyOptions {
  jersey_sizes: string[];
  sock_sizes: string[];
  shell_sizes: string[];
  /** For the manager screen; players don't pick a letter. */
  captain_letters: string[];
  patches: { id: number; name: string }[];
  name_max: number;
  /** Whether the form offers socks / shells (server 0.44.0+; missing = show). */
  offer_socks?: boolean;
  offer_shells?: boolean;
  /** Sock colours players can pick, e.g. ["Black"] or ["Black", "Gold"] (0.44.0+). */
  sock_colors?: string[];
  /** Equipment Manager's prices, "85.00" or null (server 0.44.0+). */
  prices?: JerseyPrices;
  estimate_note?: string;
  /** Numbers that aren't allowed (server 0.44.1+; older: 99 only). */
  blocked_numbers?: BlockedJerseyNumber[];
}

/** A number players can't pick, with its pop-up (server 0.44.1+). */
export interface BlockedJerseyNumber {
  number: string;
  message: string;
}

export interface JerseyPrices {
  jersey: string | null;
  socks: string | null;
  shells: string | null;
  /** Once per request (server 0.44.0). */
  shipping?: string | null;
}

/** One request; the sheet's columns plus bookkeeping. */
export interface JerseyRequest {
  id: number;
  name: string;
  name_on_back: string;
  number: string;
  jersey_size: string;
  /** Assigned by the Equipment Manager. */
  captain_letter: string;
  socks_size: string;
  /** "Black", "Gold" or "Black + Gold" (server 0.44.0+). */
  socks_color?: string;
  shells_size: string;
  shoulder_patch: string;
  shoulder_patch_id: number | null;
  player_id: number;
  created_at: string;
  ordered_at: string | null;
  is_ordered: boolean;
  /** Handed to the player (server 0.44.0+); archived off Ordered. */
  delivered_at?: string | null;
  is_delivered?: boolean;
  /** Estimated cost at today's prices, "85.00", or null (server 0.44.0+). */
  estimate?: string | null;
  can_edit: boolean;
  /** Socks and/or shells only (server 0.44.1+). */
  no_jersey?: boolean;
}

export interface JerseyForm {
  name_on_back: string;
  /** "Leave blank": no name on the back. Off = the name is required
   *  (server 0.44.0 checks it when this is sent). */
  name_blank: boolean;
  /** Sock colours picked (server 0.44.0); ignored when there are no socks. */
  socks_colors: string[];
  number: string;
  jersey_size: string;
  socks_size: string;
  shells_size: string;
  shoulder_patch: number | null;
  /** What are you ordering (server 0.44.1+): unticked items are cleared. */
  order_jersey: boolean;
  order_socks: boolean;
  order_shells: boolean;
}

export interface MyJerseys {
  options: JerseyOptions;
  requests: JerseyRequest[];
  can_manage: boolean;
  player_name: string;
}

export type JerseyStatus = "open" | "ordered" | "delivered" | "all";

export interface JerseyOffer {
  socks: boolean;
  shells: boolean;
  socks_black?: boolean;
  socks_gold?: boolean;
}

export interface JerseyManage {
  status: JerseyStatus;
  /** Which extras the order form offers (server 0.44.0+). */
  offer?: JerseyOffer;
  prices?: JerseyPrices;
  /** The Equipment Manager's numbers that aren't allowed (server 0.44.1+). */
  blocked_numbers?: BlockedJerseyNumber[];
  requests: JerseyRequest[];
  counts: { open: number; ordered: number; delivered?: number };
}

// ---- Bender Reports, Bender of the Week, Career Benders (server 0.43.0) ----

export type CareerLevel = "bronze" | "silver" | "gold" | "epic" | "legendary";

export interface CareerBadge {
  level: CareerLevel;
  label: string;
  color: string;
  /** "Career Bender · Gold" */
  title: string;
}

export interface BenderCareer {
  /** Every trip to the box, sent directly or from a report. */
  count: number;
  /** 10 Bronze, 15 Silver, 20 Gold, 25 Epic, 30+ Legendary; null below 10. */
  badge: CareerBadge | null;
  /** Gone (owner 2026-12-09: players don't see the tiers). */
  next?: { level: CareerLevel; label: string; at: number; to_go: number } | null;
  weeks_won: number;
  /** Chirps taken over their career, not counting their own (server 0.43.0). */
  chirps?: number;
  /** Every badge, lowest first, and whether it's earned (server 0.43.0). */
  ladder?: { level: CareerLevel; label: string; color: string; at: number; earned: boolean }[];
}

export interface BenderOfWeek {
  player_id: number;
  name: string;
  chirps: number;
  /** "Dec 1–7" */
  week: string;
  week_start: string;
  career: BenderCareer;
}

export type BenderReportStatus = "pending" | "approved" | "rejected";

export interface BenderReport {
  id: number;
  player_id: number;
  player: string;
  /** The skate it happened at (server 0.43.0, owner 2026-12-09). */
  night_id?: number | null;
  skate?: string;
  /** Older reports went to one named director. */
  director_id: number | null;
  director: string;
  infraction_date: string;
  reason: string;
  days: number;
  status: BenderReportStatus;
  status_label: string;
  created_at: string;
  entry_id: number | null;
  mine: boolean;
  /** Only for the director deciding it. */
  reporter?: string;
  can_decide?: boolean;
  career?: BenderCareer;
  /** "Pat is in the box until …. Approving queues this stay to start then." */
  queued_note?: string;
}

export interface BenderOption {
  value: string;
  label: string;
}

export interface BenderReportForm {
  players: { id: number; name: string; is_me: boolean }[];
  /** Skate groups; `directors` = "Pat Kelly, Sam Ray" (Night Director, Assistant). */
  skates?: { id: number; name: string; directors: string }[];
  dates: BenderOption[];
  durations: { days: number; label: string }[];
  reason_max: number;
  my_reports: BenderReport[];
}

export interface BenderPending {
  reports: BenderReport[];
  players: { id: number; name: string }[];
  dates: BenderOption[];
  durations: { days: number; label: string }[];
  reason_max: number;
}

export interface BenderReportInput {
  player_id: number;
  night_id: number;
  infraction_date: string;
  reason: string;
  days: number;
}

export interface BenderApproveInput {
  player_id?: number;
  infraction_date?: string;
  reason?: string;
  days?: number;
}

/** Locker Room Health (server 0.44.0+): Locker Room ratings of the players
 *  going, tiers in picker order with Unrated last. */
export interface LockerRoomHealth {
  going: number;
  rated: number;
  unrated: number;
  counts: { last_out: number; one_done: number; bolt: number };
  /** (Last One Out + Few and Screw x 0.75) / rated, 0-1; null = nobody rated. */
  score?: number | null;
  /** Where the mark sits on the green -> red scale, % from the left. */
  marker?: number | null;
  /** What to expect, e.g. {title: "Good hang", text: "..."}; null = nobody rated. */
  assessment?: { title: string; text: string } | null;
  tiers: { key: string; label: string; count: number }[];
}

/** One row of the all-time Bender Rankings (server 0.44.3): most trips
 *  first, ties by chirps; tied on both = same rank. */
export interface BenderRankingRow {
  rank: number;
  player_id: number;
  name: string;
  is_me: boolean;
  trips: number;
  chirps: number;
  weeks_won: number;
  badge: CareerBadge | null;
}
