const { LOGO_CID, getClientUrl } = require("../emailAssets");

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildSignupVerificationEmail({
  code,
  expiresMinutes = 10,
  hasLogo = false,
}) {
  const safeCode = escapeHtml(code);
  const safeMinutes = escapeHtml(expiresMinutes);
  const clientUrl = getClientUrl();
  const safeClientUrl = clientUrl ? escapeHtml(clientUrl) : "";

  const logoBlock = hasLogo
    ? `<img src="cid:${LOGO_CID}" alt="MANCHUI" width="104" style="display:block;border:0;outline:none;text-decoration:none;width:104px;max-width:104px;height:auto;" />`
    : `<span style="font-size:15px;font-weight:800;letter-spacing:0.14em;color:#ffffff;">MANCHUI</span>`;

  const siteLink = clientUrl
    ? `<a href="${safeClientUrl}" style="color:#5c5c5c;text-decoration:underline;">${safeClientUrl.replace(/^https?:\/\//, "")}</a>`
    : "만취 동아리방";

  const text = [
    "만취 동아리방 회원가입을 위한 인증번호입니다.",
    "",
    `인증번호: ${code}`,
    "",
    `인증번호는 ${expiresMinutes}분간 유효합니다.`,
    "본인이 요청하지 않았다면 이 메일을 무시해 주세요.",
  ].join("\n");

  const mono = "'SF Mono',SFMono-Regular,Menlo,Consolas,'Roboto Mono',monospace";
  const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="dark" />
  <meta name="supported-color-schemes" content="dark" />
  <title>만취 이메일 인증</title>
</head>
<body style="margin:0;padding:0;background-color:#000000;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Apple SD Gothic Neo','Noto Sans KR',sans-serif;-webkit-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">인증번호 ${safeCode} · ${safeMinutes}분 동안 유효</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#000000;">
    <tr>
      <td align="center" style="padding:48px 24px 40px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:420px;">
          <tr>
            <td style="padding:0 0 56px;">${logoBlock}</td>
          </tr>
          <tr>
            <td style="padding:0 0 14px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td style="width:20px;height:2px;background-color:#e0102a;font-size:0;line-height:0;">&nbsp;</td></tr></table>
            </td>
          </tr>
          <tr>
            <td style="padding:0 0 10px;font-size:13px;line-height:1.4;font-weight:600;color:#8c8c8c;">회원가입 인증번호</td>
          </tr>
          <tr>
            <td style="padding:0 0 28px;font-family:${mono};font-size:48px;line-height:1;font-weight:700;letter-spacing:0.16em;color:#ffffff;-webkit-user-select:all;user-select:all;">${safeCode}</td>
          </tr>
          <tr>
            <td style="padding:0 0 32px;font-size:13px;line-height:1.4;color:#5c5c5c;">${safeMinutes}분 동안 유효</td>
          </tr>
          <tr>
            <td style="padding:20px 0 0;border-top:1px solid #1f1f1f;font-size:12px;line-height:1.7;color:#5c5c5c;">
              요청하지 않았다면 이 메일은 무시해 주세요.<br />
              ${siteLink}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    subject: `[만취] 인증번호 ${code}`,
    text,
    html,
  };
}

module.exports = {
  buildSignupVerificationEmail,
};
