import { ApiError, apiFetch } from "./client";
import { imageMimeType } from "../imageUpload";
import type { BorrowPanel } from "../borrow";
import type { SiteInvitePayload } from "../siteInvites";
import type {
  BadgesResponse,
  BenderRankingRow,
  CustomBadge,
  BlockedJerseyNumber,
  JerseyForm,
  JerseyManage,
  JerseyOffer,
  JerseyPrices,
  JerseyRequest,
  JerseyStatus,
  MyJerseys,
  BoardId,
  ShameBox,
  ShameBoxEntry,
  BenderApproveInput,
  BenderPending,
  BenderReport,
  BenderReportForm,
  BenderReportInput,
  EmailGuestList,
  AppVersions,
  Branding,
  DirectoryEntry,
  HomeAdItem,
  BoardMessage,
  BoardsResponse,
  CreateNextEventBody,
  NonSkatingEventBody,
  EventCandidates,
  EventDetail,
  EventMessage,
  EventMessagesResponse,
  EventPatchBody,
  EventPreset,
  EventSummary,
  HomeData,
  LeagueNotice,
  Me,
  MessagesResponse,
  NewMessage,
  Night,
  NightMembersResponse,
  PenaltySeverity,
  DMConversation,
  DMMessage,
  DMThread,
  MessageReaction,
  NewPoll,
  PollResults,
  ManagePollsResponse,
  ClosedPoll,
  PendingApproval,
  SiteInviteOptions,
  SiteInviteResendResponse,
  SiteInviteResponse,
  PendingNameChangeApproval,
  PendingUsernameChangeApproval,
  Poll,
  PlayerDetail,
  PlayersResponse,
  TeamEvent,
  TeamHistoryEntry,
  TeamLineup,
  TeamLineupAction,
  TeamLineupPublishResult,
  TeamLineupVersion,
  ProfilePatch,
  RatingPatch,
  RosterAction,
  RsvpBody,
  SendInvitesResult,
  SignupBody,
  SignupDirector,
} from "./types";

// ---- Auth -----------------------------------------------------------------

export function login(username: string, password: string): Promise<{ token: string }> {
  return apiFetch("/api/auth/login/", {
    method: "POST",
    body: { username, password },
    anonymous: true,
  });
}

export function logout(): Promise<void> {
  return apiFetch("/api/auth/logout/", { method: "POST" });
}

/** Delete (anonymize) the signed-in account — invite-server account_deletion.py. */
export function deleteAccount(password: string): Promise<void> {
  return apiFetch("/api/me/delete/", { method: "POST", body: { password } });
}

/** "Forgot password" — sends a reset link to the address if it matches an account. */
export function requestPasswordResetAnon(email: string): Promise<{ sent: boolean }> {
  return apiFetch("/api/auth/password-reset/", {
    method: "POST",
    body: { email },
    anonymous: true,
  });
}

/** Newest app version per platform, for the update pill. Anonymous (works
 *  with a stale token). Resolves `null` on a server too old to have the
 *  endpoint (404) so the caller can fall back to Home's latest_app_version. */
export async function fetchAppVersion(signal?: AbortSignal): Promise<AppVersions | null> {
  try {
    return await apiFetch<AppVersions>("/api/app-version/", { anonymous: true, signal });
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

/** The signup screen's approving-director picker — same candidates as the
 *  website's signup dropdown. */
export async function fetchSignupDirectors(): Promise<SignupDirector[]> {
  const data = await apiFetch<{ directors: SignupDirector[] }>("/api/auth/signup/directors/", {
    anonymous: true,
  });
  return data.directors;
}

/** Create a new account pending director approval + email verification —
 *  mirrors the website's signup form field-for-field. Doesn't sign the
 *  caller in: matches the website, where a new account can't do anything
 *  until both gates clear (see AuthContext / /api/me/ director_approved,
 *  email_verified). */
export function signup(body: SignupBody): Promise<{ created: boolean }> {
  return apiFetch("/api/auth/signup/", {
    method: "POST",
    body,
    anonymous: true,
  });
}

export function fetchMe(signal?: AbortSignal): Promise<Me> {
  return apiFetch("/api/me/", { signal });
}

export function updateMe(patch: ProfilePatch): Promise<Me> {
  return apiFetch("/api/me/", { method: "PATCH", body: patch });
}

/** Names are locked — propose a change instead of setting it directly; it
 *  takes effect only once the caller's approving director approves it. */
export function requestNameChange(firstName: string, lastName: string): Promise<Me & { created: boolean }> {
  return apiFetch("/api/me/name-change/", {
    method: "POST",
    body: { first_name: firstName, last_name: lastName },
  });
}

export function cancelNameChange(): Promise<Me> {
  return apiFetch("/api/me/name-change/", { method: "DELETE" });
}

/** Same approval-gated flow as names — takes effect only once approved. */
export function requestUsernameChange(username: string): Promise<Me & { created: boolean }> {
  return apiFetch("/api/me/username-change/", { method: "POST", body: { username } });
}

export function cancelUsernameChange(): Promise<Me> {
  return apiFetch("/api/me/username-change/", { method: "DELETE" });
}

export function requestPasswordReset(): Promise<{ sent: boolean }> {
  return apiFetch("/api/me/password-reset/", { method: "POST", body: {} });
}

export function resendVerification(): Promise<{ sent: boolean; already_verified?: boolean }> {
  return apiFetch("/api/me/resend-verification/", { method: "POST", body: {} });
}

// ---- Nights --------------------------------------------------------------

export async function fetchNights(signal?: AbortSignal): Promise<Night[]> {
  const data = await apiFetch<{ nights: Night[] }>("/api/nights/", { signal });
  return data.nights;
}

// ---- Home / notices / message board -------------------------------------

export function fetchHome(signal?: AbortSignal): Promise<HomeData> {
  // night_status=all: Night Status lists every night's next skate, invited
  // or not (server 0.40.6+; an older server ignores it).
  return apiFetch("/api/home/?night_status=all", { signal });
}

export async function fetchNotices(signal?: AbortSignal): Promise<LeagueNotice[]> {
  const data = await apiFetch<{ notices: LeagueNotice[] }>("/api/notices/", { signal });
  return data.notices;
}

// ---- League notice management (president) ---------------------------

export async function fetchManageNotices(signal?: AbortSignal): Promise<LeagueNotice[]> {
  const data = await apiFetch<{ notices: LeagueNotice[] }>("/api/notices/manage/", { signal });
  return data.notices;
}

export function createNotice(body: {
  message: string;
  is_active?: boolean;
  sort_order?: number;
}): Promise<LeagueNotice> {
  return apiFetch("/api/notices/manage/", { method: "POST", body });
}

export function updateNotice(
  id: number,
  body: { message?: string; is_active?: boolean; sort_order?: number },
): Promise<LeagueNotice> {
  return apiFetch(`/api/notices/${id}/`, { method: "PATCH", body });
}

export function deleteNotice(id: number): Promise<void> {
  return apiFetch(`/api/notices/${id}/`, { method: "DELETE" });
}

// ---- Skate-group (night) membership --------------------------------

export function fetchNightMembers(
  nightId: number,
  signal?: AbortSignal,
): Promise<NightMembersResponse> {
  return apiFetch(`/api/nights/${nightId}/players/`, { signal });
}

export function addNightMembers(
  nightId: number,
  playerIds: number[],
): Promise<NightMembersResponse> {
  return apiFetch(`/api/nights/${nightId}/players/`, {
    method: "POST",
    body: { player_ids: playerIds },
  });
}

export function removeNightMember(
  nightId: number,
  playerId: number,
): Promise<NightMembersResponse> {
  return apiFetch(`/api/nights/${nightId}/players/?player_id=${playerId}`, {
    method: "DELETE",
  });
}

export function fetchBoards(signal?: AbortSignal): Promise<BoardsResponse> {
  // directors=1: this app has the Director board, so its unread counts in
  // unread_total (server 0.41.0+; older apps leave it out).
  return apiFetch("/api/boards/?directors=1", { signal });
}

export function fetchMessages(
  board: BoardId,
  signal?: AbortSignal,
): Promise<MessagesResponse> {
  const qs = board != null ? `?board=${board}` : "";
  return apiFetch(`/api/messages/${qs}`, { signal });
}

function imagePart(uri: string) {
  const name = uri.split("/").pop() || "photo.jpg";
  return { uri, name, type: imageMimeType(name) } as unknown as Blob;
}

export function postMessage(msg: NewMessage): Promise<BoardMessage> {
  if (msg.imageUri) {
    const form = new FormData();
    form.append("body", msg.body);
    if (msg.board != null) form.append("board", String(msg.board));
    if (msg.notify) form.append("notify", "true");
    (msg.mentionIds ?? []).forEach((id) => form.append("mention_ids", String(id)));
    if (msg.replyTo != null) form.append("reply_to", String(msg.replyTo));
    form.append("image", imagePart(msg.imageUri));
    return apiFetch("/api/messages/", { method: "POST", form });
  }
  return apiFetch("/api/messages/", {
    method: "POST",
    body: {
      body: msg.body,
      board: msg.board,
      notify: msg.notify ?? false,
      mention_ids: msg.mentionIds ?? [],
      ...(msg.replyTo != null ? { reply_to: msg.replyTo } : {}),
    },
  });
}

export function editMessage(
  id: number,
  body?: string,
  imageUri?: string,
  mentionIds?: number[],
): Promise<BoardMessage> {
  if (imageUri) {
    const form = new FormData();
    if (body != null) form.append("body", body);
    (mentionIds ?? []).forEach((m) => form.append("mention_ids", String(m)));
    form.append("image", imagePart(imageUri));
    return apiFetch(`/api/messages/${id}/`, { method: "PATCH", form });
  }
  return apiFetch(`/api/messages/${id}/`, {
    method: "PATCH",
    body: { body, ...(mentionIds ? { mention_ids: mentionIds } : {}) },
  });
}

export function fetchMentionable(
  board: BoardId,
  q: string,
  signal?: AbortSignal,
): Promise<{ players: { id: number; name: string }[] }> {
  const params = new URLSearchParams();
  if (board != null) params.set("board", String(board));
  if (q.trim()) params.set("q", q.trim());
  const qs = params.toString();
  return apiFetch(`/api/messages/mentionable/${qs ? `?${qs}` : ""}`, { signal });
}

export function reactToMessage(id: number, emoji: string): Promise<BoardMessage> {
  return apiFetch(`/api/messages/${id}/react/`, { method: "POST", body: { emoji } });
}

export function deleteMessage(id: number): Promise<void> {
  return apiFetch(`/api/messages/${id}/`, { method: "DELETE" });
}

// ---- Per-event message thread ---------------------------------------

export function fetchEventMessages(
  eventId: number | string,
  signal?: AbortSignal,
): Promise<EventMessagesResponse> {
  return apiFetch(`/api/events/${eventId}/messages/`, { signal });
}

export function postEventMessage(
  eventId: number | string,
  body: string,
  imageUri?: string,
): Promise<EventMessage> {
  const path = `/api/events/${eventId}/messages/`;
  if (imageUri) {
    const form = new FormData();
    form.append("body", body);
    form.append("image", imagePart(imageUri));
    return apiFetch(path, { method: "POST", form });
  }
  return apiFetch(path, { method: "POST", body: { body } });
}

export function editEventMessage(
  eventId: number | string,
  mid: number,
  body?: string,
  imageUri?: string,
): Promise<EventMessage> {
  const path = `/api/events/${eventId}/messages/${mid}/`;
  if (imageUri) {
    const form = new FormData();
    if (body != null) form.append("body", body);
    form.append("image", imagePart(imageUri));
    return apiFetch(path, { method: "PATCH", form });
  }
  return apiFetch(path, { method: "PATCH", body: { body } });
}

export function reactEventMessage(
  eventId: number | string,
  mid: number,
  emoji: string,
): Promise<EventMessage> {
  return apiFetch(`/api/events/${eventId}/messages/${mid}/react/`, {
    method: "POST",
    body: { emoji },
  });
}

export function deleteEventMessage(eventId: number | string, mid: number): Promise<void> {
  return apiFetch(`/api/events/${eventId}/messages/${mid}/`, { method: "DELETE" });
}

// ---- Events (read) --------------------------------------------------------

export async function fetchEvents(
  opts: { past?: boolean } = {},
  signal?: AbortSignal,
): Promise<EventSummary[]> {
  const qs = opts.past ? "?past=1" : "";
  const data = await apiFetch<{ events: EventSummary[] }>(`/api/events/${qs}`, { signal });
  return data.events;
}

export function fetchEvent(id: number | string, signal?: AbortSignal): Promise<EventDetail> {
  return apiFetch(`/api/events/${id}/`, { signal });
}

// ---- Player RSVP ---------------------------------------------------------

export function submitRsvp(id: number | string, body: RsvpBody): Promise<EventDetail> {
  return apiFetch(`/api/events/${id}/rsvp/`, { method: "POST", body });
}

// ---- Director actions ---------------------------------------------------

export function createNextEvent(body: CreateNextEventBody): Promise<EventDetail> {
  return apiFetch("/api/events/next/", { method: "POST", body });
}

export function createNonSkatingEvent(body: NonSkatingEventBody): Promise<EventDetail> {
  return apiFetch("/api/events/non-skating/", { method: "POST", body });
}

export function patchEvent(id: number | string, body: EventPatchBody): Promise<EventDetail> {
  return apiFetch(`/api/events/${id}/`, { method: "PATCH", body });
}

export function sendInvites(
  id: number | string,
  directorMessage?: string,
  /** Server 0.38.0+: "new" = only people on the list not sent it yet. */
  sendTo?: "new" | "all",
): Promise<SendInvitesResult> {
  const body: Record<string, string> = {};
  if (directorMessage !== undefined) body.director_message = directorMessage;
  if (sendTo) body.send_to = sendTo;
  return apiFetch(`/api/events/${id}/send-invites/`, { method: "POST", body });
}

export function sendBatch(id: number | string): Promise<SendInvitesResult> {
  return apiFetch(`/api/events/${id}/send-batch/`, { method: "POST", body: {} });
}

// ---- Director roster admin ---------------------------------------------

export function fetchCandidates(
  id: number | string,
  signal?: AbortSignal,
): Promise<EventCandidates> {
  return apiFetch(`/api/events/${id}/candidates/`, { signal });
}

/** Players from other skate groups a director can borrow (server 0.33+;
 *  404 on older servers — the Borrow card stays hidden). */
export function fetchBorrowCandidates(
  id: number | string,
  signal?: AbortSignal,
): Promise<BorrowPanel> {
  return apiFetch(`/api/events/${id}/borrow-candidates/`, { signal });
}

/** One roster edit; the server returns the fresh event. */
export function rosterAction(
  id: number | string,
  body: RosterAction,
): Promise<EventDetail> {
  return apiFetch(`/api/events/${id}/roster/`, { method: "POST", body });
}

export function deleteEvent(id: number | string): Promise<void> {
  return apiFetch(`/api/events/${id}/`, { method: "DELETE" });
}

// ---- Penalty box / invite schedule / header image --------------------

export function addPenaltyBox(
  id: number | string,
  body: { player_id: number; severity?: PenaltySeverity; delay_hours?: number; reason?: string },
): Promise<EventDetail> {
  return apiFetch(`/api/events/${id}/penalty-box/`, { method: "POST", body });
}

export function removePenaltyBox(
  id: number | string,
  playerId: number,
): Promise<EventDetail> {
  return apiFetch(`/api/events/${id}/penalty-box/?player_id=${playerId}`, {
    method: "DELETE",
  });
}

// ---- Email guests for a non-skating event (server 0.42.0) -------------

export function fetchEmailGuests(id: number | string, signal?: AbortSignal): Promise<EmailGuestList> {
  return apiFetch(`/api/events/${id}/guests/`, { signal });
}

export function addEmailGuest(id: number | string, body: { name: string; email: string }): Promise<EmailGuestList> {
  return apiFetch(`/api/events/${id}/guests/`, { method: "POST", body });
}

export function resendEmailGuest(id: number | string, guestId: number): Promise<EmailGuestList> {
  return apiFetch(`/api/events/${id}/guests/${guestId}/`, { method: "POST" });
}

export function removeEmailGuest(id: number | string, guestId: number): Promise<EmailGuestList> {
  return apiFetch(`/api/events/${id}/guests/${guestId}/`, { method: "DELETE" });
}

// ---- Penalty-box chirps (any invited player) -------------------------

export function fetchChirpOptions(
  signal?: AbortSignal,
): Promise<{ presets: string[]; options: string[]; late_drop_presets?: string[] }> {
  return apiFetch("/api/chirps/", { signal });
}

export function postTaunt(
  eventId: number | string,
  entryId: number,
  text: string,
  preset = false,
): Promise<EventDetail> {
  return apiFetch(`/api/events/${eventId}/penalty-box/${entryId}/taunts/`, {
    method: "POST",
    body: { text, preset },
  });
}

export function deleteTaunt(
  eventId: number | string,
  tauntId: number,
): Promise<EventDetail> {
  return apiFetch(`/api/events/${eventId}/penalty-box/taunts/${tauntId}/`, {
    method: "DELETE",
  });
}

// ---- The Bender Box (server 0.43.0, Beta shame_box) -----------------------

export function fetchShameBox(signal?: AbortSignal): Promise<ShameBox> {
  return apiFetch("/api/shame-box/", { signal });
}

export function fetchShameBoxEntry(id: number, signal?: AbortSignal): Promise<ShameBoxEntry> {
  return apiFetch(`/api/shame-box/${id}/`, { signal });
}

/** `busy`: "In the box until …: this stay queues." or "" (server 0.43.0). */
export function fetchShameBoxPlayers(
  signal?: AbortSignal,
): Promise<{ players: { id: number; name: string; busy?: string }[] }> {
  return apiFetch("/api/shame-box/players/", { signal });
}

/** All-time Bender Rankings (server 0.44.3). */
export function fetchBenderRankings(signal?: AbortSignal): Promise<{ rows: BenderRankingRow[] }> {
  return apiFetch("/api/shame-box/rankings/", { signal });
}

export function fetchShameChirpOptions(signal?: AbortSignal): Promise<{ presets: string[]; options: string[] }> {
  return apiFetch("/api/shame-box/chirps/", { signal });
}

export function sendToShameBox(v: { player_id: number; reason: string; days: number }): Promise<ShameBoxEntry> {
  return apiFetch("/api/shame-box/", { method: "POST", body: v });
}

export function releaseFromShameBox(id: number): Promise<ShameBoxEntry> {
  return apiFetch(`/api/shame-box/${id}/release/`, { method: "POST" });
}

export function postShameChirp(id: number, text: string, preset = false): Promise<ShameBoxEntry> {
  return apiFetch(`/api/shame-box/${id}/chirps/`, { method: "POST", body: { text, preset } });
}

export function deleteShameChirp(tauntId: number): Promise<ShameBoxEntry> {
  return apiFetch(`/api/shame-box/chirps/${tauntId}/`, { method: "DELETE" });
}

// Bender Reports (server 0.43.0): any player reports, the director approves.

export function fetchBenderReportForm(signal?: AbortSignal): Promise<BenderReportForm> {
  return apiFetch("/api/shame-box/reports/", { signal });
}

export function submitBenderReport(v: BenderReportInput): Promise<BenderReport> {
  return apiFetch("/api/shame-box/reports/", { method: "POST", body: v });
}

export function fetchBenderPending(signal?: AbortSignal): Promise<BenderPending> {
  return apiFetch("/api/shame-box/reports/pending/", { signal });
}

export function approveBenderReport(id: number, v: BenderApproveInput): Promise<BenderReport> {
  return apiFetch(`/api/shame-box/reports/${id}/approve/`, { method: "POST", body: v });
}

export function rejectBenderReport(id: number): Promise<BenderReport> {
  return apiFetch(`/api/shame-box/reports/${id}/reject/`, { method: "POST" });
}

// ---- Late Scratches chirps (server 0.36.0 build 97+) ------------------

export function postLateScratchTaunt(
  eventId: number | string,
  invitationId: number,
  text: string,
  preset = false,
): Promise<EventDetail> {
  return apiFetch(`/api/events/${eventId}/late-scratches/${invitationId}/taunts/`, {
    method: "POST",
    body: { text, preset },
  });
}

export function deleteLateScratchTaunt(
  eventId: number | string,
  tauntId: number,
): Promise<EventDetail> {
  return apiFetch(`/api/events/${eventId}/late-scratches/taunts/${tauntId}/`, {
    method: "DELETE",
  });
}

export function scheduleInvites(
  id: number | string,
  sendAtIso: string,
): Promise<EventDetail> {
  return apiFetch(`/api/events/${id}/schedule/`, {
    method: "POST",
    body: { send_at: sendAtIso },
  });
}

export function clearInviteSchedule(id: number | string): Promise<EventDetail> {
  return apiFetch(`/api/events/${id}/schedule/`, { method: "DELETE" });
}

export function clearHeaderImage(id: number | string): Promise<EventDetail> {
  return apiFetch(`/api/events/${id}/header-image/`, { method: "DELETE" });
}

export function setHeaderImage(
  id: number | string,
  imageUri: string,
): Promise<EventDetail> {
  const form = new FormData();
  const name = imageUri.split("/").pop() || "header.jpg";
  form.append("image", { uri: imageUri, name, type: imageMimeType(name) } as unknown as Blob);
  return apiFetch(`/api/events/${id}/header-image/`, { method: "POST", form });
}

// ---- Night event-setup presets --------------------------------------

export async function fetchPresets(
  nightId: number,
  signal?: AbortSignal,
): Promise<EventPreset[]> {
  const data = await apiFetch<{ presets: EventPreset[] }>(
    `/api/nights/${nightId}/presets/`,
    { signal },
  );
  return data.presets;
}

export function savePreset(
  eventId: number | string,
  body: { name: string; is_default?: boolean },
): Promise<EventPreset> {
  return apiFetch(`/api/events/${eventId}/presets/`, { method: "POST", body });
}

export function updatePreset(
  presetId: number,
  body: { name?: string; is_default?: boolean; from_event_id?: number },
): Promise<EventPreset> {
  return apiFetch(`/api/presets/${presetId}/`, { method: "PATCH", body });
}

export function deletePreset(presetId: number): Promise<void> {
  return apiFetch(`/api/presets/${presetId}/`, { method: "DELETE" });
}

// ---- Player directory + skill ratings (director) ---------------------

export function fetchPlayers(
  params: { night?: number | null; goalies?: boolean; q?: string } = {},
  signal?: AbortSignal,
): Promise<PlayersResponse> {
  const qs = new URLSearchParams();
  if (params.night != null) qs.set("night", String(params.night));
  if (params.goalies) qs.set("goalies", "1");
  if (params.q?.trim()) qs.set("q", params.q.trim());
  const suffix = qs.toString() ? `?${qs}` : "";
  return apiFetch(`/api/players/${suffix}`, { signal });
}

export function fetchPlayer(id: number, signal?: AbortSignal): Promise<PlayerDetail> {
  return apiFetch(`/api/players/${id}/`, { signal });
}

/** Every custom badge, by user id (server 0.44.3+; older servers 404 → none). */
export async function fetchBadges(signal?: AbortSignal): Promise<BadgesResponse> {
  try {
    return await apiFetch("/api/badges/", { signal });
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return { badges: {}, colors: [] };
    throw e;
  }
}

/** The Site Director sets a player's badge (server 0.44.3+). */
export function savePlayerBadge(
  id: number,
  badge: { text: string; border: string; color: string },
): Promise<{ badge: CustomBadge }> {
  return apiFetch(`/api/players/${id}/badge/`, { method: "PUT", body: badge });
}

export function clearPlayerBadge(id: number): Promise<{ badge: null }> {
  return apiFetch(`/api/players/${id}/badge/`, { method: "DELETE" });
}

/** A non-playing member's title (server 0.39.3); "" = the default. */
export function savePlayerTitle(id: number, memberTitle: string): Promise<PlayerDetail> {
  return apiFetch(`/api/players/${id}/`, { method: "PATCH", body: { member_title: memberTitle } });
}

/** A director sets a player's primary night; null = invited most (server 0.40.5+). */
export function savePlayerPrimaryNight(id: number, nightId: number | null): Promise<PlayerDetail> {
  return apiFetch(`/api/players/${id}/`, { method: "PATCH", body: { primary_night_id: nightId } });
}

export function savePlayerRatings(
  id: number,
  body: RatingPatch,
): Promise<PlayerDetail | { proposed: unknown }> {
  return apiFetch(`/api/players/${id}/ratings/`, { method: "PATCH", body });
}



// ---- Team Generator (director) --------------------------------------

export async function fetchTeamEvents(signal?: AbortSignal): Promise<TeamEvent[]> {
  const data = await apiFetch<{ events: TeamEvent[] }>("/api/teams/events/", { signal });
  return data.events;
}

export async function fetchTeamHistory(
  eventId: number,
  signal?: AbortSignal,
): Promise<TeamHistoryEntry[]> {
  const data = await apiFetch<{ history: TeamHistoryEntry[] }>(
    `/api/teams/events/${eventId}/history/`,
    { signal },
  );
  return data.history;
}

export function deleteTeamHistory(historyId: number): Promise<void> {
  return apiFetch(`/api/teams/history/${historyId}/`, { method: "DELETE" });
}

// ---- Shared lineup (server 0.34+) — the same teams the website shows ----

export function fetchTeamLineup(eventId: number, signal?: AbortSignal): Promise<TeamLineup> {
  return apiFetch(`/api/teams/events/${eventId}/lineup/`, { signal });
}

export function fetchTeamLineupVersion(eventId: number, signal?: AbortSignal): Promise<TeamLineupVersion> {
  return apiFetch(`/api/teams/events/${eventId}/lineup/version/`, { signal });
}

/** One edit, checked against `version` — 409 (ApiError, payload.lineup =
 *  the current lineup) when the teams changed elsewhere first. */
export function postTeamLineupAction(
  eventId: number,
  version: number,
  action: TeamLineupAction,
): Promise<TeamLineup> {
  return apiFetch(`/api/teams/events/${eventId}/lineup/`, {
    method: "POST",
    body: { ...action, version },
  });
}

export function saveTeamLineup(eventId: number, version: number, note?: string): Promise<TeamHistoryEntry> {
  return apiFetch(`/api/teams/events/${eventId}/lineup/save/`, {
    method: "POST",
    body: { version, note: note ?? "" },
  });
}

export function publishTeamLineup(
  eventId: number,
  version: number,
  note?: string,
): Promise<TeamLineupPublishResult> {
  return apiFetch(`/api/teams/events/${eventId}/lineup/publish/`, {
    method: "POST",
    body: { version, note: note ?? "" },
  });
}

/** "Reset jerseys" — un-publish the event's team split so the player-facing
 *  "you're on Gold/Black" card disappears. Never touches the
 *  lineup, only what players currently see. */
export function resetJerseys(eventId: number): Promise<{ cleared: boolean }> {
  return apiFetch(`/api/teams/events/${eventId}/reset-jerseys/`, { method: "POST" });
}

// ---- Player approval queue (director) -----------------------------

export async function fetchApprovals(signal?: AbortSignal): Promise<PendingApproval[]> {
  const data = await apiFetch<{ pending: PendingApproval[] }>("/api/approvals/", { signal });
  return data.pending;
}

export async function approvePlayer(profileId: number): Promise<PendingApproval[]> {
  const data = await apiFetch<{ pending: PendingApproval[] }>(`/api/approvals/${profileId}/`, {
    method: "POST",
    body: { action: "approve" },
  });
  return data.pending;
}

/** What the invite form needs (admin director picker). Resolves `null` on a
 *  server too old to have site invites (404) — the screen then hides the
 *  invite form. */
export async function fetchSiteInviteOptions(signal?: AbortSignal): Promise<SiteInviteOptions | null> {
  try {
    return await apiFetch<SiteInviteOptions>("/api/approvals/invite/", { signal });
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

export function sendSiteInvites(payload: SiteInvitePayload): Promise<SiteInviteResponse> {
  return apiFetch("/api/approvals/invite/", { method: "POST", body: payload });
}

/** Resend a pending player's setup link (sponsor or admin; server 0.33+). */
export function resendSiteInvite(profileId: number): Promise<SiteInviteResendResponse> {
  return apiFetch(`/api/approvals/${profileId}/resend/`, { method: "POST" });
}

// ---- Name-change approval queue (director) -------------------------

export async function fetchNameChangeApprovals(
  signal?: AbortSignal,
): Promise<PendingNameChangeApproval[]> {
  const data = await apiFetch<{ pending: PendingNameChangeApproval[] }>(
    "/api/approvals/name-changes/",
    { signal },
  );
  return data.pending;
}

export async function decideNameChange(
  requestId: number,
  decision: "APPROVED" | "DECLINED",
): Promise<PendingNameChangeApproval[]> {
  const data = await apiFetch<{ pending: PendingNameChangeApproval[] }>(
    `/api/approvals/name-changes/${requestId}/`,
    { method: "POST", body: { decision } },
  );
  return data.pending;
}

// ---- Polls (player) ----------------------------------------------

export async function fetchPolls(signal?: AbortSignal): Promise<Poll[]> {
  const data = await apiFetch<{ polls: Poll[] }>("/api/polls/", { signal });
  return data.polls;
}

export function votePoll(pollId: number, answers: Record<number, number>): Promise<Poll> {
  return apiFetch(`/api/polls/${pollId}/vote/`, { method: "POST", body: { answers } });
}

export function dismissPoll(pollId: number): Promise<{ ok: boolean }> {
  return apiFetch(`/api/polls/${pollId}/dismiss/`, { method: "POST", body: {} });
}

/** Closed polls' results (server 0.36.0+). An older server 404s — the
 *  caller treats that as "no closed polls". */
export async function fetchClosedPolls(signal?: AbortSignal): Promise<ClosedPoll[]> {
  try {
    const data = await apiFetch<{ polls: ClosedPoll[] }>("/api/polls/closed/", { signal });
    return data.polls;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return [];
    throw e;
  }
}

/** Answer a waitlist promotion (server 0.36.0+): "confirm" | "decline". */
export function answerPromotion(
  eventId: number | string,
  action: "confirm" | "decline",
): Promise<EventDetail & { notices?: string[] }> {
  return apiFetch(`/api/events/${eventId}/promotion/`, { method: "POST", body: { action } });
}

// ---- Direct messages / inbox (player) ---------------------------

export async function fetchInbox(
  signal?: AbortSignal,
): Promise<{ conversations: DMConversation[]; unread_total: number }> {
  return apiFetch("/api/dm/", { signal });
}

export function fetchDmRecipients(
  q: string,
  signal?: AbortSignal,
): Promise<{ players: { id: number; name: string }[] }> {
  const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
  return apiFetch(`/api/dm/recipients/${qs}`, { signal });
}

export function fetchDmThread(who: number | "system", signal?: AbortSignal): Promise<DMThread> {
  return apiFetch(who === "system" ? "/api/dm/system/" : `/api/dm/${who}/`, { signal });
}

export function sendDm(userId: number, body: string): Promise<DMThread> {
  return apiFetch(`/api/dm/${userId}/`, { method: "POST", body: { body } });
}

export function deleteDmThread(who: number | "system"): Promise<void> {
  return apiFetch(who === "system" ? "/api/dm/system/" : `/api/dm/${who}/`, { method: "DELETE" });
}

export function reactDmMessage(
  messageId: number,
  emoji: string,
): Promise<{ reactions: MessageReaction[] }> {
  return apiFetch(`/api/dm/messages/${messageId}/react/`, { method: "POST", body: { emoji } });
}

export function editDmMessage(messageId: number, body: string): Promise<DMMessage> {
  return apiFetch(`/api/dm/messages/${messageId}/`, { method: "PATCH", body: { body } });
}

export function deleteDmMessage(messageId: number): Promise<void> {
  return apiFetch(`/api/dm/messages/${messageId}/`, { method: "DELETE" });
}

// ---- "Message the night's directors" contact shortcut ---------------

export function fetchNightDirectors(
  nightId: number,
  signal?: AbortSignal,
): Promise<{ night_id: number; night_name: string; directors: { id: number; name: string }[] }> {
  return apiFetch(`/api/dm/night/${nightId}/directors/`, { signal });
}

export function messageNightDirectors(
  nightId: number,
  body: string,
): Promise<{ messaged: { id: number; name: string }[] }> {
  return apiFetch(`/api/dm/night/${nightId}/directors/`, { method: "POST", body: { body } });
}

// ---- Poll authoring (director) ---------------------------------

/** The director's polls + (server 0.36.0+) the skate groups they can pick. */
export function fetchManagePolls(signal?: AbortSignal): Promise<ManagePollsResponse> {
  return apiFetch<ManagePollsResponse>("/api/director/polls/", { signal });
}

export function createPoll(body: NewPoll): Promise<PollResults> {
  return apiFetch("/api/director/polls/", { method: "POST", body });
}

export function fetchPollResults(id: number, signal?: AbortSignal): Promise<PollResults> {
  return apiFetch(`/api/director/polls/${id}/`, { signal });
}

export function updatePoll(
  id: number,
  body: Partial<NewPoll> & { status?: "ACTIVE" | "CLOSED" },
): Promise<PollResults> {
  return apiFetch(`/api/director/polls/${id}/`, { method: "PATCH", body });
}

export function deletePoll(id: number): Promise<void> {
  return apiFetch(`/api/director/polls/${id}/`, { method: "DELETE" });
}

// ---- Username-change approval queue (director) ---------------------

export async function fetchUsernameChangeApprovals(
  signal?: AbortSignal,
): Promise<PendingUsernameChangeApproval[]> {
  const data = await apiFetch<{ pending: PendingUsernameChangeApproval[] }>(
    "/api/approvals/username-changes/",
    { signal },
  );
  return data.pending;
}

export async function decideUsernameChange(
  requestId: number,
  decision: "APPROVED" | "DECLINED",
): Promise<PendingUsernameChangeApproval[]> {
  const data = await apiFetch<{ pending: PendingUsernameChangeApproval[] }>(
    `/api/approvals/username-changes/${requestId}/`,
    { method: "POST", body: { decision } },
  );
  return data.pending;
}

/** Skate Directors and their groups (server 0.38.0+). */
export async function fetchDirectors(signal?: AbortSignal): Promise<DirectoryEntry[]> {
  const data = await apiFetch<{ directors: DirectoryEntry[] }>("/api/directors/", { signal });
  return data.directors;
}

/** Home page ads for the app (server 0.38.1+; an older server has none → []). */
export async function fetchHomeAds(signal?: AbortSignal): Promise<HomeAdItem[]> {
  try {
    const data = await apiFetch<{ ads: HomeAdItem[] }>("/api/home-ads/", { signal });
    return data.ads ?? [];
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return [];
    throw e;
  }
}

/** The website's header + Home hero picks (server 0.38.2+). Any failure or an
 *  older server → nulls, so the app keeps its built-in images. */
export async function fetchBranding(signal?: AbortSignal): Promise<Branding> {
  try {
    const data = await apiFetch<Branding>("/api/branding/", { signal, anonymous: true });
    return { header_url: data?.header_url ?? null, hero_url: data?.hero_url ?? null };
  } catch {
    return { header_url: null, hero_url: null };
  }
}

// ---- Jersey orders (server 0.43.0) -----------------------------------

export function fetchJerseys(signal?: AbortSignal): Promise<MyJerseys> {
  return apiFetch("/api/jerseys/", { signal });
}

export function createJersey(form: JerseyForm): Promise<JerseyRequest> {
  return apiFetch("/api/jerseys/", { method: "POST", body: form });
}

export function updateJersey(id: number, form: JerseyForm): Promise<JerseyRequest> {
  return apiFetch(`/api/jerseys/${id}/`, { method: "PATCH", body: form });
}

export function deleteJersey(id: number): Promise<void> {
  return apiFetch(`/api/jerseys/${id}/`, { method: "DELETE" });
}

export function fetchJerseyManage(status: JerseyStatus, signal?: AbortSignal): Promise<JerseyManage> {
  return apiFetch(`/api/jerseys/manage/?status=${status}`, { signal });
}

export function setJerseysOrdered(
  ids: number[],
  ordered: boolean,
  status: JerseyStatus,
): Promise<JerseyManage & { updated: number }> {
  return apiFetch(`/api/jerseys/manage/ordered/?status=${status}`, { method: "POST", body: { ids, ordered } });
}

/** Managers assign C, A or "" (none). */
export function setJerseyCaptain(id: number, letter: string): Promise<JerseyRequest> {
  return apiFetch(`/api/jerseys/manage/${id}/captain/`, { method: "POST", body: { letter } });
}

/** Ordered jerseys handed out move to Delivered; false moves them back (server 0.44.0). */
export function setJerseysDelivered(
  ids: number[],
  delivered: boolean,
  status: JerseyStatus,
): Promise<JerseyManage & { updated: number }> {
  return apiFetch(`/api/jerseys/manage/delivered/?status=${status}`, { method: "POST", body: { ids, delivered } });
}

/** Turn Socks / Shells on or off on the order form (server 0.44.0). */
export function setJerseyOffer(
  change: Partial<JerseyOffer> & { prices?: Partial<Record<keyof JerseyPrices, string>> },
): Promise<{ offer: JerseyOffer; prices?: JerseyPrices }> {
  return apiFetch("/api/jerseys/manage/offer/", { method: "POST", body: change });
}

/** Add / change a number that isn't allowed, or `remove` it (server 0.44.1). */
export function setJerseyBlocked(
  change: { number: string; message?: string; remove?: boolean },
): Promise<{ blocked_numbers: BlockedJerseyNumber[] }> {
  return apiFetch("/api/jerseys/manage/blocked/", { method: "POST", body: change });
}

/** Path of the vendor order sheet; src/jerseyExport.ts downloads it. */
export function jerseyExportPath(status: JerseyStatus): string {
  return `/api/jerseys/manage/export/?status=${status}`;
}
