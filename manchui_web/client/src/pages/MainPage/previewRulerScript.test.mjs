import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { RULER_SCRIPT } from "./previewRulerScript.js";

test("CSP 가 PreviewRuler 스크립트의 해시를 허용한다", () => {
  const vercel = JSON.parse(readFileSync(new URL("../../../vercel.json", import.meta.url), "utf8"));
  const csp = vercel.headers
    .flatMap((rule) => rule.headers)
    .find((header) => header.key === "Content-Security-Policy").value;
  const scriptSrc = csp.split(";").map((part) => part.trim()).find((part) => part.startsWith("script-src"));
  const hash = createHash("sha256").update(RULER_SCRIPT, "utf8").digest("base64");
  assert.ok(scriptSrc.includes(`'sha256-${hash}'`), `script-src 에 'sha256-${hash}' 가 없다`);
});
