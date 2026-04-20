export const initialStore = () => ({
  token: localStorage.getItem("crypto_token") || null,
  user: null,
  coins: [],
  alerts: [],
  conversions: [],
  toast: null, // { type: "success" | "error" | "info", message: string }
});

export default function storeReducer(store, action = {}) {
  switch (action.type) {
    case "set_auth":
      return { ...store, token: action.payload.token, user: action.payload.user };

    case "set_user":
      return { ...store, user: action.payload };

    case "logout":
      return { ...store, token: null, user: null, alerts: [], conversions: [] };

    case "set_coins":
      return { ...store, coins: action.payload };

    case "set_alerts":
      return { ...store, alerts: action.payload };

    case "add_alert":
      return { ...store, alerts: [action.payload, ...store.alerts] };

    case "update_alert":
      return {
        ...store,
        alerts: store.alerts.map((a) =>
          a.id === action.payload.id ? action.payload : a
        ),
      };

    case "remove_alert":
      return {
        ...store,
        alerts: store.alerts.filter((a) => a.id !== action.payload),
      };

    case "set_conversions":
      return { ...store, conversions: action.payload };

    case "add_conversion":
      return {
        ...store,
        conversions: [action.payload, ...store.conversions],
      };

    case "remove_conversion":
      return {
        ...store,
        conversions: store.conversions.filter((c) => c.id !== action.payload),
      };

    case "set_toast":
      return { ...store, toast: action.payload };

    case "clear_toast":
      return { ...store, toast: null };

    default:
      return store;
  }
}
