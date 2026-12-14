import test from "node:test";
import assert from "node:assert/strict";
import { addDays, aroundThisTime, daysBetween, ddayLabel, groupFlow, phaseOf, recurringGroups, shiftYears } from "./archiveFlow.js";

test("날짜 계산은 시간대와 상관없이 일 단위", () => {
  assert.equal(daysBetween("2026-03-01", "2026-03-31"), 30);
  assert.equal(daysBetween("2026-03-31", "2026-03-01"), -30);
  assert.equal(addDays("2026-12-28", 7), "2027-01-04");
  assert.equal(shiftYears("2028-02-29", -1), "2027-02-28");
  assert.equal(shiftYears("2026-12-15", -1), "2025-12-15");
});

test("D-day 표기와 구간", () => {
  assert.equal(ddayLabel(-45), "D-45");
  assert.equal(ddayLabel(0), "D-day");
  assert.equal(ddayLabel(2), "D+2");
  assert.equal(phaseOf(-60).key, "early");
  assert.equal(phaseOf(-56).key, "w8");
  assert.equal(phaseOf(-28).key, "w4");
  assert.equal(phaseOf(-14).key, "w2");
  assert.equal(phaseOf(-7).key, "w1");
  assert.equal(phaseOf(1, 2).key, "during");
  assert.equal(phaseOf(3, 2).key, "after");
});

const show13 = {
  _id: "a", title: "13기 정기공연", generation: 13, startDate: "2025-05-20", endDate: "2025-05-20",
  notices: [
    { _id: "a1", title: "곡장 모집", date: "2025-04-01", branch: "곡장" },
    { _id: "a2", title: "공연진 리허설 공지", date: "2025-05-15" },
    { _id: "a3", title: "날짜 없는 메모", date: "" },
  ],
};
const show14 = {
  _id: "b", title: "14기 정기공연", generation: 14, startDate: "2026-05-22", endDate: "2026-05-23",
  notices: [
    { _id: "b1", title: "곡장 모집", date: "2026-04-05" },
    { _id: "b2", title: "뒤풀이 정산", date: "2026-05-30" },
  ],
};

test("기수별 줄은 최근 기수부터, 항목은 행사 첫날 기준 D-day 로", () => {
  const flow = groupFlow([show13, show14, { _id: "c", title: "날짜 없는 기록", generation: 12 }]);
  assert.deepEqual(flow.rows.map((row) => row.label), ["14기", "13기"]);
  assert.deepEqual(flow.rows[1].notices.map((n) => n.offset), [-49, -5]);
  assert.equal(flow.rows[0].len, 1);
  assert.equal(flow.rows[1].notices[0].branch, "곡장");
  assert.equal(flow.skipped, 2);
  assert.ok(flow.min <= -49 && flow.min % 7 === 0);
  assert.ok(flow.max >= 8 && flow.max % 7 === 0);
  assert.ok(flow.ticks.includes(0));
});

test("구간별 목록은 같은 시기의 공지를 기수끼리 모아 준다", () => {
  const flow = groupFlow([show13, show14]);
  const w8 = flow.phases.find((phase) => phase.key === "w8");
  assert.deepEqual(w8.items.map((item) => [item.row.label, item.offset]), [["13기", -49], ["14기", -47]]);
  assert.deepEqual(flow.phases.map((phase) => phase.key), ["w8", "w1", "after"]);
  assert.equal(groupFlow([show13]).phases.find((p) => p.key === "w1").items.length, 1);
});

test("작년 이맘때: 1년 전 같은 무렵의 공지 · 행사, 없으면 그 전 해", () => {
  const around = aroundThisTime([show13, show14], "2026-04-01", { before: 7, after: 30 });
  assert.equal(around.yearsAgo, 1);
  assert.equal(around.from, "2025-03-25");
  assert.equal(around.to, "2025-05-01");
  assert.deepEqual(around.items.map((item) => item.event._id), ["a"]);
  assert.deepEqual(around.items[0].notices.map((n) => [n.notice._id, n.offset]), [["a1", -49]]);
  assert.equal(around.items[0].eventIn, false);

  const twoYears = aroundThisTime([show13], "2027-05-10", { before: 7, after: 30 });
  assert.equal(twoYears.yearsAgo, 2);
  assert.equal(twoYears.items[0].eventIn, true);
  assert.equal(aroundThisTime([], "2026-04-01").items.length, 0);
});

test("반복 행사: 두 기수 이상 기록이 있는 묶음만", () => {
  const groups = recurringGroups([
    { ...show13, category: "공연" },
    { ...show14, category: "공연" },
    { _id: "m", title: "14기 MT", category: "활동", generation: 14, startDate: "2026-03-27" },
  ]);
  assert.deepEqual(groups.map((g) => [g.name, g.generations]), [["정기공연", 2]]);
});
