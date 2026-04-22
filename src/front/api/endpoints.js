import client from "./client";

// Auth
export const signup = (payload) => client.post("/signup", payload).then((r) => r.data);
export const login = (payload) => client.post("/login", payload).then((r) => r.data);
export const getMe = () => client.get("/me").then((r) => r.data);
export const updateMe = (payload) => client.put("/me", payload).then((r) => r.data);

// Password reset
export const requestPasswordReset = (email) =>
  client.post("/password-reset/request", { email }).then((r) => r.data);
export const confirmPasswordReset = (token, password) =>
  client.post("/password-reset/confirm", { token, password }).then((r) => r.data);

// Coins / market
export const listCoins = (vs_currency = "usd", per_page = 50) =>
  client
    .get("/coins", { params: { vs_currency, per_page } })
    .then((r) => r.data);
export const getPrice = (coin_id, vs_currency = "usd") =>
  client
    .get("/price", { params: { coin_id, vs_currency } })
    .then((r) => r.data);
export const getHistory = (coin_id, vs_currency = "usd", days = 7) =>
  client
    .get(`/history/${coin_id}`, { params: { vs_currency, days } })
    .then((r) => r.data);

// Converter
export const convert = (from_coin, to_currency, amount) =>
  client.post("/convert", { from_coin, to_currency, amount }).then((r) => r.data);
export const listConversions = () => client.get("/conversions").then((r) => r.data);
export const deleteConversion = (id) =>
  client.delete(`/conversions/${id}`).then((r) => r.data);

// Alerts CRUD
export const listAlerts = () => client.get("/alerts").then((r) => r.data);
export const createAlert = (payload) => client.post("/alerts", payload).then((r) => r.data);
export const updateAlert = (id, payload) =>
  client.put(`/alerts/${id}`, payload).then((r) => r.data);
export const deleteAlert = (id) => client.delete(`/alerts/${id}`).then((r) => r.data);
export const testAlert = (id) => client.post(`/alerts/${id}/test`).then((r) => r.data);
