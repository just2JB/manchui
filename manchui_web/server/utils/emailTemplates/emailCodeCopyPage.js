function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeJsString(value) {
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/\r/g, "\\r")
    .replace(/\n/g, "\\n")
    .replace(/</g, "\\u003c");
}

function buildEmailCodeCopyPage(code) {
  const safeCode = escapeHtml(code);
  const jsCode = escapeJsString(code);

  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="dark" />
  <title>인증번호 복사 · 만취</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      min-height: 100dvh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px 20px;
      background: #000;
      color: #fff;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif;
    }
    main { width: 100%; max-width: 400px; }
    h1 { margin: 0 0 20px; font-size: 1.1rem; font-weight: 700; }
    .code {
      margin: 0;
      padding: 28px 16px;
      border-radius: 12px;
      border-top: 2px solid #b30000;
      background: #111;
      font-size: 2.5rem;
      line-height: 1;
      font-weight: 700;
      letter-spacing: 0.24em;
      padding-left: calc(16px + 0.24em);
      text-align: center;
      font-variant-numeric: tabular-nums;
      -webkit-user-select: all;
      user-select: all;
    }
    button {
      display: block;
      width: 100%;
      margin-top: 12px;
      padding: 15px 0;
      border: 0;
      border-radius: 10px;
      background: #fff;
      color: #000;
      font: inherit;
      font-size: 0.95rem;
      font-weight: 700;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }
    button:active { opacity: 0.85; }
    button.is-done { background: #1c1c1c; color: #fff; }
    .status {
      min-height: 1.6em;
      margin: 16px 0 0;
      font-size: 0.85rem;
      line-height: 1.6;
      color: #8a8a8a;
      text-align: center;
    }
    .status--error { color: #e57373; }
  </style>
</head>
<body>
  <main>
    <h1>이메일 인증번호</h1>
    <p class="code" id="code">${safeCode}</p>
    <button type="button" id="copyBtn">인증번호 복사</button>
    <p class="status" id="status" aria-live="polite"></p>
  </main>
  <script>
    (function () {
      var code = '${jsCode}';
      var statusEl = document.getElementById('status');
      var copyBtn = document.getElementById('copyBtn');

      function fallbackCopy() {
        var textarea = document.createElement('textarea');
        textarea.value = code;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        document.body.removeChild(textarea);
        return ok;
      }

      function copyCode() {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          return navigator.clipboard.writeText(code).then(function () { return true; }, function () {
            return fallbackCopy();
          });
        }
        return Promise.resolve(fallbackCopy());
      }

      // quiet: 열자마자 시도하는 복사. 브라우저가 막으면 조용히 버튼만 남긴다
      function runCopy(quiet) {
        copyCode().then(function (ok) {
          if (ok) {
            copyBtn.textContent = '복사됨';
            copyBtn.className = 'is-done';
            statusEl.className = 'status';
            statusEl.textContent = '가입 화면으로 돌아가 붙여넣어 주세요.';
          } else if (!quiet) {
            statusEl.className = 'status status--error';
            statusEl.textContent = '복사하지 못했습니다. 번호를 길게 눌러 복사해 주세요.';
          }
        });
      }

      copyBtn.addEventListener('click', function () { runCopy(false); });
      runCopy(true);
    })();
  </script>
</body>
</html>`;
}

module.exports = {
  buildEmailCodeCopyPage,
};
