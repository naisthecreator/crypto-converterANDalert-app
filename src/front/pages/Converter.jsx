import { useEffect, useState } from "react";
import useGlobalReducer from "../hooks/useGlobalReducer";
import {
  listCoins,
  convert,
  listConversions,
  deleteConversion,
} from "../api/endpoints";

const FIAT_OPTIONS = ["usd", "eur", "gbp", "jpy", "mxn", "ars"];

export const Converter = () => {
  const { store, dispatch } = useGlobalReducer();
  const [amount, setAmount] = useState("1");
  const [fromCoin, setFromCoin] = useState("bitcoin");
  const [toCurrency, setToCurrency] = useState("usd");
  const [result, setResult] = useState(null);
  const [loadingConvert, setLoadingConvert] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (store.coins.length === 0) {
      listCoins("usd", 50)
        .then((coins) => dispatch({ type: "set_coins", payload: coins }))
        .catch((e) => setError(e.message));
    }
    listConversions()
      .then((items) => dispatch({ type: "set_conversions", payload: items }))
      .catch((e) => setError(e.message));
  }, [dispatch, store.coins.length]);

  const handleConvert = async (e) => {
    e.preventDefault();
    setError(null);
    setLoadingConvert(true);
    try {
      const conv = await convert(fromCoin, toCurrency, parseFloat(amount));
      setResult(conv);
      dispatch({ type: "add_conversion", payload: conv });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingConvert(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteConversion(id);
      dispatch({ type: "remove_conversion", payload: id });
    } catch (err) {
      dispatch({
        type: "set_toast",
        payload: { type: "error", message: err.message },
      });
    }
  };

  return (
    <div className="container">
      <h1 className="mb-4">Converter</h1>
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card shadow-sm mb-4">
        <div className="card-body">
          <form onSubmit={handleConvert} className="row g-3 align-items-end">
            <div className="col-md-3">
              <label className="form-label">Amount</label>
              <input
                type="number"
                min="0"
                step="any"
                className="form-control"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
            <div className="col-md-4">
              <label className="form-label">From</label>
              <select
                className="form-select"
                value={fromCoin}
                onChange={(e) => setFromCoin(e.target.value)}
              >
                {store.coins.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.symbol?.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label">To</label>
              <select
                className="form-select"
                value={toCurrency}
                onChange={(e) => setToCurrency(e.target.value)}
              >
                <optgroup label="Fiat">
                  {FIAT_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c.toUpperCase()}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Crypto">
                  {store.coins.slice(0, 20).map((c) => (
                    <option key={c.id} value={c.symbol}>
                      {c.symbol?.toUpperCase()} ({c.name})
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
            <div className="col-md-2">
              <button
                type="submit"
                className="btn btn-primary w-100"
                disabled={loadingConvert}
              >
                {loadingConvert ? "..." : "Convert"}
              </button>
            </div>
          </form>

          {result && (
            <div className="alert alert-success mt-4 mb-0">
              <strong>
                {result.amount} {result.from_coin.toUpperCase()}
              </strong>{" "}
              = {result.result.toLocaleString(undefined, { maximumFractionDigits: 8 })}{" "}
              {result.to_currency.toUpperCase()}
              <div className="small text-muted">
                Rate: 1 {result.from_coin.toUpperCase()} ={" "}
                {result.rate.toLocaleString(undefined, { maximumFractionDigits: 8 })}{" "}
                {result.to_currency.toUpperCase()}
              </div>
            </div>
          )}
        </div>
      </div>

      <h3 className="mb-3">Recent conversions</h3>
      {store.conversions.length === 0 ? (
        <p className="text-muted">No conversions yet.</p>
      ) : (
        <div className="table-responsive">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>When</th>
                <th>From</th>
                <th>To</th>
                <th className="text-end">Amount</th>
                <th className="text-end">Result</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {store.conversions.map((c) => (
                <tr key={c.id}>
                  <td>{new Date(c.created_at).toLocaleString()}</td>
                  <td>{c.from_coin.toUpperCase()}</td>
                  <td>{c.to_currency.toUpperCase()}</td>
                  <td className="text-end">{c.amount}</td>
                  <td className="text-end">
                    {c.result.toLocaleString(undefined, { maximumFractionDigits: 8 })}
                  </td>
                  <td className="text-end">
                    <button
                      className="btn btn-outline-danger btn-sm"
                      onClick={() => handleDelete(c.id)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
