// CTE (blueprint 4.12): pure helpers for the round allocation. No database access, so they are easy to test.
// A student ranks the CTE tracks 1 to 4. Round 1 gives every track's seats to the applicants who ranked it first, best marks first;
// students not accepted apply to their 2nd choice for the seats still free, and so on. A placement is never taken back.

// A repeatable "random" number between 0 and 1 for the tie-break: the same seed and student always give the same number.
export function drawKey(seed, enrollmentId) {
  let h = 2166136261;
  const s = `${seed}|${enrollmentId}`;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h / 4294967296;
}

// The mark that ranks a student: last year's overall yearly average when it is complete, otherwise the score typed at registration.
export function rankingScore({ lastAverage, lastComplete, entryScore }) {
  const has = (v) => v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v));
  if (has(lastAverage) && lastComplete) return { score: Number(lastAverage), source: "marks" };
  if (has(entryScore)) return { score: Number(entryScore), source: "entry" };
  return { score: null, source: "none" };
}

// Better student first: higher score, then higher entry score, then the repeatable draw. A missing mark ranks last.
export function compareStudents(seed) {
  const n = (v) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? -Infinity : Number(v));
  return (a, b) =>
    n(b.score) - n(a.score) || n(b.entryScore) - n(a.entryScore) || drawKey(seed, a.enrollmentId) - drawKey(seed, b.enrollmentId);
}

// Deals students (already in order) to the sections of one track: always the section with the fewest students that still has room.
function deal(order, sections) {
  const left = sections.map((s) => ({ ...s, count: s.placed || 0 }));
  const out = [];
  for (const st of order) {
    let best = null;
    for (const s of left) if (s.count < s.capacity && (!best || s.count < best.count)) best = s;
    if (!best) break;
    best.count += 1;
    out.push({ ...st, sectionId: best.id });
  }
  return out;
}

export const freeSeats = (sections) => sections.reduce((n, s) => n + Math.max(0, s.capacity - (s.placed || 0)), 0);

// students: [{ enrollmentId, ranks: [trackId x4], score, entryScore }] needing a seat
// tracks:   { [trackId]: [{ id, name, capacity, placed }] }  the sections of each track (placed = students already seated)
// Returns { placements: [{ enrollmentId, subjectId, sectionId, round }], unplaced: [enrollmentId], stats: { [trackId]: {...} } }
export function allocateRounds({ students, tracks, seed }) {
  const cmp = compareStudents(seed);
  const trackIds = Object.keys(tracks);
  let remaining = [...students].sort(cmp);
  const accepted = Object.fromEntries(trackIds.map((t) => [t, []]));
  const free = Object.fromEntries(trackIds.map((t) => [t, freeSeats(tracks[t])]));
  const rounds = Math.max(0, ...students.map((s) => s.ranks.length));

  for (let r = 0; r < rounds; r += 1) {
    const taken = new Set();
    for (const t of trackIds) {
      for (const s of remaining) {
        if (free[t] <= 0) break;
        if (s.ranks[r] === t && !taken.has(s.enrollmentId)) {
          accepted[t].push({ ...s, round: r + 1 });
          taken.add(s.enrollmentId);
          free[t] -= 1;
        }
      }
    }
    remaining = remaining.filter((s) => !taken.has(s.enrollmentId));
  }

  const placements = [];
  const stats = {};
  for (const t of trackIds) {
    const dealt = deal(accepted[t], tracks[t]);
    dealt.forEach((d) => placements.push({ enrollmentId: d.enrollmentId, subjectId: t, sectionId: d.sectionId, round: d.round }));
    const scores = accepted[t].map((a) => a.score).filter((v) => v !== null && v !== undefined);
    stats[t] = {
      seats: tracks[t].reduce((n, s) => n + s.capacity, 0),
      alreadySeated: tracks[t].reduce((n, s) => n + (s.placed || 0), 0),
      accepted: accepted[t].length,
      lowestScore: scores.length ? Math.min(...scores) : null,
      byRound: accepted[t].reduce((o, a) => ({ ...o, [a.round]: (o[a.round] || 0) + 1 }), {}),
    };
  }
  return { placements, unplaced: remaining.map((s) => s.enrollmentId), stats };
}

// Grade 12: every student keeps last year's track, so only the section is chosen (balanced). Students that do not fit are unplaced.
// students: [{ enrollmentId, trackId }]
export function allocateKept({ students, tracks }) {
  const placements = [];
  const unplaced = [];
  const byTrack = new Map();
  for (const s of students) {
    if (!tracks[s.trackId]) { unplaced.push(s.enrollmentId); continue; }
    if (!byTrack.has(s.trackId)) byTrack.set(s.trackId, []);
    byTrack.get(s.trackId).push(s);
  }
  for (const [t, list] of byTrack) {
    const dealt = deal(list, tracks[t]);
    dealt.forEach((d) => placements.push({ enrollmentId: d.enrollmentId, subjectId: t, sectionId: d.sectionId, round: 0 }));
    list.slice(dealt.length).forEach((s) => unplaced.push(s.enrollmentId));
  }
  return { placements, unplaced };
}

// Names of the students who still have no choice (Grade 11 CTE is compulsory, so allocation waits for them).
export const withoutChoices = (enrollments, choices) => enrollments.filter((e) => !choices.has(e.id));
