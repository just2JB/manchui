const { LOGO_CID, getClientUrl, getServerUrl } = require("../emailAssets");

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
  const copyUrl = escapeHtml(`${getServerUrl()}/api/auth/email/copy/${code}`);

  const logoBlock = hasLogo
    ? `<img src="cid:${LOGO_CID}" alt="만취" width="120" style="display:block;border:0;outline:none;text-decoration:none;width:120px;max-width:120px;height:auto;" />`
    : `<p style="margin:0;font-size:16px;font-weight:800;letter-spacing:0.12em;color:#ffffff;">MANCHUI</p>`;

  const siteLink = clientUrl
    ? `<a href="${safeClientUrl}" style="color:#666666;text-decoration:none;">${safeClientUrl.replace(/^https?:\/\//, "")}</a>`
    : "만취 동아리방";

  const text = [
    "만취 동아리방 회원가입을 위한 인증번호입니다.",
    "",
    `인증번호: ${code}`,
    "",
    `인증번호는 ${expiresMinutes}분간 유효합니다.`,
    "본인이 요청하지 않았다면 이 메일을 무시해 주세요.",
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="dark" />
  <meta name="supported-color-schemes" content="dark" />
  <title>만취 이메일 인증</title>
</head>
<body style="margin:0;padding:0;background-color:#000000;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Apple SD Gothic Neo','Noto Sans KR',sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#000000;">
    <tr>
      <td align="center" style="padding:40px 20px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:440px;">
          <tr>
            <td style="padding:0 0 36px;">${logoBlock}</td>
          </tr>
          <tr>
            <td style="padding:0 0 8px;font-size:22px;line-height:1.35;font-weight:700;color:#ffffff;letter-spacing:-0.02em;">이메일 인증번호</td>
          </tr>
          <tr>
            <td style="padding:0 0 24px;font-size:14px;line-height:1.6;color:#8a8a8a;">동아리방 회원가입 화면에 입력해 주세요.</td>
          </tr>
          <tr>
            <td align="center" style="padding:28px 16px;background-color:#111111;border-radius:12px;border-top:2px solid #b30000;">
              <span style="font-size:40px;line-height:1;font-weight:700;letter-spacing:0.24em;padding-left:0.24em;color:#ffffff;font-variant-numeric:tabular-nums;-webkit-user-select:all;user-select:all;">${safeCode}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:12px 0 0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="center" style="background-color:#ffffff;border-radius:10px;">
                    <a href="${copyUrl}" style="display:block;padding:15px 0;font-size:15px;font-weight:700;line-height:1;color:#000000;text-decoration:none;">인증번호 복사</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 0 0;font-size:13px;line-height:1.6;color:#8a8a8a;text-align:center;">${safeMinutes}분 동안 유효합니다.</td>
          </tr>
          <tr>
            <td style="padding:40px 0 0;font-size:12px;line-height:1.7;color:#555555;border-bottom:0;">
              본인이 요청하지 않았다면 이 메일을 무시해 주세요.<br />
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
