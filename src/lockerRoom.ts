// Locker Room rating (server 0.44.0, owner 2026-12-10). Art's names, picked
// by the owner. Per night, next to Effort; not part of the PPV.
import type { BadgeTone } from "@/src/components/ui";
import { colors } from "@/src/theme";

export type LockerRoomKey = "last_out" | "one_done" | "bolt" | "";

export const LOCKER_ROOM: { key: LockerRoomKey; label: string; desc: string; tone: BadgeTone }[] = [
  { key: "last_out", label: "Last One Out", desc: "Stays late, good company, often brings the beer.", tone: "good" },
  { key: "one_done", label: "Few and Screw", desc: "Stays now and then; usually heads out before the rest.", tone: "caution" },
  { key: "bolt", label: "Skate & Bolt", desc: "Leaves right after the skate.", tone: "bad" },
  { key: "", label: "Unrated", desc: "Too new to say yet.", tone: "unrated" },
];

export function lockerRoomOption(key: string | null | undefined) {
  return LOCKER_ROOM.find((o) => o.key === (key ?? "")) ?? LOCKER_ROOM[3];
}

/** Health bar colour for each rating: green -> amber -> red (owner 2026-12-10). */
export const LOCKER_ROOM_COLOR: Record<string, string> = {
  last_out: colors.green,
  one_done: colors.amber,
  bolt: colors.red,
};
