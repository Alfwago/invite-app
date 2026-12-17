// Player profiles' skate-group pick (owner 2026-12-16): the night a director
// picks stays picked — across opening a player, Back, leaving the screen and
// restarting the app — until they tap All. Per device. Pure module so it's
// unit-testable; src/playersNightStore.ts loads/saves it.

/** Secure-store key. Absent = All. */
export const PLAYERS_NIGHT_KEY = "obh.playersNight";

/** Stored value → night id, or null (All) for missing / garbled. */
export function parsePlayersNight(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function serializePlayersNight(night: number | null): string {
  return night == null ? "" : String(night);
}

/** A remembered night that's no longer in the director's list reads as All. */
export function validNight(night: number | null, nights: { id: number }[] | undefined): number | null {
  if (night == null || !nights) return night;
  return nights.some((n) => n.id === night) ? night : null;
}

/** Button text: the server's short name ("Sunday AM", 0.44.3+), else the name. */
export function nightButtonLabel(n: { name: string; short_name?: string }): string {
  return n.short_name || n.name;
}
