import test from "node:test";
import assert from "node:assert/strict";
import { allocateKept, allocateRounds, drawKey, rankingScore, compareStudents, withoutChoices } from "../src/lib/cte.js";

const T = { web: "web", con: "con", acc: "acc", mkt: "mkt" };
const st = (id, ranks, score, entryScore = null) => ({ enrollmentId: id, ranks: ranks.map((r) => T[r]), score, entryScore });
const sec = (id, capacity, placed = 0) => ({ id, name: id, capacity, placed });

test("the draw is repeatable and spread", () => {
  assert.equal(drawKey("s", "e1"), drawKey("s", "e1"));
  assert.notEqual(drawKey("s", "e1"), drawKey("s", "e2"));
  assert.notEqual(drawKey("s", "e1"), drawKey("t", "e1"));
  const v = drawKey("x", "y");
  assert.ok(v >= 0 && v < 1);
});

test("ranking score: marks when complete, else the typed entry score, else none", () => {
  assert.deepEqual(rankingScore({ lastAverage: 81.5, lastComplete: true, entryScore: 60 }), { score: 81.5, source: "marks" });
  assert.deepEqual(rankingScore({ lastAverage: 81.5, lastComplete: false, entryScore: 60 }), { score: 60, source: "entry" });
  assert.deepEqual(rankingScore({ lastAverage: null, lastComplete: false, entryScore: "55" }), { score: 55, source: "entry" });
  assert.deepEqual(rankingScore({ lastAverage: null, lastComplete: false, entryScore: null }), { score: null, source: "none" });
  assert.deepEqual(rankingScore({ lastAverage: 0, lastComplete: true, entryScore: 90 }), { score: 0, source: "marks" });
});

test("order: score, then entry score, then the repeatable draw; no mark ranks last", () => {
  const cmp = compareStudents("seed");
  const list = [st("a", [], 70, 10), st("b", [], 70, 50), st("c", [], null), st("d", [], 90)].sort(cmp);
  assert.deepEqual(list.map((s) => s.enrollmentId), ["d", "b", "a", "c"]);
  const tie1 = [st("x", [], 70, 40), st("y", [], 70, 40)].sort(compareStudents("seed")).map((s) => s.enrollmentId);
  const tie2 = [st("y", [], 70, 40), st("x", [], 70, 40)].sort(compareStudents("seed")).map((s) => s.enrollmentId);
  assert.deepEqual(tie1, tie2, "the same seed gives the same order whatever the input order");
});

test("rounds: best marks get the 1st-choice seats, the others fall to their 2nd choice, a seat is never taken back", () => {
  const students = [
    st("s1", ["web", "con", "acc", "mkt"], 95), st("s2", ["web", "con", "acc", "mkt"], 90), st("s3", ["web", "acc", "con", "mkt"], 85),
    st("s4", ["con", "web", "acc", "mkt"], 60), st("s5", ["mkt", "web", "con", "acc"], 50),
  ];
  const tracks = { web: [sec("webA", 2)], con: [sec("conA", 2)], acc: [sec("accA", 1)], mkt: [sec("mktA", 1)] };
  const r = allocateRounds({ students, tracks, seed: "k" });
  const by = Object.fromEntries(r.placements.map((p) => [p.enrollmentId, p]));
  assert.equal(by.s1.subjectId, "web"); assert.equal(by.s1.round, 1);
  assert.equal(by.s2.subjectId, "web"); assert.equal(by.s2.round, 1);
  assert.equal(by.s3.subjectId, "acc"); assert.equal(by.s3.round, 2, "web was full, so the 2nd choice");
  assert.equal(by.s4.subjectId, "con"); assert.equal(by.s4.round, 1);
  assert.equal(by.s5.subjectId, "mkt"); assert.equal(by.s5.round, 1);
  assert.deepEqual(r.unplaced, []);
  assert.equal(r.stats.web.lowestScore, 90);
  assert.deepEqual(r.stats.web.byRound, { 1: 2 });
});

test("a student placed in an earlier round is never displaced by a better student in a later round", () => {
  // s2 (score 40) is in Construction in round 1; s1 (score 99) only reaches Construction in round 2 and finds it full.
  const students = [st("s1", ["web", "con", "acc", "mkt"], 99), st("s2", ["con", "web", "acc", "mkt"], 40), st("s3", ["web", "acc", "con", "mkt"], 98)];
  const tracks = { web: [sec("webA", 1)], con: [sec("conA", 1)], acc: [], mkt: [] };
  const r = allocateRounds({ students, tracks, seed: "k" });
  const by = Object.fromEntries(r.placements.map((p) => [p.enrollmentId, p]));
  assert.equal(by.s1.subjectId, "web");
  assert.equal(by.s2.subjectId, "con");
  assert.deepEqual(r.unplaced, ["s3"], "s3 lost Web to s1, Accounting has no section, Construction is full");
});

test("seats are the capacity of all sections of the track; students are dealt evenly; already seated students count", () => {
  const students = ["a", "b", "c", "d"].map((x, i) => st(x, ["web", "con", "acc", "mkt"], 90 - i));
  const tracks = { web: [sec("A", 3, 1), sec("B", 3, 0)], con: [], acc: [], mkt: [] };
  const r = allocateRounds({ students, tracks, seed: "k" });
  const perSection = r.placements.reduce((o, p) => ({ ...o, [p.sectionId]: (o[p.sectionId] || 0) + 1 }), {});
  assert.equal(r.placements.length, 4);
  assert.deepEqual(perSection, { A: 2, B: 2 }, "A already had 1, so two new students go to each and the sections end level at 3 and 2");
  assert.equal(r.stats.web.seats, 6); assert.equal(r.stats.web.alreadySeated, 1);
});

test("no sections at all means everybody is unplaced (the school is told to create sections)", () => {
  const r = allocateRounds({ students: [st("a", ["web", "con", "acc", "mkt"], 80)], tracks: { web: [], con: [], acc: [], mkt: [] }, seed: "k" });
  assert.deepEqual(r.unplaced, ["a"]); assert.deepEqual(r.placements, []);
});

test("a student with no mark is placed only after everyone with a mark, but still gets a seat if one is left", () => {
  const students = [st("n", ["web", "con", "acc", "mkt"], null), st("m", ["web", "con", "acc", "mkt"], 30)];
  const r = allocateRounds({ students, tracks: { web: [sec("A", 1)], con: [sec("C", 1)], acc: [], mkt: [] }, seed: "k" });
  const by = Object.fromEntries(r.placements.map((p) => [p.enrollmentId, p]));
  assert.equal(by.m.subjectId, "web"); assert.equal(by.n.subjectId, "con"); assert.equal(by.n.round, 2);
});

test("the same input and seed always give the same result", () => {
  const students = Array.from({ length: 12 }, (_, i) => st("s" + i, ["web", "con", "acc", "mkt"], 70, 50));
  const tracks = { web: [sec("A", 5)], con: [sec("B", 4)], acc: [], mkt: [] };
  const a = allocateRounds({ students, tracks, seed: "same" });
  const b = allocateRounds({ students: [...students].reverse(), tracks, seed: "same" });
  assert.deepEqual(a.placements.map((p) => p.enrollmentId + p.subjectId).sort(), b.placements.map((p) => p.enrollmentId + p.subjectId).sort());
  assert.equal(a.unplaced.length, 3);
});

test("Grade 12 keeps the track: only sections are dealt; students who do not fit are unplaced", () => {
  const students = [{ enrollmentId: "a", trackId: "web" }, { enrollmentId: "b", trackId: "web" }, { enrollmentId: "c", trackId: "web" }, { enrollmentId: "d", trackId: "acc" }];
  const r = allocateKept({ students, tracks: { web: [sec("A", 1), sec("B", 1)], con: [], acc: [], mkt: [] } });
  assert.equal(r.placements.filter((p) => p.subjectId === "web").length, 2);
  assert.ok(r.placements.every((p) => p.round === 0));
  assert.deepEqual(r.unplaced.sort(), ["c", "d"]);
});

test("Grade 11 allocation waits for students without choices", () => {
  const en = [{ id: "1" }, { id: "2" }, { id: "3" }];
  assert.deepEqual(withoutChoices(en, new Set(["1", "3"])).map((e) => e.id), ["2"]);
});
