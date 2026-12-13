import "./PublicPage.css";

/** 가입·문의·굿즈 공용 틀: 영어 라벨 · 제목 · 내용만 */
export default function PublicPage({ label, title, description, children }) {
  return (
    <main className="public-page">
      <div className="public-page__inner">
        <header className="public-page__heading">
          <p className="public-page__label">{label}</p>
          <h1>{title}</h1>
          {description ? <p className="public-page__description">{description}</p> : null}
        </header>
        <section className="public-page__content" aria-label={title}>
          {children}
        </section>
      </div>
    </main>
  );
}
