import React, { Suspense, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import useEvent from "../../../hooks/useEvent";
import { lazyPart, loadCode } from "../../../layouts/lazyPage";
import { whenIdle } from "../../../utils/whenIdle";
import { leavePlace, listen, setPlace, useHelper } from "./helper";
import { useHelperOn } from "./helperSettings";

const load = () => import("./HelperLive");
const HelperLive = lazyPart(load);

/** 대형 서비스에 하나만 두는 도우미의 바탕. 그리는 것(HelperLive)은 화면이 한가할 때 받아 두고, 처음 쓸 때부터 놓는다 */
const HelperHost = () => {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const on = useHelperOn();
  const home = useEvent(() => nav("/formation"));
  useEffect(() => setPlace(pathname, home), [pathname, home]);
  useEffect(() => {
    const stop = listen();
    return () => {
      stop();
      leavePlace();
    };
  }, []);
  useEffect(() => (on ? whenIdle(() => void loadCode(load).catch(() => {})) : undefined), [on]);

  const needed = useHelper((now) => now.out || now.clip != null || now.practice != null);
  const [met, setMet] = useState(false);
  if (!met && needed) setMet(true);
  if (!met) return null;
  return createPortal(
    <Suspense fallback={null}>
      <HelperLive />
    </Suspense>,
    document.body,
  );
};

export default HelperHost;
