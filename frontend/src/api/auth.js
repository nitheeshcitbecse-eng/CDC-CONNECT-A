import { http } from "./client";

export const authApi = {
  // identifier: email or roll number. Returns { access_token, user }.
  login: (identifier, password) => http.post("/api/auth/login", { identifier, password }),
  register: (data) => http.post("/api/auth/register", data),
  me: () => http.get("/api/auth/me"),
  updateProfile: (data) => http.patch("/api/users/me", data),
  changePassword: (currentPassword, newPassword) =>
    http.post("/api/users/me/password", { current_password: currentPassword, new_password: newPassword }),
  // image: { uri, name, type } from the image picker (type must be PNG, JPEG or WebP).
  uploadAvatar: (image) => {
    const form = new FormData();
    form.append("file", image);
    return http.post("/api/users/me/avatar", form);
  },
};
