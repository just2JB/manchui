const { test } = require("node:test");
const assert = require("node:assert/strict");
const { extractTitle, extractOgImage, isPublicHttpUrl } = require("./fetchOpenGraphImage");

test("내부 주소는 IPv6 로 적어도 막는다", () => {
  for (const host of [
    "localhost",
    "0.0.0.0",
    "10.1.2.3",
    "100.64.0.1",
    "127.0.0.1",
    "2130706433", // 127.0.0.1 을 숫자 하나로
    "169.254.169.254",
    "172.31.255.255",
    "192.168.0.1",
    "198.19.0.1",
    "224.0.0.1",
    "255.255.255.255",
    "[::]",
    "[::1]",
    "[::ffff:127.0.0.1]",
    "[::ffff:7f00:1]",
    "[::ffff:169.254.169.254]",
    "[::ffff:a9fe:a9fe]",
    "[::127.0.0.1]",
    "[64:ff9b::7f00:1]",
    "[2002:7f00:1::]",
    "[fd12:3456::1]",
    "[fe80::1]",
    "[ff02::1]",
  ]) {
    assert.equal(isPublicHttpUrl(`http://${host}/`), false, host);
  }
});

test("공인 주소는 그대로 통과한다", () => {
  for (const host of [
    "www.melon.com",
    "8.8.8.8",
    "100.128.0.1",
    "172.32.0.1",
    "198.20.0.1",
    "223.255.255.255",
    "[2001:4860:4860::8888]",
    "[::ffff:8.8.8.8]",
  ]) {
    assert.equal(isPublicHttpUrl(`https://${host}/`), true, host);
  }
  assert.equal(isPublicHttpUrl("ftp://www.melon.com/"), false);
});

test("og 값을 속성 순서 · 따옴표와 상관없이 읽는다", () => {
  const html = `<html><head>
    <TITLE lang="ko">문서
      제목</TITLE>
    <meta content='곡 <Remix> &amp; 이름' property='og:title'>
    <meta name="twitter:image" content="https://a.com/tw.png">
    <META property="OG:IMAGE" content=" https://a.com/og.png?a=1&amp;b=2 " />
  </head></html>`;
  // 태그 안의 '>' 는 예전과 같이 태그의 끝으로 본다: content 가 잘려 못 읽으면 다음 후보
  assert.equal(extractTitle(html), "문서 제목");
  assert.equal(extractOgImage(html), "https://a.com/og.png?a=1&b=2");
  assert.equal(extractTitle(`<meta property="og:title" content="곡 <3 이름">`), "곡 <3 이름");
  assert.equal(extractTitle(`<title>A &amp; B</title><title>둘째</title>`), "A & B");
});

test("값이 비었거나 없으면 다음 후보, 다 없으면 null", () => {
  assert.equal(
    extractOgImage(`<meta property="og:image" content=""><meta name="twitter:image" content="https://a.com/t.png">`),
    "https://a.com/t.png",
  );
  for (const html of ["", null, undefined, "<title>안 닫힘", "<title", "<meta property='og:title'"]) {
    assert.equal(extractTitle(html), null);
    assert.equal(extractOgImage(html), null);
  }
});

test("닫히지 않은 태그만 반복된 1MB 문서도 바로 끝난다", () => {
  const size = 1024 * 1024;
  for (const piece of ["<meta ", "<title>", "<title ", "<meta name='", "<meta content=\"", "<meta name "]) {
    const html = piece.repeat(Math.ceil(size / piece.length));
    const started = performance.now();
    extractTitle(html);
    extractOgImage(html);
    assert.ok(performance.now() - started < 1000, piece);
  }
});
