import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MdKeyboardArrowDown, MdLanguage, MdSearch } from "react-icons/md";
import Cup, { CUP_TYPES } from "../../components/Cup/Cup";
import { HudLabel } from "../../components/Reveal/Reveal";
import apiClient from "../../api/apiClient";
import { useAppSettings } from "../../context/AppSettingsContext";
import { LOADING_TEXT } from "../../constants/loadingText";
import "../../components/PublicPage/publicButton.css";
import "./JoinForm.css";

// 단과대·학과 계층 데이터 (한국어)
const COLLEGES_KO = [
  "경상대학",
  "공학대학",
  "첨단융합대학",
  "글로벌문화통상대학",
  "디자인대학",
  "소프트웨어융합대학",
  "약학대학",
  "커뮤니케이션&컬처대학",
  "예체능대학",
  "LIONS칼리지",
];
const COLLEGE_MAJORS_KO = [
  ["경영학부", "경제학부", "보험계리학과", "회계세무학과"],
  [
    "건설환경공학과",
    "건축학부",
    "교통물류공학과",
    "에너지바이오학과",
    "기계공학과",
    "로봇공학과",
    "산업경영공학과",
    "해양융합공학과",
    "스마트융합공학부",
    "전자공학부",
    "배터리소재화학공학과",
  ],
  ["차세대반도체융합공학부", "바이오신약융합학부", "국방지능정보융합공학부"],
  [
    "글로벌문화통상학부",
    "한국언어문학과",
    "중국학과",
    "일본학과",
    "영미언어문화학과",
    "프랑스학과",
  ],
  [
    "디자인계열",
    "주얼리패션디자인학과",
    "융합디자인학부",
    "영상디자인학과",
    "커뮤니케이션디자인학과",
    "산업디자인학과",
  ],
  ["컴퓨터학부", "ICT융합학부", "인공지능학과", "수리데이터사이언스학과"],
  ["약학과"],
  ["광고홍보학과", "미디어학과", "문화인류학과", "문화콘텐츠학과"],
  ["무용예술학과", "스포츠과학부", "실용음악학과"],
  ["전계열", "자연계열", "인문사회계열"],
];

// 단과대·학과 계층 데이터 (영어)
const COLLEGES_EN = [
  "Business & Economics",
  "Engineering",
  "Advanced Convergence",
  "Global Culture & Commerce",
  "Design",
  "Software Convergence",
  "Pharmacy",
  "Communication & Culture",
  "Arts & Sports",
  "LIONS College",
];
const COLLEGE_MAJORS_EN = [
  ["Business Admin", "Economics", "Actuarial Science", "Accounting & Tax"],
  [
    "Civil & Env. Eng.",
    "Architecture",
    "Transport & Logistics Eng.",
    "Energy & Biotechnology",
    "Mechanical Eng.",
    "Robotics Eng.",
    "Industrial Mgmt Eng.",
    "Ocean Convergence Eng.",
    "Smart Convergence Eng.",
    "Electronic Eng.",
    "Battery Materials & Chem. Eng.",
  ],
  [
    "Next-gen Semiconductor",
    "Bio-Drug Convergence",
    "Defense Intelligence Info.",
  ],
  [
    "Global Culture & Commerce",
    "Korean Lang. & Lit.",
    "Chinese Studies",
    "Japanese Studies",
    "English Lang. & Culture",
    "French Studies",
  ],
  [
    "Design",
    "Jewelry & Fashion Design",
    "Convergence Design",
    "Visual Design",
    "Communication Design",
    "Industrial Design",
  ],
  ["Computer Science", "ICT Convergence", "AI", "Math Data Science"],
  ["Pharmacy"],
  ["Advertising & PR", "Media", "Cultural Anthropology", "Cultural Contents"],
  ["Dance Arts", "Sports Science", "Applied Music"],
  ["All Majors", "Natural Sciences", "Humanities & Social Sciences"],
];

const TRANSLATIONS = {
  ko: {
    promptName: "이름을 입력해주세요",
    promptStudentId: "학번을 입력해주세요",
    promptAcademicState: "학적상태를 선택해주세요",
    promptAcademicGrade: "학적과 학년을 선택해주세요",
    promptCollegeMajor: "단과대학과 전공을 선택해주세요",
    promptGrade: "학년을 선택해주세요",
    promptCollege: "단과대학을 선택해주세요",
    promptMajor: "전공을 선택해주세요",
    promptContact: "연락처를 입력해주세요",
    promptWish: "하고 싶은 활동이 있다면?",
    promptConfirm: "정보를 확인하세요",
    labelName: "이름",
    labelStudentId: "학번",
    labelAcademicState: "학적상태",
    labelGrade: "학년",
    labelCollege: "단과대학",
    labelMajor: "전공",
    labelContact: "연락처",
    placeholderName: "김만취",
    placeholderContact: "전화번호 or 카카오ID",
    next: "다음",
    academicStates: ["재학", "휴학", "졸업유예", "졸업"],
    placeholderSelect: "선택",
    searchMajor: "학과 검색",
    noMajorResult: "검색 결과가 없어요",
    customCollege: "직접입력",
    addCustomMajor: (q) => `"${q}"${withRo(q)} 입력`,
    closePicker: "선택 창 닫기",
    pickBoth: "두 칸을 모두 골라주세요.",
    gradeUnit: "학년",
    optional: "선택 입력",
    submit: "신청하기",
    submitting: "보내는 중…",
    wishQuestion: "하고 싶은 활동이 있다면?",
    wishPlaceholder: "자유롭게 적어주세요",
    prev: "이전",
    confirm: "확인",
    colleges: COLLEGES_KO,
    collegeMajors: COLLEGE_MAJORS_KO,
    langLabel: "English",
    validationName: "이름을 입력해주세요.",
    validationStudentId: "학번을 10자리 숫자로 입력해주세요.",
    validationContact:
      "연락처를 전화번호(010-0000-0000) 또는 카카오ID로 입력해주세요.",
    nameErrorEmpty: "이름을 입력해주세요.",
    nameErrorInvalid: "이름은 한글, 영문, 공백, 하이픈만 입력 가능합니다.",
    studentIdError: "학번은 10자리 숫자만 입력 가능합니다.",
    contactErrorEmpty: "연락처를 입력해주세요.",
  },
  en: {
    promptName: "Please enter your name",
    promptStudentId: "Please enter your student ID",
    promptAcademicState: "Select your academic status",
    promptAcademicGrade: "Select your status and year",
    promptCollegeMajor: "Select your college and major",
    promptGrade: "Select your grade",
    promptCollege: "Select your college",
    promptMajor: "Select your major",
    promptContact: "Please enter your contact",
    promptWish: "Activities you want to do?",
    promptConfirm: "Please check your information",
    labelName: "Name",
    labelStudentId: "Student ID",
    labelAcademicState: "Academic status",
    labelGrade: "Grade",
    labelCollege: "College",
    labelMajor: "Major",
    labelContact: "Contact",
    placeholderName: "e.g. John Smith",
    placeholderContact: "Phone or Kakao ID",
    next: "Next",
    academicStates: ["Enrolled", "Leave of absence", "Graduation deferred", "Graduated"],
    placeholderSelect: "Select",
    searchMajor: "Search major",
    noMajorResult: "No matching major",
    customCollege: "Self-entered",
    addCustomMajor: (q) => `Use "${q}"`,
    closePicker: "Close options",
    pickBoth: "Please choose both.",
    gradeUnit: "",
    optional: "Optional",
    submit: "Submit",
    submitting: "Sending…",
    wishQuestion: "Activities you want to do?",
    wishPlaceholder: "Write here",
    prev: "Previous",
    confirm: "Confirm",
    colleges: COLLEGES_EN,
    collegeMajors: COLLEGE_MAJORS_EN,
    langLabel: "한국어",
    validationName: "Please enter your name.",
    validationStudentId: "Please enter 10 digit student ID.",
    validationContact: "Please enter phone (e.g. 010-0000-0000) or Kakao ID.",
    nameErrorEmpty: "Please enter your name.",
    nameErrorInvalid: "Name can only contain letters, spaces, and hyphens.",
    studentIdError: "Student ID must be exactly 10 digits.",
    contactErrorEmpty: "Please enter your contact.",
  },
};

/** 연락처가 전화번호(0으로 시작하는 숫자)일 때 하이픈 자동 포맷 */
function formatPhoneContact(value) {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 0) return "";
  if (digits[0] !== "0") return value;
  if (digits.length > 11) return value;
  if (digits.startsWith("010")) {
    if (digits.length <= 3) return digits;
    if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7, 11)}`;
  }
  if (digits.startsWith("02")) {
    if (digits.length <= 2) return digits;
    if (digits.length <= 5) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
    if (digits.length <= 9)
      return `${digits.slice(0, 2)}-${digits.slice(2, 5)}-${digits.slice(5)}`;
    return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6, 10)}`;
  }
  if (digits.match(/^0[3-9]\d/)) {
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    if (digits.length <= 10)
      return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7, 11)}`;
  }
  return value;
}

/** 전화번호 형식인지 검사 (한국 형식) */
function isPhoneFormat(str) {
  const digits = str.replace(/\D/g, "");
  if (digits.length < 9 || digits.length > 11 || digits[0] !== "0")
    return false;
  if (digits.startsWith("010")) return digits.length === 11;
  if (digits.startsWith("02"))
    return digits.length === 9 || digits.length === 10;
  if (digits.match(/^0[3-9]\d/))
    return digits.length === 10 || digits.length === 11;
  return false;
}

/** 카카오ID 형식 (영문/숫자/ . _ - 및 전각·유사문자, 4~20자) */
function isKakaoIdFormat(str) {
  const s = str.trim();
  if (s.length < 4 || s.length > 20) return false;
  // 하이픈은 문자클래스 맨 앞에 두어 리터럴로만 해석되게 함. 전각/유니코드 변형 허용
  return /^[-a-zA-Z0-9._\uFF0D\uFF0E\u2013\u2014\u2212]+$/.test(s);
}

/** 이름 유효: 비어있지 않고, 글자/공백/하이픈만 허용 (숫자·특수기호 불가) */
function isValidName(str) {
  const s = (str || "").trim();
  if (s.length === 0) return false;
  return /^[\p{L}\s-]+$/u.test(s);
}

/** 학번 유효: 정확히 10자리 숫자 */
function isValidStudentId(str) {
  const digits = (str || "").replace(/\D/g, "");
  return digits.length === 10;
}

/** 입력 순서. 학적·학년과 단과대·전공은 각각 한 칸(두 열 선택창)으로 다룬다 */
const FIELDS = ["name", "studentId", "academic", "college", "contact"];
const PICKER_FIELDS = new Set(["academic", "college"]);
const PROMPT_KEY = {
  name: "promptName",
  studentId: "promptStudentId",
  academic: "promptAcademicGrade",
  college: "promptCollegeMajor",
  contact: "promptContact",
  confirm: "promptContact",
};
const GRADES = [1, 2, 3, 4, 5];

const EMPTY_FORM = {
  name: "",
  studentId: "",
  academicIndex: -1,
  grade: null,
  collegeIndex: -1,
  majorIndex: -1,
  /** 목록에 없는 학과를 직접 적은 경우 (단과대는 '직접입력') */
  customMajor: "",
  contact: "",
  wish: "",
};

/** 받침에 맞춘 '로/으로' (받침 없거나 ㄹ 받침이면 '로') */
const withRo = (word) => {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return "로";
  const jong = code % 28;
  return jong === 0 || jong === 8 ? "로" : "으로";
};

/** 목록에 없는 학과: 단과대 · 학과 번호 대신 이 값 */
const CUSTOM = -2;

/** 학과 검색용: 모든 단과대의 학과를 한 줄로 */
const ALL_MAJORS = COLLEGE_MAJORS_KO.flatMap((majors, collegeIndex) =>
  majors.map((major, majorIndex) => ({
    collegeIndex,
    majorIndex,
    ko: major,
    en: COLLEGE_MAJORS_EN[collegeIndex]?.[majorIndex] ?? major,
  })),
);

const normalize = (text) => text.toLowerCase().replace(/\s+/g, "");

/** 모바일 키보드가 화면을 덮을 때 아래 고정 버튼을 키보드 위로 올린다 */
function useKeyboardInset() {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return undefined;
    const update = () => {
      setInset(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);
  return inset;
}

const JoinForm = () => {
  const nav = useNavigate();
  const nameRef = useRef(null);
  const studentIdRef = useRef(null);
  const contactRef = useRef(null);
  const searchRef = useRef(null);
  const wishTextareaRef = useRef(null);
  const blockRefs = useRef({});
  const stateBarRef = useRef(null);
  const pickerRefs = useRef({});

  const [lang, setLang] = useState("ko");
  const t = TRANSLATIONS[lang];
  const [formData, setFormDataState] = useState(EMPTY_FORM);
  /** 연달아 눌러도 앞서 고른 값을 덮어쓰지 않도록 늘 최신 값을 들고 있는다 */
  const formRef = useRef(EMPTY_FORM);
  const setFormData = (next) => {
    const value = typeof next === "function" ? next(formRef.current) : next;
    formRef.current = value;
    setFormDataState(value);
  };
  /** 지금 입력 중인 칸 (FIELDS 중 하나, 다 채우면 "confirm") */
  const [step, setStep] = useState("name");
  /** 화면에 꺼내 놓은 칸 수 - 1 (한 번 보인 칸은 계속 보인다) */
  const [reached, setReached] = useState(0);
  /** 열려 있는 선택창: "academic" | "college" | null */
  const [sheet, setSheet] = useState(null);
  const [errors, setErrors] = useState({});
  const [majorQuery, setMajorQuery] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const keyboardInset = useKeyboardInset();

  const stepLabels = lang === "ko"
    ? ["이름", "학번", "학적 · 학년", "단과대 · 전공", "연락처"]
    : ["Name", "Student ID", "Status · Year", "College · Major", "Contact"];

  const { joinConfig, refreshJoinConfig } = useAppSettings();
  /** 들어올 때 서버에 지금 신청을 받는지 꼭 다시 묻는다 (저장해 둔 설정은 옛 값일 수 있음) */
  const [openChecked, setOpenChecked] = useState(false);
  useEffect(() => {
    let alive = true;
    refreshJoinConfig().then((fresh) => {
      if (!alive) return;
      // 서버에 못 닿으면 저장해 둔 값으로 판단 (신청 자체는 서버가 다시 막는다)
      const open = (fresh ?? joinConfig)?.formOpen !== false;
      if (!open) {
        nav("/join", { replace: true });
        return;
      }
      setOpenChecked(true);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 머무는 동안 설정이 닫힘으로 바뀌어도 나간다
  useEffect(() => {
    if (openChecked && joinConfig?.formOpen === false) nav("/join", { replace: true });
  }, [openChecked, joinConfig?.formOpen, nav]);

  // 가입폼에서만 모바일 키보드 시 뷰포트 고정 (interactive-widget=overlays-content)
  useEffect(() => {
    const meta = document.querySelector('meta[name="viewport"]');
    if (!meta) return undefined;
    const original = meta.getAttribute("content") || "";
    meta.setAttribute(
      "content",
      "width=device-width, initial-scale=1.0, interactive-widget=overlays-content",
    );
    return () => {
      meta.setAttribute("content", original || "width=device-width, initial-scale=1.0");
    };
  }, []);

  const isFilled = (field, data = formRef.current) => {
    if (field === "name") return isValidName(data.name);
    if (field === "studentId") return isValidStudentId(data.studentId);
    if (field === "academic") return data.academicIndex >= 0 && data.grade != null;
    if (field === "college")
      return data.collegeIndex === CUSTOM
        ? Boolean(data.customMajor.trim())
        : data.collegeIndex >= 0 && data.majorIndex >= 0;
    if (field === "contact") {
      const c = (data.contact || "").trim();
      return Boolean(c) && (isPhoneFormat(c) || isKakaoIdFormat(c));
    }
    return false;
  };

  const clearError = (key) =>
    setErrors((prev) => (prev[key] ? { ...prev, [key]: null } : prev));

  const goTo = (field) => {
    const index = FIELDS.indexOf(field);
    if (index >= 0) setReached((prev) => Math.max(prev, index));
    setStep(field);
    setSheet(PICKER_FIELDS.has(field) ? field : null);
    setMajorQuery("");
  };

  /** 아직 안 채운 첫 칸으로, 다 채웠으면 확인 단계로 */
  const goToNextIncomplete = (data = formRef.current) => {
    const next = FIELDS.find((field) => !isFilled(field, data));
    if (next) {
      goTo(next);
      return;
    }
    setReached(FIELDS.length - 1);
    setSheet(null);
    setStep("confirm");
  };

  /** 지금 칸이 글 입력이면 검사하고, 틀리면 false */
  const validateCurrent = () => {
    if (step === "name") {
      const nameTrim = (formData.name || "").trim();
      if (!nameTrim) {
        setErrors((p) => ({ ...p, name: t.nameErrorEmpty }));
        nameRef.current?.focus();
        return false;
      }
      if (!isValidName(nameTrim)) {
        setErrors((p) => ({ ...p, name: t.nameErrorInvalid }));
        nameRef.current?.focus();
        return false;
      }
    }
    if (step === "studentId" && !isValidStudentId(formData.studentId)) {
      setErrors((p) => ({ ...p, studentId: t.studentIdError }));
      studentIdRef.current?.focus();
      return false;
    }
    if (step === "contact") {
      const c = (formData.contact || "").trim();
      if (!c) {
        setErrors((p) => ({ ...p, contact: t.contactErrorEmpty }));
        contactRef.current?.focus();
        return false;
      }
      if (!isPhoneFormat(c) && !isKakaoIdFormat(c)) {
        setErrors((p) => ({ ...p, contact: t.validationContact }));
        contactRef.current?.focus();
        return false;
      }
    }
    if (sheet && !isFilled(sheet)) {
      setErrors((p) => ({ ...p, [sheet]: t.pickBoth }));
      focusMissingColumn(sheet);
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (step === "confirm") {
      handleSubmit();
      return;
    }
    if (!validateCurrent()) return;
    goToNextIncomplete();
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    clearError(name);
    if (name === "studentId") {
      setFormData((prev) => ({ ...prev, studentId: value.replace(/\D/g, "").slice(0, 10) }));
      return;
    }
    if (name === "contact") {
      const digits = value.replace(/\D/g, "");
      const looksLikePhone = digits.length > 0 && digits[0] === "0" && /^\d+$/.test(digits);
      setFormData((prev) => ({ ...prev, contact: looksLikePhone ? formatPhoneContact(value) : value }));
      return;
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleInputKeyDown = (e) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    e.preventDefault();
    handleNext();
  };

  /** 선택창에서 비어 있는 열의 첫 항목으로 포커스 */
  const focusMissingColumn = (field, data = formData) => {
    requestAnimationFrame(() => {
      const root = pickerRefs.current[field];
      if (!root) return;
      let column = 0;
      if (field === "academic") column = data.academicIndex >= 0 ? 1 : 0;
      if (field === "college") column = data.collegeIndex >= 0 ? 1 : 0;
      const target =
        root.querySelector(`[data-column="${column}"] [aria-pressed="true"]`) ??
        root.querySelector(`[data-column="${column}"] .pickerOption`);
      if (!target) return;
      // 화면은 그대로 두고 목록 안에서만 그 항목으로 간다 (화면까지 스크롤되면 칸 이름이 머리말에 가려진다)
      target.focus({ preventScroll: true });
      const list = target.closest(".pickerList");
      list.scrollTop = target.offsetTop - list.offsetTop - (list.clientHeight - target.offsetHeight) / 2;
    });
  };

  /** 두 열을 다 고르면 잠깐 보여 주고 다음 칸으로 */
  // 다 골라도 저절로 넘어가지 않는다: '다음'을 눌러야 넘어감
  // (PC 목록 창은 '다음' 버튼을 가리므로 다 고르면 닫는다, 폰 바텀시트는 그대로 둔다)
  const afterPick = (field, data) => {
    clearError(field);
    if (isFilled(field, data)) {
      if (window.matchMedia("(min-width: 768px) and (hover: hover) and (pointer: fine)").matches) {
        window.setTimeout(() => setSheet(null), 160);
      }
    } else {
      focusMissingColumn(field, data);
    }
  };

  const pickAcademic = (index) => {
    const data = { ...formRef.current, academicIndex: index };
    setFormData(data);
    afterPick("academic", data);
  };
  const pickGrade = (grade) => {
    const data = { ...formRef.current, grade };
    setFormData(data);
    afterPick("academic", data);
  };
  const pickCollege = (index) => {
    const prev = formRef.current;
    const data = {
      ...prev,
      collegeIndex: index,
      majorIndex: index === prev.collegeIndex ? prev.majorIndex : -1,
    };
    setFormData(data);
    afterPick("college", data);
  };
  /** 검색해도 없는 학과는 적은 그대로 */
  const pickCustomMajor = (text) => {
    const major = text.trim().slice(0, 100);
    if (!major) return;
    const data = { ...formRef.current, collegeIndex: CUSTOM, majorIndex: CUSTOM, customMajor: major };
    setFormData(data);
    setMajorQuery("");
    afterPick("college", data);
  };
  const pickMajor = (collegeIndex, majorIndex) => {
    const data = { ...formRef.current, collegeIndex, majorIndex };
    setFormData(data);
    setMajorQuery("");
    afterPick("college", data);
  };

  const majorResults = useMemo(() => {
    const q = normalize(majorQuery);
    if (!q) return [];
    return ALL_MAJORS.filter(
      (item) =>
        normalize(item.ko).includes(q) ||
        normalize(item.en).includes(q) ||
        normalize(COLLEGES_KO[item.collegeIndex]).includes(q),
    );
  }, [majorQuery]);

  // 칸을 바꾸면 그 칸을 헤더 바로 아래로 스크롤하고 포커스
  useEffect(() => {
    const block = blockRefs.current[step];
    if (block) {
      const headerHeight = stateBarRef.current?.offsetHeight ?? 0;
      const top = block.getBoundingClientRect().top + window.scrollY - headerHeight - 12;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
    if (step === "confirm") {
      requestAnimationFrame(() => wishTextareaRef.current?.focus({ preventScroll: true }));
    } else if (step === "name") nameRef.current?.focus({ preventScroll: true });
    else if (step === "studentId") studentIdRef.current?.focus({ preventScroll: true });
    else if (step === "contact") contactRef.current?.focus({ preventScroll: true });
    else if (sheet) focusMissingColumn(sheet);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, sheet]);

  // Esc: 선택창이나 활동 팝업 닫기
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      if (sheet) setSheet(null);
      else if (step === "confirm" && !isSubmitting) setStep("contact");
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [sheet, step, isSubmitting]);

  const toggleLang = () => setLang((prev) => (prev === "ko" ? "en" : "ko"));

  const handleSubmit = async () => {
    if (isSubmitting) return;
    const missing = FIELDS.find((field) => !isFilled(field));
    if (missing) {
      goTo(missing);
      return;
    }
    setIsSubmitting(true);
    const payload = {
      name: formData.name.trim(),
      studentId: formData.studentId,
      academicState: TRANSLATIONS.ko.academicStates[formData.academicIndex],
      grade: formData.grade,
      college: formData.collegeIndex === CUSTOM ? TRANSLATIONS.ko.customCollege : COLLEGES_KO[formData.collegeIndex],
      major:
        formData.collegeIndex === CUSTOM
          ? formData.customMajor.trim()
          : COLLEGE_MAJORS_KO[formData.collegeIndex][formData.majorIndex],
      contact: formData.contact.trim(),
      wish: formData.wish.trim(),
    };
    try {
      const response = await apiClient.post("/api/join/apply", payload);
      if (response.status === 201) {
        alert("가입신청이 완료되었습니다");
        nav("/join");
      }
    } catch (error) {
      alert(
        error.response?.data?.message ??
          "가입 신청을 보내지 못했어요. 잠시 후 다시 시도해 주세요.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!openChecked) {
    return (
      <div className="joinForm">
        <p className="joinLoading" aria-live="polite">
          {LOADING_TEXT}
        </p>
      </div>
    );
  }

  const progress = step === "confirm" ? FIELDS.length : FIELDS.indexOf(step) + 1;
  const errorText = errors[step] ?? (sheet ? errors[sheet] : null);
  const academicLabel = formData.academicIndex >= 0 ? t.academicStates[formData.academicIndex] : null;
  const gradeLabel = formData.grade != null ? `${formData.grade}${t.gradeUnit}` : null;
  const isCustomMajor = formData.collegeIndex === CUSTOM;
  const collegeLabel = isCustomMajor
    ? t.customCollege
    : formData.collegeIndex >= 0
      ? t.colleges[formData.collegeIndex]
      : null;
  const majorLabel = isCustomMajor
    ? formData.customMajor
    : formData.collegeIndex >= 0 && formData.majorIndex >= 0
      ? t.collegeMajors[formData.collegeIndex][formData.majorIndex]
      : null;
  // 검색어와 똑같은 학과가 목록에 없으면 '직접 입력'도 보여 준다
  const majorQueryTrim = majorQuery.trim();
  const canAddCustomMajor =
    Boolean(majorQueryTrim) &&
    !majorResults.some((item) => normalize(item.ko) === normalize(majorQueryTrim) || normalize(item.en) === normalize(majorQueryTrim));
  const currentMajors = formData.collegeIndex >= 0 ? t.collegeMajors[formData.collegeIndex] : [];

  /** 선택칸 하나 (누르면 선택창을 연다) */
  const SelectField = ({ field, className, label, value, column }) => (
    <div className={`${className} inputbox`}>
      <label id={`join-${className}-label`} className={`label ${sheet === field ? "activeLabel" : ""}`}>{label}</label>
      <button
        type="button"
        id={`join-${className}`}
        className={`select ${value ? "" : "select--empty"}`}
        aria-labelledby={`join-${className}-label join-${className}`}
        aria-expanded={sheet === field}
        onClick={() => {
          if (sheet === field) {
            setSheet(null);
            return;
          }
          goTo(field);
          if (column === 1) {
            requestAnimationFrame(() =>
              pickerRefs.current[field]?.querySelector('[data-column="1"] .pickerOption')?.focus(),
            );
          }
        }}
      >
        {value ?? t.placeholderSelect}
        <span className={`academicStateArrow ${sheet === field ? "arrowUp activeLabel" : ""}`}>
          <MdKeyboardArrowDown />
        </span>
      </button>
    </div>
  );

  const PickerShell = ({ field, title, children }) => (
    <div
      className={`optionsBox pickerBox ${sheet === field ? "activeOptions" : ""}`}
      aria-hidden={sheet !== field}
      inert={sheet !== field}
    >
      <div className="blur" onClick={() => setSheet(null)}></div>
      <div
        className="options"
        role="region"
        aria-label={title}
        ref={(el) => {
          pickerRefs.current[field] = el;
        }}
      >
        <div className="joinSheetHeader">
          <h2>{title}</h2>
          <button type="button" className="joinSheetClose" aria-label={t.closePicker} onClick={() => setSheet(null)}>×</button>
        </div>
        {children}
      </div>
    </div>
  );

  const PickerColumn = ({ column, label, items, selected, onPick }) => (
    <div className="pickerColumn" data-column={column}>
      <span className="pickerColumnLabel">{label}</span>
      <div className="pickerList" role="group" aria-label={label}>
        {items.map((item, index) => (
          <button
            type="button"
            key={item}
            className="pickerOption"
            aria-pressed={selected === index}
            onClick={() => onPick(index)}
          >
            {item}
          </button>
        ))}
      </div>
    </div>
  );

  // 왼쪽 단계 목록에 보여 줄, 지금까지 적은 값
  const joinValues = (...parts) => (parts.every(Boolean) ? parts.join(" · ") : "");
  const stepValues = [
    formData.name.trim(),
    formData.studentId,
    joinValues(academicLabel, gradeLabel),
    joinValues(collegeLabel, majorLabel),
    formData.contact,
  ];

  // PC: 지금 칸 하나만 보이고(스크롤 없음), 다음 버튼은 그 칸 바로 아래에 (폰은 화면 아래 고정 막대)
  const inlineNext = (key) =>
    step === key ? (
      <div className="joinInlineNext">
        <button type="button" className="pubBtn" onClick={handleNext} disabled={isSubmitting}>
          {t.next} <span className="pubBtn__arrow" aria-hidden="true">→</span>
        </button>
      </div>
    ) : null;

  return (
    <div className="joinForm" style={{ "--join-keyboard": `${keyboardInset}px` }}>
      <aside className="joinFormIntro">
        <Link to="/" className="joinFormBrand" aria-label={lang === "ko" ? "만취 홈으로" : "MANCHUI home"}>
          <img src="/logos/longLogo.svg" alt="MANCHUI" width="1749" height="634" />
        </Link>
        <HudLabel>JOIN THE CREW</HudLabel>
        <ol className="joinFormSteps" aria-label={lang === "ko" ? "가입 정보 입력 순서" : "Application steps"}>
          {stepLabels.map((label, index) => (
            <li key={label} className={progress === index + 1 ? "is-current" : progress > index + 1 ? "is-past" : ""}
              aria-current={progress === index + 1 ? "step" : undefined}>
              <button type="button" className="joinFormStepButton" disabled={index > reached} onClick={() => goTo(FIELDS[index])}>
                {/* 진행 막대를 세로로: 잔이 채워지고 잔 사이 선이 이어진다 */}
                <span className="joinFormStepCup">
                  <Cup fill={progress >= index + 1} type={CUP_TYPES[index]} />
                </span>
                <span className="joinFormStepLabel">{label}</span>
                {/* 지나온 칸은 적은 값을 옆에 */}
                {progress !== index + 1 && stepValues[index] ? (
                  <span className="joinFormStepValue">{stepValues[index]}</span>
                ) : null}
              </button>
            </li>
          ))}
        </ol>
      </aside>
      <div className="stateBar" ref={stateBarRef}>
        <Link className="joinFormBack" to="/join">← {lang === "ko" ? "가입 안내" : "Back to join"}</Link>
        <button
          type="button"
          className="languageToggle"
          onClick={toggleLang}
          aria-label={lang === "ko" ? "Switch to English" : "한국어로 전환"}
        >
          <MdLanguage />
          <span>{t.langLabel}</span>
        </button>
        <div className="progressSection">
          <div className="joinFormProgressLabel">
            <span>{lang === "ko" ? "가입 신청" : "Application"}</span>
            <span>{progress} / 5</span>
          </div>
          <div className="progressBar">
            <div className="progressFill" style={{ width: `${Math.max(0, (progress - 1) * 25)}%` }}></div>
            <div className="cups">
              {FIELDS.map((field, index) => (
                <button
                  type="button"
                  key={field}
                  className={`cup ${progress >= index + 1 ? "cupFilled" : ""}`}
                  aria-label={stepLabels[index]}
                  aria-current={progress === index + 1 ? "step" : undefined}
                  disabled={index > reached}
                  onClick={() => goTo(field)}
                >
                  <Cup fill={progress >= index + 1} type={CUP_TYPES[index]} />
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="stateBarRow">
          <h1 className="text">{t[PROMPT_KEY[step]]}</h1>
          {errorText ? (
            <div className="formError inputErrorShake" role="alert" key={errorText}>{errorText}</div>
          ) : null}
        </div>
      </div>

      <form
        className="form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          handleNext();
        }}
      >
        <div
          className={`name inputbox ${errors.name ? "inputboxShake" : ""}`}
          ref={(el) => { blockRefs.current.name = el; }} data-block="name" data-current={step === "name" || undefined}
        >
          <label className={`label ${step === "name" ? "activeLabel" : ""}`} htmlFor="join-name">
            {t.labelName}
          </label>
          <input
            id="join-name"
            ref={nameRef}
            name="name"
            placeholder={t.placeholderName}
            enterKeyHint="next"
            autoComplete="name"
            onFocus={() => step !== "name" && goTo("name")}
            onKeyDown={handleInputKeyDown}
            onChange={handleChange}
            value={formData.name}
          />
        </div>

        {inlineNext("name")}

        {reached >= 1 ? (
          <div
            className={`studentId inputbox joinReveal ${errors.studentId ? "inputboxShake" : ""}`}
            ref={(el) => { blockRefs.current.studentId = el; }} data-block="studentId" data-current={step === "studentId" || undefined}
          >
            <label className={`label ${step === "studentId" ? "activeLabel" : ""}`} htmlFor="join-student-id">
              {t.labelStudentId}
            </label>
            <input
              id="join-student-id"
              ref={studentIdRef}
              name="studentId"
              enterKeyHint="next"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              placeholder={`${new Date().getFullYear()}000000`}
              onFocus={() => step !== "studentId" && goTo("studentId")}
              onKeyDown={handleInputKeyDown}
              onChange={handleChange}
              value={formData.studentId}
            />
          </div>
        ) : null}

        {inlineNext("studentId")}

        {reached >= 2 ? (
          <div className="twoInputBox pickerAnchor joinReveal" ref={(el) => { blockRefs.current.academic = el; }} data-block="academic" data-current={step === "academic" || undefined}>
            {SelectField({ field: "academic", className: "academicState", label: t.labelAcademicState, value: academicLabel, column: 0 })}
            {SelectField({ field: "academic", className: "grade", label: t.labelGrade, value: gradeLabel, column: 1 })}
            {PickerShell({
              field: "academic",
              title: t.promptAcademicGrade,
              children: (
                <div className="pickerColumns">
                  {PickerColumn({
                    column: 0,
                    label: t.labelAcademicState,
                    items: t.academicStates,
                    selected: formData.academicIndex,
                    onPick: pickAcademic,
                  })}
                  {PickerColumn({
                    column: 1,
                    label: t.labelGrade,
                    items: GRADES.map((g) => `${g}${t.gradeUnit}`),
                    selected: formData.grade != null ? formData.grade - 1 : -1,
                    onPick: (index) => pickGrade(GRADES[index]),
                  })}
                </div>
              ),
            })}
          </div>
        ) : null}

        {inlineNext("academic")}

        {reached >= 3 ? (
          <div className="twoInputBox pickerAnchor joinReveal" ref={(el) => { blockRefs.current.college = el; }} data-block="college" data-current={step === "college" || undefined}>
            {SelectField({ field: "college", className: "college", label: t.labelCollege, value: collegeLabel, column: 0 })}
            {SelectField({ field: "college", className: "major", label: t.labelMajor, value: majorLabel, column: 1 })}
            {PickerShell({
              field: "college",
              title: t.promptCollegeMajor,
              children: (
                <>
                  <label className="pickerSearch">
                    <MdSearch aria-hidden="true" />
                    <input
                      ref={searchRef}
                      type="search"
                      value={majorQuery}
                      onChange={(e) => setMajorQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                          e.preventDefault();
                          if (majorResults.length > 0) {
                            pickMajor(majorResults[0].collegeIndex, majorResults[0].majorIndex);
                          } else {
                            pickCustomMajor(majorQuery);
                          }
                        }
                      }}
                      placeholder={t.searchMajor}
                      aria-label={t.searchMajor}
                      autoComplete="off"
                      enterKeyHint="search"
                    />
                  </label>
                  {majorQuery.trim() ? (
                    <div className="pickerList" role="group" aria-label={t.searchMajor}>
                      {majorResults.map((item) => (
                          <button
                            type="button"
                            key={`${item.collegeIndex}-${item.majorIndex}`}
                            className="pickerOption"
                            aria-pressed={
                              formData.collegeIndex === item.collegeIndex &&
                              formData.majorIndex === item.majorIndex
                            }
                            onClick={() => pickMajor(item.collegeIndex, item.majorIndex)}
                          >
                            <span>{lang === "ko" ? item.ko : item.en}</span>
                            <small>{t.colleges[item.collegeIndex]}</small>
                          </button>
                      ))}
                      {canAddCustomMajor ? (
                        <button
                          type="button"
                          className="pickerOption pickerOption--custom"
                          onClick={() => pickCustomMajor(majorQuery)}
                        >
                          <span>{t.addCustomMajor(majorQueryTrim)}</span>
                        </button>
                      ) : null}
                    </div>
                  ) : (
                    <div className="pickerColumns">
                      {PickerColumn({
                        column: 0,
                        label: t.labelCollege,
                        items: t.colleges,
                        selected: formData.collegeIndex,
                        onPick: pickCollege,
                      })}
                      {formData.collegeIndex >= 0 ? (
                        PickerColumn({
                          column: 1,
                          label: t.labelMajor,
                          items: currentMajors,
                          selected: formData.majorIndex,
                          onPick: (index) => pickMajor(formData.collegeIndex, index),
                        })
                      ) : (
                        <div className="pickerColumn" data-column="1">
                          <span className="pickerColumnLabel">{t.labelMajor}</span>
                          <p className="pickerEmpty">
                            {isCustomMajor
                              ? `${t.customCollege} · ${formData.customMajor}`
                              : lang === "ko"
                                ? "단과대학을 먼저 골라주세요"
                                : "Choose a college first"}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </>
              ),
            })}
          </div>
        ) : null}

        {inlineNext("college")}

        {reached >= 4 ? (
          <div
            className={`contact inputbox joinReveal ${errors.contact ? "inputboxShake" : ""}`}
            ref={(el) => { blockRefs.current.contact = el; }} data-block="contact" data-current={step === "contact" || step === "confirm" || undefined}
          >
            <label className={`label ${step === "contact" ? "activeLabel" : ""}`} htmlFor="join-contact">
              {t.labelContact}
            </label>
            <input
              id="join-contact"
              ref={contactRef}
              name="contact"
              enterKeyHint="done"
              autoComplete="tel"
              onFocus={() => step !== "contact" && goTo("contact")}
              onKeyDown={handleInputKeyDown}
              onChange={handleChange}
              value={formData.contact}
              placeholder={t.placeholderContact}
            />
          </div>
        ) : null}
        {inlineNext("contact")}
      </form>

      {/* 다음 버튼: 언제나 화면 아래에 고정 (모바일 키보드가 올라오면 그 위로) */}
      <div className="joinNextBar" inert={step === "confirm"}>
        <button type="button" className="pubBtn" onClick={handleNext} disabled={isSubmitting}>
          {t.next}
        </button>
      </div>

      {/* 연락처까지 채우면: 하고 싶은 활동 팝업 */}
      {step === "confirm" ? (
        <div
          className="wishPopupOverlay"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSubmitting) setStep("contact");
          }}
        >
          <div className="wishPopup" role="dialog" aria-modal="true" aria-labelledby="join-wish-title">
            <div className="wishPopupHead">
              <h2 id="join-wish-title" className="wishPopupQuestion">{t.wishQuestion}</h2>
              <span className="wishPopupOptional">{t.optional}</span>
            </div>
            <textarea
              ref={wishTextareaRef}
              name="wish"
              className="wishPopupInput"
              aria-labelledby="join-wish-title"
              placeholder={t.wishPlaceholder}
              value={formData.wish}
              onChange={handleChange}
              rows={4}
              maxLength={2000}
            />
            <div className="wishPopupButtons">
              <button
                type="button"
                className="pubBtn pubBtn--line"
                onClick={() => setStep("contact")}
                disabled={isSubmitting}
              >
                {t.prev}
              </button>
              <button
                type="button"
                className="pubBtn"
                onClick={handleSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? t.submitting : t.submit}
              </button>
            </div>
          </div>
        </div>
      ) : null}

    </div>
  );
};

export default JoinForm;
