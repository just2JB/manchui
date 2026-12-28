import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import PublicPage from "../../components/PublicPage/PublicPage";
import { seoFor } from "../../seo/seoPages";

/** 없는 주소. 숫자 404 는 점 무대가 그린다 (things.js 의 notFound) */
export default function NotFound() {
  const { pathname } = useLocation();
  // RouteSeo 가 넣은 윗 주소의 제목을 바꾼다. 떠나면 다음 페이지의 RouteSeo 가 다시 넣는다
  useEffect(() => {
    document.title = "없는 페이지 | 만취";
    return () => { document.title = seoFor("/").title; };
  }, [pathname]);

  return (
    <PublicPage label="404" title="없는 페이지">
      {/* 서버는 없는 주소에도 200 을 주므로 검색에 잡히지 않게 알린다 */}
      <meta name="robots" content="noindex" />
      <p className="public-page__lead">주소가 잘못됐거나 삭제된 페이지입니다.</p>
      <Link to="/" className="pubBtn">
        홈으로 <span className="pubBtn__arrow" aria-hidden="true">→</span>
      </Link>
    </PublicPage>
  );
}
