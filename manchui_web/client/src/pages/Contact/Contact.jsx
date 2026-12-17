import { IoLogoInstagram } from "react-icons/io5";
import { Link } from "react-router-dom";
import PublicPage from "../../components/PublicPage/PublicPage";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "../../constants/clubLinks";
import "./Contact.css";

export default function Contact() {
  return (
    <PublicPage label="CONTACT" title="문의하기">
      <h2 className="public-page__lead">인스타그램 DM</h2>
      <p className="contact-handle">{INSTAGRAM_HANDLE}</p>
      <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="pubBtn pubBtn--wide">
        <IoLogoInstagram size={22} aria-hidden="true" />
        <span className="pubBtn__stack">
          인스타그램으로 문의하기
          <span className="pubBtn__sub">인스타그램이 새 탭에서 열립니다.</span>
        </span>
        <span className="pubBtn__arrow pubBtn__arrow--out" aria-hidden="true">↗</span>
      </a>
      <div className="contact-help">
        <p>자주 묻는 질문</p>
        <details><summary>춤을 처음 춰도 괜찮나요?</summary><p>네! 처음 시작하는 분도 챌린지와 클래스에서 함께 배우며 참여할 수 있어요.</p></details>
        <details><summary>가입 오디션이 있나요?</summary><p>가입 오디션은 없습니다. 춤에 대한 관심이 있다면 누구나 함께할 수 있어요.</p></details>
        <Link to="/join" className="pubLink">
          가입 안내 보기 <span className="pubLink__arrow" aria-hidden="true">→</span>
        </Link>
      </div>
    </PublicPage>
  );
}
