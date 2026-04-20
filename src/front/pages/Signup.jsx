import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import useGlobalReducer from "../hooks/useGlobalReducer";
import { signup } from "../api/endpoints";
import { setAuthToken } from "../api/client";

export const Signup = () => {
  const { dispatch } = useGlobalReducer();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    email: "",
    password: "",
    phone: "",
    notification_channel: "email",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const update = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const payload = { ...form };
      if (!payload.phone) delete payload.phone;
      const data = await signup(payload);
      setAuthToken(data.token);
      dispatch({ type: "set_auth", payload: data });
      dispatch({
        type: "set_toast",
        payload: { type: "success", message: "Account created!" },
      });
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 460 }}>
      <h2 className="mb-4">Create account</h2>
      {error && <div className="alert alert-danger">{error}</div>}
      <form onSubmit={handleSubmit}>
        <div className="mb-3">
          <label className="form-label">Email</label>
          <input
            type="email"
            className="form-control"
            value={form.email}
            onChange={update("email")}
            required
            autoComplete="email"
          />
        </div>
        <div className="mb-3">
          <label className="form-label">Password</label>
          <input
            type="password"
            className="form-control"
            value={form.password}
            onChange={update("password")}
            required
            minLength={6}
            autoComplete="new-password"
          />
          <div className="form-text">At least 6 characters.</div>
        </div>
        <div className="mb-3">
          <label className="form-label">Phone number (optional, for SMS)</label>
          <input
            type="tel"
            className="form-control"
            placeholder="+15551234567"
            value={form.phone}
            onChange={update("phone")}
          />
        </div>
        <div className="mb-3">
          <label className="form-label">Notifications</label>
          <select
            className="form-select"
            value={form.notification_channel}
            onChange={update("notification_channel")}
          >
            <option value="email">Email</option>
            <option value="sms">SMS (phone required)</option>
          </select>
        </div>
        <button
          type="submit"
          className="btn btn-primary w-100"
          disabled={submitting}
        >
          {submitting ? "Creating account..." : "Sign up"}
        </button>
      </form>
      <div className="mt-3">
        Already have an account? <Link to="/login">Login</Link>
      </div>
    </div>
  );
};
