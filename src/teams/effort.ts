// Effort in the Team Generator (1.8.3, owner 2026-12-01, Beta "effort"): a
// bar behind each name (effort out of 5) and each team's Effort total, "so
// we can see if the teams are out of balance". Never part of the balancing.
// Same rules as the website (obh_teams/views/teams.js effortLine).

export const EFFORT_BAR_COLOR = "rgba(90, 169, 230, 0.30)";

/** Width of the bar behind a name, 0-100; null = not rated, no bar. */
export function effortPct(effort: number | null | undefined): number | null {
  if (effort == null) return null;
  return (Math.max(0, Math.min(5, effort)) / 5) * 100;
}

export interface TeamEffort {
  total: number;
  avg: number;
  unrated: number;
}

/** A team's Effort from its rated skaters; null when nobody is rated. */
export function teamEffort(players: { effort?: number | null }[]): TeamEffort | null {
  const rated = players.filter((p) => p.effort != null);
  if (!rated.length) return null;
  const total = rated.reduce((sum, p) => sum + (p.effort as number), 0);
  return { total, avg: total / rated.length, unrated: players.length - rated.length };
}

/** "up" / "down" when this team's average is 0.25+ above / below the other's. */
export function effortEdge(mine: TeamEffort | null, other: TeamEffort | null): "up" | "down" | null {
  if (!mine || !other) return null;
  const gap = mine.avg - other.avg;
  return gap >= 0.25 ? "up" : gap <= -0.25 ? "down" : null;
}

/** "Effort 31.5 · avg 3.15 · 2 not rated", or "Effort: not rated yet". */
export function effortText(mine: TeamEffort | null): string {
  if (!mine) return "Effort: not rated yet";
  const parts = [`Effort ${mine.total.toFixed(1)}`, `avg ${mine.avg.toFixed(2)}`];
  if (mine.unrated) parts.push(`${mine.unrated} not rated`);
  return parts.join(" · ");
}
