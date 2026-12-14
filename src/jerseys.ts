// Jersey orders (1.9.0 / server 0.43.0, owner 2026-12-08). Pure helpers for
// the form and lists; the server re-checks everything (jerseys.py).

import type { BlockedJerseyNumber, JerseyForm, JerseyPrices, JerseyRequest } from "./api/types.ts";

export const EMPTY_JERSEY: JerseyForm = {
  name_on_back: "",
  name_blank: false,
  socks_colors: [],
  number: "",
  jersey_size: "",
  socks_size: "",
  shells_size: "",
  shoulder_patch: null,
  // A new request starts with a jersey (Amy 2026-12-11).
  order_jersey: true,
  order_socks: false,
  order_shells: false,
};

export const NOTHING_PICKED = "Pick at least one: Jerseys, Socks or Shells.";

/** What goes to the server: unticked items blanked (older servers go by
 *  the sizes alone). */
export function jerseyBody(f: JerseyForm, sockColors: string[]): JerseyForm {
  return {
    ...f,
    socks_size: f.order_socks ? f.socks_size : "",
    shells_size: f.order_shells ? f.shells_size : "",
    socks_colors: !f.order_socks || !f.socks_size ? [] : sockColors.length === 1 ? sockColors : f.socks_colors.filter((c) => sockColors.includes(c)),
  };
}

/** Estimated cost of the form at the Equipment Manager's prices, or null
 *  when there's no jersey price. Socks are per pair (Black + Gold = 2). */
export function jerseyEstimate(f: JerseyForm, prices: JerseyPrices | undefined, sockColors: string[] = []): number | null {
  const n = (v: string | null | undefined) => (v ? Number(v) : 0);
  if (!prices?.jersey) return null;
  let total = f.order_jersey ? n(prices.jersey) : 0;
  if (f.order_socks && f.socks_size) {
    const pairs = sockColors.length > 1 ? Math.max(1, f.socks_colors.filter((c) => sockColors.includes(c)).length) : 1;
    total += n(prices.socks) * pairs;
  }
  if (f.order_shells && f.shells_size) total += n(prices.shells);
  total += n(prices.shipping); // once per request
  return total;
}

/** A saved request back into the form, for "Change". */
export function formFrom(r: JerseyRequest): JerseyForm {
  return {
    name_on_back: r.name_on_back,
    name_blank: !r.name_on_back,
    socks_colors: r.socks_color ? r.socks_color.split(" + ") : [],
    number: r.number,
    jersey_size: r.jersey_size,
    socks_size: r.socks_size,
    shells_size: r.shells_size,
    shoulder_patch: r.shoulder_patch_id,
    order_jersey: !!r.jersey_size,
    order_socks: !!r.socks_size,
    order_shells: !!r.shells_size,
  };
}

/** What's stopping the form from being sent, or null when it's ready. */
/** Nobody wears 99 (owner 2026-12-10); the server says the same. */
export const NO_99 = "99? You think you can wear 99? No chance. Pick another number.";

/** The pop-up for a number that isn't allowed, or null. `blocked` is the
 *  Equipment Manager's list (server 0.44.1); an older server: just 99. */
export function blockedMessage(number: string, blocked?: BlockedJerseyNumber[]): string | null {
  const list = blocked ?? [{ number: "99", message: NO_99 }];
  return list.find((b) => b.number === number.trim())?.message ?? null;
}

/** `kept`: socks / shells no longer offered stay on the request, so it isn't empty. */
export function jerseyProblem(
  f: JerseyForm,
  nameMax = 20,
  sockColors: string[] = [],
  kept = false,
  blocked?: BlockedJerseyNumber[],
): string | null {
  if (!f.order_jersey && !f.order_socks && !f.order_shells && !kept) return NOTHING_PICKED;
  if (f.order_jersey) {
    if (f.shoulder_patch == null) return "Pick a shoulder patch.";
    if (!/^\d{1,2}$/.test(f.number.trim())) return "Enter a number from 0 to 99.";
    const no = blockedMessage(f.number, blocked);
    if (no) return no;
    if (!f.jersey_size) return "Pick a jersey size.";
    if (!f.name_blank && !f.name_on_back.trim()) return "Type the name for the back, or turn on Leave blank.";
    if (f.name_on_back.trim().length > nameMax) return `The name on the back can be ${nameMax} characters at most.`;
  }
  if (f.order_socks) {
    // Colour first, then size, as the form asks them.
    if (sockColors.length > 1 && !f.socks_colors.some((c) => sockColors.includes(c)))
      return `Pick a sock colour: ${sockColors.join(", ")} or both.`;
    if (!f.socks_size) return "Pick a socks size.";
  }
  if (f.order_shells && !f.shells_size) return "Pick a shells size.";
  return null;
}

/** "#07 MALONE · XL · C" */
export function jerseyTitle(r: Pick<JerseyRequest, "number" | "name_on_back" | "jersey_size" | "captain_letter">): string {
  if (!r.jersey_size) return "No jersey";
  const head = `#${r.number}${r.name_on_back ? ` ${r.name_on_back}` : ""}`;
  return [head, r.jersey_size, r.captain_letter].filter(Boolean).join(" · ");
}

/** "Socks Senior · Shells L · Patch: Wednesday Wrecking Crew" (empty parts left out). */
export function jerseyExtras(
  r: Pick<JerseyRequest, "socks_size" | "shells_size" | "shoulder_patch"> & { socks_color?: string },
): string {
  return [
    r.socks_size ? `Socks ${r.socks_size}${r.socks_color ? ` ${r.socks_color}` : ""}` : "",
    r.shells_size ? `Shells ${r.shells_size}` : "",
    r.shoulder_patch ? `Patch: ${r.shoulder_patch}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

export function exportFilename(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `OBH-Jersey-Order-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.xlsx`;
}
