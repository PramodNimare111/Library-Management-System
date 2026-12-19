/* Safe localStorage session helpers + shared Axios auth header setup. */

const storage = () => (typeof localStorage === "undefined" ? null : localStorage);

export const getToken = () => {
  try {
    return storage()?.getItem("token") || null;
  } catch {
    return null;
  }
};

export const saveToken = (token) => {
  try {
    if (token) storage()?.setItem("token", token);
    else storage()?.removeItem("token");
  } catch {
    /* storage unavailable */
  }
};

export const getStoredUser = () => {
  try {
    /* A stored user from before token auth is stale - sign in again */
    if (!getToken()) return null;
    const raw = storage()?.getItem("user");
    if (!raw || raw === "undefined") return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
};

export const saveStoredUser = (user) => {
  try {
    if (user) storage()?.setItem("user", JSON.stringify(user));
    else storage()?.removeItem("user");
  } catch {
    /* storage unavailable */
  }
};

export const clearSession = () => {
  try {
    storage()?.removeItem("token");
    storage()?.removeItem("user");
  } catch {
    /* storage unavailable */
  }
};

export const applyAuthHeader = (config) => {
  const token = getToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
};

/* Wires the Bearer token onto every Axios call without changing call sites. */
export const setupAxiosAuth = (axiosInstance) => {
  axiosInstance.interceptors.request.use(applyAuthHeader);
  axiosInstance.interceptors.response.use(
    (response) => response,
    (error) => {
      const status = error?.response?.status;
      const url = String(error?.config?.url || "");
      if (status === 401 && !url.includes("api/auth/signin")) {
        clearSession();
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("libro:logout"));
        }
      }
      return Promise.reject(error);
    }
  );
};
