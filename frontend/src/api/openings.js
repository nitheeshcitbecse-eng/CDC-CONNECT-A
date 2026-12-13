import { http, request } from "./client";

export const openingsApi = {
  list: (status) => http.get("/api/openings", { query: { status } }),
  get: (id) => http.get(`/api/openings/${id}`),
  create: (data) => http.post("/api/openings", data),
  update: (id, data) => http.patch(`/api/openings/${id}`, data),
  remove: (id) => http.delete(`/api/openings/${id}`),
  apply: (id) => http.post(`/api/openings/${id}/apply`),
  withdraw: (id) => http.delete(`/api/openings/${id}/apply`),
  applicants: (id) => http.get(`/api/openings/${id}/applicants`),
  // CSV text plus the server's file name.
  exportApplicants: async (id) => {
    const response = await request(`/api/openings/${id}/applicants/export`, { raw: true });
    const disposition = response.headers.get("Content-Disposition") || "";
    const filename = /filename="?([^"]+)"?/.exec(disposition)?.[1] || `applicants-${id}.csv`;
    return { text: await response.text(), filename };
  },
};
