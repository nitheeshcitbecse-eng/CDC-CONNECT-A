import { http, request, upload } from "./client";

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
  // file: { uri, name, type } (native) or a File (web), see utils/shortlist.js resumeUpload().
  // onProgress(0..1) while the file uploads. Returns { application_id, status }.
  applyWithResume: (id, file, onProgress) => {
    const form = new FormData();
    form.append("resume", file);
    return upload(`/api/openings/${id}/applications`, form, { onProgress });
  },
  // { applied, application_id, status, has_resume, applied_at }: no scores for alumni.
  myApplication: (id) => http.get(`/api/openings/${id}/applications/me`),
  // CDC: { opening, stats, min_skill_score, shortlist, rejected_overqualified, below_threshold_count, last_error }
  shortlist: (id) => http.get(`/api/openings/${id}/shortlist`),
  rescore: (id) => http.post(`/api/openings/${id}/shortlist/rescore`),
};
