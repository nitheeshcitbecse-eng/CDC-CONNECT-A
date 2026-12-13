import { http, request } from "./client";

export const referralsApi = {
  create: (data) => http.post("/api/referrals", data),
  mine: () => http.get("/api/referrals/mine"),
  // CDC list. Returns { items, total }: the page can be shorter than the real total.
  list: async ({ q, status, limit, offset } = {}, signal) => {
    const response = await request("/api/referrals", { query: { q, status, limit, offset }, signal, raw: true });
    const items = await response.json();
    const total = Number(response.headers.get("X-Total-Count"));
    return { items, total: Number.isFinite(total) && total >= items.length ? total : items.length };
  },
  get: (id) => http.get(`/api/referrals/${id}`),
  update: (id, data) => http.patch(`/api/referrals/${id}`, data),
  remove: (id) => http.delete(`/api/referrals/${id}`),
};
