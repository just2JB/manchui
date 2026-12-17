import { HudLabel, Reveal } from "../Reveal/Reveal";
import "./publicButton.css";
import "./PublicPage.css";

/**
 * 가입 · 굿즈 · 문의 공용 틀: 왼쪽(폰은 아래)은 글, 오른쪽(폰은 위)은 점 무대의 사물 자리 (ParticleStage).
 * 글은 홈의 섹션처럼 나온다: 라벨이 타이핑되고, 제목은 스캔선을 따라 드러나고, 내용은 하나씩 올라온다.
 */
export default function PublicPage({ label, title, children }) {
  return (
    <main className="public-page">
      <div className="public-page__inner">
        <HudLabel>{label}</HudLabel>
        <Reveal as="h1" variant="wipe" delay={0.1} className="public-page__title">{title}</Reveal>
        <div className="public-page__content">{children}</div>
      </div>
    </main>
  );
}
