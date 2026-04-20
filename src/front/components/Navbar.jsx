import { Link, NavLink, useNavigate } from "react-router-dom";
import useGlobalReducer from "../hooks/useGlobalReducer";
import { setAuthToken } from "../api/client";

const linkClass = ({ isActive }) =>
  "nav-link" + (isActive ? " active fw-bold" : "");

export const Navbar = () => {
  const { store, dispatch } = useGlobalReducer();
  const navigate = useNavigate();

  const handleLogout = () => {
    setAuthToken(null);
    dispatch({ type: "logout" });
    dispatch({ type: "set_toast", payload: { type: "info", message: "Logged out" } });
    navigate("/login");
  };

  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-dark">
      <div className="container">
        <Link to="/" className="navbar-brand">
          <span role="img" aria-label="crypto">🪙</span> CryptoAlerts
        </Link>
        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#mainNav"
          aria-controls="mainNav"
          aria-expanded="false"
          aria-label="Toggle navigation"
        >
          <span className="navbar-toggler-icon" />
        </button>
        <div className="collapse navbar-collapse" id="mainNav">
          <ul className="navbar-nav me-auto">
            {store.token && (
              <>
                <li className="nav-item">
                  <NavLink to="/dashboard" className={linkClass}>Dashboard</NavLink>
                </li>
                <li className="nav-item">
                  <NavLink to="/converter" className={linkClass}>Converter</NavLink>
                </li>
                <li className="nav-item">
                  <NavLink to="/alerts" className={linkClass}>Alerts</NavLink>
                </li>
                <li className="nav-item">
                  <NavLink to="/charts" className={linkClass}>Charts</NavLink>
                </li>
                <li className="nav-item">
                  <NavLink to="/profile" className={linkClass}>Profile</NavLink>
                </li>
              </>
            )}
          </ul>
          <ul className="navbar-nav">
            {!store.token ? (
              <>
                <li className="nav-item">
                  <NavLink to="/login" className={linkClass}>Login</NavLink>
                </li>
                <li className="nav-item">
                  <NavLink to="/signup" className={linkClass}>Sign up</NavLink>
                </li>
              </>
            ) : (
              <li className="nav-item d-flex align-items-center">
                <span className="navbar-text me-3 d-none d-lg-inline">
                  {store.user?.email}
                </span>
                <button className="btn btn-outline-light btn-sm" onClick={handleLogout}>
                  Logout
                </button>
              </li>
            )}
          </ul>
        </div>
      </div>
    </nav>
  );
};
