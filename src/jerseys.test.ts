import { test } from "node:test";
import assert from "node:assert/strict";

import { EMPTY_JERSEY, NO_99, NOTHING_PICKED, blockedMessage, jerseyBody, exportFilename, jerseyEstimate, jerseyExtras, jerseyProblem, jerseyTitle } from "./jerseys.ts";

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
  const f = { ...EMPTY_JERSEY, shoulder_patch: 1, number: "7", jersey_size: "L", name_blank: true, order_socks: true, socks_size: "XL" };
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
  const f = { ...EMPTY_JERSEY, order_socks: true, order_shells: true, socks_size: "XL", socks_colors: ["Black", "Gold"], shells_size: "L" };
  assert.equal(jerseyEstimate(EMPTY_JERSEY, prices), 85);
  assert.equal(jerseyEstimate(f, prices, ["Black", "Gold"]), 110);
  assert.equal(jerseyEstimate(f, prices, ["Black"]), 97.5);
  assert.equal(jerseyEstimate(f, { ...prices, jersey: null }), null);
  assert.equal(jerseyEstimate(EMPTY_JERSEY, { ...prices, shipping: "9.50" }), 94.5);
});

test("what are you ordering: Jersey / Socks / Shells", () => {
  const none = { ...EMPTY_JERSEY, order_jersey: false };
  assert.equal(jerseyProblem(none), NOTHING_PICKED);
  assert.equal(jerseyProblem(none, 20, [], true), null); // kept socks / shells
  assert.equal(jerseyProblem({ ...none, order_socks: true }), "Pick a socks size.");
  assert.equal(jerseyProblem({ ...none, order_shells: true }), "Pick a shells size.");
  // Colour is asked before size (owner 2026-12-11).
  assert.equal(jerseyProblem({ ...none, order_socks: true }, 20, ["Black", "Gold"]), "Pick a sock colour: Black, Gold or both.");
  assert.equal(jerseyProblem({ ...none, order_socks: true, socks_size: "L" }, 20, ["Black", "Gold"]), "Pick a sock colour: Black, Gold or both.");
  assert.equal(jerseyProblem({ ...none, order_shells: true, shells_size: "L" }), null);
  // An unticked item's leftovers don't count, in the checks or the cost.
  const prices = { jersey: "85", socks: "12", shells: "40", shipping: "5" };
  assert.equal(jerseyEstimate({ ...none, order_socks: true, socks_size: "L", shells_size: "L" }, prices), 17);
  assert.deepEqual(
    [jerseyBody({ ...none, order_socks: true, socks_size: "L", shells_size: "L" }, ["Black"])].map((b) => [b.socks_size, b.shells_size, b.socks_colors]),
    [["L", "", ["Black"]]],
  );
  assert.equal(jerseyTitle({ number: "", name_on_back: "", jersey_size: "", captain_letter: "" }), "No jersey");
});

test("numbers that aren't allowed come from the Equipment Manager's list", () => {
  assert.equal(blockedMessage("99"), NO_99); // older server: 99 only
  const list = [{ number: "13", message: "Unlucky." }];
  assert.equal(blockedMessage("13", list), "Unlucky.");
  assert.equal(blockedMessage("99", list), null);
  assert.equal(blockedMessage("013".slice(1), list), "Unlucky.");
  const f = { ...EMPTY_JERSEY, shoulder_patch: 1, number: "13", jersey_size: "L", name_blank: true };
  assert.equal(jerseyProblem(f, 20, [], false, list), "Unlucky.");
  assert.equal(jerseyProblem({ ...f, number: "99" }, 20, [], false, list), null);
});
