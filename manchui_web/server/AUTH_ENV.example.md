# Server environment variables (auth)

Copy to `.env` in this directory and fill in values.

```env
MONGO_URI=
CLIENT_URL=https://www.example.com
SERVER_URL=https://api.example.com

# Access token signing (falls back to JWT_SECRET if unset)
JWT_SECRET=
JWT_ACCESS_SECRET=

# Refresh token rotation + Kakao OAuth state/signup tokens
JWT_REFRESH_SECRET=

# Kakao Developers → REST API key
KAKAO_REST_API_KEY=
# [앱] > [플랫폼 키] > REST API 키 > Client Secret (ON이면 필수)
KAKAO_CLIENT_SECRET=
KAKAO_REDIRECT_URI=https://api.example.com/api/auth/kakao/callback

# Optional: cookie domain when frontend/API share parent domain (e.g. .example.com)
# COOKIE_DOMAIN=.example.com
# COOKIE_SAME_SITE=none

# Optional: extra allowed frontend origins (comma-separated)
# CLIENT_URLS=https://preview.example.com

# Email verification (signup)
# 배포(Render/Railway 등)에서는 SMTP 포트(587/465)가 차단될 수 있어 Resend(HTTPS) 권장
RESEND_API_KEY=
RESEND_FROM="만취" <noreply@yourdomain.com>
# 또는 공통 발신 주소 (Resend/SMTP 공용)
# MAIL_FROM="만취" <noreply@yourdomain.com>

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
# SMTP_FROM 전체를 따옴표로 감싸면 dotenv 파싱 오류가 날 수 있음 → MAIL_FROM 사용 권장
SMTP_FROM=

# 파일 저장소 (Cloudflare R2) — 팀 음원. 아래 "Cloudflare R2" 절 참고
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=manchui-dev
```

## Kakao Developers console

1. Create an app and copy the REST API key to `KAKAO_REST_API_KEY`.
2. Set **Redirect URI** to `KAKAO_REDIRECT_URI` (must match exactly).
3. Enable consent items: **Kakao account email**, **Profile nickname**.
4. Register **Web** site domain from `CLIENT_URL`.

## Cloudflare R2 (팀 음원 저장소)

파일은 비공개 버킷에 두고, 서버가 권한을 확인한 뒤 짧게 유효한 서명 주소로만 올리고 받는다.
키는 서버 `.env`에만 둔다 (`VITE_*`에 넣지 않는다).

1. **가입**: https://dash.cloudflare.com 가입 → 왼쪽 메뉴 **R2 Object Storage** → 결제 수단 등록 후 R2 활성화.
   월 10GB 저장·요청 일정량까지 무료이고, 다운로드 전송료는 없다 ([요금](https://developers.cloudflare.com/r2/pricing/)).
   동아리 운영 계정으로 만들어 두면 인수인계가 쉽다.
2. **버킷 만들기**: 개발용 `manchui-dev`, 운영용 `manchui-prod` 두 개. Location은 Automatic, **Public access는 켜지 않는다**.
3. **CORS 설정**: 버킷 → Settings → CORS policy에 아래처럼 넣는다 (브라우저가 직접 올리고 받기 때문).
   개발 버킷에는 `http://localhost:5173`만, 운영 버킷에는 실제 사이트 주소만 넣는다.

   ```json
   [
     {
       "AllowedOrigins": ["https://maaaaaaanchui.com", "https://www.maaaaaaanchui.com"],
       "AllowedMethods": ["GET", "PUT", "HEAD"],
       "AllowedHeaders": ["content-type"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```

4. **API 토큰**: R2 → **Manage API tokens** → Create API token.
   권한은 **Object Read & Write**, 적용 범위는 **해당 버킷만**(Specify bucket). 만들면
   **Access Key ID**와 **Secret Access Key**가 한 번만 보이니 바로 `.env`에 옮긴다.
   **Account ID**는 R2 개요 화면 오른쪽에 있다. 개발·운영 버킷마다 토큰을 따로 만든다.
5. **연결 확인**: `server/.env`에 `R2_*` 4개를 넣고 실행

   ```bash
   cd manchui_web/server
   node scripts/checkStorage.js
   ```

   시험 파일을 올리고, 받고, 지운다. 모두 ✓이면 끝.
   임원진 계정으로 `GET /api/assets/status`를 호출해도 연결 상태를 볼 수 있다.
6. **운영 서버**: 호스팅 서비스 환경 변수에 운영 버킷 값(`R2_BUCKET=manchui-prod`)으로 넣는다.

음원 규칙 (`utils/audioFiles.js`): mp3·m4a·aac·wav·ogg·flac, 파일당 50MB, 팀당 100개.
올린 뒤 파일 앞부분으로 실제 형식을 다시 확인하고, 다르면 지운다.

## Production (Vercel + API server)

프론트(Vercel)가 `/api` 를 API 서버로 넘긴다 (`client/vercel.json` rewrites). 그래서 브라우저에는 API 가 프론트와 같은 주소로 보이고,
refresh 쿠키가 iOS Safari 에서도 막히지 않아 액세스 토큰을 메모리에만 둔다.

**Vercel (client) Environment Variables** — 빌드 시점에 박힘
- `VITE_SERVER_URL` = **비움** (같은 주소 `/api` 사용). API 주소를 직접 넣으면 예전처럼 토큰을 localStorage 에 둔다

**Server `.env`** (Render)
- `CLIENT_URL` = 실제 프론트 URL (예: `https://www.maaaaaaanchui.com`)
- `KAKAO_REDIRECT_URI` = **프론트 주소** 의 콜백 (예: `https://www.maaaaaaanchui.com/api/auth/kakao/callback`). 로그인을 시작한 주소와 콜백 주소가 같아야 확인용 쿠키가 맞는다
- 카카오 콘솔 Redirect URI 에도 위 주소 등록
- `TRUST_PROXY=2` (Vercel + Render 두 단계 뒤의 실제 IP 로 로그인 시도 횟수를 센다)
- `COOKIE_SAME_SITE=lax` (같은 주소라 none 이 필요 없다), `COOKIE_DOMAIN` 은 비움

카카오 로그인 · 연동은 시작한 브라우저의 쿠키(`kakaoOAuthNonce`)와 state 를 맞춰 본다. vercel.app 주소로 들어와 로그인하면 콜백 주소(www)와 달라 실패하므로, Vercel 에서 vercel.app 주소를 www 로 넘기도록 해 둔다.

배포 후 프론트에서 카카오 로그인 → API 콜백 → `kakaoTicket`으로 세션 교환 (`POST /api/auth/kakao/exchange`).

## Email verification (production)

**Render / Railway 무료·일부 플랜**은 SMTP 포트(25, 465, 587) 아웃바운드를 차단합니다. Gmail SMTP가 로컬에서는 되고 배포에서만 안 되면 이 경우가 많습니다.

**권장: Resend (HTTPS, 포트 443)**
1. [resend.com](https://resend.com)에서 API Key 발급
2. 발신 도메인 DNS 인증 (또는 테스트용 `onboarding@resend.dev`)
3. API 서버 env:
   - `RESEND_API_KEY=re_...`
   - `RESEND_FROM=만취 <noreply@yourdomain.com>` 또는 `MAIL_FROM=...`
   - `SERVER_URL=https://api.example.com` (메일 내 복사 링크용)

**SMTP 사용 시 (VPS·SMTP 허용 플랜)**
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` 설정
- `NODE_ENV=production` 이면 SMTP/Resend 중 하나 필수 (미설정 시 503)
- Gmail은 앱 비밀번호 사용, `SMTP_PASS` 공백은 자동 제거됨

서버 기동 로그: `[mail] provider=resend` 또는 `[mail] provider=smtp ...` 확인

## Token behavior

- **Access token**: 15 minutes, returned in JSON and httpOnly cookie; client keeps it in memory (same-origin `/api`) or `localStorage` (API on another site).
- **Refresh token**: httpOnly cookie only, stored hashed in MongoDB. Rules live in `utils/refreshPolicy.js`.
  - 로그인 유지 켬(기본): 30일. 쓰는 동안 하루에 한 번 새 토큰으로 바뀌며 30일이 다시 시작된다.
  - 로그인 유지 끔: 브라우저를 닫거나 12시간이 지나면 끝난다.
  - 바뀐 토큰의 응답을 못 받아도 옛 토큰으로 이어진다. 새 토큰을 이미 쓰고 있는데 옛 토큰이 또 오면 그 기기의 로그인만 끊는다.
  - 비밀번호를 바꾸면 다른 기기의 로그인이 모두 끊긴다.
