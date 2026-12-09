import type { BoardId } from "./api/types.ts";

/**
 * A board push's `data.board` is a Night id, null (Main) or "directors".
 * The Messages tab gets it as a route param so a tapped push opens that
 * board, not just the tab. `at` makes each tap a new route, so a second push
 * for the same board still switches to it after you've moved off it.
 */
export function boardPushRoute(board: unknown, at: number = Date.now()): string {
  const key = board === "directors" ? "directors" : boardParamValue(board);
  return `/(tabs)/messages?board=${key}&at=${at}`;
}

function boardParamValue(board: unknown): string {
  const n = typeof board === "number" ? board : typeof board === "string" ? Number(board) : NaN;
  return Number.isInteger(n) && n > 0 ? String(n) : "main";
}

/** The board a `board` route param names, or undefined when there isn't one. */
export function boardFromParam(param: string | string[] | undefined): BoardId | undefined {
  const v = Array.isArray(param) ? param[0] : param;
  if (v == null || v === "") return undefined;
  if (v === "main") return null;
  if (v === "directors") return "directors";
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}
