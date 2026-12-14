import { useMemo } from "react";
import { aroundThisTime, ddayLabel, groupFlow } from "./archiveFlow.js";
import "./ArchiveFlow.css";

const md = (date) => {
  const [, m, d] = date.split("-");
  return `${Number(m)}. ${Number(d)}.`;
};
const ymd = (date) => date.replaceAll("-", ". ");
const MAX_AROUND_EVENTS = 6;
const MAX_AROUND_NOTICES = 4;

/** 같은 행사의 기수별 기록을 행사 첫날(D-day)에 맞춰 겹쳐 본다. 점 · 목록을 누르면 그 항목이 열린다. */
export default function ArchiveFlow({ events, onOpen }) {
  const flow = useMemo(() => groupFlow(events), [events]);
  if (!flow.rows.length) return null;
  const span = flow.max - flow.min;
  // 하루 칸의 가운데 (D-day 점이 행사 막대 안에 오게)
  const pos = (offset) => `${((offset + 0.5 - flow.min) / span) * 100}%`;
  const hasNotices = flow.rows.some((row) => row.notices.length);

  return (
    <section className="archiveFlow" aria-labelledby="archiveFlowTitle">
      <h3 id="archiveFlowTitle">
        행사 흐름<span>행사 첫날 = D-day</span>
      </h3>

      {hasNotices ? (
        <div className="archiveFlow__chart">
          <div className="archiveFlow__line archiveFlow__line--axis" aria-hidden>
            <span />
            <div className="archiveFlow__track">
              {flow.ticks.map((t) => (
                <span key={t} className="archiveFlow__tick" style={{ left: pos(t) }} data-zero={t === 0 || undefined}>
                  {ddayLabel(t)}
                </span>
              ))}
            </div>
          </div>
          {flow.rows.map((row) => {
            const lanes = new Map();
            return (
              <div className="archiveFlow__line" key={row.event._id}>
                <button type="button" className="archiveFlow__rowLabel" onClick={() => onOpen(row.event)} title={row.event.title}>
                  {row.label}
                  <small>{md(row.start)}</small>
                </button>
                <div className="archiveFlow__track">
                  {flow.ticks.map((t) => (
                    <i key={t} className="archiveFlow__grid" style={{ left: pos(t) }} data-zero={t === 0 || undefined} aria-hidden />
                  ))}
                  <span
                    className="archiveFlow__event"
                    style={{ left: `${((0 - flow.min) / span) * 100}%`, width: `${((row.len + 1) / span) * 100}%` }}
                    aria-hidden
                  />
                  {row.notices.map((n) => {
                    const lane = lanes.get(n.offset) ?? 0;
                    lanes.set(n.offset, lane + 1);
                    const label = `${row.label} ${ddayLabel(n.offset)} · ${n.notice.title}`;
                    return (
                      <button
                        type="button"
                        key={n.notice._id}
                        className="archiveFlow__dot"
                        data-kind={n.notice.kind === "일정" ? "plan" : undefined}
                        style={{ left: pos(n.offset), "--lane": lane }}
                        title={label}
                        aria-label={label}
                        onClick={() => onOpen(row.event, n.notice._id)}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {flow.phases.length ? (
        <ol className="archiveFlow__phases">
          {flow.phases.map((phase) => (
            <li key={phase.key} className="archiveFlow__phase">
              <h4>
                {phase.label}
                {phase.range ? <span>{phase.range}</span> : null}
              </h4>
              <ul>
                {phase.items.map((item) => (
                  <li key={item.notice._id}>
                    <button type="button" className="archiveFlow__item" onClick={() => onOpen(item.row.event, item.notice._id)}>
                      <span className="archiveFlow__itemGen">{item.row.label}</span>
                      <span className="archiveFlow__itemDay">{ddayLabel(item.offset)}</span>
                      <strong>{item.notice.title}</strong>
                      {item.branch ? <span className="archiveFlow__itemBranch">{item.branch}</span> : null}
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      ) : (
        <p className="archiveFlow__note">아직 날짜가 있는 항목이 없어요.</p>
      )}
      {flow.skipped ? <p className="archiveFlow__note">날짜가 없는 {flow.skipped}개는 흐름에서 빠졌어요.</p> : null}
    </section>
  );
}

/** 작년(없으면 그 전 해) 이맘때 올린 공지 · 열린 행사 */
export function ArchiveAround({ events, today, onOpen, className = "", emptyText = "", headerExtra = null }) {
  const around = useMemo(() => aroundThisTime(events, today), [events, today]);
  if (!around.items.length && !emptyText) return null;
  const title = around.yearsAgo > 1 ? `${around.yearsAgo}년 전 이맘때` : "작년 이맘때";
  const shown = around.items.slice(0, MAX_AROUND_EVENTS);
  return (
    <section className={`archiveAround ${className}`.trim()} aria-label={title}>
      <div className="archiveAround__head">
        <h3>
          {title}
          {around.from ? (
            <span>
              {ymd(around.from)} – {md(around.to)}
            </span>
          ) : null}
        </h3>
        {headerExtra}
      </div>
      {!around.items.length ? <p className="archiveAround__empty">{emptyText}</p> : null}
      <ul className="archiveAround__events">
        {shown.map(({ event, start, notices }) => (
          <li key={event._id}>
            <button type="button" className="archiveAround__event" onClick={() => onOpen(event)}>
              <strong>{event.title}</strong>
              <span>{start ? `행사 ${md(start)}` : "날짜 미지정"}</span>
            </button>
            {notices.length ? (
              <ul className="archiveAround__notices">
                {notices.slice(0, MAX_AROUND_NOTICES).map(({ notice, offset }) => (
                  <li key={notice._id}>
                    <button type="button" className="archiveAround__notice" onClick={() => onOpen(event, notice._id)}>
                      <span className="archiveAround__date">{md(notice.date)}</span>
                      <span className="archiveAround__title">{notice.title}</span>
                      {offset != null ? <span className="archiveAround__dday">{ddayLabel(offset)}</span> : null}
                    </button>
                  </li>
                ))}
                {notices.length > MAX_AROUND_NOTICES ? (
                  <li className="archiveAround__more">외 {notices.length - MAX_AROUND_NOTICES}개</li>
                ) : null}
              </ul>
            ) : null}
          </li>
        ))}
      </ul>
      {around.items.length > shown.length ? (
        <p className="archiveAround__more">외 행사 {around.items.length - shown.length}개</p>
      ) : null}
    </section>
  );
}
