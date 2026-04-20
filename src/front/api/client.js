import axios from "axios";

const baseURL = (import.meta.env.VITE_BACKEND_URL || "").replace(/\/$/, "") + "/api";

const client = axios.create({
  baseURL,
  headers: { "Content-Type": "application/json" },
});

export const setAuthToken = (token) => {
  if (token) {
    client.defaults.headers.common["Authorization"] = `Bearer ${token}`;
    localStorage.setItem("crypto_token", token);
  } else {
    delete client.defaults.headers.common["Authorization"];
    localStorage.removeItem("crypto_token");
  }
};

// Bootstrap auth from localStorage on module load so refreshes keep the session.
const existing = localStorage.getItem("crypto_token");
if (existing) client.defaults.headers.common["Authorization"] = `Bearer ${existing}`;

// Unwrap axios errors to a plain Error carrying the backend "message".
client.interceptors.response.use(
  (res) => res,
  (err) => {
    const message =
      err?.response?.data?.message ||
      err?.response?.data?.msg ||
      err?.message ||
      "Request failed";
    const wrapped = new Error(message);
    wrapped.status = err?.response?.status;
    return Promise.reject(wrapped);
  }
);

export default client;
