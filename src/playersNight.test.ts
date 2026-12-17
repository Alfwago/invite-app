import { test } from "node:test";
import assert from "node:assert/strict";

import { nightButtonLabel, parsePlayersNight, serializePlayersNight, validNight } from "./playersNight.ts";

test("parse / serialize the remembered night", () => {
  assert.equal(parsePlayersNight(null), null);
  assert.equal(parsePlayersNight(""), null);
  assert.equal(parsePlayersNight("junk"), null);
  assert.equal(parsePlayersNight("6"), 6);
  assert.equal(serializePlayersNight(6), "6");
  assert.equal(serializePlayersNight(null), "");
});

test("a night no longer listed reads as All", () => {
  assert.equal(validNight(6, [{ id: 6 }]), 6);
  assert.equal(validNight(9, [{ id: 6 }]), null);
  assert.equal(validNight(9, undefined), 9);
});

test("button label prefers the short name", () => {
  assert.equal(nightButtonLabel({ name: "Sundae Morning", short_name: "Sunday AM" }), "Sunday AM");
  assert.equal(nightButtonLabel({ name: "Monday Mules" }), "Monday Mules");
});
