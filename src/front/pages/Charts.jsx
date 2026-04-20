import { useEffect, useMemo, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import useGlobalReducer from "../hooks/useGlobalReducer";
import { listCoins, getHistory } from "../api/endpoints";

const RANGES = [
  { label: "1D", days: 1 },
  { label: "7D", days: 7 },
  { label: "30D", days: 30 },
  { label: "90D", days: 90 },
  { label: "1Y", days: 365 },
];

export const Charts = () => {
  const { store, dispatch } = useGlobalReducer();
  const [coinId, setCoinId] = useState("bitcoin");
  const [vsCurrency, setVsCurrency] = useState("usd");
  const [days, setDays] = useState(7);
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (store.coins.length === 0) {
      listCoins("usd", 50)
        .then((coins) => dispatch({ type: "set_coins", payload: coins }))
        .catch((e) => setError(e.message));
    }
  }, [dispatch, store.coins.length]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    getHistory(coinId, vsCurrency, days)
      .then((data) => !cancelled && setHistory(data))
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [coinId, vsCurrency, days]);

  const data = useMemo(() => {
    if (!history?.prices) return [];
    return history.prices.map(([ts, price]) => ({
      time: new Date(ts).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        hour: days <= 1 ? "2-digit" : undefined,
      }),
      price,
    }));
  }, [history, days]);

  const coin = store.coins.find((c) => c.id === coinId);

  return (
    <div className="container">
      <h1 className="mb-4">Price charts</h1>
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row g-3 mb-4">
        <div className="col-md-5">
          <label className="form-label">Coin</label>
          <select
            className="form-select"
            value={coinId}
            onChange={(e) => setCoinId(e.target.value)}
          >
            {store.coins.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.symbol?.toUpperCase()})
              </option>
            ))}
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label">Currency</label>
          <select
            className="form-select"
            value={vsCurrency}
            onChange={(e) => setVsCurrency(e.target.value)}
          >
            <option value="usd">USD</option>
            <option value="eur">EUR</option>
            <option value="gbp">GBP</option>
            <option value="jpy">JPY</option>
          </select>
        </div>
        <div className="col-md-4">
          <label className="form-label">Range</label>
          <div className="btn-group w-100" role="group">
            {RANGES.map((r) => (
              <button
                key={r.days}
                type="button"
                className={
                  "btn btn-outline-primary" + (days === r.days ? " active" : "")
                }
                onClick={() => setDays(r.days)}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {coin && (
        <div className="d-flex align-items-center mb-3">
          <img src={coin.image} alt={coin.symbol} width="32" className="me-2" />
          <h3 className="mb-0">
            {coin.name}{" "}
            <small className="text-muted">
              {coin.symbol?.toUpperCase()}
            </small>
          </h3>
          <span className="ms-auto h4 mb-0">
            ${coin.current_price?.toLocaleString()}
          </span>
        </div>
      )}

      <div className="card shadow-sm">
        <div className="card-body" style={{ height: 420 }}>
          {loading ? (
            <div className="text-center py-5">Loading chart...</div>
          ) : data.length === 0 ? (
            <div className="text-center py-5 text-muted">
              No data available for this range.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="time" minTickGap={20} />
                <YAxis domain={["auto", "auto"]} tickFormatter={(v) => `${v}`} />
                <Tooltip
                  formatter={(value) => [
                    value.toLocaleString(undefined, { maximumFractionDigits: 6 }),
                    vsCurrency.toUpperCase(),
                  ]}
                />
                <Line
                  type="monotone"
                  dataKey="price"
                  stroke="#0d6efd"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
};
