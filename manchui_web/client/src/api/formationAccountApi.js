import axios from "axios";
import { startSignInTrip } from "../utils/signInTrip";
import { apiClient, serverUrl } from "./apiClient";

/** 만취 웹에서 하는 대형 계정과의 1:1 연동. 대형 계정의 로그인은 formationSession.js */

export const PROVIDER_LABEL = { google: "구글", kakao: "카카오", apple: "Apple" };

/** 서버에 키가 있어 지금 쓸 수 있는 로그인 */
export async function fetchProviders() {
  const { data } = await axios.get(`${serverUrl}/api/formation-auth/ready`);
  return data.providers ?? [];
}

/** 지금 연동된 대형 계정 { name, email, providers }. 없으면 null */
export async function fetchFormationAccount() {
  const { data } = await apiClient.get("/api/formation-auth/link");
  return data.account;
}

/** 마이페이지에서 연동 시작: 주소창으로 서버를 거쳐 고른 회사로 간다 */
export async function startFormationLink(provider) {
  const { data } = await apiClient.post("/api/formation-auth/link/web/start", { provider });
  startSignInTrip();
  window.location.assign(`${serverUrl}${data.startPath}`);
}

export async function unlinkFormationAccount() {
  await apiClient.delete("/api/formation-auth/link");
}
