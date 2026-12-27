/**
 * 같은 열쇠로 또 부르면 처음 것을 그대로 준다. 실패도 그대로다. ttlMs 동안 · max 개까지 기억한다.
 *
 * 로그인 결과(code)는 한 번만 쓸 수 있는데 같은 결과가 두 번 올 때가 있다. 구글 · 카카오가 돌아오는 주소는 만취 웹의 것이라,
 * 만취 웹을 앱으로 설치한 폰에서는 안드로이드 크롬이 로그인 창에서 그 앱으로 넘긴다. 크롬은 주소를 이미 부른 뒤에 답을 버리고 넘기고,
 * 넘겨받은 앱이 같은 주소를 다시 부른다. 폼으로 보내면 넘기지 않지만(socialLogin.js 의 formPost) 카카오는 주소로만 보낸다.
 */
function createOnce({ ttlMs, max }) {
  const made = new Map();
  return (key, make, now = Date.now()) => {
    const hit = made.get(key);
    if (hit && now - hit.at < ttlMs) return hit.promise;
    const promise = make();
    made.delete(key);
    made.set(key, { at: now, promise });
    if (made.size > max) made.delete(made.keys().next().value);
    return promise;
  };
}

module.exports = { createOnce };
