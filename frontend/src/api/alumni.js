import { http } from "./client";

export const alumniApi = {
  list: ({ status, q } = {}, signal) => http.get("/api/alumni", { query: { status, q }, signal }),
  counts: () => http.get("/api/alumni/counts"),
  setStatus: (id, status) => http.patch(`/api/alumni/${id}/status`, { status }),
};
