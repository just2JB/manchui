import React, { useCallback, useEffect, useRef, useState } from "react";

/**
 * 저장 같은 일이 끝났을 때 잠깐 뜨는 알림 (확인을 누르게 하는 모달 대신).
 * const { toast, showToast } = useAdminToast(); … showToast("저장했어요"); … {toast}
 */
export function useAdminToast(duration = 1800) {
  const [message, setMessage] = useState("");
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const showToast = useCallback(
    (text) => {
      clearTimeout(timer.current);
      setMessage(text);
      timer.current = setTimeout(() => setMessage(""), duration);
    },
    [duration],
  );
  const toast = message ? (
    <p className="adminToast" role="status">
      {message}
    </p>
  ) : null;
  return { toast, showToast };
}
