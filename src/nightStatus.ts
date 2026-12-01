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
