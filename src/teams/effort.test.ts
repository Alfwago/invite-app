import { test } from "node:test";
import assert from "node:assert/strict";

import { effortEdge, effortPct, effortText, teamEffort } from "./effort.ts";

test("bar width is effort out of 5; no bar when not rated", () => {
  assert.equal(effortPct(2.5), 50);
  assert.equal(effortPct(7), 100);
  assert.equal(effortPct(null), null);
  assert.equal(effortPct(undefined), null);
});

test("team total and average count rated skaters only", () => {
  const t = teamEffort([{ effort: 4 }, { effort: 3 }, { effort: null }, {}]);
  assert.deepEqual(t, { total: 7, avg: 3.5, unrated: 2 });
  assert.equal(effortText(t), "Effort 7.0 · avg 3.50 · 2 not rated");
  assert.equal(teamEffort([{ effort: null }]), null);
  assert.equal(effortText(null), "Effort: not rated yet");
});

test("arrow only when the averages are 0.25+ apart", () => {
  const a = teamEffort([{ effort: 4 }])!;
  const b = teamEffort([{ effort: 3.8 }])!;
  const c = teamEffort([{ effort: 3 }])!;
  assert.equal(effortEdge(a, b), null);
  assert.equal(effortEdge(a, c), "up");
  assert.equal(effortEdge(c, a), "down");
  assert.equal(effortEdge(a, null), null);
});
