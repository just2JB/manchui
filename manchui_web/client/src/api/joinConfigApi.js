import { apiClient } from "./apiClient";

export function normalizeJoinConfigPayload(data) {
  if (!data) {
    return {
      formOpen: true,
      currentGeneration: null,
      siteRestricted: false,
      assistantEnabled: true,
      president: { name: "", contact: "", major: "" },
      clubRoomRules: [],
      history: [],
    };
  }
  return {
    formOpen: data.formOpen !== false,
    currentGeneration: data.currentGeneration ?? null,
    siteRestricted: Boolean(data.siteRestricted),
    assistantEnabled: data.assistantEnabled !== false,
    president: data.president
      ? {
          name: data.president.name ?? "",
          contact: data.president.contact ?? "",
          major: data.president.major ?? "",
        }
      : { name: "", contact: "", major: "" },
    clubRoomRules: Array.isArray(data.clubRoomRules)
      ? data.clubRoomRules.filter((item) => typeof item === "string" && item.trim())
      : [],
    history: Array.isArray(data.history)
      ? data.history
          .filter((block) => block && typeof block.year === "string" && Array.isArray(block.items))
          .map((block) => ({
            year: block.year,
            items: block.items.filter((item) => typeof item === "string" && item.trim()),
          }))
          .filter((block) => block.year.trim() && block.items.length > 0)
      : [],
  };
}

export async function fetchJoinConfig() {
  const { data } = await apiClient.get("/api/join/config");
  return normalizeJoinConfigPayload(data);
}
