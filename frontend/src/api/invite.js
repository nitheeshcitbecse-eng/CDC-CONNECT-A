import * as Linking from "expo-linking";
import { http } from "./client";

export const inviteApi = {
  current: () => http.get("/api/invite"),
  create: () => http.post("/api/invite"),
  disable: () => http.delete("/api/invite"),
  check: (token) => http.get(`/api/invite/${encodeURIComponent(token)}`),
};

const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL || "").trim().replace(/\/+$/, "");

// The link an invited alumnus opens. With a web app configured it is the web join page
// (works on any device, and this app accepts it too); otherwise the app's own deep link.
export const inviteUrl = (token) => (WEB_URL ? `${WEB_URL}/join/${token}` : Linking.createURL(`join/${token}`));
