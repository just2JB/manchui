import test from "node:test";
import assert from "node:assert/strict";
import { csvCell, csvPhoneCell, singleCellText, toCsv, toTsv } from "./sheetCells.js";

test("수식으로 읽히는 값은 글자로 바꾼다", () => {
  assert.equal(csvCell("=IMPORTXML(A1)"), "'=IMPORTXML(A1)");
  assert.equal(csvCell("+SUM(1)"), "'+SUM(1)");
  assert.equal(csvCell("-1+cmd"), "'-1+cmd");
  assert.equal(csvCell("@kakao"), "'@kakao");
  assert.equal(csvCell("  =1+1"), "'  =1+1");
  assert.equal(toTsv([["\t=1+1"]]), "' =1+1");
  assert.equal(csvCell('=HYPERLINK("a","b")'), `"'=HYPERLINK(""a"",""b"")"`);
});

test("보통 글자 · 숫자는 그대로", () => {
  for (const value of ["김민서", "010-1234-5678", "a=b", "2026-12-21", "14:00", "-3.5", "+821012345678", "-1,200"])
    assert.equal(toTsv([[value]]), value);
  assert.equal(csvCell(12000), "12000");
  assert.equal(csvCell(-3), "-3");
  assert.equal(csvCell(null), "");
  assert.equal(csvCell(undefined), "");
});

test("주소록 전화번호 칸은 +82 형식도 그대로, 번호가 아니면 막는다", () => {
  assert.equal(csvPhoneCell("+82 10-1234-5678"), "+82 10-1234-5678");
  assert.equal(csvPhoneCell("=1+1"), "'=1+1");
  assert.equal(csvPhoneCell("+82 10&A1"), "'+82 10&A1");
  assert.equal(csvPhoneCell(""), "");
});

test("표: CSV 는 따옴표로 감싸고, 시트 복사는 줄바꿈 · 탭을 띄어쓰기로", () => {
  assert.equal(toCsv([["a,b", 'c"d'], [], ["e\nf", 1]]), '"a,b","c""d"\r\n\r\n"e\nf",1');
  assert.equal(toTsv([["a\tb", "c\r\nd"], ["=x", 2]]), "a b\tc d\n'=x\t2");
});

test("한 칸 복사는 카카오ID · 전화번호를 바꾸지 않고 수식만 막는다", () => {
  for (const value of ["@kakao_id", "+82 10-1234-5678", "김민서(휴학)", "-"]) assert.equal(singleCellText(value), value);
  assert.equal(singleCellText("=A1"), "'=A1");
  assert.equal(singleCellText("+IMPORTXML(A1)"), "'+IMPORTXML(A1)");
});

test("큰따옴표로 감싼 수식 · 줄바꿈 섞인 번호도 시트에서 실행되거나 행이 쪼개지지 않는다", async () => {
  const { toTsv, csvPhoneCell } = await import("./sheetCells.js");
  assert.equal(toTsv([['"=1+1"', "보통"]]), `'"=1+1"\t보통`);
  assert.equal(toTsv([['그는 "안녕"']]), '그는 "안녕"');
  assert.equal(csvPhoneCell("010-1234\n5678"), '"010-1234\n5678"');
  assert.equal(csvPhoneCell("010-1234-5678"), "010-1234-5678");
});
