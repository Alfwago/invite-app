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

/** Is this side full for a switch (the side they're not on now)? Only an
 *  existing Yes gets `rsvp_switch`, so a first RSVP never shows "Full". */
export function sideFull(rsvpSwitch: RsvpSwitch, side: "goalie" | "skater"): boolean {
  return !!rsvpSwitch && rsvpSwitch.waitlist && rsvpSwitch.to === side;
}

/** The line under "Playing as" while a Yes is switching sides (Amy
 *  2026-12-13): names the button, and says what a full side costs. */
export function switchNote(args: {
  answeredStatus?: string;
  answeredGoalie?: boolean;
  choice: string;
  asGoalie: boolean;
  rsvpSwitch: RsvpSwitch;
}): string | null {
  const { answeredStatus, answeredGoalie, choice, asGoalie, rsvpSwitch } = args;
  if (answeredStatus !== "YES" || choice !== "YES") return null;
  if (asGoalie === !!answeredGoalie) return null;
  const side = asGoalie ? "goalie" : "skater";
  const was = asGoalie ? "skater" : "goalie";
  if (sideFull(rsvpSwitch, side)) {
    const Side = side[0].toUpperCase() + side.slice(1);
    return `${Side} spots are full. Saving puts you on the ${side} waitlist and gives up your ${was} spot.`;
  }
  return `Tap Save changes to switch to ${side}.`;
}

/** Director roster: the link on a Goalie & Skater row and, when the side
 *  they'd move to is full, the "anyway?" prompt (owner 2026-12-13). The
 *  director keeps them in either way — it's the director's call. */
export function directorSwitchCopy(name: string, isGoalie: boolean, sideFull: boolean) {
  const to = isGoalie ? "skater" : "goalie";
  const label = `Move to ${to}`;
  if (!sideFull) return { to, label, confirm: null as null | { title: string; body: string } };
  const Side = to[0].toUpperCase() + to.slice(1);
  return {
    to,
    label,
    confirm: {
      title: `${Side} spots are full`,
      body: `Move ${name} to ${to} anyway? They keep their spot, so ${to}s will be over the limit.`,
    },
  };
}
