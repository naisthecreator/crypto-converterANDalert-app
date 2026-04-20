import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import useGlobalReducer from "../hooks/useGlobalReducer";
import { listCoins, listAlerts } from "../api/endpoints";

export const Dashboard = () => {
  const { store, dispatch } = useGlobalReducer();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([listCoins("usd", 10), listAlerts()])
      .then(([coins, alerts]) => {
        if (cancelled) return;
        dispatch({ type: "set_coins", payload: coins });
        dispatch({ type: "set_alerts", payload: alerts });
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [dispatch]);

  const activeAlerts = store.alerts.filter((a) => a.is_active).length;
  const triggered = store.alerts.filter((a) => a.triggered_at).length;

  return (
    <div className="container">
      <h1 className="mb-4">Dashboard</h1>
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row g-3 mb-4">
        <StatCard title="Active alerts" value={activeAlerts} to="/alerts" />
        <StatCard title="Triggered" value={triggered} to="/alerts" />
        <StatCard title="Top coins tracked" value={store.coins.length} to="/charts" />
      </div>

      <div className="card shadow-sm">
        <div className="card-header d-flex justify-content-between align-items-center">
          <span>Top 10 by market cap</span>
          <Link to="/charts" className="btn btn-sm btn-outline-primary">
            View charts
          </Link>
        </div>
        <div className="table-responsive">
          <table className="table table-hover mb-0 align-middle">
            <thead>
              <tr>
                <th>#</th>
                <th>Coin</th>
                <th className="text-end">Price (USD)</th>
                <th className="text-end">24h %</th>
                <th className="text-end">Market cap</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan="5" className="text-center py-4">
                    Loading...
                  </td>
                </tr>
              )}
              {!loading &&
                store.coins.map((c, idx) => (
                  <tr key={c.id}>
                    <td>{idx + 1}</td>
                    <td>
                      <img
                        src={c.image}
                        alt={c.symbol}
                        width="20"
                        height="20"
                        className="me-2"
                      />
                      {c.name}{" "}
                      <span className="text-muted text-uppercase">
                        {c.symbol}
                      </span>
                    </td>
                    <td className="text-end">
                      ${c.current_price?.toLocaleString()}
                    </td>
                    <td
                      className={
                        "text-end " +
                        ((c.price_change_percentage_24h || 0) >= 0
                          ? "text-success"
                          : "text-danger")
                      }
                    >
                      {(c.price_change_percentage_24h || 0).toFixed(2)}%
                    </td>
                    <td className="text-end">
                      ${(c.market_cap || 0).toLocaleString()}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ title, value, to }) => (
  <div className="col-md-4">
    <Link to={to} className="text-decoration-none">
      <div className="card shadow-sm text-dark">
        <div className="card-body">
          <div className="text-muted small">{title}</div>
          <div className="display-6 fw-bold">{value}</div>
        </div>
      </div>
    </Link>
  </div>
);
