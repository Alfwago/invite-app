import { test } from "node:test";
import assert from "node:assert/strict";

import { directorSwitchCopy, sideFull, switchNote, switchWarning } from "./rsvpSwitch.ts";

const base = { answeredStatus: "YES", answeredGoalie: false, choice: "YES", asGoalie: true };

test("warns when switching to a full side", () => {
  assert.equal(
    switchWarning({ ...base, rsvpSwitch: { to: "goalie", waitlist: true } }),
    "Goalie spots are full. Switching puts you on the goalie waitlist and gives up your skater spot.",
  );
  assert.equal(
    switchWarning({ ...base, answeredGoalie: true, asGoalie: false, rsvpSwitch: { to: "skater", waitlist: true } }),
    "Skater spots are full. Switching puts you on the skater waitlist and gives up your goalie spot.",
  );
});

test("no warning with room, without a switch, or on an older server", () => {
  assert.equal(switchWarning({ ...base, rsvpSwitch: { to: "goalie", waitlist: false } }), null);
  assert.equal(switchWarning({ ...base, asGoalie: false, rsvpSwitch: { to: "goalie", waitlist: true } }), null);
  assert.equal(switchWarning({ ...base, choice: "NO", rsvpSwitch: { to: "goalie", waitlist: true } }), null);
  assert.equal(switchWarning({ ...base, answeredStatus: "MAYBE", rsvpSwitch: { to: "goalie", waitlist: true } }), null);
  assert.equal(switchWarning({ ...base, rsvpSwitch: undefined }), null);
});

test("the note under Playing as", () => {
  assert.equal(
    switchNote({ ...base, rsvpSwitch: { to: "goalie", waitlist: false } }),
    "Tap Save changes to switch to goalie.",
  );
  assert.equal(
    switchNote({ ...base, rsvpSwitch: { to: "goalie", waitlist: true } }),
    "Goalie spots are full. Saving puts you on the goalie waitlist and gives up your skater spot.",
  );
  assert.equal(switchNote({ ...base, asGoalie: false, rsvpSwitch: { to: "goalie", waitlist: true } }), null);
  assert.equal(switchNote({ ...base, answeredStatus: undefined, rsvpSwitch: null }), null);
});

test("Full only on the side they'd switch to", () => {
  const full = { to: "goalie" as const, waitlist: true };
  assert.equal(sideFull(full, "goalie"), true);
  assert.equal(sideFull(full, "skater"), false);
  assert.equal(sideFull({ to: "goalie", waitlist: false }, "goalie"), false);
  assert.equal(sideFull(null, "goalie"), false);
});

test("director's Move to goalie / skater", () => {
  assert.deepEqual(directorSwitchCopy("Bob T", false, false), { to: "goalie", label: "Move to goalie", confirm: null });
  const full = directorSwitchCopy("Bob T", true, true);
  assert.equal(full.to, "skater");
  assert.equal(full.label, "Move to skater");
  assert.deepEqual(full.confirm, {
    title: "Skater spots are full",
    body: "Move Bob T to skater anyway? They keep their spot, so skaters will be over the limit.",
  });
});
