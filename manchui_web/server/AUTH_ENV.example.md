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

# 대형 앱 계정 로그인 (구글 · 카카오 · Apple). 아래 "대형 앱 계정" 절 참고
FORMATION_GOOGLE_CLIENT_ID=
FORMATION_GOOGLE_CLIENT_SECRET=
FORMATION_KAKAO_REST_API_KEY=
FORMATION_KAKAO_CLIENT_SECRET=
# 선택: 계정을 지우거나 연결을 풀 때 카카오의 앱 연결도 끊는다 (Admin 키)
# FORMATION_KAKAO_ADMIN_KEY=
# Apple 네 개는 함께 채운다. 하나라도 비어 있거나 키를 읽지 못하면 웹 · 안드로이드에는 Apple 버튼이 나오지 않는다
FORMATION_APPLE_SERVICE_ID=
FORMATION_APPLE_TEAM_ID=
FORMATION_APPLE_KEY_ID=
# 내려받은 .p8 파일의 내용 전체. 줄바꿈은 그대로여도, \n 글자여도, 없어져도 읽는다
FORMATION_APPLE_PRIVATE_KEY=
# 대형 웹을 따로 열었을 때 그 주소. 아래 콜백 주소를 세 회사에 먼저 등록하고 넣는다
# FORMATION_WEB_URL=https://form.example.com
# 선택: 개발용. 로그인한 뒤 돌아갈 수 있는 주소를 더한다 (쉼표로 구분). 운영 서버에는 넣지 않는다
# FORMATION_APP_RETURN_URLS=exp://192.168.0.10:8081/--/auth,http://localhost:8081/auth

# Optional: cookie domain when frontend/API share parent domain (e.g. .example.com)
# COOKIE_DOMAIN=.example.com
# COOKIE_SAME_SITE=none

# Optional: extra allowed frontend origins (comma-separated)
# CLIENT_URLS=https://preview.example.com

# 배포 서버에만: Vercel 을 거친 요청을 가려낸다. 아래 "방문자 IP 와 요청 횟수 제한" 절 참고
# ORIGIN_SECRET=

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

## 대형 앱 계정 (구글 · 카카오 · Apple 로그인)

대형 앱과 대형 웹(`/formation`)이 함께 쓰는 계정이다. 만취 계정과 따로 있고(`models/FormationAccount.js`), 1:1 로 연동한다.
API 는 `routes/formationAuth.js`. 대형 웹은 `CLIENT_URL` · `CLIENT_URLS` 의 `/formation/auth` 로 돌아온다.
로그인 화면에 만취 이름이 나오지 않게, 세 곳 모두 만취와 **따로 된 앱**("FormPlay")을 만들어 쓴다.

콜백 주소는 `KAKAO_REDIRECT_URI` 와 같은 주소(origin)를 쓴다. 그 값이 없으면 `SERVER_URL`.
- `<주소>/api/formation-auth/google/callback`
- `<주소>/api/formation-auth/kakao/callback`
- `<주소>/api/formation-auth/apple/callback`

대형 웹을 따로 열면(`FORMATION_WEB_URL`) 로그인은 그 웹의 주소로 돌아오고, 만취 마이페이지의 연동만 위 주소로 돌아온다.
그래서 세 회사 모두에 **두 주소를 함께** 등록해 둔다. 새 주소를 등록하기 전에 `FORMATION_WEB_URL` 을 넣으면 앱과 웹의 로그인이 모두 막힌다.

**구글** ([Google Cloud Console](https://console.cloud.google.com/))
1. 프로젝트를 만들고 OAuth 동의 화면을 채운다. 범위는 `openid`, `email`, `profile` 만 쓴다.
2. 사용자 인증 정보 → OAuth 클라이언트 ID → **웹 애플리케이션**. 앱이 아니라 서버가 구글과 통신하므로 Android · iOS 용이 아니다.
3. 승인된 리디렉션 URI 에 위 구글 콜백 주소를 넣고, ID 와 비밀번호를 `FORMATION_GOOGLE_*` 에 옮긴다.
4. 게시 상태가 "테스트" 면 등록한 테스트 사용자만 로그인할 수 있다. 공개하려면 "프로덕션" 으로 바꾼다.

**카카오** ([Kakao Developers](https://developers.kakao.com/))
1. 앱을 새로 만든다. 카카오 회원 번호는 카카오 앱마다 달라, 나중에 다른 앱으로 바꾸면 이미 가입한 사람을 알아보지 못한다.
2. 카카오 로그인을 켜고, Redirect URI 에 위 카카오 콜백 주소를 넣는다.
3. 동의 항목: 닉네임, 카카오계정(이메일). 이메일은 없어도 로그인된다.
4. REST API 키와 Client Secret 을 `FORMATION_KAKAO_*` 에 옮긴다. 만취 로그인의 `KAKAO_*` 와는 다른 값이다.

**Apple** ([Apple Developer](https://developer.apple.com/account/resources/), 유료 개발자 계정이 필요하다)
구글 · 카카오 로그인이 있는 iOS 앱은 이것도 있어야 심사를 통과한다 (심사 지침 4.8).
1. Identifiers → App IDs 에서 `com.just2jb.formation` 의 **Sign in with Apple** 을 켜고 primary App ID 로 둔다.
   같은 화면의 Server-to-Server Notification Endpoint 에 `<주소>/api/formation-auth/apple/notifications` 를 넣는다.
   한국 개발자는 이 주소를 넣어야 아래 Services ID 를 등록할 수 있다.
   앱의 `app.json` 의 `ios.entitlements` 에 `com.apple.developer.applesignin` 이 없으면 `eas build` 가 이 기능을 다시 끈다.
2. Identifiers → **Services IDs** 를 만든다 (예: `com.just2jb.formation.web`). 이것이 `FORMATION_APPLE_SERVICE_ID` 다. 설명은 서비스 이름으로 적는다 (로그인 화면에 나올 수 있다).
   Sign in with Apple 을 켜고 Configure 에서 위 App ID 를 고른 뒤, 도메인과 Return URL(위 Apple 콜백 주소)을 넣는다. `localhost` 나 IP 는 넣을 수 없다.
3. Keys 에서 Sign in with Apple 키를 만들고 위 App ID 를 고른다. Key ID 를 `FORMATION_APPLE_KEY_ID` 에, 한 번만 받을 수 있는 `.p8` 파일의 내용을 `FORMATION_APPLE_PRIVATE_KEY` 에 옮긴다.
4. 오른쪽 위의 Team ID(10자)를 `FORMATION_APPLE_TEAM_ID` 에 옮긴다.

키가 없는 쪽의 로그인 단추를 누르면 "아직 쓸 수 없어요" 라고 알려 준다.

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

프론트(Vercel)가 `/api` 를 API 서버로 넘긴다 (`client/vercel.json` routes). 그래서 브라우저에는 API 가 프론트와 같은 주소로 보이고,
refresh 쿠키가 iOS Safari 에서도 막히지 않아 액세스 토큰을 메모리에만 둔다.

**Vercel (client) Environment Variables** — 빌드 시점에 박힘
- `VITE_SERVER_URL` = **비움** (같은 주소 `/api` 사용). API 주소를 직접 넣으면 예전처럼 토큰을 localStorage 에 둔다
- `ORIGIN_SECRET` = 아래 "방문자 IP 와 요청 횟수 제한" 참고 (이것만 요청할 때 읽는다)

**Server `.env`** (Render)
- `CLIENT_URL` = 실제 프론트 URL (예: `https://www.maaaaaaanchui.com`)
- `KAKAO_REDIRECT_URI` = **프론트 주소** 의 콜백 (예: `https://www.maaaaaaanchui.com/api/auth/kakao/callback`). 로그인을 시작한 주소와 콜백 주소가 같아야 확인용 쿠키가 맞는다
- 카카오 콘솔 Redirect URI 에도 위 주소 등록
- `ORIGIN_SECRET` = Vercel 에 넣은 것과 같은 값. **Vercel 에 먼저** 넣는다
- `COOKIE_SAME_SITE=lax` (같은 주소라 none 이 필요 없다), `COOKIE_DOMAIN` 은 비움

카카오 로그인 · 연동은 시작한 브라우저의 쿠키(`kakaoOAuthNonce`)와 state 를 맞춰 본다. vercel.app 주소로 들어와 로그인하면 콜백 주소(www)와 달라 실패하므로, Vercel 에서 vercel.app 주소를 www 로 넘기도록 해 둔다.

배포 후 프론트에서 카카오 로그인 → API 콜백 → `kakaoTicket`으로 세션 교환 (`POST /api/auth/kakao/exchange`).

### 방문자 IP 와 요청 횟수 제한

로그인 · 인증번호 · 가입 확인은 방문자 IP 마다 횟수를 센다 (`middleware/rateLimits.js`, IP 는 `utils/clientIp.js` 가 고른다).
사이트로 온 요청은 설정 없이도 바르게 센다. 다만 API 서버 주소(onrender.com)로 바로 요청하면 IP 를 지어낼 수 있어서,
Vercel 이 `/api` 요청에 `ORIGIN_SECRET` 을 붙이고 서버가 맞춰 본 뒤에만 Vercel 이 적은 IP 를 믿는다.

1. 값 만들기: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
2. Vercel 환경 변수에 `ORIGIN_SECRET` 으로 넣고 **다시 배포**한다. `VITE_` 를 붙이면 화면 코드에 들어가 누구나 보게 되니 붙이지 않는다
3. Render 환경 변수에 같은 이름, 같은 값으로 넣는다. Vercel 보다 먼저 넣으면 그사이 방문자들이 Vercel 주소 몇 개로 묶여 함께 막힐 수 있다

확인: 아래를 두 번 실행해 `remaining` 이 하나씩 줄면 된다. 둘째 줄은 IP 를 지어낸 요청이라 `ORIGIN_SECRET` 을 넣은 뒤에만 줄어든다.

```bash
curl -si https://www.maaaaaaanchui.com/api/join/check/none | grep -i ratelimit:
curl -si -H "x-forwarded-for: 203.0.113.$((RANDOM % 250))" https://manchui-backend.onrender.com/api/join/check/none | grep -i ratelimit:
```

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
