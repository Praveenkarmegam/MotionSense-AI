import axios from "axios";
import { useState, useEffect } from "react";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api",
  timeout: 12000,
});
export const message = (err) =>
  typeof err.response?.data?.detail === "string"
    ? err.response.data.detail
    : err.code === "ECONNABORTED"
      ? "Request timed out. Please retry."
      : "Cannot reach the API. Check the backend and try again.";

export function useData(path) {
  const [version, refresh] = useState(0);
  const [state, set] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    set((previous) => (previous.data ? previous : {}));
    api
      .get(path, { signal: controller.signal })
      .then(({ data }) => set({ data }))
      .catch((err) => {
        if (!controller.signal.aborted) set({ error: message(err) });
      });
    return () => controller.abort();
  }, [path, version]);
  return { ...state, retry: () => refresh((n) => n + 1) };
}
