import assert from "node:assert/strict";
import { test } from "node:test";

import type { PlayerRow } from "./api/types.ts";
import { formatScore, listScore, listText, NOT_RATED, obhGrade, ratingDots, roleTag, sortByScore } from "./ratings.ts";

function row(name: string, nightPpv: number, global: number | null): PlayerRow {
  return {
    id: name.length,
    name,
    profile_id: "",
    is_goalie: false,
    player_type: "skater",
    ratings: { hockey_sense: 0, skating: 0, defense: 0, offense: 0, goalie: 0, ppv: nightPpv, rated: nightPpv > 0 },
    rating_source: nightPpv > 0 ? "night" : "none",
    global_score: global,
    global_goalie_score: null,
  };
}

test("0.00 and missing scores read Not rated", () => {
  assert.equal(formatScore(null), NOT_RATED);
  assert.equal(formatScore(0), NOT_RATED);
  assert.equal(formatScore(3.456), "3.46");
});

test("list shows the night PPV with a night picked, else the Global Score", () => {
  const r = row("Ann", 4.2, 3.9);
  assert.equal(listScore(r, true), 4.2);
  assert.equal(listScore(r, false), 3.9);
  assert.equal(listScore(row("Bo", 0, null), true), null);
});

test("sort: highest first, Not rated last by name", () => {
  const rows = [row("Zed", 0, null), row("Amy", 0, null), row("Cal", 0, 3.1), row("Dee", 0, 4.4)];
  assert.deepEqual(sortByScore(rows, false).map((r) => r.name), ["Dee", "Cal", "Amy", "Zed"]);
});

test("OBH grades match the website", () => {
  assert.equal(obhGrade(4.5), "OBH A");
  assert.equal(obhGrade(3.5), "OBH B");
  assert.equal(obhGrade(2.5), "OBH C");
  assert.equal(obhGrade(1), "OBH D");
  assert.equal(obhGrade(0), "");
});

function goalieRow(
  name: string,
  type: "goalie" | "goalie_skater",
  nightPpv: number,
  nightGoalie: number,
  globalPpv: number | null,
  globalGoalie: number | null,
): PlayerRow {
  return {
    ...row(name, nightPpv, globalPpv),
    is_goalie: true,
    player_type: type,
    ratings: { hockey_sense: 0, skating: 0, defense: 0, offense: 0, goalie: nightGoalie, ppv: nightPpv, rated: nightPpv > 0 },
    global_goalie_score: globalGoalie,
  };
}

test("goalie ratings show on the list (website format)", () => {
  assert.equal(listText(goalieRow("Gus", "goalie_skater", 3.1, 2.4, 3.1, 2.4), true), "3.10 · G 2.40");
  assert.equal(listText(goalieRow("Gina", "goalie", 3.0, 2.4, null, 2.4), true), "G 2.40");
  assert.equal(listText(goalieRow("Gail", "goalie", 0, 0, null, null), false), NOT_RATED);
  assert.equal(listText(row("Sam", 4, 4), true), "4.00");
});

test("role mark: G/S for goalie & skater (even without the Goalie box), G for goalies, none for skaters", () => {
  assert.equal(roleTag(goalieRow("Gus", "goalie_skater", 0, 0, null, null)), "G/S");
  assert.equal(roleTag({ ...row("Pat", 0, null), is_goalie: false, player_type: "goalie_skater" }), "G/S");
  assert.equal(roleTag(goalieRow("Gina", "goalie", 0, 0, null, null)), "G");
  assert.equal(roleTag({ ...row("Old", 0, null), is_goalie: true }), "G"); // older server, no player_type goalie
  assert.equal(roleTag(row("Sam", 4, 4)), "");
});

test("sort: goalies first by goalie rating, then skaters by PPV, Not rated last in each", () => {
  const rows = [
    row("Sid", 0, null),
    row("Sam", 0, 4.0),
    goalieRow("Gail", "goalie", 0, 0, null, null),
    goalieRow("Gina", "goalie", 0, 0, null, 2.4),
    row("Stu", 0, 2.5),
    goalieRow("Gus", "goalie_skater", 0, 0, 3.1, 2.8),
  ];
  assert.deepEqual(
    sortByScore(rows, false).map((r) => r.name),
    ["Gus", "Gina", "Gail", "Sam", "Stu", "Sid"],
  );
});

test("a non-playing member's title replaces the score", () => {
  const row = { player_type: "non_playing", member_title: "🍺 Head Bartender", ratings: {}, rating_source: "none", global_score: null, global_goalie_score: null } as never;
  assert.equal(listText(row, false), "🍺 Head Bartender");
});

test("non-playing members are tagged Non-Player, never skater", () => {
  assert.equal(roleTag({ is_goalie: false, player_type: "non_playing" }), "Non-Player");
  assert.equal(roleTag({ is_goalie: false, player_type: "skater" }), "");
});

test("ratingDots: PPV gold, Effort blue, Locker Room by tier, gray when not rated", () => {
  assert.deepEqual(ratingDots({ ppv: true }).map((d) => d.tone), ["gold"]);
  assert.deepEqual(ratingDots({ ppv: false, effort: false, locker_room: "" }).map((d) => d.tone), ["gray", "gray", "gray"]);
  assert.deepEqual(ratingDots({ ppv: true, effort: true, locker_room: "last_out" }).map((d) => d.tone), ["gold", "blue", "green"]);
  assert.equal(ratingDots({ ppv: true, locker_room: "one_done" })[1].tone, "amber");
  assert.equal(ratingDots({ ppv: true, locker_room: "bolt" })[1].tone, "red");
});
