import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { IoAddOutline, IoClose, IoCopyOutline, IoExpandOutline, IoSearchOutline } from "react-icons/io5";
import apiClient, { serverUrl } from "../../api/apiClient";
import { useManchuiModal } from "../../hooks/ManchuiModal";
import { useAdminToast } from "./useAdminToast";
import {
  drawProblem,
  mergeParticipants,
  parseParticipantText,
  resultsByPrize,
  resultsText,
  weightOf,
  winnerTotal,
} from "./lotteryModel";
import "./adminList.css";
import "./AdminLottery.css";

const md = (key) => (key ? `${Number(key.slice(5, 7))}. ${Number(key.slice(8, 10))}.` : "날짜 없음");
const drawnLabel = (iso) => new Date(iso).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" });
const SAVE_LABEL = { saved: "저장됨", saving: "저장 중…", dirty: "저장 대기", error: "저장 실패 · 다시 시도" };

const summaryOf = (round) => ({
  _id: round._id,
  title: round.title,
  date: round.date,
  participantCount: round.participants.filter((p) => p.name.trim()).length,
  winnerTotal: winnerTotal(round.prizes),
  drawnAt: round.draw?.drawnAt ?? null,
});

/** 현장에서 띄우는 시계 */
const LiveClock = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <time className="lotStage__clock" dateTime={now.toISOString()}>
      {now.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}
    </time>
  );
};

/** 결과 크게 보기 (현장 화면용, Esc 로 닫기) */
function DrawStage({ round, groups, onClose }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="lotStage" role="dialog" aria-modal="true" aria-label="추첨 결과 크게 보기">
      <div className="lotStage__head">
        <div>
          <p>{md(round.date)}</p>
          <h2>{round.title}</h2>
        </div>
        <LiveClock />
        <button type="button" className="lotIcon" onClick={onClose} aria-label="닫기">
          <IoClose aria-hidden />
        </button>
      </div>
      {round.note ? <p className="lotStage__note">{round.note}</p> : null}
      <div className="lotStage__groups">
        {groups.map((group) => (
          <section key={group.prize}>
            <h3>
              {group.prize}
              <span>{group.winners.length}명</span>
            </h3>
            <p>{group.winners.map((w) => w.name).join("  ·  ")}</p>
          </section>
        ))}
      </div>
    </div>
  );
}

/**
 * 상품 추첨: 회차마다 상품 · 참여자 · 결과를 따로 보관.
 * 고친 내용은 잠깐 뒤 자동 저장, 참여자는 이름 목록을 붙여 넣어 한 번에 (같은 이름은 횟수로 합침).
 */
const AdminLottery = () => {
  const modal = useManchuiModal();
  const { toast, showToast } = useAdminToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get("round");
  const [rounds, setRounds] = useState(null);
  const [round, setRound] = useState(null);
  const [error, setError] = useState("");
  const [saveState, setSaveState] = useState("saved");
  const [drawing, setDrawing] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [quickName, setQuickName] = useState("");
  const [query, setQuery] = useState("");
  const [stageOpen, setStageOpen] = useState(false);

  const roundRef = useRef(null);
  roundRef.current = round;
  const dirtyRef = useRef(false);
  /** 진행 중인 저장 (Promise<성공했는지>)과 그 회차 id. 한 번에 하나만 보낸다 */
  const savingRef = useRef(null);
  const savingIdRef = useRef(null);
  const saveTimer = useRef(null);

  const select = useCallback(
    (id, replace = false) =>
      setSearchParams((current) => {
        const next = new URLSearchParams(current);
        if (id) next.set("round", id);
        else next.delete("round");
        return next;
      }, { replace }),
    [setSearchParams],
  );

  /**
   * 기다리는 저장을 바로 보낸다 (회차를 바꾸거나 추첨하기 전) → 지금까지 고친 내용이 모두 저장됐는지.
   * 보내는 중인 저장이 있으면 끝난 뒤 남은 변경(실패한 것 포함)을 이어서 보낸다.
   */
  const persist = useCallback(async () => {
    clearTimeout(saveTimer.current);
    // 기다리는 동안 다른 회차로 바뀔 수 있어서, 저장할 회차를 먼저 잡아 둔다
    let target = roundRef.current;
    let dirty = dirtyRef.current;
    const isOpen = () => roundRef.current?._id === target._id;
    while (savingRef.current) {
      const savingId = savingIdRef.current;
      const saved = await savingRef.current;
      if (target && isOpen()) {
        target = roundRef.current;
        dirty = dirtyRef.current;
      } else if (!saved && savingId === target?._id) dirty = true; // 이 회차의 저장이 실패했으면 다시 보낸다
    }
    if (!target || !dirty) return true;

    if (isOpen()) {
      dirtyRef.current = false;
      setSaveState("saving");
    }
    const send = async () => {
      try {
        const { _id, title, date, note, maxEntries, prizes, participants } = target;
        await apiClient.put(`/api/lottery/rounds/${_id}`, { title, date, note, maxEntries, prizes, participants });
        setRounds((list) => list?.map((item) => (item._id === _id ? { ...item, ...summaryOf(target) } : item)) ?? list);
        if (isOpen()) setSaveState(dirtyRef.current ? "dirty" : "saved");
        return true;
      } catch {
        if (isOpen()) {
          dirtyRef.current = true;
          setSaveState("error");
        }
        return false;
      } finally {
        savingRef.current = null;
        savingIdRef.current = null;
      }
    };
    savingIdRef.current = target._id;
    savingRef.current = send();
    return savingRef.current;
  }, []);

  const edit = (patch) => {
    setRound((prev) => ({ ...prev, ...(typeof patch === "function" ? patch(prev) : patch) }));
    dirtyRef.current = true;
    setSaveState("dirty");
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void persist(), 700);
  };

  useEffect(() => () => void persist(), [persist]);

  // 회차 목록
  useEffect(() => {
    if (!serverUrl) {
      setError("서버 URL이 설정되지 않았습니다.");
      return;
    }
    apiClient
      .get("/api/lottery/rounds")
      .then((res) => setRounds(res.data.rounds ?? []))
      .catch((err) => {
        setRounds([]);
        setError(err.response?.data?.message || "회차 목록을 불러오지 못했어요.");
      });
  }, []);

  // 고른 회차 (없으면 가장 최근 회차)
  useEffect(() => {
    if (!rounds) return;
    if (!selectedId) {
      if (rounds[0]) select(rounds[0]._id, true);
      else setRound(null);
      return;
    }
    if (roundRef.current?._id === selectedId) return;
    let alive = true;
    // 뒤로 가기로 회차가 바뀌어도 고치던 내용은 저장한다. 저장이 끝난 뒤에 받아야 되돌아온 회차가 옛 내용으로 보이지 않는다
    const saving = persist();
    setRound(null);
    saving
      .then((saved) => {
        if (!saved) void modal("앞 회차에서 고친 내용을 저장하지 못했어요. 그 회차를 열어 다시 확인해 주세요.");
        return apiClient.get(`/api/lottery/rounds/${selectedId}`);
      })
      .then((res) => {
        if (!alive) return;
        dirtyRef.current = false;
        setSaveState("saved");
        setRound(res.data);
        setQuery("");
        setPasteOpen(false);
      })
      .catch(() => alive && select(null, true));
    return () => {
      alive = false;
    };
  }, [rounds, selectedId, select, persist, modal]);

  const openRound = async (id) => {
    if (id === selectedId) return;
    if (!(await persist()) && !(await modal("저장하지 못한 변경이 있어요. 그래도 다른 회차로 갈까요?", "confirm"))) return;
    select(id);
  };

  const createRound = async () => {
    await persist();
    try {
      const res = await apiClient.post("/api/lottery/rounds", { copyFrom: round?._id });
      roundRef.current = res.data;
      dirtyRef.current = false;
      setSaveState("saved");
      setRound(res.data);
      setRounds((list) => [summaryOf(res.data), ...(list ?? [])]);
      select(res.data._id);
    } catch (err) {
      await modal(err.response?.data?.message || "회차를 만들지 못했어요.");
    }
  };

  const deleteRound = async () => {
    if (!round || !(await modal(`'${round.title}' 회차를 지울까요?\n상품 · 참여자 · 결과가 모두 지워져요.`, "confirm"))) return;
    clearTimeout(saveTimer.current);
    dirtyRef.current = false;
    try {
      await apiClient.delete(`/api/lottery/rounds/${round._id}`);
      const rest = (rounds ?? []).filter((item) => item._id !== round._id);
      roundRef.current = null;
      setRound(null);
      setRounds(rest);
      select(rest[0]?._id ?? null, true);
    } catch (err) {
      await modal(err.response?.data?.message || "회차를 지우지 못했어요.");
    }
  };

  const problem = round ? drawProblem(round.prizes, round.participants) : "";
  const groups = useMemo(() => (round?.draw ? resultsByPrize(round.draw.results, round.prizes) : []), [round]);

  const draw = async () => {
    if (!round || problem || drawing) return;
    if (round.draw && !(await modal("다시 뽑으면 지금 결과가 바뀌어요. 다시 뽑을까요?", "confirm"))) return;
    if (roundRef.current?._id !== round._id) return; // 묻는 사이 다른 회차로 바뀌었다
    setDrawing(true); // 저장부터 결과가 올 때까지 편집을 잠근다 (명단과 결과가 어긋나지 않게)
    try {
      if (!(await persist())) {
        await modal("저장하지 못해서 추첨할 수 없어요. 잠시 뒤 다시 눌러 주세요.");
        return;
      }
      const res = await apiClient.post(`/api/lottery/rounds/${round._id}/draw`);
      setRound((prev) => (prev?._id === round._id ? { ...prev, draw: res.data.draw } : prev));
      setRounds((list) => list?.map((item) => (item._id === round._id ? { ...item, drawnAt: res.data.draw?.drawnAt } : item)) ?? list);
    } catch (err) {
      await modal(err.response?.data?.message || "추첨하지 못했어요.");
    } finally {
      setDrawing(false);
    }
  };

  const clearDraw = async () => {
    if (!round?.draw || !(await modal("추첨 결과만 지울까요? 상품 · 참여자는 그대로 있어요.", "confirm"))) return;
    if (roundRef.current?._id !== round._id) return; // 묻는 사이 다른 회차로 바뀌었다
    try {
      await apiClient.delete(`/api/lottery/rounds/${round._id}/draw`);
      setRound((prev) => (prev?._id === round._id ? { ...prev, draw: null } : prev));
      setRounds((list) => list?.map((item) => (item._id === round._id ? { ...item, drawnAt: null } : item)) ?? list);
    } catch (err) {
      await modal(err.response?.data?.message || "결과를 지우지 못했어요.");
    }
  };

  const copyResults = async () => {
    try {
      await navigator.clipboard.writeText(resultsText(round.title, groups));
      showToast("결과를 복사했어요");
    } catch {
      await modal("복사하지 못했어요. 결과를 직접 선택해 복사해 주세요.");
    }
  };

  const pasted = useMemo(() => parseParticipantText(pasteText), [pasteText]);
  const addPasted = async (replace) => {
    if (!pasted.length) return;
    if (
      replace &&
      people.length &&
      (!(await modal(`지금 참여자 ${people.length}명을 지우고 ${pasted.length}명으로 바꿀까요?`, "confirm")) ||
        roundRef.current?._id !== round._id)
    )
      return;
    edit((prev) => ({ participants: replace ? pasted : mergeParticipants(prev.participants, pasted) }));
    setPasteText("");
    setPasteOpen(false);
    showToast(`${pasted.length}명을 ${replace ? "새 목록으로 넣었어요" : "더했어요"}`);
  };
  const addQuick = (event) => {
    event.preventDefault();
    const people = parseParticipantText(quickName);
    if (!people.length) return;
    edit((prev) => ({ participants: mergeParticipants(prev.participants, people) }));
    setQuickName("");
  };

  const setPrize = (index, patch) => edit((prev) => ({ prizes: prev.prizes.map((p, i) => (i === index ? { ...p, ...patch } : p)) }));
  const setPerson = (name, patch) =>
    edit((prev) => ({ participants: prev.participants.map((p) => (p.name === name ? { ...p, ...patch } : p)) }));

  const people = round?.participants ?? [];
  const totalEntries = people.reduce((sum, p) => sum + (Number(p.entries) || 0), 0);
  const q = query.trim();
  const shownPeople = q ? people.filter((p) => p.name.includes(q)) : people;

  return (
    <div className="lot">
      <div className="lot__head">
        <h1 className="admin-page-heading">상품 추첨</h1>
        <button type="button" className="aBar__save" onClick={() => void createRound()}>
          <IoAddOutline aria-hidden /> 새 회차
        </button>
      </div>
      {error ? <p className="aList__error">{error}</p> : null}

      <div className="lot__layout">
        {/* 회차 목록 */}
        <nav className="lot__rounds" aria-label="추첨 회차">
          {rounds === null ? <p className="lot__muted">불러오는 중…</p> : null}
          {rounds?.length === 0 ? <p className="lot__muted">아직 회차가 없어요. ‘새 회차’로 시작하세요.</p> : null}
          {rounds?.map((item) => (
            <button
              type="button"
              key={item._id}
              className="lot__round"
              aria-current={item._id === selectedId ? "true" : undefined}
              onClick={() => void openRound(item._id)}
            >
              <strong>{item.title || "이름 없는 회차"}</strong>
              <span className="lot__roundMeta">
                <span className="aDot" data-tone={item.drawnAt ? "done" : "wait"} aria-hidden />
                {md(item.date)} · {item.drawnAt ? "추첨 끝" : `추첨 전 · 참여 ${item.participantCount}명`}
              </span>
            </button>
          ))}
        </nav>

        {/* 고른 회차 */}
        {round ? (
          <section className="lot__main" aria-label={round.title}>
            <div className="lot__top" inert={drawing}>
              <input
                className="lot__title"
                value={round.title}
                maxLength={60}
                onChange={(event) => edit({ title: event.target.value })}
                aria-label="회차 이름"
              />
              <span className="lot__save" data-state={saveState} role="status">
                {saveState === "error" ? (
                  <button type="button" onClick={() => void persist()}>
                    {SAVE_LABEL.error}
                  </button>
                ) : (
                  SAVE_LABEL[saveState]
                )}
              </span>
            </div>
            <div className="lot__meta" inert={drawing}>
              <label className="lot__field">
                <span>날짜</span>
                <input
                  type="date"
                  className="aList__search lot__date"
                  value={round.date || ""}
                  onChange={(event) => edit({ date: event.target.value })}
                />
              </label>
              <div className="lot__field">
                <span>참여 인정</span>
                <div className="aStepper">
                  <button type="button" onClick={() => edit((prev) => ({ maxEntries: Math.max(1, prev.maxEntries - 1) }))} disabled={round.maxEntries <= 1} aria-label="인정 횟수 줄이기">
                    −
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={round.maxEntries}
                    onChange={(event) => edit({ maxEntries: Math.min(99, Math.max(1, Number(event.target.value) || 1)) })}
                    aria-label="참여 인정 최대 횟수"
                  />
                  <button type="button" onClick={() => edit((prev) => ({ maxEntries: Math.min(99, prev.maxEntries + 1) }))} aria-label="인정 횟수 늘리기">
                    +
                  </button>
                  <span className="aStepper__unit">번까지</span>
                </div>
              </div>
              <label className="lot__field lot__field--grow">
                <span>안내 문구</span>
                <input
                  className="aList__search"
                  value={round.note}
                  maxLength={500}
                  onChange={(event) => edit({ note: event.target.value })}
                  placeholder="크게 보기에 보여요 (예: 당첨 상품은 1인 1개)"
                />
              </label>
            </div>

            <div className="lot__grid" inert={drawing}>
              {/* 상품 */}
              <div className="lot__panel">
                <div className="lot__panelHead">
                  <h2>상품</h2>
                  <span>당첨 {winnerTotal(round.prizes)}명</span>
                </div>
                <ul className="lot__rows">
                  {round.prizes.map((prize, index) => (
                    <li key={index} className="lot__row">
                      <input
                        className="lot__input"
                        value={prize.label}
                        maxLength={60}
                        onChange={(event) => setPrize(index, { label: event.target.value })}
                        placeholder="상품 이름"
                        aria-label={`${index + 1}번째 상품`}
                      />
                      <div className="aStepper">
                        <button type="button" onClick={() => setPrize(index, { winnerCount: Math.max(0, prize.winnerCount - 1) })} disabled={prize.winnerCount <= 0} aria-label="당첨 인원 줄이기">
                          −
                        </button>
                        <input
                          type="number"
                          min={0}
                          value={prize.winnerCount}
                          onChange={(event) => setPrize(index, { winnerCount: Math.max(0, Number(event.target.value) || 0) })}
                          aria-label="당첨 인원"
                        />
                        <button type="button" onClick={() => setPrize(index, { winnerCount: prize.winnerCount + 1 })} aria-label="당첨 인원 늘리기">
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        className="lotIcon"
                        onClick={() => edit((prev) => ({ prizes: prev.prizes.filter((_, i) => i !== index) }))}
                        aria-label={`${prize.label || "상품"} 지우기`}
                      >
                        <IoClose aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
                <button type="button" className="aList__ghost lot__add" onClick={() => edit((prev) => ({ prizes: [...prev.prizes, { label: "", winnerCount: 1 }] }))}>
                  + 상품
                </button>
              </div>

              {/* 참여자 */}
              <div className="lot__panel">
                <div className="lot__panelHead">
                  <h2>참여자</h2>
                  <span>
                    {people.length}명 · 응모 {totalEntries}회
                  </span>
                  <button type="button" className="aList__ghost" aria-expanded={pasteOpen} onClick={() => setPasteOpen((open) => !open)}>
                    붙여넣기
                  </button>
                </div>
                {pasteOpen ? (
                  <div className="lot__paste">
                    <textarea
                      className="lot__input"
                      rows={6}
                      value={pasteText}
                      onChange={(event) => setPasteText(event.target.value)}
                      placeholder={"한 줄에 한 명 (같은 이름이 여러 번이면 횟수로 합쳐요)\n김민서 3\n공지민, 유하정"}
                      aria-label="참여자 붙여넣기"
                      autoFocus
                    />
                    <div className="lot__pasteFoot">
                      <span>
                        {pasted.length ? `${pasted.length}명 · 응모 ${pasted.reduce((s, p) => s + p.entries, 0)}회` : "이름을 붙여 넣으세요"}
                      </span>
                      <button type="button" className="aList__ghost" onClick={() => void addPasted(true)} disabled={!pasted.length}>
                        이걸로 바꾸기
                      </button>
                      <button type="button" className="aList__btn aList__btn--primary" onClick={() => void addPasted(false)} disabled={!pasted.length}>
                        더하기
                      </button>
                    </div>
                  </div>
                ) : null}
                <div className="lot__tools">
                  <form className="lot__quick" onSubmit={addQuick}>
                    <input
                      className="aList__search"
                      value={quickName}
                      onChange={(event) => setQuickName(event.target.value)}
                      placeholder="이름 입력 후 Enter (이미 있으면 +1회)"
                      aria-label="참여자 한 명 추가"
                    />
                  </form>
                  {people.length > 8 ? (
                    <label className="lot__search">
                      <IoSearchOutline aria-hidden />
                      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="찾기" aria-label="참여자 찾기" />
                    </label>
                  ) : null}
                </div>
                <ul className="lot__rows lot__rows--people">
                  {shownPeople.map((person) => {
                    const weight = weightOf(person.entries, round.maxEntries);
                    return (
                      <li key={person.name} className="lot__row">
                        <span className="lot__name">{person.name}</span>
                        <div className="aStepper">
                          <button type="button" onClick={() => setPerson(person.name, { entries: Math.max(1, person.entries - 1) })} disabled={person.entries <= 1} aria-label={`${person.name} 횟수 줄이기`}>
                            −
                          </button>
                          <input
                            type="number"
                            min={1}
                            value={person.entries}
                            onChange={(event) => setPerson(person.name, { entries: Math.max(1, Number(event.target.value) || 1) })}
                            aria-label={`${person.name} 참여 횟수`}
                          />
                          <button type="button" onClick={() => setPerson(person.name, { entries: person.entries + 1 })} aria-label={`${person.name} 횟수 늘리기`}>
                            +
                          </button>
                        </div>
                        <span className="lot__weight" title="추첨 가중치" data-capped={person.entries > round.maxEntries || undefined}>
                          ×{weight}
                        </span>
                        <button
                          type="button"
                          className="lotIcon"
                          onClick={() => edit((prev) => ({ participants: prev.participants.filter((p) => p.name !== person.name) }))}
                          aria-label={`${person.name} 빼기`}
                        >
                          <IoClose aria-hidden />
                        </button>
                      </li>
                    );
                  })}
                  {q && !shownPeople.length ? <li className="lot__muted">‘{q}’ 참여자가 없어요.</li> : null}
                </ul>
              </div>
            </div>

            {/* 추첨 · 결과 */}
            <div className="lot__result">
              <div className="lot__resultHead">
                <div>
                  <h2>{round.draw ? "추첨 결과" : "추첨"}</h2>
                  <span>
                    {round.draw
                      ? `${drawnLabel(round.draw.drawnAt)} · ${round.draw.results.length}명`
                      : problem || `참여 ${round.maxEntries}번까지 인정 · 1인 1상품`}
                  </span>
                </div>
                <div className="lot__resultActions">
                  {round.draw ? (
                    <>
                      <button type="button" className="aList__ghost" onClick={() => void copyResults()}>
                        <IoCopyOutline aria-hidden /> 복사
                      </button>
                      <button type="button" className="aList__ghost" onClick={() => setStageOpen(true)}>
                        <IoExpandOutline aria-hidden /> 크게 보기
                      </button>
                    </>
                  ) : null}
                  <button type="button" className="aBar__save" onClick={() => void draw()} disabled={Boolean(problem) || drawing}>
                    {drawing ? "뽑는 중…" : round.draw ? "다시 뽑기" : "추첨하기"}
                  </button>
                </div>
              </div>
              {groups.length ? (
                <div className="lot__groups">
                  {groups.map((group) => (
                    <section key={group.prize} className="lot__group">
                      <h3>
                        {group.prize}
                        <span>{group.winners.length}명</span>
                      </h3>
                      <ul>
                        {group.winners.map((winner) => (
                          <li key={winner.name}>
                            {winner.name}
                            <small>{winner.entries}회</small>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="lot__danger" inert={drawing}>
              {round.draw ? (
                <button type="button" className="aList__btn aList__btn--danger" onClick={() => void clearDraw()}>
                  결과만 지우기
                </button>
              ) : null}
              <button type="button" className="aList__btn aList__btn--danger" onClick={() => void deleteRound()}>
                회차 지우기
              </button>
            </div>
          </section>
        ) : rounds?.length ? (
          <p className="lot__muted">불러오는 중…</p>
        ) : null}
      </div>

      {stageOpen && round?.draw ? <DrawStage round={round} groups={groups} onClose={() => setStageOpen(false)} /> : null}
      {toast}
    </div>
  );
};

export default AdminLottery;
