import { test } from "node:test";
import assert from "node:assert/strict";

import { nightsByNextSkate } from "./nightStatus.ts";

const night = (name: string, weekday: number, date?: string, start_time: string | null = null) => ({
  name,
  weekday,
  next_event: date ? { date, start_time } : null,
});

test("soonest skate first, not day-of-week order", () => {
  const { dated } = nightsByNextSkate([
    night("Sunday", 1, "2026-12-06", "21:00:00"),
    night("Thursday", 5, "2026-12-03", "22:00:00"),
    night("Saturday", 7, "2026-12-05", "06:00:00"),
  ]);
  assert.deepEqual(dated.map((n) => n.name), ["Thursday", "Saturday", "Sunday"]);
});

test("same day sorts by start time; no time counts as start of day", () => {
  const { dated } = nightsByNextSkate([
    night("Late", 1, "2026-12-06", "21:00:00"),
    night("Untimed", 1, "2026-12-06"),
    night("Early", 1, "2026-12-06", "07:00:00"),
  ]);
  assert.deepEqual(dated.map((n) => n.name), ["Untimed", "Early", "Late"]);
});

test("nights with nothing scheduled go to their own list, in day order", () => {
  const { dated, undated } = nightsByNextSkate([
    night("Wednesday", 4),
    night("Monday", 2, "2026-12-07"),
    night("Tuesday", 3),
  ]);
  assert.deepEqual(dated.map((n) => n.name), ["Monday"]);
  assert.deepEqual(undated.map((n) => n.name), ["Tuesday", "Wednesday"]);
});
