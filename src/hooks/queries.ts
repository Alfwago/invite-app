import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";

import * as api from "@/src/api/endpoints";
import { applyOptimisticRosterAction } from "@/src/rosterOptimistic";
import { APP_VERSION_CHECK_MS } from "@/src/updateCheck";
import type { BorrowPanel } from "@/src/borrow";
import type { SiteInvitePayload } from "@/src/siteInvites";
import type {
  BoardId,
  JerseyForm,
  JerseyManage,
  JerseyOffer,
  JerseyStatus,
  ShameBoxEntry,
  BenderApproveInput,
  BenderPending,
  BenderReportInput,
  EmailGuestList,
  BoardMessage,
  CreateNextEventBody,
  NonSkatingEventBody,
  EventMessagesResponse,
  EventCandidates,
  EventDetail,
  EventPatchBody,
  EventPreset,
  EventSummary,
  HomeData,
  MessagesResponse,
  NewMessage,
  NewPoll,
  PenaltySeverity,
  PlayerDetail,
  RatingPatch,
  RosterAction,
  RsvpBody,
  TeamLineup,
} from "@/src/api/types";

export const keys = {
  nights: ["nights"] as const,
  boards: ["boards"] as const,
  home: ["home"] as const,
  appVersion: ["app-version"] as const,
  manageNotices: ["notices", "manage"] as const,
  players: (params: { night?: number | null; goalies?: boolean; q?: string }) =>
    ["players", params] as const,
  player: (id: number) => ["player", id] as const,
  teamEvents: ["team-events"] as const,
  teamHistory: (id: number) => ["team-history", id] as const,
  teamLineup: (id: number) => ["team-lineup", id] as const,
  teamLineupVersion: (id: number) => ["team-lineup-version", id] as const,
  approvals: ["approvals"] as const,
  directors: ["directors"] as const,
  homeAds: ["home-ads"] as const,
  branding: ["branding"] as const,
  siteInviteOptions: ["site-invite-options"] as const,
  nameChangeApprovals: ["name-change-approvals"] as const,
  usernameChangeApprovals: ["username-change-approvals"] as const,
  polls: ["polls"] as const,
  inbox: ["inbox"] as const,
  managePolls: ["polls", "manage"] as const,
  pollResults: (id: number) => ["poll-results", id] as const,
  closedPolls: ["polls", "closed"] as const,
  dmThread: (who: number | "system") => ["dm", who] as const,
  messages: (board: BoardId) => ["messages", board ?? "main"] as const,
  events: (past: boolean) => ["events", { past }] as const,
  event: (id: number | string) => ["event", String(id)] as const,
  shameBox: ["shame-box"] as const,
  benderRankings: ["shame-box", "rankings"] as const,
  badges: ["badges"] as const,
  jerseys: ["jerseys"] as const,
  jerseyManage: (status: string) => ["jerseys", "manage", status] as const,
  shameBoxEntry: (id: number) => ["shame-box", "entry", id] as const,
};

export function useManageNotices() {
  return useQuery({
    queryKey: keys.manageNotices,
    queryFn: ({ signal }) => api.fetchManageNotices(signal),
  });
}

export function useNoticeMutations() {
  const qc = useQueryClient();
  const done = () => {
    qc.invalidateQueries({ queryKey: keys.manageNotices });
    qc.invalidateQueries({ queryKey: keys.home });
  };
  return {
    create: useMutation({
      mutationFn: (message: string) => api.createNotice({ message }),
      onSuccess: done,
    }),
    update: useMutation({
      mutationFn: (args: { id: number; body: { message?: string; is_active?: boolean } }) =>
        api.updateNotice(args.id, args.body),
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: (id: number) => api.deleteNotice(id),
      onSuccess: done,
    }),
  };
}

export function useNightMembers(nightId: number | null | undefined) {
  return useQuery({
    queryKey: ["night", nightId, "members"],
    queryFn: ({ signal }) => api.fetchNightMembers(nightId as number, signal),
    enabled: nightId != null,
  });
}

export function useNightMemberMutations(nightId: number) {
  const qc = useQueryClient();
  const done = () => {
    qc.invalidateQueries({ queryKey: ["night", nightId, "members"] });
    qc.invalidateQueries({ queryKey: keys.nights });
  };
  return {
    add: useMutation({
      mutationFn: (playerIds: number[]) => api.addNightMembers(nightId, playerIds),
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: (playerId: number) => api.removeNightMember(nightId, playerId),
      onSuccess: done,
    }),
  };
}

export function useNights() {
  return useQuery({
    queryKey: keys.nights,
    queryFn: ({ signal }) => api.fetchNights(signal),
    staleTime: 5 * 60_000,
  });
}

export function useHome(): UseQueryResult<HomeData> {
  return useQuery({ queryKey: keys.home, queryFn: ({ signal }) => api.fetchHome(signal) });
}

/** The update check. Mounted once at the root (RootNavigator) so it runs on
 *  app open and — via the AppState-backed focusManager — on return to the
 *  foreground, but only once the last result is APP_VERSION_CHECK_MS old.
 *  Home's UpdatePill reads the same cached result. Independent of
 *  /api/home/ and of login. */
export function useAppVersion() {
  return useQuery({
    queryKey: keys.appVersion,
    queryFn: ({ signal }) => api.fetchAppVersion(signal),
    staleTime: APP_VERSION_CHECK_MS,
    gcTime: Infinity,
    refetchOnWindowFocus: true,
  });
}

export function useBoards() {
  return useQuery({
    queryKey: keys.boards,
    queryFn: ({ signal }) => api.fetchBoards(signal),
    staleTime: 10_000,
  });
}

/** How often an open board or DM thread checks for new posts. React Query
 *  pauses it while the app is in the background (the AppState focusManager
 *  in app/_layout.tsx). Before 1.9.0 a board you sat on never refreshed on
 *  its own: new posts showed only after a pull or a board switch. */
export const LIVE_CHAT_POLL_MS = 10_000;

/** `live`: the board is on screen, so keep checking for new posts. */
export function useMessages(board: BoardId, live = false): UseQueryResult<MessagesResponse> {
  return useQuery({
    queryKey: keys.messages(board),
    queryFn: ({ signal }) => api.fetchMessages(board, signal),
    refetchInterval: live ? LIVE_CHAT_POLL_MS : false,
    refetchIntervalInBackground: false,
  });
}

export function usePostMessage(board: BoardId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (msg: NewMessage) => api.postMessage(msg),
    onSuccess: (fresh) => {
      // Show it now from the reply (1.8.1): before, it appeared only after a
      // full reload of the board. The refresh still runs in the background.
      addMessageToCache(qc, keys.messages(board), fresh);
      qc.invalidateQueries({ queryKey: keys.messages(board) });
      qc.invalidateQueries({ queryKey: keys.boards });
    },
  });
}

export function useEditMessage(board: BoardId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      id: number;
      body?: string;
      imageUri?: string;
      mentionIds?: number[];
    }) => api.editMessage(args.id, args.body, args.imageUri, args.mentionIds),
    onSuccess: (fresh) => patchMessageInCache(qc, board, fresh),
  });
}

export function useReactMessage(board: BoardId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: number; emoji: string }) =>
      api.reactToMessage(args.id, args.emoji),
    onSuccess: (fresh) => patchMessageInCache(qc, board, fresh),
  });
}

/** Put a just-posted message at the top of a cached thread (newest first). */
function addMessageToCache(
  qc: ReturnType<typeof useQueryClient>,
  key: readonly unknown[],
  fresh: BoardMessage,
) {
  qc.setQueryData<{ messages: BoardMessage[] }>(key, (prev) =>
    prev && !prev.messages.some((m) => m.id === fresh.id)
      ? { ...prev, messages: [fresh, ...prev.messages] }
      : prev,
  );
}

function patchMessageInCache(
  qc: ReturnType<typeof useQueryClient>,
  board: BoardId,
  fresh: BoardMessage,
) {
  qc.setQueryData<MessagesResponse>(keys.messages(board), (prev) =>
    prev
      ? { ...prev, messages: prev.messages.map((m) => (m.id === fresh.id ? fresh : m)) }
      : prev,
  );
}

export function useDeleteMessage(board: BoardId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deleteMessage(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.messages(board) }),
  });
}

// ---- Per-event message thread --------------------------------------

const eventMessagesKey = (id: number | string) => ["event", String(id), "messages"] as const;

export function useEventMessages(id: number | string) {
  return useQuery({
    queryKey: eventMessagesKey(id),
    queryFn: ({ signal }) => api.fetchEventMessages(id, signal),
    enabled: id != null && id !== "",
  });
}

function patchEventMessageInCache(
  qc: ReturnType<typeof useQueryClient>,
  id: number | string,
  fresh: BoardMessage,
) {
  qc.setQueryData<EventMessagesResponse>(
    eventMessagesKey(id),
    (prev) =>
      prev
        ? { ...prev, messages: prev.messages.map((m) => (m.id === fresh.id ? fresh : m)) }
        : prev,
  );
}

export function useEventThreadActions(id: number | string) {
  const qc = useQueryClient();
  const refreshThread = () => {
    qc.invalidateQueries({ queryKey: eventMessagesKey(id) });
    qc.invalidateQueries({ queryKey: keys.event(id) }); // messages_unread
  };
  return {
    post: useMutation({
      mutationFn: (args: { body: string; imageUri?: string }) =>
        api.postEventMessage(id, args.body, args.imageUri),
      onSuccess: (fresh) => {
        addMessageToCache(qc, eventMessagesKey(id), fresh);
        refreshThread();
      },
    }),
    edit: useMutation({
      mutationFn: (args: { mid: number; body?: string; imageUri?: string }) =>
        api.editEventMessage(id, args.mid, args.body, args.imageUri),
      onSuccess: (fresh) => patchEventMessageInCache(qc, id, fresh),
    }),
    react: useMutation({
      mutationFn: (args: { mid: number; emoji: string }) =>
        api.reactEventMessage(id, args.mid, args.emoji),
      onSuccess: (fresh) => patchEventMessageInCache(qc, id, fresh),
    }),
    remove: useMutation({
      mutationFn: (mid: number) => api.deleteEventMessage(id, mid),
      onSuccess: refreshThread,
    }),
  };
}

export function useEvents(past = false): UseQueryResult<EventSummary[]> {
  return useQuery({
    queryKey: keys.events(past),
    queryFn: ({ signal }) => api.fetchEvents({ past }, signal),
  });
}

export function useEvent(id: number | string): UseQueryResult<EventDetail> {
  return useQuery({
    queryKey: keys.event(id),
    queryFn: ({ signal }) => api.fetchEvent(id, signal),
    enabled: id != null && id !== "",
  });
}

/** After any write, refresh the affected event + the lists. */
function useInvalidateEvent(id: number | string) {
  const qc = useQueryClient();
  return (fresh?: EventDetail) => {
    if (fresh) qc.setQueryData(keys.event(id), fresh);
    qc.invalidateQueries({ queryKey: keys.event(id) });
    qc.invalidateQueries({ queryKey: ["events"] });
    qc.invalidateQueries({ queryKey: keys.home }); // Home cards carry roster counts
  };
}

export function useRsvp(id: number | string) {
  const invalidate = useInvalidateEvent(id);
  return useMutation({
    mutationFn: (body: RsvpBody) => api.submitRsvp(id, body),
    onSuccess: (fresh) => invalidate(fresh),
  });
}

/** Confirm / Can't make it on a waitlist promotion (server 0.36.0+). A 409
 *  ("already answered" / off the roster) still refreshes the event. */
export function useAnswerPromotion(id: number | string) {
  const invalidate = useInvalidateEvent(id);
  return useMutation({
    mutationFn: (action: "confirm" | "decline") => api.answerPromotion(id, action),
    onSuccess: (fresh) => invalidate(fresh),
    onError: () => invalidate(),
  });
}

export function usePatchEvent(id: number | string) {
  const invalidate = useInvalidateEvent(id);
  return useMutation({
    mutationFn: (body: EventPatchBody) => api.patchEvent(id, body),
    onSuccess: (fresh) => invalidate(fresh),
  });
}

export function useSendInvites(id: number | string) {
  const invalidate = useInvalidateEvent(id);
  return useMutation({
    mutationFn: (arg?: string | { directorMessage?: string; sendTo?: "new" | "all" }) =>
      typeof arg === "object"
        ? api.sendInvites(id, arg.directorMessage, arg.sendTo)
        : api.sendInvites(id, arg),
    onSuccess: () => invalidate(),
  });
}

export function useSendBatch(id: number | string) {
  const invalidate = useInvalidateEvent(id);
  return useMutation({
    mutationFn: () => api.sendBatch(id),
    onSuccess: () => invalidate(),
  });
}

export function useCandidates(id: number | string, enabled = true) {
  return useQuery<EventCandidates>({
    queryKey: ["event", String(id), "candidates"],
    queryFn: ({ signal }) => api.fetchCandidates(id, signal),
    enabled: enabled && id != null && id !== "",
  });
}

export function useBorrowCandidates(id: number | string, enabled = true) {
  return useQuery<BorrowPanel>({
    queryKey: ["event", String(id), "candidates", "borrow"],
    queryFn: ({ signal }) => api.fetchBorrowCandidates(id, signal),
    enabled: enabled && id != null && id !== "",
  });
}

export function useRosterAction(id: number | string) {
  const qc = useQueryClient();
  const invalidate = useInvalidateEvent(id);
  const mutationKey = ["roster-action", String(id)];
  return useMutation({
    mutationKey,
    mutationFn: (body: RosterAction) => api.rosterAction(id, body),
    onMutate: async (body) => {
      const current = qc.getQueryData<EventDetail>(keys.event(id));
      const next = current ? applyOptimisticRosterAction(current, body) : null;
      if (!next) return { previous: undefined };
      // Don't let an in-flight refetch land on top of the tick.
      await qc.cancelQueries({ queryKey: keys.event(id), exact: true });
      qc.setQueryData(keys.event(id), next);
      return { previous: current };
    },
    onError: (_e, _body, ctx) => {
      if (ctx?.previous) qc.setQueryData(keys.event(id), ctx.previous);
      if (qc.isMutating({ mutationKey }) <= 1) invalidate();
    },
    onSuccess: (fresh) => {
      // Rapid taps: a reply for tap #1 would overwrite tap #2's optimistic
      // tick, so only the last one in flight writes the server's copy.
      if (qc.isMutating({ mutationKey }) > 1) return;
      invalidate(fresh);
      qc.invalidateQueries({ queryKey: ["event", String(id), "candidates"] });
    },
  });
}

export function useDeleteEvent(id: number | string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.deleteEvent(id),
    onSuccess: () => {
      qc.removeQueries({ queryKey: keys.event(id) });
      qc.invalidateQueries({ queryKey: ["events"] });
      qc.invalidateQueries({ queryKey: keys.home });
    },
  });
}

export function usePenaltyBox(id: number | string) {
  const invalidate = useInvalidateEvent(id);
  const qc = useQueryClient();
  const done = (fresh: EventDetail) => {
    invalidate(fresh);
    qc.invalidateQueries({ queryKey: ["event", String(id), "candidates"] });
  };
  return {
    add: useMutation({
      mutationFn: (body: {
        player_id: number;
        severity?: PenaltySeverity;
        delay_hours?: number;
        reason?: string;
      }) => api.addPenaltyBox(id, body),
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: (playerId: number) => api.removePenaltyBox(id, playerId),
      onSuccess: done,
    }),
  };
}

/** Email guests on a non-skating event (server 0.42.0). Each change also
 *  refreshes the event, since a guest's Yes is a walk-on on the roster. */
export function useEmailGuests(id: number | string, enabled: boolean) {
  const qc = useQueryClient();
  const key = ["event", String(id), "email-guests"];
  const list = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api.fetchEmailGuests(id, signal),
    enabled,
  });
  const done = (fresh: EmailGuestList) => {
    qc.setQueryData(key, fresh);
    qc.invalidateQueries({ queryKey: keys.event(id), exact: true });
  };
  return {
    list,
    add: useMutation({
      mutationFn: (body: { name: string; email: string }) => api.addEmailGuest(id, body),
      onSuccess: done,
    }),
    resend: useMutation({ mutationFn: (gid: number) => api.resendEmailGuest(id, gid), onSuccess: done }),
    remove: useMutation({ mutationFn: (gid: number) => api.removeEmailGuest(id, gid), onSuccess: done }),
  };
}

export function useChirpOptions() {
  return useQuery({
    queryKey: ["chirp-options"],
    queryFn: ({ signal }) => api.fetchChirpOptions(signal),
    staleTime: 5 * 60_000,
  });
}

export function useTaunts(id: number | string) {
  const invalidate = useInvalidateEvent(id);
  return {
    post: useMutation({
      mutationFn: (v: { entryId: number; text: string; preset?: boolean }) =>
        api.postTaunt(id, v.entryId, v.text, v.preset ?? false),
      onSuccess: (fresh) => invalidate(fresh),
    }),
    remove: useMutation({
      mutationFn: (tauntId: number) => api.deleteTaunt(id, tauntId),
      onSuccess: (fresh) => invalidate(fresh),
    }),
  };
}

/** Chirps on the Late Scratches board (server 0.36.0 build 97+). */
export function useLateScratchTaunts(id: number | string) {
  const invalidate = useInvalidateEvent(id);
  return {
    post: useMutation({
      mutationFn: (v: { entryId: number; text: string; preset?: boolean }) =>
        api.postLateScratchTaunt(id, v.entryId, v.text, v.preset ?? false),
      onSuccess: (fresh) => invalidate(fresh),
    }),
    remove: useMutation({
      mutationFn: (tauntId: number) => api.deleteLateScratchTaunt(id, tauntId),
      onSuccess: (fresh) => invalidate(fresh),
    }),
  };
}

export function useInviteSchedule(id: number | string) {
  const invalidate = useInvalidateEvent(id);
  return {
    set: useMutation({
      mutationFn: (sendAtIso: string) => api.scheduleInvites(id, sendAtIso),
      onSuccess: (fresh) => invalidate(fresh),
    }),
    clear: useMutation({
      mutationFn: () => api.clearInviteSchedule(id),
      onSuccess: (fresh) => invalidate(fresh),
    }),
  };
}

export function useHeaderImage(id: number | string) {
  const invalidate = useInvalidateEvent(id);
  return {
    set: useMutation({
      mutationFn: (imageUri: string) => api.setHeaderImage(id, imageUri),
      onSuccess: (fresh) => invalidate(fresh),
    }),
    clear: useMutation({
      mutationFn: () => api.clearHeaderImage(id),
      onSuccess: (fresh) => invalidate(fresh),
    }),
  };
}

export function usePresets(nightId: number | null | undefined) {
  return useQuery<EventPreset[]>({
    queryKey: ["presets", nightId],
    queryFn: ({ signal }) => api.fetchPresets(nightId as number, signal),
    enabled: nightId != null,
  });
}

export function usePresetMutations(eventId: number | string, nightId: number | null | undefined) {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["presets", nightId] });
    qc.invalidateQueries({ queryKey: keys.event(eventId) });
  };
  return {
    save: useMutation({
      mutationFn: (body: { name: string; is_default?: boolean }) =>
        api.savePreset(eventId, body),
      onSuccess: invalidate,
    }),
    update: useMutation({
      mutationFn: (args: {
        presetId: number;
        body: { name?: string; is_default?: boolean; from_event_id?: number };
      }) => api.updatePreset(args.presetId, args.body),
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: (presetId: number) => api.deletePreset(presetId),
      onSuccess: invalidate,
    }),
  };
}

export function useCreateNextEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateNextEventBody) => api.createNextEvent(body),
    onSuccess: (fresh) => {
      qc.setQueryData(keys.event(fresh.id), fresh);
      qc.invalidateQueries({ queryKey: ["events"] });
    },
  });
}

export function useCreateNonSkatingEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: NonSkatingEventBody) => api.createNonSkatingEvent(body),
    onSuccess: (fresh) => {
      qc.setQueryData(keys.event(fresh.id), fresh);
      qc.invalidateQueries({ queryKey: ["events"] });
    },
  });
}

// ---- Player directory + skill ratings (director) ---------------------

export function usePlayers(params: { night?: number | null; goalies?: boolean; q?: string }) {
  return useQuery({
    queryKey: keys.players(params),
    queryFn: ({ signal }) => api.fetchPlayers(params, signal),
    placeholderData: (prev) => prev,
  });
}

export function usePlayer(id: number | undefined) {
  return useQuery({
    queryKey: keys.player(id ?? 0),
    queryFn: ({ signal }) => api.fetchPlayer(id as number, signal),
    enabled: id != null,
  });
}

/** The Site Director sets (badge) or removes (null) a player's badge (server 0.44.3+). */
export function useSavePlayerBadge(playerId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (badge: { text: string; border: string; color: string } | null): Promise<unknown> =>
      badge ? api.savePlayerBadge(playerId, badge) : api.clearPlayerBadge(playerId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.badges });
      qc.invalidateQueries({ queryKey: keys.player(playerId) });
    },
  });
}

export function useSaveMemberTitle(playerId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (title: string) => api.savePlayerTitle(playerId, title),
    onSuccess: (result) => {
      qc.setQueryData(keys.player(playerId), result);
      qc.invalidateQueries({ queryKey: ["players"] });
    },
  });
}

export function useSavePrimaryNight(playerId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (nightId: number | null) => api.savePlayerPrimaryNight(playerId, nightId),
    onSuccess: (result) => qc.setQueryData(keys.player(playerId), result),
  });
}

export function useSaveRatings(playerId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: RatingPatch) => api.savePlayerRatings(playerId, body),
    onSuccess: (result) => {
      if (result && "nights" in (result as object)) {
        qc.setQueryData(keys.player(playerId), result as PlayerDetail);
      } else {
        qc.invalidateQueries({ queryKey: keys.player(playerId) });
      }
      qc.invalidateQueries({ queryKey: ["players"] });
    },
  });
}



// ---- Team Generator (director) --------------------------------------

export function useTeamEvents() {
  return useQuery({
    queryKey: keys.teamEvents,
    queryFn: ({ signal }) => api.fetchTeamEvents(signal),
    staleTime: 60_000,
  });
}

export function useTeamHistory(eventId: number | null) {
  return useQuery({
    queryKey: keys.teamHistory(eventId ?? 0),
    queryFn: ({ signal }) => api.fetchTeamHistory(eventId as number, signal),
    enabled: eventId != null,
  });
}

export function useDeleteTeamHistory(eventId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (historyId: number) => api.deleteTeamHistory(historyId),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.teamHistory(eventId) }),
  });
}

/** The event's shared lineup (server 0.34+) — the same teams the website
 *  shows. Edits go through `api.postTeamLineupAction` and land back here
 *  with `setQueryData`; `useTeamLineupVersion` notices changes made
 *  elsewhere. */
export function useTeamLineup(eventId: number | null) {
  return useQuery({
    queryKey: keys.teamLineup(eventId ?? 0),
    queryFn: ({ signal }) => api.fetchTeamLineup(eventId as number, signal),
    enabled: eventId != null,
    staleTime: 0,
    retry: false, // a failure shows an error; nothing is balanced on the phone
  });
}

/** The 5 s "has anything changed?" poll while the generator is on screen.
 *  React Query pauses the interval while the app is in the background (the
 *  AppState focusManager in app/_layout.tsx); `enabled` follows screen focus. */
export function useTeamLineupVersion(eventId: number | null, enabled: boolean) {
  return useQuery({
    queryKey: keys.teamLineupVersion(eventId ?? 0),
    queryFn: ({ signal }) => api.fetchTeamLineupVersion(eventId as number, signal),
    enabled: enabled && eventId != null,
    refetchInterval: 5_000,
    refetchIntervalInBackground: false,
    staleTime: 0,
    retry: false,
  });
}

export function useResetJerseys(eventId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.resetJerseys(eventId),
    onSuccess: () => {
      // So the button hides immediately rather than waiting for the next
      // lineup refetch.
      qc.setQueryData(keys.teamLineup(eventId), (prev: TeamLineup | undefined) =>
        prev ? { ...prev, published_at: null } : prev,
      );
      qc.invalidateQueries({ queryKey: keys.event(eventId) }); // team_assignment
      qc.invalidateQueries({ queryKey: keys.home });
    },
  });
}

// ---- Player approval queue (director) -----------------------------

export function useApprovals(enabled = true) {
  return useQuery({
    queryKey: keys.approvals,
    queryFn: ({ signal }) => api.fetchApprovals(signal),
    enabled,
  });
}

export function useApprovePlayer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (profileId: number) => api.approvePlayer(profileId),
    onSuccess: (pending) => qc.setQueryData(keys.approvals, pending),
  });
}

/** Invite form options; `null` data = older server without site invites. */
export function useSiteInviteOptions() {
  return useQuery({
    queryKey: keys.siteInviteOptions,
    queryFn: ({ signal }) => api.fetchSiteInviteOptions(signal),
    staleTime: 5 * 60_000,
  });
}

export function useSendSiteInvites() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: SiteInvitePayload) => api.sendSiteInvites(payload),
    onSuccess: (data) => qc.setQueryData(keys.approvals, data.pending),
  });
}

export function useResendSiteInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (profileId: number) => api.resendSiteInvite(profileId),
    onSuccess: (data) => qc.setQueryData(keys.approvals, data.pending),
  });
}

export function useNameChangeApprovals() {
  return useQuery({
    queryKey: keys.nameChangeApprovals,
    queryFn: ({ signal }) => api.fetchNameChangeApprovals(signal),
  });
}

export function useDecideNameChange() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { requestId: number; decision: "APPROVED" | "DECLINED" }) =>
      api.decideNameChange(vars.requestId, vars.decision),
    onSuccess: (pending) => qc.setQueryData(keys.nameChangeApprovals, pending),
  });
}

export function useUsernameChangeApprovals() {
  return useQuery({
    queryKey: keys.usernameChangeApprovals,
    queryFn: ({ signal }) => api.fetchUsernameChangeApprovals(signal),
  });
}

export function useDecideUsernameChange() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { requestId: number; decision: "APPROVED" | "DECLINED" }) =>
      api.decideUsernameChange(vars.requestId, vars.decision),
    onSuccess: (pending) => qc.setQueryData(keys.usernameChangeApprovals, pending),
  });
}

// ---- Polls (player) ---------------------------------------------

export function usePolls() {
  return useQuery({ queryKey: keys.polls, queryFn: ({ signal }) => api.fetchPolls(signal) });
}

/** Closed polls with results (server 0.36.0+; [] on an older server). */
export function useClosedPolls() {
  return useQuery({ queryKey: keys.closedPolls, queryFn: ({ signal }) => api.fetchClosedPolls(signal) });
}

export function usePollActions() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: keys.polls });
  return {
    vote: useMutation({
      mutationFn: (a: { pollId: number; answers: Record<number, number> }) =>
        api.votePoll(a.pollId, a.answers),
      onSuccess: refresh,
    }),
    dismiss: useMutation({
      mutationFn: (pollId: number) => api.dismissPoll(pollId),
      onSuccess: refresh,
    }),
  };
}

// ---- Direct messages / inbox (player) --------------------------

export function useInbox() {
  return useQuery({
    queryKey: keys.inbox,
    queryFn: ({ signal }) => api.fetchInbox(signal),
    staleTime: 10_000,
  });
}

export function useDmThread(who: number | "system", live = false) {
  return useQuery({
    queryKey: keys.dmThread(who),
    queryFn: ({ signal }) => api.fetchDmThread(who, signal),
    refetchInterval: live ? LIVE_CHAT_POLL_MS : false,
    refetchIntervalInBackground: false,
  });
}

export function useSendDm(userId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => api.sendDm(userId, body),
    onSuccess: (thread) => {
      qc.setQueryData(keys.dmThread(userId), thread);
      qc.invalidateQueries({ queryKey: keys.inbox });
    },
  });
}

export function useDeleteDmThread() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (who: number | "system") => api.deleteDmThread(who),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.inbox }),
  });
}

/** React / edit / delete one message inside a DM thread. */
export function useDmMessageActions(who: number | "system") {
  const qc = useQueryClient();
  const refresh = () => {
    qc.invalidateQueries({ queryKey: keys.dmThread(who) });
    qc.invalidateQueries({ queryKey: keys.inbox });
  };
  return {
    react: useMutation({
      mutationFn: (v: { messageId: number; emoji: string }) =>
        api.reactDmMessage(v.messageId, v.emoji),
      onSuccess: refresh,
    }),
    edit: useMutation({
      mutationFn: (v: { messageId: number; body: string }) =>
        api.editDmMessage(v.messageId, v.body),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (messageId: number) => api.deleteDmMessage(messageId),
      onSuccess: refresh,
    }),
  };
}

export function useNightDirectors(nightId: number | null) {
  return useQuery({
    queryKey: ["night-directors", nightId],
    queryFn: ({ signal }) => api.fetchNightDirectors(nightId as number, signal),
    enabled: nightId != null,
  });
}

export function useMessageNightDirectors(nightId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => api.messageNightDirectors(nightId, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.inbox }),
  });
}

// ---- Poll authoring (director) --------------------------------

export function useManagePolls() {
  return useQuery({ queryKey: keys.managePolls, queryFn: ({ signal }) => api.fetchManagePolls(signal) });
}

export function usePollResults(id: number | undefined) {
  return useQuery({
    queryKey: keys.pollResults(id ?? 0),
    queryFn: ({ signal }) => api.fetchPollResults(id as number, signal),
    enabled: id != null,
  });
}

export function usePollAdminMutations() {
  const qc = useQueryClient();
  const refresh = () => {
    qc.invalidateQueries({ queryKey: keys.managePolls });
    qc.invalidateQueries({ queryKey: keys.polls });
  };
  return {
    create: useMutation({ mutationFn: (b: NewPoll) => api.createPoll(b), onSuccess: refresh }),
    update: useMutation({
      mutationFn: (a: { id: number; body: Partial<NewPoll> & { status?: "ACTIVE" | "CLOSED" } }) =>
        api.updatePoll(a.id, a.body),
      onSuccess: (r) => {
        qc.setQueryData(keys.pollResults(r.id), r);
        refresh();
      },
    }),
    remove: useMutation({ mutationFn: (id: number) => api.deletePoll(id), onSuccess: refresh }),
  };
}

/** Skate Directors and their groups (server 0.38.0+). */
export function useDirectors() {
  return useQuery({
    queryKey: keys.directors,
    queryFn: ({ signal }) => api.fetchDirectors(signal),
    staleTime: 5 * 60_000,
  });
}

/** Home page ads (server 0.38.1+). */
export function useHomeAds() {
  return useQuery({
    queryKey: keys.homeAds,
    queryFn: ({ signal }) => api.fetchHomeAds(signal),
    staleTime: 5 * 60_000,
  });
}

/** The website's header + Home hero picks (server 0.38.2+). A fresh pick each
 *  time Home opens, like a website page load; never an error state. */
export function useBranding() {
  return useQuery({
    queryKey: keys.branding,
    queryFn: ({ signal }) => api.fetchBranding(signal),
    staleTime: 0,
    retry: false,
  });
}


// ---- The Bender Box (server 0.43.0, Beta shame_box) -----------------------

/** Who's in the box. `enabled` = the Beta is on for this user; the server
 *  answers 403 otherwise. */
/** Every custom badge (server 0.44.3+). Small and shared by every name on
 *  screen, so one cached query; refreshed every 5 minutes. */
export function useBadges() {
  return useQuery({
    queryKey: keys.badges,
    queryFn: ({ signal }) => api.fetchBadges(signal),
    staleTime: 5 * 60_000,
  });
}

export function useBenderRankings(enabled: boolean) {
  return useQuery({
    queryKey: keys.benderRankings,
    queryFn: ({ signal }) => api.fetchBenderRankings(signal),
    enabled,
    staleTime: 60_000,
  });
}

export function useShameBox(enabled: boolean) {
  return useQuery({
    queryKey: keys.shameBox,
    queryFn: ({ signal }) => api.fetchShameBox(signal),
    enabled,
    staleTime: 30_000,
  });
}

export function useShameBoxEntry(id: number) {
  return useQuery({
    queryKey: keys.shameBoxEntry(id),
    queryFn: ({ signal }) => api.fetchShameBoxEntry(id, signal),
    enabled: Number.isFinite(id),
  });
}

export function useShameBoxPlayers(enabled: boolean) {
  return useQuery({
    queryKey: ["shame-box", "players"],
    queryFn: ({ signal }) => api.fetchShameBoxPlayers(signal),
    enabled,
  });
}

export function useShameChirpOptions() {
  return useQuery({
    queryKey: ["shame-box", "chirp-options"],
    queryFn: ({ signal }) => api.fetchShameChirpOptions(signal),
    staleTime: 5 * 60_000,
  });
}

/** Chirp, delete a chirp, let them out — each answers with the fresh stay. */
export function useShameBoxActions(id: number) {
  const qc = useQueryClient();
  const fresh = (entry: ShameBoxEntry) => {
    qc.setQueryData(keys.shameBoxEntry(id), entry);
    qc.invalidateQueries({ queryKey: keys.shameBox, exact: true });
  };
  return {
    post: useMutation({
      mutationFn: (v: { text: string; preset?: boolean }) => api.postShameChirp(id, v.text, v.preset ?? false),
      onSuccess: fresh,
    }),
    remove: useMutation({
      mutationFn: (tauntId: number) => api.deleteShameChirp(tauntId),
      onSuccess: fresh,
    }),
    release: useMutation({
      mutationFn: () => api.releaseFromShameBox(id),
      onSuccess: fresh,
    }),
  };
}

export function useSendToShameBox() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { player_id: number; reason: string; days: number }) => api.sendToShameBox(v),
    onSuccess: (entry) => {
      qc.setQueryData(keys.shameBoxEntry(entry.id), entry);
      qc.invalidateQueries({ queryKey: ["shame-box"] });
    },
  });
}

// Bender Reports (server 0.43.0).

export function useBenderReportForm(enabled: boolean) {
  return useQuery({
    queryKey: ["shame-box", "reports", "form"],
    queryFn: ({ signal }) => api.fetchBenderReportForm(signal),
    enabled,
  });
}

export function useSubmitBenderReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: BenderReportInput) => api.submitBenderReport(v),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["shame-box", "reports"] }),
  });
}

/** Reports waiting on me (directors). Not gated by the Beta. */
export function useBenderPending(enabled = true) {
  return useQuery({
    queryKey: ["shame-box", "reports", "pending"],
    queryFn: ({ signal }) => api.fetchBenderPending(signal),
    enabled,
  });
}

export function useDecideBenderReport() {
  const qc = useQueryClient();
  const done = (_r: unknown, v: { id: number }) => {
    qc.setQueryData<BenderPending>(["shame-box", "reports", "pending"], (old) =>
      old ? { ...old, reports: old.reports.filter((r) => r.id !== v.id) } : old,
    );
    qc.invalidateQueries({ queryKey: ["shame-box"] });
  };
  return {
    approve: useMutation({
      mutationFn: (v: { id: number; edits: BenderApproveInput }) => api.approveBenderReport(v.id, v.edits),
      onSuccess: done,
    }),
    reject: useMutation({
      mutationFn: (v: { id: number }) => api.rejectBenderReport(v.id),
      onSuccess: done,
    }),
  };
}

// ---- Jersey orders (server 0.43.0) ---------------------------------------

export function useJerseys() {
  return useQuery({ queryKey: keys.jerseys, queryFn: ({ signal }) => api.fetchJerseys(signal) });
}

export function useJerseyActions() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: keys.jerseys });
  return {
    create: useMutation({ mutationFn: (form: JerseyForm) => api.createJersey(form), onSuccess: refresh }),
    update: useMutation({
      mutationFn: ({ id, form }: { id: number; form: JerseyForm }) => api.updateJersey(id, form),
      onSuccess: refresh,
    }),
    remove: useMutation({ mutationFn: (id: number) => api.deleteJersey(id), onSuccess: refresh }),
  };
}

/** `enabled`: the user can manage jerseys (the server answers 403 otherwise). */
export function useJerseyManage(status: JerseyStatus, enabled: boolean) {
  return useQuery({
    queryKey: keys.jerseyManage(status),
    queryFn: ({ signal }) => api.fetchJerseyManage(status, signal),
    enabled,
  });
}

export function useSetJerseyCaptain() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, letter }: { id: number; letter: string }) => api.setJerseyCaptain(id, letter),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.jerseys }),
  });
}

export function useSetJerseysDelivered(status: JerseyStatus) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ids, delivered }: { ids: number[]; delivered: boolean }) =>
      api.setJerseysDelivered(ids, delivered, status),
    onSuccess: (data) => {
      qc.setQueryData(keys.jerseyManage(status), data);
      qc.invalidateQueries({ queryKey: keys.jerseys });
    },
  });
}

/** Socks / Shells on the order form (server 0.44.0). Refreshes the form too. */
export function useSetJerseyOffer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (change: Parameters<typeof api.setJerseyOffer>[0]) => api.setJerseyOffer(change),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.jerseys }),
  });
}

/** Numbers that aren't allowed (server 0.44.1). Refreshes the form too. */
export function useSetJerseyBlocked() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (change: Parameters<typeof api.setJerseyBlocked>[0]) => api.setJerseyBlocked(change),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.jerseys }),
  });
}

/** Staff delete any order (the owner deletes theirs from useJerseyActions). */
export function useDeleteJersey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deleteJersey(id),
    onSuccess: (_data, id) => {
      // Drop the row at once; the refetch then fixes the counts.
      qc.setQueriesData<JerseyManage>({ queryKey: ["jerseys", "manage"] }, (old) =>
        old ? { ...old, requests: old.requests.filter((r) => r.id !== id) } : old,
      );
      return qc.invalidateQueries({ queryKey: keys.jerseys });
    },
  });
}

export function useSetJerseysOrdered(status: JerseyStatus) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ids, ordered }: { ids: number[]; ordered: boolean }) => api.setJerseysOrdered(ids, ordered, status),
    onSuccess: (data) => {
      qc.setQueryData(keys.jerseyManage(status), data);
      qc.invalidateQueries({ queryKey: keys.jerseys });
    },
  });
}
