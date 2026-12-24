import test from "node:test";
import assert from "node:assert/strict";

import { checkTvRoom } from "./tv-room.ts";

const FITS = { omitted: [] };
const FULL = { omitted: [{ slug: "sides-extras", name: "Sides & Extras" }] };
const live = "live" as const;
const canva = "canva" as const;

test("a live menu that does not fit still blocks saving", () => {
  for (const id of ["1", "2", "3"] as const) {
    assert.deepEqual(checkTvRoom([{ id, board: FULL, boardMode: live }]), {
      problem: `TV ${id} has no room for Sides & Extras. Try smaller text or photos, other columns, or fewer products.`,
    });
  }
});

test("a TV only warns while it is set to the Canva menu", () => {
  const { problem, warning } = checkTvRoom([
    { id: "1", board: FULL, boardMode: canva },
    { id: "2", board: FITS, boardMode: live },
  ]);
  assert.equal(problem, undefined);
  assert.match(warning ?? "", /^TV 1 has no room for Sides & Extras/);
  const other = checkTvRoom([{ id: "3", board: FULL, boardMode: canva }]);
  assert.equal(other.problem, undefined);
  assert.match(other.warning ?? "", /^TV 3/);
});

test("the Canva warning never hides a problem on another TV", () => {
  const { problem, warning } = checkTvRoom([
    { id: "1", board: FULL, boardMode: canva },
    { id: "2", board: FULL, boardMode: live },
  ]);
  assert.match(problem ?? "", /^TV 2/);
  assert.match(warning ?? "", /^TV 1/);
});

test("an empty TV blocks saving and a fitting menu says nothing", () => {
  assert.deepEqual(checkTvRoom([{ id: "1", board: null, boardMode: canva }]), {
    problem: "TV 1 is empty.",
  });
  assert.deepEqual(checkTvRoom([{ id: "1", board: FITS, boardMode: canva }]), {});
});
