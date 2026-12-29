import React, { Suspense, useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import useEvent from "../../../hooks/useEvent";
import { loadCode } from "../../../layouts/lazyPage";
import { whenIdle } from "../../../utils/whenIdle";
import { enterPlace, leavePlace, listen, setPlace, useHelper } from "./helper";
import { useHelperSetting } from "./helperSettings";
import { setRules } from "./pack";

/**
 * 서비스에 하나만 두는 도우미의 바탕. 그리는 것(Live)은 화면이 한가할 때 받아 두고, 처음 쓸 때부터 놓는다.
 * at: 그 서비스의 첫 화면 · setting: 켜고 끄는 설정 · load, Live: 꾸러미를 넣은 HelperLive 와 그것을 받는 함수
 * rules: 버튼을 가리킬 때 따를 규칙 (없으면 대형 서비스의 것). Live 를 받기 전에도 안내를 시작할 수 있어 여기에서 정한다
 */
const HelperHost = ({ at, setting, rules, load, Live }) => {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const on = useHelperSetting(setting)[0] === 1;
  const go = useEvent((to = at) => nav(to));
  useLayoutEffect(() => enterPlace(at), [at]);
  useLayoutEffect(() => setRules(rules), [rules]);
  useEffect(() => setPlace(pathname, go), [pathname, go]);
  useEffect(() => {
    const stop = listen();
    return () => {
      stop();
      leavePlace();
    };
  }, []);
  useEffect(() => (on ? whenIdle(() => void loadCode(load).catch(() => {})) : undefined), [on, load]);

  // 앞 서비스가 남긴 상태로 그리지 않는다. 영상은 서비스마다 달라서 없는 것을 찾게 된다
  const needed = useHelper((now) => now.owner === at && (now.out || now.clip != null || now.practice != null));
  const [met, setMet] = useState(false);
  if (!met && needed) setMet(true);
  if (!met) return null;
  return createPortal(
    <Suspense fallback={null}>
      <Live />
    </Suspense>,
    document.body,
  );
};

export default HelperHost;
