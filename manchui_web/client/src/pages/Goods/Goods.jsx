import { Link } from "react-router-dom";
import PublicPage from "../../components/PublicPage/PublicPage";

export default function Goods() {
  return (
    <PublicPage label="GOODS" title="만취 굿즈">
      <h2 className="public-page__lead">만취 공식 스토어</h2>
      <p className="public-page__text">후드 돕바 · 오버핏 티셔츠 · 모자 · 슬로건. 상품 구성과 판매 여부는 스토어에서 확인해 주세요.</p>
      <a href="https://marpple.shop/kr/manchui10007" target="_blank" rel="noopener noreferrer" className="pubBtn pubBtn--wide">
        <span className="pubBtn__stack">
          굿즈 쇼핑하기
          <span className="pubBtn__sub">마플샵이 새 탭에서 열립니다.</span>
        </span>
        <span className="pubBtn__arrow pubBtn__arrow--out" aria-hidden="true">↗</span>
      </a>
      <Link to="/contact" className="pubBtn pubBtn--line pubBtn--wide">
        굿즈 관련 문의 <span className="pubBtn__arrow" aria-hidden="true">→</span>
      </Link>
    </PublicPage>
  );
}
