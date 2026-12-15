import { api, tokenStore } from "../client";

export const authService = {
  async login(email, password) {
    const result = await api.post("/api/auth/login", { email, password });
    tokenStore.set(result.token);
    return result.user;
  },
  async register(payload) {
    const result = await api.post("/api/auth/register", payload);
    tokenStore.set(result.token);
    return result.user;
  },
  async logout() {
    try {
      await api.post("/api/auth/logout", {});
    } finally {
      tokenStore.clear();
    }
  },
  me: () => api.get("/api/auth/me"),
  changePassword: (current_password, new_password) => api.put("/api/auth/password", { current_password, new_password }),
  hasToken: () => Boolean(tokenStore.get()),
};
