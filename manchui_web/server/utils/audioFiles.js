/**
 * 팀 음원 파일 규칙.
 * 브라우저가 알려 주는 MIME 은 기기마다 달라 믿지 않고, 확장자로 형식을 정한 뒤
 * 업로드가 끝나면 파일 앞부분(시그니처)으로 실제 형식을 다시 확인한다.
 */

const MAX_AUDIO_BYTES = 50 * 1024 * 1024; // 50MB (4~5분 WAV 정도)
const MAX_TEAM_AUDIO_FILES = 100;

const AUDIO_TYPES = {
  mp3: { mimeType: "audio/mpeg", matches: isMpegAudio },
  m4a: { mimeType: "audio/mp4", matches: isMp4Container },
  aac: { mimeType: "audio/aac", matches: (b) => isMpegAudio(b) || isMp4Container(b) },
  wav: { mimeType: "audio/wav", matches: (b) => ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WAVE" },
  ogg: { mimeType: "audio/ogg", matches: (b) => ascii(b, 0, 4) === "OggS" },
  flac: { mimeType: "audio/flac", matches: (b) => ascii(b, 0, 4) === "fLaC" },
};

function ascii(buf, start, end) {
  return buf.length >= end ? buf.toString("latin1", start, end) : "";
}

/** MP3 (ID3 태그 또는 프레임 동기 비트) · AAC ADTS */
function isMpegAudio(buf) {
  if (ascii(buf, 0, 3) === "ID3") return true;
  return buf.length >= 2 && buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
}

/** MP4/M4A: 4~8바이트가 "ftyp" */
function isMp4Container(buf) {
  return ascii(buf, 4, 8) === "ftyp";
}

function extensionOf(fileName) {
  const m = String(fileName || "").toLowerCase().match(/\.([a-z0-9]{2,5})$/);
  return m ? m[1] : "";
}

/** 업로드 가능한 형식이면 { ext, mimeType }, 아니면 null */
function resolveAudioType(fileName) {
  const ext = extensionOf(fileName);
  const type = AUDIO_TYPES[ext];
  return type ? { ext, mimeType: type.mimeType } : null;
}

function matchesAudioSignature(ext, headBytes) {
  const type = AUDIO_TYPES[ext];
  return Boolean(type && headBytes && type.matches(headBytes));
}

/** 화면에 보일 파일 이름: 경로·제어문자 제거, 길이 제한 */
function cleanFileName(fileName) {
  return String(fileName || "")
    .split(/[\\/]/)
    .pop()
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 200);
}

module.exports = {
  MAX_AUDIO_BYTES,
  MAX_TEAM_AUDIO_FILES,
  SUPPORTED_AUDIO_EXTENSIONS: Object.keys(AUDIO_TYPES),
  resolveAudioType,
  matchesAudioSignature,
  extensionOf,
  cleanFileName,
};
