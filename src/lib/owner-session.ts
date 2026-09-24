export const OWNER_CODE_KEY = "playden_owner_code";

export function readOwnerCode(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(OWNER_CODE_KEY);
}

export function clearOwnerCode() {
  if (typeof window !== "undefined") localStorage.removeItem(OWNER_CODE_KEY);
}
