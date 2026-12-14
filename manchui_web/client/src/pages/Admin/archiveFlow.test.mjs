import test from "node:test";
import assert from "node:assert/strict";
import { addDays, aroundThisTime, daysBetween, ddayLabel, flowTable, missingSteps, phaseOf, recordFlow, recurringGroups, relOf, sameStepItems, shiftYears, stepKeyOf, stepNameOf } from "./archiveFlow.js";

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

test("단계 이름: 말머리 · 기수 · 행사 이름 · 공지 꼬리를 빼고, 적어 둔 단계가 먼저", () => {
  const show = { title: "14기 정기공연", eventGroup: "정기공연", category: "공연" };
  assert.equal(stepNameOf({ title: "[정기공연] 14기 곡장 모집 공지" }, show), "곡장 모집");
  assert.equal(stepNameOf({ title: "정기공연 곡 수요조사" }, show), "곡 수요조사");
  assert.equal(stepNameOf({ title: "안내" }, show), "안내");
  assert.equal(stepNameOf({ title: "곡장 모집", step: "곡장 뽑기" }, show), "곡장 뽑기");
  assert.equal(stepKeyOf("포스터 · 홍보 일정"), stepKeyOf("포스터·홍보일정"));
});

test("행사 기준 표시: 끝난 뒤는 마지막 날부터", () => {
  assert.equal(relOf(-3), "D-3");
  assert.equal(relOf(0), "D-day");
  assert.equal(relOf(1, 2), "2일차");
  assert.equal(relOf(3, 2), "D+1");
  assert.equal(relOf(null), "");
});

test("단계 × 기수 표: 열은 최근 기수부터, 같은 일은 한 줄, 보통 하는 때 순", () => {
  const table = flowTable([show13, show14, { _id: "c", title: "날짜 없는 기록", generation: 12, notices: [{ _id: "c1", title: "메모" }] }]);
  assert.deepEqual(table.columns.map((column) => column.label), ["14기", "13기"]);
  assert.deepEqual(table.rows.map((row) => row.name), ["곡장 모집", "공연진 리허설", "뒤풀이 정산"]);
  const first = table.rows[0];
  assert.deepEqual([first.cells.b[0].rel, first.cells.a[0].rel, first.offset, first.count], ["D-47", "D-49", -48, 2]);
  assert.equal(table.rows[2].cells.b[0].rel, "D+7");
  assert.deepEqual(table.sections.map((section) => section.key), ["w8", "w1", "after"]);
  assert.equal(table.skipped, 2);
});

test("같은 단계의 다른 기수 · 이 기록에만 빠진 단계", () => {
  const table = flowTable([show13, show14]);
  assert.deepEqual(sameStepItems(table, "b", show14.notices[0], show14).map(({ column, item }) => [column.label, item.rel]), [["13기", "D-49"]]);
  assert.deepEqual(missingSteps(table, "b").map(({ row, column }) => [row.name, column.label]), [["공연진 리허설", "13기"]]);
  assert.deepEqual(missingSteps(table, "a").map(({ row }) => row.name), ["뒤풀이 정산"]);
  assert.deepEqual(missingSteps(table, "zz"), []);
});

test("한 기록의 흐름: 날짜순, 날짜 없는 항목은 따로", () => {
  const flow = recordFlow(show13);
  assert.deepEqual(flow.items.map((item) => [item.notice._id, item.rel, item.phase]), [["a1", "D-49", "w8"], ["a2", "D-5", "w1"]]);
  assert.deepEqual(flow.undated.map((item) => item.notice._id), ["a3"]);
  assert.equal(recordFlow({ notices: [{ _id: "x", title: "만든 날만", createdAt: "2026-03-02T03:00:00Z" }] }).items[0].rel, "");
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
