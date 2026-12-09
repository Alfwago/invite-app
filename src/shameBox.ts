// The Bender Box (app 1.9.0 / server 0.43.0, Beta shame_box, owner
// 2026-12-08): directors send a player in with a short reason for 1, 3 or
// 7 days; everyone chirps them. Pure helpers, tested in shameBox.test.ts.

import type { BenderCareer, ShameBox, ShameBoxEntry, Taunt } from "./api/types.ts";

export const SHAME_BOX_TITLE = "The Bender Box";

/** Home shows the card when someone's in the box or there's a Bender of
 *  the Week — or, empty, only to directors (so they can send someone in). */
export function shameBoxCardVisible(box: ShameBox | undefined | null): boolean {
  if (!box) return false;
  return box.entries.length > 0 || box.can_send || !!box.bender_of_week;
}

export function shameHeadline(entry: Pick<ShameBoxEntry, "is_me" | "name" | "is_queued">): string {
  const where = entry.is_queued ? "up next in the Bender Box" : "in the Bender Box";
  return entry.is_me ? `You're ${where}` : `${entry.name} is ${where}`;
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

/** What's missing before a Bender Report can go (server 0.43.0), or null. */
export function reportProblem(v: {
  playerId: number | null;
  directorId: number | null;
  date: string | null;
  reason: string;
  days: number | null;
  reasonMax: number;
}): string | null {
  if (v.playerId == null) return "Pick who the Bender is.";
  if (v.directorId == null) return "Pick the director for the skate.";
  if (!v.date) return "Pick the date of the Bender.";
  const reason = v.reason.trim();
  if (!reason) return "Say what the Bender was.";
  if (reason.length > v.reasonMax) return `Keep it to ${v.reasonMax} characters.`;
  if (v.days == null) return "Pick how long.";
  return null;
}

/** "12 trips to the box · Bender of the Week ×2" */
export function careerLine(c: Pick<BenderCareer, "count" | "weeks_won">): string {
  const trips = `${c.count} trip${c.count === 1 ? "" : "s"} to the box`;
  return c.weeks_won > 0 ? `${trips} · Bender of the Week ×${c.weeks_won}` : trips;
}

/** "3 more for Silver", or null at Legendary. */
export function nextLevelLine(c: Pick<BenderCareer, "next">): string | null {
  return c.next ? `${c.next.to_go} more for ${c.next.label}` : null;
}

/** "Dec 7" from "2026-12-07" (no timezone shift). */
export function shortDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return y && m && d ? `${months[m - 1]} ${d}` : iso;
}
