import { useEffect } from "react";
import useGlobalReducer from "../hooks/useGlobalReducer";

export const Toast = () => {
  const { store, dispatch } = useGlobalReducer();
  const toast = store.toast;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => dispatch({ type: "clear_toast" }), 4000);
    return () => clearTimeout(t);
  }, [toast, dispatch]);

  if (!toast) return null;
  const cls =
    toast.type === "error"
      ? "alert alert-danger"
      : toast.type === "success"
      ? "alert alert-success"
      : "alert alert-info";

  return (
    <div
      className={`${cls} position-fixed`}
      style={{ top: 80, right: 20, zIndex: 2000, minWidth: 260 }}
      role="alert"
    >
      {toast.message}
      <button
        type="button"
        className="btn-close float-end"
        aria-label="Close"
        onClick={() => dispatch({ type: "clear_toast" })}
      />
    </div>
  );
};
