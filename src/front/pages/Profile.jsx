import { useEffect, useState } from "react";
import useGlobalReducer from "../hooks/useGlobalReducer";
import { getMe, updateMe } from "../api/endpoints";

export const Profile = () => {
  const { store, dispatch } = useGlobalReducer();
  const [phone, setPhone] = useState("");
  const [channel, setChannel] = useState("email");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!store.user) {
      getMe()
        .then((u) => dispatch({ type: "set_user", payload: u }))
        .catch((e) => setError(e.message));
    }
  }, [store.user, dispatch]);

  useEffect(() => {
    if (store.user) {
      setPhone(store.user.phone || "");
      setChannel(store.user.notification_channel || "email");
    }
  }, [store.user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const user = await updateMe({ phone, notification_channel: channel });
      dispatch({ type: "set_user", payload: user });
      dispatch({
        type: "set_toast",
        payload: { type: "success", message: "Profile updated" },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (!store.user) {
    return <div className="container">Loading profile...</div>;
  }

  return (
    <div className="container" style={{ maxWidth: 560 }}>
      <h1 className="mb-4">Profile</h1>
      {error && <div className="alert alert-danger">{error}</div>}

      <dl className="row">
        <dt className="col-sm-4">Email</dt>
        <dd className="col-sm-8">{store.user.email}</dd>
        <dt className="col-sm-4">Member since</dt>
        <dd className="col-sm-8">
          {new Date(store.user.created_at).toLocaleDateString()}
        </dd>
      </dl>

      <hr />
      <h4 className="mb-3">Notification settings</h4>
      <form onSubmit={handleSubmit}>
        <div className="mb-3">
          <label className="form-label">Phone (for SMS)</label>
          <input
            type="tel"
            className="form-control"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+15551234567"
          />
        </div>
        <div className="mb-3">
          <label className="form-label">Preferred channel</label>
          <select
            className="form-select"
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
          >
            <option value="email">Email</option>
            <option value="sms">SMS</option>
          </select>
        </div>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving..." : "Save changes"}
        </button>
      </form>
    </div>
  );
};
