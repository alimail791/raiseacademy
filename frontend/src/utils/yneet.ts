import { isAppMode, isFramed, tellYneetApp } from "./appMode";

// Builds the SSO handoff URL to YNeet. YNeet reads the token from the URL,
// verifies it against Raise Academy's /api/auth/me, provisions/loads the
// matching local profile, and then routes the student to /pricing (if not
// subscribed) or /dashboard (if they already have an active plan).
// ReKnow (reknow.yneet.in) sends students here as /login?next=reknow (or
// /register?next=reknow); after signing in they go back to ReKnow instead.
export const REKNOW_URL = (import.meta.env.VITE_REKNOW_URL || "https://reknow.yneet.in").replace(/\/$/, "");
const NEXT_KEY = "ra_next";
export const captureNext = () => {
  if (typeof window === "undefined") return;
  try {
    if (new URLSearchParams(window.location.search).get("next") === "reknow") sessionStorage.setItem(NEXT_KEY, "reknow");
  } catch { /* storage blocked */ }
};
captureNext();
export const wantsReknow = () => {
  if (typeof window === "undefined") return false;
  try {
    return new URLSearchParams(window.location.search).get("next") === "reknow" || sessionStorage.getItem(NEXT_KEY) === "reknow";
  } catch { return false; }
};
export const reknowBridgeUrl = (token: string) => `${REKNOW_URL}/bridge?token=${encodeURIComponent(token)}`;

export const getYneetRedirectUrl = () => {
  const base = import.meta.env.VITE_YNEET_URL || "http://localhost:5174";
  const token = localStorage.getItem("ra_token") || "";
  if (wantsReknow() && !isFramed()) {
    try { sessionStorage.removeItem(NEXT_KEY); } catch { /* ignore */ }
    return reknowBridgeUrl(token);
  }
  return `${base}/bridge?token=${encodeURIComponent(token)}${isAppMode() ? "&app=1" : ""}`;
};

export const goToYneet = () => {
  // Inside the Android app's login frame: hand the token to app.yneet.in,
  // which opens /bridge itself and stays full screen.
  if (isFramed()) {
    tellYneetApp({ type: "yneet-auth", token: localStorage.getItem("ra_token") || "" });
    return;
  }
  window.location.href = getYneetRedirectUrl();
};
