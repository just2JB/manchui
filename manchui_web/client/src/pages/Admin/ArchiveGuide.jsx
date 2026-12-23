import { useState } from "react";
import { ddayLabel } from "./archiveFlow.js";
import { checklistText, guideOf, hasGuide, todoDate, todoDays } from "./archiveGuide.js";
import "./ArchiveGuide.css";

const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];
const dayText = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return `${m}. ${d}. (${WEEKDAY[new Date(y, m - 1, d).getDay()]})`;
};

/**
 * 기록의 '내년 참고': 한눈에 보기 → 준비 체크리스트 → 비용 → 아쉬웠던 점.
 * 새 행사 날짜를 넣으면 체크리스트의 D-day 가 실제 날짜로 바뀐다 (저장하지 않는 계산용).
 */
export default function ArchiveGuide({ event, start, onEdit, onCopied }) {
  const { facts, todos, budget, lessons } = guideOf(event);
  const [nextDate, setNextDate] = useState("");
  const base = nextDate || start;

  if (!hasGuide(event)) {
    return (
      <div className="archiveGuide__empty">
        <p>아직 정리한 내용이 없어요. 행사가 끝나면 준비 순서, 비용, 아쉬웠던 점을 적어 두세요.</p>
        <button type="button" className="aList__btn" onClick={onEdit}>정리하기</button>
      </div>
    );
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(checklistText(event.title, todos, nextDate));
      onCopied("체크리스트를 복사했어요.");
    } catch {
      onCopied("복사하지 못했어요.");
    }
  };

  return (
    <div className="archiveGuide">
      {facts.length ? (
        <section aria-labelledby="archiveGuideFacts">
          <h3 id="archiveGuideFacts">한눈에 보기</h3>
          <dl className="archiveGuide__facts">
            {facts.map((fact, i) => (
              <div key={i}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {todos.length ? (
        <section aria-labelledby="archiveGuideTodos">
          <div className="archiveGuide__head">
            <h3 id="archiveGuideTodos">준비 체크리스트</h3>
            <div className="archiveGuide__tools">
              <label>
                새 행사 날짜
                <input type="date" value={nextDate} onChange={(e) => setNextDate(e.target.value)} />
              </label>
              <button type="button" className="aList__btn" onClick={() => void copy()}>복사</button>
            </div>
          </div>
          <ol className="archiveGuide__todos">
            {todoDays(todos).map(({ offset, items }) => (
              <li key={offset} data-day={offset === 0 ? "event" : undefined}>
                <span className="archiveGuide__when">
                  <strong>{ddayLabel(offset)}</strong>
                  {base ? <small>{dayText(todoDate(offset, base))}</small> : null}
                </span>
                <ul>
                  {items.map((todo, i) => (
                    <li key={i}>
                      {todo.text}
                      {todo.who ? <span className="archiveGuide__who">{todo.who}</span> : null}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {lessons.length ? (
        <section aria-labelledby="archiveGuideLessons">
          <h3 id="archiveGuideLessons">겪은 일과 다음에 할 일</h3>
          <table className="archiveGuide__table archiveGuide__table--lessons">
            <thead><tr><th scope="col">이번에 겪은 일</th><th scope="col">다음에는</th></tr></thead>
            <tbody>
              {lessons.map((row, i) => (
                <tr key={i}>
                  <td data-label="겪은 일">{row.issue || "-"}</td>
                  <td data-label="다음에는">{row.next || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {budget.length ? (
        <section aria-labelledby="archiveGuideBudget">
          <h3 id="archiveGuideBudget">비용</h3>
          <table className="archiveGuide__table">
            <thead><tr><th scope="col">항목</th><th scope="col">금액</th><th scope="col">메모</th></tr></thead>
            <tbody>
              {budget.map((row, i) => (
                <tr key={i}>
                  <td data-label="항목">{row.item}</td>
                  <td data-label="금액"><strong>{row.amount}</strong></td>
                  <td data-label="메모">{row.note || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      <div className="archiveGuide__foot">
        <button type="button" className="aList__btn" onClick={onEdit}>내용 고치기</button>
      </div>
    </div>
  );
}
