import { test } from "node:test";
import assert from "node:assert/strict";

import { TEAM_BREAKDOWN, hasBeta } from "./beta.ts";

test("on only when the server lists it", () => {
  assert.equal(hasBeta({ beta_features: [TEAM_BREAKDOWN] }, TEAM_BREAKDOWN), true);
  assert.equal(hasBeta({ beta_features: [] }, TEAM_BREAKDOWN), false);
});

test("older servers and signed-out = off", () => {
  assert.equal(hasBeta({}, TEAM_BREAKDOWN), false);
  assert.equal(hasBeta(null, TEAM_BREAKDOWN), false);
});
