import { useEffect, useLayoutEffect, useRef } from "react";
import { getStage, home, HOME_EXTRAS, openStage } from "../../components/ParticleStage/particles";
import { askTilt } from "../../utils/tilt";

/**
 * 홈의 빈자리. 주요 활동에서는 고른 활동의 사물이, 자주 묻는 질문에서는 물음표가 여기에 뜬다 (그리는 것은 ParticleStage).
 * names: things.js 의 이름들, index: 지금 보일 것. 누르면 한 바퀴 돈다.
 * 홈의 다른 선 그림을 꺼 두면(HOME_EXTRAS) 칸도 두지 않는다
 */
export default function ActivityModel(props) {
  return HOME_EXTRAS ? <ModelSlot {...props} /> : null;
}

function ModelSlot({ names, index }) {
  const slot = useRef(null);
  useLayoutEffect(() => { // 떠날 때 무대가 다음 페이지를 알기 전에 치운다
    const act = { name: names[index], box: () => slot.current?.getBoundingClientRect() ?? null };
    home.slots.add(act);
    return () => { home.slots.delete(act); };
  }, [names, index]);

  // 한 화면 반 앞에서부터 받아 둔다
  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      if (!entries.at(-1).isIntersecting) return;
      io.disconnect();
      void openStage().then((stage) => stage?.warm(names));
    }, { rootMargin: "150% 0px" });
    io.observe(slot.current);
    return () => io.disconnect();
  }, [names]);

  const onClick = (e) => {
    askTilt();
    getStage()?.press(e.clientX, e.clientY, 0);
  };
  return <div className="activity-model" ref={slot} onClick={onClick} aria-hidden="true" />;
}
