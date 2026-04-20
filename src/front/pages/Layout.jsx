import { useEffect } from "react";
import { Outlet } from "react-router-dom/dist";
import ScrollToTop from "../components/ScrollToTop";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { Toast } from "../components/Toast";
import useGlobalReducer from "../hooks/useGlobalReducer";
import { setAuthToken } from "../api/client";
import { getMe } from "../api/endpoints";

export const Layout = () => {
  const { store, dispatch } = useGlobalReducer();

  // Rehydrate the user from the token on first load / refresh.
  useEffect(() => {
    if (store.token && !store.user) {
      setAuthToken(store.token);
      getMe()
        .then((user) => dispatch({ type: "set_user", payload: user }))
        .catch(() => {
          setAuthToken(null);
          dispatch({ type: "logout" });
        });
    }
  }, [store.token, store.user, dispatch]);

  return (
    <ScrollToTop>
      <div className="d-flex flex-column min-vh-100">
        <Navbar />
        <Toast />
        <main className="flex-grow-1 py-4">
          <Outlet />
        </main>
        <Footer />
      </div>
    </ScrollToTop>
  );
};
