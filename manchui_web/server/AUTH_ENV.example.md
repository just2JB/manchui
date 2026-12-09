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

**Server `.env`**
- `CLIENT_URL` = 실제 프론트 URL (예: `https://www.manchui.com`)
- `KAKAO_REDIRECT_URI` = API 서버 콜백 (예: `https://api.manchui.com/api/auth/kakao/callback`)
- 카카오 콘솔 Redirect URI / Web 도메인도 위와 동일하게 등록

**Vercel (client) Environment Variables** — 빌드 시점에 박힘
- `VITE_SERVER_URL` = API 서버 URL (예: `https://api.manchui.com`)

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

- **Access token**: 15 minutes, returned in JSON and optional httpOnly cookie; client stores in `localStorage` as `accessToken`.
- **Refresh token**: 30 days, httpOnly cookie only; stored hashed in MongoDB with rotation on `/api/auth/refresh`.
