import { test } from "node:test";
import assert from "node:assert/strict";

import { TEAM_BREAKDOWN, hasBeta, isBetaTagged } from "./beta.ts";

test("on only when the server lists it", () => {
  assert.equal(hasBeta({ beta_features: [TEAM_BREAKDOWN] }, TEAM_BREAKDOWN), true);
  assert.equal(hasBeta({ beta_features: [] }, TEAM_BREAKDOWN), false);
});

test("older servers and signed-out = off", () => {
  assert.equal(hasBeta({}, TEAM_BREAKDOWN), false);
  assert.equal(hasBeta(null, TEAM_BREAKDOWN), false);
});

test("BETA tag only while it's still in Beta", () => {
  assert.equal(isBetaTagged({ beta_features: [TEAM_BREAKDOWN], beta_tagged: [TEAM_BREAKDOWN] }, TEAM_BREAKDOWN), true);
  assert.equal(isBetaTagged({ beta_features: [TEAM_BREAKDOWN], beta_tagged: [] }, TEAM_BREAKDOWN), false);
  assert.equal(isBetaTagged({ beta_features: [], beta_tagged: [TEAM_BREAKDOWN] }, TEAM_BREAKDOWN), false);
});
