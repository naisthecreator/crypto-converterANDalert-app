import { Link } from "react-router-dom";
import useGlobalReducer from "../hooks/useGlobalReducer";

export const Home = () => {
  const { store } = useGlobalReducer();

  return (
    <div className="container">
      <div className="p-5 mb-4 bg-dark text-white rounded-3 shadow-sm">
        <div className="container-fluid py-4">
          <h1 className="display-4 fw-bold">CryptoAlerts</h1>
          <p className="col-md-9 fs-5">
            Track crypto prices, convert between any coin pair, set custom
            price alerts, and get notified by email or SMS. Backed by CoinGecko
            data and a scheduler that checks prices every few minutes.
          </p>
          {store.token ? (
            <Link to="/dashboard" className="btn btn-primary btn-lg">
              Go to dashboard
            </Link>
          ) : (
            <>
              <Link to="/signup" className="btn btn-primary btn-lg me-2">
                Create an account
              </Link>
              <Link to="/login" className="btn btn-outline-light btn-lg">
                Login
              </Link>
            </>
          )}
        </div>
      </div>

      <div className="row g-4">
        <Feature
          title="Converter"
          body="Convert between 10,000+ coins and fiat currencies at live market rates."
        />
        <Feature
          title="Alerts"
          body="Set price triggers and get an email or SMS the moment the market moves."
        />
        <Feature
          title="Charts"
          body="See historical price action for any coin across multiple timeframes."
        />
      </div>
    </div>
  );
};

const Feature = ({ title, body }) => (
  <div className="col-md-4">
    <div className="card h-100 shadow-sm">
      <div className="card-body">
        <h5 className="card-title">{title}</h5>
        <p className="card-text text-muted">{body}</p>
      </div>
    </div>
  </div>
);
