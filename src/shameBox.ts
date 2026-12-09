// The Bender Box (app 1.9.0 / server 0.43.0, Beta shame_box, owner
// 2026-12-08): directors send a player in with a short reason for 1, 3 or
// 7 days; everyone chirps them. Pure helpers, tested in shameBox.test.ts.

import type { ShameBox, ShameBoxEntry, Taunt } from "./api/types.ts";

export const SHAME_BOX_TITLE = "The Bender Box";

/** Home shows the card when someone's in the box — or, empty, only to
 *  directors (so they can send someone in). */
export function shameBoxCardVisible(box: ShameBox | undefined | null): boolean {
  if (!box) return false;
  return box.entries.length > 0 || box.can_send;
}

export function shameHeadline(entry: Pick<ShameBoxEntry, "is_me" | "name">): string {
  return entry.is_me ? "You're in the Bender Box" : `${entry.name} is in the Bender Box`;
}

export function shameRowMeta(entry: Pick<ShameBoxEntry, "time_left" | "chirp_count">): string {
  const n = entry.chirp_count ?? 0;
  return `${entry.time_left} · ${n} chirp${n === 1 ? "" : "s"}`;
}

/** Author or director (server's can_delete); older payloads: own chirps. */
export function canDeleteChirp(t: Pick<Taunt, "mine" | "can_delete">): boolean {
  return t.can_delete ?? t.mine;
}

/** What's missing before a director can send, or null when it's ready. */
export function sendProblem(v: {
  playerId: number | null;
  reason: string;
  days: number | null;
  reasonMax: number;
}): string | null {
  if (v.playerId == null) return "Pick a player.";
  const reason = v.reason.trim();
  if (!reason) return "Say why they belong in the box.";
  if (reason.length > v.reasonMax) return `Keep the reason to ${v.reasonMax} characters.`;
  if (v.days == null) return "Pick how long.";
  return null;
}
