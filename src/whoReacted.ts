import type { MessageReaction } from "./api/types.ts";

/** Who reacted (owner 2026-12-12): the held emoji first, then the rest in
 *  the server's order. */
export function whoReactedOrder(reactions: MessageReaction[], emoji: string): MessageReaction[] {
  const held = reactions.filter((r) => r.emoji === emoji);
  return [...held, ...reactions.filter((r) => r.emoji !== emoji)];
}

/** Names for one emoji. An older server sends none: say how many instead. */
export function whoReactedNames(r: MessageReaction): string[] {
  if (r.names && r.names.length) return r.names;
  return [r.count === 1 ? "1 person" : `${r.count} people`];
}
