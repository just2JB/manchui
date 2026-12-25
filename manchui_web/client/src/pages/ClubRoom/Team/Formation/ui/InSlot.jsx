import { createPortal } from "react-dom";

/** slot 이 있으면 그 칸 안에, 없으면 제자리에 그린다 (폰에서 재생 줄 · 타임라인을 화면 맨 아래 칸으로) */
const InSlot = ({ slot, children }) => (slot ? createPortal(children, slot) : children);

export default InSlot;
