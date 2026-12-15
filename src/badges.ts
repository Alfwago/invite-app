// Custom badges (server 0.44.3, owner 2026-12-15): the Site Director's
// badge beside a name. Mirrors invite-server invitations/custom_badges.py.
// No React Native imports, so it runs under `npm test`.

import type { CustomBadge } from "./api/types.ts";

export type BadgeKind = CustomBadge["kind"];
export type BadgeBorder = CustomBadge["border"];

export const DEFAULT_BADGE_COLOR = "#d4af37";
export const MAX_WORD = 12;

/** Owner's styles: a letter can be plain, circle or pill; a word or an emoji plain or pill. */
export const BORDERS: Record<BadgeKind, BadgeBorder[]> = {
  letter: ["", "circle", "pill"],
  word: ["", "pill"],
  emoji: ["", "pill"],
};

const EMOJI_ONLY = /^[\p{Extended_Pictographic}\p{Emoji_Component}‍️⃣]+$/u;
const HAS_PICTO = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

/** "letter" / "word" / "emoji", or null when it's empty. */
export function badgeKind(text: string): BadgeKind | null {
  const t = text.trim();
  if (!t) return null;
  if (EMOJI_ONLY.test(t) && HAS_PICTO.test(t)) return "emoji";
  return [...t].length === 1 ? "letter" : "word";
}

/** What's wrong with a badge, or null when the server will take it. */
export function badgeProblem(text: string, border: BadgeBorder, color: string): string | null {
  const t = text.trim();
  const kind = badgeKind(t);
  if (!kind) return "Type a letter, a word or an emoji.";
  if (kind !== "emoji") {
    if (HAS_PICTO.test(t)) return "Use letters or an emoji, not both.";
    if (!/^[A-Za-z0-9 .&'!?#+-]+$/.test(t)) return "Letters, numbers and simple punctuation only.";
    if (t.length > MAX_WORD) return `Keep it to ${MAX_WORD} characters or fewer.`;
  }
  if (!BORDERS[kind].includes(border)) return kind === "letter" ? "Pick None, Circle or Pill." : "Pick None or Pill.";
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return "Colour must look like #d4af37.";
  return null;
}

/** The border to keep when the text changes kind (a circle needs a single letter). */
export function fitBorder(text: string, border: BadgeBorder): BadgeBorder {
  const kind = badgeKind(text);
  if (!kind) return border;
  return BORDERS[kind].includes(border) ? border : "pill";
}

/** The badge for a user id from the cached map, or null. */
export function badgeFor(map: Record<string, CustomBadge> | undefined, userId: number | null | undefined): CustomBadge | null {
  if (!map || userId == null) return null;
  return map[String(userId)] ?? null;
}
