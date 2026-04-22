import { useEffect, useState } from "react";
import useGlobalReducer from "../hooks/useGlobalReducer";
import {
  listCoins,
  listAlerts,
  createAlert,
  updateAlert,
  deleteAlert,
  testAlert,
} from "../api/endpoints";

const emptyForm = {
  coin_id: "bitcoin",
  coin_symbol: "BTC",
  vs_currency: "usd",
  target_price: "",
  direction: "above",
};

export const Alerts = () => {
  const { store, dispatch } = useGlobalReducer();
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (store.coins.length === 0) {
      listCoins("usd", 50)
        .then((coins) => dispatch({ type: "set_coins", payload: coins }))
        .catch((e) => setError(e.message));
    }
    listAlerts()
      .then((alerts) => dispatch({ type: "set_alerts", payload: alerts }))
      .catch((e) => setError(e.message));
  }, [dispatch, store.coins.length]);

  const onCoinChange = (e) => {
    const id = e.target.value;
    const coin = store.coins.find((c) => c.id === id);
    setForm((f) => ({
      ...f,
      coin_id: id,
      coin_symbol: coin?.symbol?.toUpperCase() || "",
    }));
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        coin_id: form.coin_id,
        coin_symbol: form.coin_symbol,
        vs_currency: form.vs_currency,
        target_price: parseFloat(form.target_price),
        direction: form.direction,
      };
      if (editingId) {
        const updated = await updateAlert(editingId, payload);
        dispatch({ type: "update_alert", payload: updated });
        dispatch({
          type: "set_toast",
          payload: { type: "success", message: "Alert updated" },
        });
      } else {
        const created = await createAlert(payload);
        dispatch({ type: "add_alert", payload: created });
        dispatch({
          type: "set_toast",
          payload: { type: "success", message: "Alert created" },
        });
      }
      resetForm();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (alert) => {
    setEditingId(alert.id);
    setForm({
      coin_id: alert.coin_id,
      coin_symbol: alert.coin_symbol || "",
      vs_currency: alert.vs_currency,
      target_price: alert.target_price,
      direction: alert.direction,
    });
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this alert?")) return;
    try {
      await deleteAlert(id);
      dispatch({ type: "remove_alert", payload: id });
    } catch (err) {
      dispatch({
        type: "set_toast",
        payload: { type: "error", message: err.message },
      });
    }
  };

  const handleTest = async (id) => {
    try {
      await testAlert(id);
      dispatch({
        type: "set_toast",
        payload: { type: "success", message: "Test notification sent — check the server terminal" },
      });
    } catch (err) {
      dispatch({
        type: "set_toast",
        payload: { type: "error", message: err.message },
      });
    }
  };

  const handleToggle = async (alert) => {
    try {
      const updated = await updateAlert(alert.id, { is_active: !alert.is_active });
      dispatch({ type: "update_alert", payload: updated });
    } catch (err) {
      dispatch({
        type: "set_toast",
        payload: { type: "error", message: err.message },
      });
    }
  };

  return (
    <div className="container">
      <h1 className="mb-4">Price alerts</h1>
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card shadow-sm mb-4">
        <div className="card-header">
          {editingId ? "Edit alert" : "Create a new alert"}
        </div>
        <div className="card-body">
          <form onSubmit={handleSubmit} className="row g-3">
            <div className="col-md-4">
              <label className="form-label">Coin</label>
              <select
                className="form-select"
                value={form.coin_id}
                onChange={onCoinChange}
              >
                {store.coins.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.symbol?.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label">Currency</label>
              <select
                className="form-select"
                value={form.vs_currency}
                onChange={(e) =>
                  setForm((f) => ({ ...f, vs_currency: e.target.value }))
                }
              >
                <option value="usd">USD</option>
                <option value="eur">EUR</option>
                <option value="gbp">GBP</option>
                <option value="jpy">JPY</option>
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label">Direction</label>
              <select
                className="form-select"
                value={form.direction}
                onChange={(e) =>
                  setForm((f) => ({ ...f, direction: e.target.value }))
                }
              >
                <option value="above">Above</option>
                <option value="below">Below</option>
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label">Target price</label>
              <input
                type="number"
                min="0"
                step="any"
                className="form-control"
                value={form.target_price}
                onChange={(e) =>
                  setForm((f) => ({ ...f, target_price: e.target.value }))
                }
                required
              />
            </div>
            <div className="col-md-2 d-flex gap-2 align-items-end">
              <button
                type="submit"
                className="btn btn-primary flex-grow-1"
                disabled={submitting}
              >
                {editingId ? "Update" : "Create"}
              </button>
              {editingId && (
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={resetForm}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      {store.alerts.length === 0 ? (
        <p className="text-muted">You have no alerts yet.</p>
      ) : (
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Coin</th>
                <th>Condition</th>
                <th>Target</th>
                <th>Last price</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {store.alerts.map((a) => (
                <tr key={a.id} className={a.triggered_at ? "table-warning" : ""}>
                  <td>
                    <strong>{a.coin_symbol || a.coin_id.toUpperCase()}</strong>
                    <div className="small text-muted">{a.coin_id}</div>
                  </td>
                  <td>{a.direction}</td>
                  <td>
                    {a.target_price} {a.vs_currency.toUpperCase()}
                  </td>
                  <td>{a.last_price ? a.last_price.toFixed(4) : "—"}</td>
                  <td>
                    {a.triggered_at ? (
                      <span className="badge bg-warning text-dark">Triggered</span>
                    ) : a.is_active ? (
                      <span className="badge bg-success">Active</span>
                    ) : (
                      <span className="badge bg-secondary">Paused</span>
                    )}
                  </td>
                  <td className="text-end">
                    <button
                      className="btn btn-sm btn-outline-secondary me-1"
                      onClick={() => handleToggle(a)}
                      title={a.is_active ? "Pause" : "Activate"}
                    >
                      {a.is_active ? "Pause" : "Activate"}
                    </button>
                    <button
                      className="btn btn-sm btn-outline-info me-1"
                      onClick={() => handleTest(a.id)}
                      title="Send a test notification now"
                    >
                      Test
                    </button>
                    <button
                      className="btn btn-sm btn-outline-primary me-1"
                      onClick={() => handleEdit(a)}
                    >
                      Edit
                    </button>
                    <button
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => handleDelete(a.id)}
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
