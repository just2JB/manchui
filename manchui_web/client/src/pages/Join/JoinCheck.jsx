import React, { useState } from "react";
import { Link } from "react-router-dom";
import apiClient, { serverUrl } from "../../api/apiClient";
import PublicPage from "../../components/PublicPage/PublicPage";
import "./Joincheck.css";

/** 가입 진행 단계 (서버 값 → 보이는 이름) */
const STEPS = [
  { value: "신청", label: "신청" },
  { value: "입금확인", label: "입금 확인" },
  { value: "톡방초대완료", label: "톡방 초대" },
];

const formatDate = (date) => {
  if (!date) return "-";
  const d = new Date(date);
  return d.toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const stepIndexOf = (status) => {
  const index = STEPS.findIndex((step) => step.value === String(status || "신청").replace(/\s/g, ""));
  return index < 0 ? 0 : index;
};

const JoinCheck = () => {
  const [studentId, setStudentId] = useState("");
  const [list, setList] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = studentId.replace(/\D/g, "");
    if (trimmed.length !== 10) {
      setError("학번을 10자리 숫자로 입력해주세요.");
      setList(null);
      return;
    }
    if (!serverUrl) {
      setError("연결 설정을 확인해주세요.");
      return;
    }
    setError(null);
    setLoading(true);
    setList(null);
    apiClient
      .get(`/api/join/check/${trimmed}`)
      .then((res) => setList(res.data.list || []))
      .catch((err) => {
        setList(null);
        setError(err.response?.data?.message || "확인하지 못했어요. 학번을 확인해주세요.");
      })
      .finally(() => setLoading(false));
  };

  return (
    <PublicPage label="CHECK" title="가입 확인">
      <form className="joinCheckForm" onSubmit={handleSubmit} noValidate>
        <label htmlFor="joincheck-studentid" className="joinCheckLabel">
          학번
        </label>
        <div className="joinCheckField">
          <input
            id="joincheck-studentid"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="search"
            placeholder="10자리 숫자"
            value={studentId}
            onChange={(e) => {
              setStudentId(e.target.value.replace(/\D/g, "").slice(0, 10));
              if (error) setError(null);
            }}
            maxLength={10}
            className="joinCheckInput"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "joincheck-error" : undefined}
          />
          <button type="submit" className="joinCheckSubmit" disabled={loading}>
            {loading ? "확인 중…" : "확인"}
          </button>
        </div>
        {error ? (
          <p className="joinCheckError" id="joincheck-error" role="alert">
            {error}
          </p>
        ) : null}
      </form>

      <div aria-live="polite">
        {list && list.length > 0 ? (
          <ul className="joinCheckList">
            {list.map((item, index) => {
              const current = stepIndexOf(item.status);
              return (
                <li key={`${item.applyAt}-${index}`} className="joinCheckCard">
                  <div className="joinCheckCardHead">
                    <strong>{item.generation ?? "-"}기</strong>
                    <span>{item.name || "-"}</span>
                    <span className="joinCheckCardMajor">{item.major || "-"}</span>
                  </div>
                  <ol className="joinCheckSteps" aria-label={`진행 상태: ${STEPS[current].label}`}>
                    {STEPS.map((step, i) => (
                      <li
                        key={step.value}
                        className={i < current ? "is-done" : i === current ? "is-current" : ""}
                        aria-current={i === current ? "step" : undefined}
                      >
                        <span className="joinCheckStepDot" aria-hidden="true" />
                        {step.label}
                      </li>
                    ))}
                  </ol>
                  <p className="joinCheckCardDate">신청 {formatDate(item.applyAt)}</p>
                </li>
              );
            })}
          </ul>
        ) : null}
        {list && list.length === 0 ? <p className="joinCheckNoResult">이 학번으로 신청한 내역이 없어요.</p> : null}
      </div>

      <div className="joinCheckFooter">
        <Link to="/join" className="joinCheckBack">
          ← 가입 안내
        </Link>
        <Link to="/club/login?from=%2Fadmin" className="joinCheckAdminLink">
          관리자
        </Link>
      </div>
    </PublicPage>
  );
};

export default JoinCheck;
