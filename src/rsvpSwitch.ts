/** Goalie & Skater switching sides from Change RSVP (server 0.44.3, owner
 *  2026-12-13). The server puts a switcher on the other side's waitlist
 *  when it's full; this is the warning to show before they save. */
export type RsvpSwitch = { to: "goalie" | "skater"; waitlist: boolean } | null | undefined;

export function switchWarning({
  answeredStatus,
  answeredGoalie,
  choice,
  asGoalie,
  rsvpSwitch,
}: {
  answeredStatus?: string;
  answeredGoalie?: boolean;
  choice: string;
  asGoalie: boolean;
  rsvpSwitch: RsvpSwitch;
}): string | null {
  if (answeredStatus !== "YES" || choice !== "YES") return null;
  if (asGoalie === !!answeredGoalie) return null;
  if (!rsvpSwitch || !rsvpSwitch.waitlist) return null;
  const side = asGoalie ? "goalie" : "skater";
  const was = asGoalie ? "skater" : "goalie";
  const Side = side[0].toUpperCase() + side.slice(1);
  return `${Side} spots are full. Switching puts you on the ${side} waitlist and gives up your ${was} spot.`;
}
