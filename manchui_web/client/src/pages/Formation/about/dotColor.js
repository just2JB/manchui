import { DANCER_COLORS } from "../../ClubRoom/Team/Formation/model/formationModel";

/** 그림 속 댄서 색: 나란히 놓아도 잘 구별되는 것만 (흰색은 밝은 테마에서 안 보여 뺀다) */
const ORDER = [0, 1, 2, 4, 6, 7, 8];
export const dotColor = (i) => DANCER_COLORS[ORDER[i % ORDER.length]];
