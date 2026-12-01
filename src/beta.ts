// Beta switches (1.8.3 / server 0.42.0, owner 2026-12-01): features tagged
// Beta stay hidden until an admin turns them on for this person (Django
// admin → Beta features), then for everyone — no app update needed. The
// list comes from /api/me/.

export const TEAM_BREAKDOWN = "team_breakdown";
export const EFFORT = "effort";

export function hasBeta(me: { beta_features?: string[] } | null | undefined, key: string): boolean {
  return !!me?.beta_features?.includes(key);
}
