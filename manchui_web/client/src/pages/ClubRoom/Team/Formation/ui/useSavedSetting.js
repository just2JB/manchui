import { useCallback, useState } from "react";
import { readSetting, writeSetting } from "../model/editorSettings";

/** 이 브라우저에 기억하는 설정 하나 (model/editorSettings.js): [값, 바꾸기]. 못 쓰는 값으로는 바꾸지 않는다 */
export function useSavedSetting(setting) {
  const [value, setValue] = useState(() => readSetting(setting));
  const change = useCallback(
    (raw) => {
      const next = setting.clean(raw);
      if (next == null) return;
      setValue(next);
      writeSetting(setting, next);
    },
    [setting],
  );
  return [value, change];
}

/** 켜고 끄는 설정: [켜졌는지, 바꾸기] */
export function useSavedFlag(setting) {
  const [value, change] = useSavedSetting(setting);
  return [value === 1, useCallback((on) => change(on ? 1 : 0), [change])];
}
