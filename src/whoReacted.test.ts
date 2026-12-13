import { test } from "node:test";
import assert from "node:assert/strict";

import { whoReactedNames, whoReactedOrder } from "./whoReacted.ts";

const pills = [
  { emoji: "👍", count: 2, mine: true, names: ["You", "Bob T"] },
  { emoji: "🔥", count: 1, mine: false, names: ["Bob T"] },
  { emoji: "😂", count: 3, mine: false },
];

test("the held emoji comes first, the rest keep their order", () => {
  assert.deepEqual(whoReactedOrder(pills, "😂").map((r) => r.emoji), ["😂", "👍", "🔥"]);
  assert.deepEqual(whoReactedOrder(pills, "👍").map((r) => r.emoji), ["👍", "🔥", "😂"]);
});

test("names as the server sends them; a count when an older server sends none", () => {
  assert.deepEqual(whoReactedNames(pills[0]), ["You", "Bob T"]);
  assert.deepEqual(whoReactedNames(pills[2]), ["3 people"]);
  assert.deepEqual(whoReactedNames({ emoji: "👎", count: 1, mine: false, names: [] }), ["1 person"]);
});
