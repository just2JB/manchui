import { Link } from "react-router-dom";
import "./ClubNotFound.css";

/** 동아리방 안의 없는 주소. 메뉴는 그대로 두고 본문에만 띄운다 */
export default function ClubNotFound() {
  return (
    <main className="clubNotFound">
      <p className="clubNotFound__code" aria-hidden="true">404</p>
      <h1 className="clubNotFound__title">페이지를 찾을 수 없어요</h1>
      <p className="clubNotFound__desc">주소가 잘못됐거나 삭제된 페이지예요.</p>
      <Link to="/club" className="clubNotFound__home" data-jelly="chip">
        동아리방 홈으로
      </Link>
    </main>
  );
}
