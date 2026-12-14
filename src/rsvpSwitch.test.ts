import { test } from "node:test";
import assert from "node:assert/strict";

import { switchWarning } from "./rsvpSwitch.ts";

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
