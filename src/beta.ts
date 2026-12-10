// Beta switches (1.8.3 / server 0.42.0, owner 2026-12-01): features tagged
// Beta stay hidden until an admin turns them on for this person (Django
// admin → Beta features), then for everyone — no app update needed. The
// list comes from /api/me/.

export const TEAM_BREAKDOWN = "team_breakdown";
export const EFFORT = "effort";
export const EMAIL_GUESTS = "email_guests";
export const SHAME_BOX = "shame_box";
export const LOCKER_ROOM_BETA = "locker_room";

export function hasBeta(me: { beta_features?: string[] } | null | undefined, key: string): boolean {
  return !!me?.beta_features?.includes(key);
}

/** Still in Beta for this user (on for chosen people only): show a BETA tag.
 *  On for everyone = released, no tag (owner 2026-12-01). Servers without
 *  beta_tagged (none ship Beta features) count as tagged. */
export function isBetaTagged(
  me: { beta_features?: string[]; beta_tagged?: string[] } | null | undefined,
  key: string,
): boolean {
  if (!hasBeta(me, key)) return false;
  return me?.beta_tagged ? me.beta_tagged.includes(key) : true;
}
