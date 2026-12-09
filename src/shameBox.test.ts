import { test } from "node:test";
import assert from "node:assert/strict";

import type { ShameBox } from "./api/types.ts";
import { canDeleteChirp, sendProblem, shameBoxCardVisible, shameHeadline, shameRowMeta } from "./shameBox.ts";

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
