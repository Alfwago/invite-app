import { test } from "node:test";
import assert from "node:assert/strict";

import { boardFromParam, boardPushRoute } from "./boardPush.ts";

test("board push routes carry the board", () => {
  assert.equal(boardPushRoute(12, 5), "/(tabs)/messages?board=12&at=5");
  assert.equal(boardPushRoute("12", 5), "/(tabs)/messages?board=12&at=5");
  assert.equal(boardPushRoute(null, 5), "/(tabs)/messages?board=main&at=5");
  assert.equal(boardPushRoute(undefined, 5), "/(tabs)/messages?board=main&at=5");
  assert.equal(boardPushRoute("directors", 5), "/(tabs)/messages?board=directors&at=5");
  assert.equal(boardPushRoute("junk", 5), "/(tabs)/messages?board=main&at=5");
});

test("the Messages tab reads the board param", () => {
  assert.equal(boardFromParam(undefined), undefined);
  assert.equal(boardFromParam(""), undefined);
  assert.equal(boardFromParam("main"), null);
  assert.equal(boardFromParam("directors"), "directors");
  assert.equal(boardFromParam("12"), 12);
  assert.equal(boardFromParam(["7"]), 7);
  assert.equal(boardFromParam("x"), undefined);
});
