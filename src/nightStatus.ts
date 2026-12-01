// Night status in "Next up" order (1.8.3, owner 2026-12-01: "Show in date
// sequence ... Follow how the website looks"). Like the website's Home table:
// nights with a next skate by that skate's date and time, soonest first; nights
// with nothing scheduled go in a separate "no date set" list, in day order.

interface NightLike {
  name: string;
  weekday: number;
  next_event: { date: string; start_time: string | null } | null;
}

export function nightsByNextSkate<T extends NightLike>(nights: T[]): { dated: T[]; undated: T[] } {
  const when = (n: T) => `${n.next_event!.date} ${n.next_event!.start_time ?? "00:00:00"}`;
  const dated = nights
    .filter((n) => n.next_event)
    .sort((a, b) => when(a).localeCompare(when(b)) || a.name.localeCompare(b.name));
  const undated = nights
    .filter((n) => !n.next_event)
    .sort((a, b) => a.weekday - b.weekday || a.name.localeCompare(b.name));
  return { dated, undated };
}

// ---- One compact row per night (1.8.3, owner 2026-12-01, Art + Amy) ------
// "Name, date and how many spots open ... not too busy." Line 2 reads
// "Thu, Dec 3 · 10:00 PM · 6 spots open · Need 1 goalie".

interface RosterLike {
  skaters: number;
  capacity: number | null;
  waitlist: number;
  is_full: boolean;
  skater_spots_open: number | null;
  goalie_spots_open: number | null;
  goalies_needed: number | null;
  is_skating?: boolean;
  spots_open?: number | null;
}

export interface SpotsText {
  /** "6 spots open", "Full · 3 on waitlist", "RSVPs closed"… */
  text: string;
  /** "Need 1 goalie" — red, only when goalies are short. */
  goalieNeed: string | null;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function needGoalies(open: number): string {
  return `Need ${plural(open, "goalie", "goalies")}`;
}

function openSpotsText(open: number | null, r: RosterLike, noun: string): string {
  if (r.is_full) return r.waitlist > 0 ? `Full · ${r.waitlist} on waitlist` : "Full";
  if (r.capacity == null || open == null) return `${r.skaters} going`;
  if (open <= 0) return "Full";
  return plural(open, `${noun} open`, `${noun}s open`);
}

/** The spots part of a night row. ``goalieOnly`` = a goalie who doesn't also
 *  skate: "6 spots open" would read as room for them, so they get the goalie
 *  count instead (Amy). */
export function nightSpotsText(
  event: { status: string; roster: RosterLike },
  goalieOnly = false,
): SpotsText {
  if (event.status === "DRAFT") return { text: "Invites not out yet", goalieNeed: null };
  if (event.status === "CLOSED") return { text: "RSVPs closed", goalieNeed: null };
  if (event.status === "COMPLETED") return { text: "Done", goalieNeed: null };
  const r = event.roster;
  if (r.is_skating === false) return { text: openSpotsText(r.spots_open ?? null, r, "spot"), goalieNeed: null };
  const goalieOpen = r.goalie_spots_open ?? 0;
  if (goalieOnly && r.goalies_needed != null) {
    return goalieOpen > 0
      ? { text: "", goalieNeed: needGoalies(goalieOpen) }
      : { text: "Goalies set", goalieNeed: null };
  }
  return {
    text: openSpotsText(r.skater_spots_open, r, "spot"),
    goalieNeed: goalieOpen > 0 ? needGoalies(goalieOpen) : null,
  };
}
