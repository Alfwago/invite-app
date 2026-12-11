import { test } from "node:test";
import assert from "node:assert/strict";

import { EMPTY_JERSEY, NO_99, NO_JERSEY_LABEL, exportFilename, jerseyEstimate, jerseyExtras, jerseyProblem, jerseyTitle } from "./jerseys.ts";

test("the form says what's missing", () => {
  assert.equal(jerseyProblem(EMPTY_JERSEY), "Pick a shoulder patch.");
  assert.equal(jerseyProblem({ ...EMPTY_JERSEY, shoulder_patch: 1 }), "Enter a number from 0 to 99.");
  assert.equal(jerseyProblem({ ...EMPTY_JERSEY, shoulder_patch: 1, number: "100" }), "Enter a number from 0 to 99.");
  assert.equal(jerseyProblem({ ...EMPTY_JERSEY, shoulder_patch: 1, number: "99" }), NO_99);
  assert.equal(jerseyProblem({ ...EMPTY_JERSEY, shoulder_patch: 1, number: "07" }), "Pick a jersey size.");
  assert.equal(
    jerseyProblem({ ...EMPTY_JERSEY, shoulder_patch: 1, number: "0", jersey_size: "XL" }),
    "Type the name for the back, or turn on Leave blank.",
  );
  assert.equal(jerseyProblem({ ...EMPTY_JERSEY, shoulder_patch: 1, number: "0", jersey_size: "XL", name_blank: true }), null);
  assert.equal(jerseyProblem({ ...EMPTY_JERSEY, shoulder_patch: 1, number: "0", jersey_size: "XL", name_on_back: "SMITH" }), null);
  assert.match(
    jerseyProblem({ ...EMPTY_JERSEY, shoulder_patch: 1, number: "9", jersey_size: "L", name_on_back: "X".repeat(21) }) ?? "",
    /20 characters/,
  );
});

test("request summaries", () => {
  assert.equal(jerseyTitle({ number: "07", name_on_back: "MALONE", jersey_size: "XL", captain_letter: "C" }), "#07 MALONE · XL · C");
  assert.equal(jerseyTitle({ number: "9", name_on_back: "", jersey_size: "L", captain_letter: "" }), "#9 · L");
  assert.equal(
    jerseyExtras({ socks_size: "Senior", shells_size: "", shoulder_patch: "Wednesday Wrecking Crew" }),
    "Socks Senior · Patch: Wednesday Wrecking Crew",
  );
  assert.equal(jerseyExtras({ socks_size: "", shells_size: "", shoulder_patch: "" }), "");
});

test("export file name", () => {
  assert.equal(exportFilename(new Date(2026, 11, 8)), "OBH-Jersey-Order-2026-12-08.xlsx");
});

test("sock colour is needed only when two are on offer", () => {
  const f = { ...EMPTY_JERSEY, shoulder_patch: 1, number: "7", jersey_size: "L", name_blank: true, socks_size: "XL" };
  assert.equal(jerseyProblem(f, 20, ["Black"]), null);
  assert.equal(jerseyProblem(f, 20, ["Black", "Gold"]), "Pick a sock colour: Black, Gold or both.");
  assert.equal(jerseyProblem({ ...f, socks_colors: ["Gold"] }, 20, ["Black", "Gold"]), null);
  assert.equal(
    jerseyExtras({ socks_size: "XL", socks_color: "Black + Gold", shells_size: "", shoulder_patch: "" }),
    "Socks XL Black + Gold",
  );
});

test("cost estimate", () => {
  const prices = { jersey: "85.00", socks: "12.50", shells: null };
  const f = { ...EMPTY_JERSEY, socks_size: "XL", socks_colors: ["Black", "Gold"], shells_size: "L" };
  assert.equal(jerseyEstimate(EMPTY_JERSEY, prices), 85);
  assert.equal(jerseyEstimate(f, prices, ["Black", "Gold"]), 110);
  assert.equal(jerseyEstimate(f, prices, ["Black"]), 97.5);
  assert.equal(jerseyEstimate(f, { ...prices, jersey: null }), null);
  assert.equal(jerseyEstimate(EMPTY_JERSEY, { ...prices, shipping: "9.50" }), 94.5);
});

test("no jersey: socks and/or shells only", () => {
  const f = { ...EMPTY_JERSEY, no_jersey: true };
  assert.equal(jerseyProblem(f), "With no jersey, pick socks or shells.");
  assert.equal(jerseyProblem({ ...f, shells_size: "L" }), null);
  assert.equal(jerseyProblem({ ...f, socks_size: "L" }, 20, ["Black", "Gold"]), "Pick a sock colour: Black, Gold or both.");
  const prices = { jersey: "85", socks: "12", shells: "40", shipping: "5" };
  assert.equal(jerseyEstimate({ ...f, socks_size: "L" }, prices), 17);
  assert.equal(jerseyTitle({ number: "", name_on_back: "", jersey_size: "", captain_letter: "" }), "No jersey");
  assert.equal(NO_JERSEY_LABEL, "No jersey (socks and shells only)");
});
