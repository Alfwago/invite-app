import { test } from "node:test";
import assert from "node:assert/strict";

import type { ShameBox } from "./api/types.ts";
import {
  canDeleteChirp,
  careerLine,
  reportProblem,
  sendProblem,
  shameBoxCardVisible,
  shameHeadline,
  shameRowMeta,
  shortDate, rankingMeta } from "./shameBox.ts";

function box(over: Partial<ShameBox>): ShameBox {
  return { title: "The Bender Box", entries: [], can_send: false, durations: [], reason_max: 140, ...over };
}

test("Home card: someone in the box, or a director with an empty box", () => {
  assert.equal(shameBoxCardVisible(undefined), false);
  assert.equal(shameBoxCardVisible(box({})), false);
  assert.equal(shameBoxCardVisible(box({ can_send: true })), true);
  const entry = { id: 1 } as ShameBox["entries"][number];
  assert.equal(shameBoxCardVisible(box({ entries: [entry] })), true);
});

test("headline and row meta", () => {
  assert.equal(shameHeadline({ is_me: true, name: "Pat" }), "You're in the Bender Box");
  assert.equal(shameHeadline({ is_me: false, name: "Pat" }), "Pat is in the Bender Box");
  assert.equal(shameRowMeta({ time_left: "2 days left", chirp_count: 1 }), "2 days left · 1 chirp");
  assert.equal(shameRowMeta({ time_left: "5h left", chirp_count: 4 }), "5h left · 4 chirps");
});

test("delete: server flag wins, else own chirps", () => {
  assert.equal(canDeleteChirp({ mine: false, can_delete: true }), true);
  assert.equal(canDeleteChirp({ mine: true, can_delete: false }), false);
  assert.equal(canDeleteChirp({ mine: true }), true);
  assert.equal(canDeleteChirp({ mine: false }), false);
});

test("send form problems", () => {
  const ok = { playerId: 3, reason: "Fanned on a breakaway", days: 3, reasonMax: 140 };
  assert.equal(sendProblem(ok), null);
  assert.equal(sendProblem({ ...ok, playerId: null }), "Pick a player.");
  assert.equal(sendProblem({ ...ok, reason: "  " }), "Say why they belong in the box.");
  assert.equal(sendProblem({ ...ok, reason: "x".repeat(141) }), "Keep the reason to 140 characters.");
  assert.equal(sendProblem({ ...ok, days: null }), "Pick how long.");
});

test("reportProblem walks the form in order", () => {
  const ok = { playerId: 1, nightId: 2, date: "2026-12-07", reason: "Fanned", days: 3, reasonMax: 140 };
  assert.equal(reportProblem(ok), null);
  assert.equal(reportProblem({ ...ok, playerId: null }), "Pick who the Bender is.");
  assert.equal(reportProblem({ ...ok, nightId: null }), "Pick the skate it happened at.");
  assert.equal(reportProblem({ ...ok, date: null }), "Pick the date of the Bender.");
  assert.equal(reportProblem({ ...ok, reason: "  " }), "Say what the Bender was.");
  assert.equal(reportProblem({ ...ok, reason: "x".repeat(141) }), "Keep it to 140 characters.");
  assert.equal(reportProblem({ ...ok, days: null }), "Pick how long.");
});

test("career lines", () => {
  assert.equal(careerLine({ count: 1, weeks_won: 0 }), "1 trip to the box");
  assert.equal(careerLine({ count: 12, weeks_won: 2 }), "12 trips to the box · Bender of the Week ×2");
  assert.equal(shortDate("2026-12-07"), "Dec 7");
});

test("card shows for a Bender of the Week even when the box is empty", () => {
  const botw = { player_id: 1, name: "Pat", chirps: 4, week: "Dec 1–7", week_start: "2026-12-01", career: { count: 1, badge: null, next: null, weeks_won: 1 } };
  assert.equal(shameBoxCardVisible(box({ bender_of_week: botw })), true);
});

test("queued headline", () => {
  assert.equal(shameHeadline({ is_me: false, name: "Pat", is_queued: true }), "Pat is up next in the Bender Box");
  assert.equal(shameHeadline({ is_me: true, name: "Pat", is_queued: true }), "You're up next in the Bender Box");
});

test("Bender Rankings row line", () => {
  assert.equal(rankingMeta({ trips: 1, chirps: 0, weeks_won: 0 }), "1 trip · 0 chirps");
  assert.equal(rankingMeta({ trips: 3, chirps: 1, weeks_won: 2 }), "3 trips · 1 chirp · 2× Bender of the Week");
});
