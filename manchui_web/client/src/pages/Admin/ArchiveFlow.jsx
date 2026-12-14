import { useMemo } from "react";
import { IoAddOutline, IoMegaphoneOutline } from "react-icons/io5";
import { PHASES, aroundThisTime, ddayLabel, flowTable } from "./archiveFlow.js";
import { branchOf } from "./archiveBranches.js";
import "./ArchiveFlow.css";

const md = (date) => {
  const [, m, d] = date.split("-");
  return `${Number(m)}. ${Number(d)}.`;
};
const ymd = (date) => date.replaceAll("-", ". ");
const yymd = (date) => `${date.slice(2, 4)}. ${md(date)}`;
const MAX_AROUND_EVENTS = 6;
const MAX_AROUND_NOTICES = 4;

/**
 * 같은 행사의 기수별 기록을 '단계 × 기수' 표로: 줄 = 같은 일, 칸 = 그 기수가 한 때 (행사 첫날 = D-day).
 * 칸을 누르면 그 항목이, 기수 머리를 누르면 그 기록이 열린다.
 */
export default function ArchiveFlow({ events, onOpen }) {
  const table = useMemo(() => flowTable(events), [events]);
  if (!table.columns.length) return null;
  return (
    <section className="archiveSteps" aria-labelledby="archiveStepsTitle">
      <h3 id="archiveStepsTitle">
        행사 흐름<span>같은 일은 한 줄 · 행사 첫날 = D-day</span>
      </h3>
      {table.rows.length ? (
        <div className="archiveSteps__scroll">
          <table className="archiveSteps__table">
            <thead>
              <tr>
                <th scope="col">단계</th>
                {table.columns.map((column) => (
                  <th scope="col" key={column.key}>
                    <button type="button" onClick={() => onOpen(column.event)} title={column.event.title}>
                      {column.label}
                      <small>{yymd(column.start)}</small>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            {table.sections.map((section) => (
              <tbody key={section.key}>
                <tr className="archiveSteps__phase" data-phase={section.key}>
                  <th scope="colgroup" colSpan={table.columns.length + 1}>
                    {section.label}
                    {section.range ? <span>{section.range}</span> : null}
                  </th>
                </tr>
                {section.rows.map((row) => (
                  <tr key={row.key}>
                    <th scope="row">
                      <span className="archiveSteps__name">{row.name}</span>
                      {row.count > 1 && row.offset < 0 ? <small>보통 {ddayLabel(row.offset)}</small> : null}
                    </th>
                    {table.columns.map((column) => {
                      const items = row.cells[column.key];
                      return (
                        <td key={column.key}>
                          {items ? (
                            items.map((item) => (
                              <button
                                type="button"
                                key={item.notice._id}
                                className="archiveSteps__cell"
                                title={`${column.label} · ${item.notice.title}`}
                                onClick={() => onOpen(column.event, item.notice._id)}
                              >
                                <strong>{item.rel}</strong>
                                <small>{md(item.day)}</small>
                              </button>
                            ))
                          ) : (
                            <span className="archiveSteps__none" aria-label="없음">
                              –
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      ) : (
        <p className="archiveSteps__note">아직 날짜가 있는 항목이 없어요.</p>
      )}
      {table.skipped ? <p className="archiveSteps__note">날짜가 없어 표에 못 넣은 항목 {table.skipped}개는 각 기록에서 볼 수 있어요.</p> : null}
    </section>
  );
}

const FlowItem = ({ item, active, onSelect, isNotice }) => {
  const branch = branchOf(item.notice);
  return (
    <li>
      <button
        type="button"
        className="archiveRec__item"
        aria-current={active ? "true" : undefined}
        onClick={() => onSelect(String(item.notice._id))}
      >
        <span className="archiveRec__when">
          <strong>{item.rel || (item.day ? md(item.day) : "–")}</strong>
          {item.rel && item.day ? <small>{md(item.day)}</small> : null}
        </span>
        <span className="archiveRec__text">
          <span className="archiveRec__title">
            {isNotice(item.notice) ? <IoMegaphoneOutline aria-label="공지" /> : null}
            {item.notice.title}
          </span>
          {branch ? <small>{branch}</small> : null}
        </span>
      </button>
    </li>
  );
};

/**
 * 한 기록의 흐름 (세로): 구간 이름 · 행사 날 · 날짜순 항목. 누르면 옆(폰은 아래)에 그 항목 내용.
 * missing: 다른 기수엔 있었는데 이 기록엔 없는 단계 (누르면 그 기수 항목).
 */
export function ArchiveRecordFlow({ flow, activeKey, onSelect, onAdd, isNotice, missing = [], missingOpen = false, onOpenOther }) {
  const total = flow.items.length + flow.undated.length;
  const rows = [];
  let lastPhase = null;
  let dayShown = !flow.start;
  const dayRow = () => (
    <li key="day" className="archiveRec__day">
      <span aria-hidden />
      {flow.len > 0 ? `행사 ${md(flow.start)} – ${md(flow.end)} · ${flow.len + 1}일` : `행사 당일 · ${md(flow.start)}`}
    </li>
  );
  for (const item of flow.items) {
    if (!dayShown && item.offset >= 0) {
      rows.push(dayRow());
      dayShown = true;
      lastPhase = "during";
    }
    if (item.phase && item.phase !== lastPhase && item.phase !== "during") {
      rows.push(
        <li key={`phase:${item.phase}`} className="archiveRec__phase">
          {PHASES.find((phase) => phase.key === item.phase)?.label}
        </li>,
      );
    }
    if (item.phase) lastPhase = item.phase;
    rows.push(
      <FlowItem key={item.notice._id} item={item} active={activeKey === String(item.notice._id)} onSelect={onSelect} isNotice={isNotice} />,
    );
  }
  if (!dayShown && total) rows.push(dayRow());

  return (
    <nav className="archiveRec" aria-label="이 기록의 흐름">
      <div className="archiveRec__head">
        <h3>
          흐름<span>{total}개</span>
        </h3>
        <button type="button" className="archiveRec__add" onClick={onAdd}>
          <IoAddOutline aria-hidden />
          항목
        </button>
      </div>
      {total ? (
        <ol className="archiveRec__list">
          {rows}
          {flow.undated.length ? (
            <>
              <li className="archiveRec__phase">날짜 없음</li>
              {flow.undated.map((item) => (
                <FlowItem
                  key={item.notice._id}
                  item={item}
                  active={activeKey === String(item.notice._id)}
                  onSelect={onSelect}
                  isNotice={isNotice}
                />
              ))}
            </>
          ) : null}
        </ol>
      ) : (
        <p className="archiveRec__empty">아직 항목이 없어요.</p>
      )}
      {missing.length ? (
        <details className="archiveRec__missing" open={missingOpen}>
          <summary>
            다른 기수엔 있던 단계<span>{missing.length}</span>
          </summary>
          <ul>
            {missing.map(({ row, column, item }) => (
              <li key={row.key}>
                <button type="button" onClick={() => onOpenOther(column.event, item.notice._id)} title={`${column.label} · ${item.notice.title}`}>
                  <span className="archiveRec__when">
                    <strong>{item.rel}</strong>
                    <small>{column.label}</small>
                  </span>
                  <span className="archiveRec__title">{row.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </nav>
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
