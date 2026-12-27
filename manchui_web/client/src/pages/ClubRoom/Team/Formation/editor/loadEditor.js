let loaded = false;

/** 편집기 코드를 이미 받아 두었는지 */
export const isEditorLoaded = () => loaded;

/** 편집기 코드를 받는다. 이미 받았으면 바로 끝난다 */
export async function loadEditor() {
  const code = await import("./Editor");
  loaded = true;
  return code;
}
