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

import { nightSpotsText } from "./nightStatus.ts";

const roster = (over: Record<string, unknown> = {}) => ({
  skaters: 14,
  capacity: 20,
  waitlist: 0,
  is_full: false,
  skater_spots_open: 6,
  goalie_spots_open: 0,
  goalies_needed: 2,
  ...over,
});
const ev = (over: Record<string, unknown> = {}, status = "OPEN") => ({ status, roster: roster(over) });

test("spots open, singular and plural; goalie need only when short", () => {
  assert.deepEqual(nightSpotsText(ev()), { text: "6 spots open", goalieNeed: null });
  assert.deepEqual(nightSpotsText(ev({ skater_spots_open: 1 })), { text: "1 spot open", goalieNeed: null });
  assert.deepEqual(nightSpotsText(ev({ goalie_spots_open: 1 })).goalieNeed, "Need 1 goalie");
  assert.deepEqual(nightSpotsText(ev({ goalie_spots_open: 2 })).goalieNeed, "Need 2 goalies");
});

test("full, with and without a waitlist; no cap reads as a head count", () => {
  assert.equal(nightSpotsText(ev({ is_full: true, skater_spots_open: 0 })).text, "Full");
  assert.equal(nightSpotsText(ev({ is_full: true, skater_spots_open: 0, waitlist: 3 })).text, "Full · 3 on waitlist");
  assert.equal(nightSpotsText(ev({ capacity: null, skater_spots_open: null })).text, "14 going");
});

test("event status replaces the spots", () => {
  assert.equal(nightSpotsText(ev({}, "DRAFT")).text, "Invites not out yet");
  assert.equal(nightSpotsText(ev({}, "CLOSED")).text, "RSVPs closed");
});

test("a goalie sees goalie spots, not skater spots", () => {
  assert.deepEqual(nightSpotsText(ev({ goalie_spots_open: 1 }), true), { text: "", goalieNeed: "Need 1 goalie" });
  assert.deepEqual(nightSpotsText(ev(), true), { text: "Goalies set", goalieNeed: null });
});

test("a party uses spots_open and never mentions goalies", () => {
  const party = ev({ is_skating: false, spots_open: 40, skater_spots_open: null, goalie_spots_open: null, goalies_needed: null, capacity: 60 });
  assert.deepEqual(nightSpotsText(party), { text: "40 spots open", goalieNeed: null });
});
