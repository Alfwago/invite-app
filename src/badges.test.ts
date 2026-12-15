import { test } from "node:test";
import assert from "node:assert/strict";

import { badgeFor, badgeKind, badgeProblem, fitBorder } from "./badges.ts";

test("badgeKind: letter, word, emoji", () => {
  assert.equal(badgeKind("C"), "letter");
  assert.equal(badgeKind("CAPT"), "word");
  assert.equal(badgeKind("🍺"), "emoji");
  assert.equal(badgeKind("👍🏽"), "emoji");
  assert.equal(badgeKind("🏳️‍🌈"), "emoji");
  assert.equal(badgeKind("  "), null);
});

test("badgeProblem follows the owner's styles", () => {
  assert.equal(badgeProblem("C", "circle", "#33d17a"), null);
  assert.equal(badgeProblem("CAPT", "pill", "#33d17a"), null);
  assert.equal(badgeProblem("🍺", "", "#33d17a"), null);
  assert.ok(badgeProblem("CAPT", "circle", "#33d17a"));
  assert.ok(badgeProblem("🍺", "circle", "#33d17a"));
  assert.ok(badgeProblem("A🍺", "", "#33d17a"));
  assert.ok(badgeProblem("x".repeat(13), "", "#33d17a"));
  assert.ok(badgeProblem("C", "", "red"));
});

test("fitBorder swaps a circle for a pill when it's no longer one letter", () => {
  assert.equal(fitBorder("CAPT", "circle"), "pill");
  assert.equal(fitBorder("C", "circle"), "circle");
  assert.equal(fitBorder("🍺", ""), "");
});

test("badgeFor looks up by user id", () => {
  const map = { "7": { text: "C", kind: "letter" as const, border: "" as const, color: "#ffffff" } };
  assert.equal(badgeFor(map, 7)?.text, "C");
  assert.equal(badgeFor(map, 8), null);
  assert.equal(badgeFor(undefined, 7), null);
});
