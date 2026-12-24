import { useCallback, useEffect, useState } from "react";
import { api } from "./api.js";
import { openAlerts } from "./labels.js";
import Shell, { PublicShell } from "./components/Shell.jsx";
import AlertsPage from "./pages/AlertsPage.jsx";
import HistoryPage from "./pages/HistoryPage.jsx";
import HomePage from "./pages/HomePage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import OverviewPage from "./pages/OverviewPage.jsx";
import ProductsPage from "./pages/ProductsPage.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";
import SupplyPage from "./pages/SupplyPage.jsx";
import VerifyPage from "./pages/VerifyPage.jsx";

const TITLES = {
  overview: "Overview",
  products: "Products",
  verify: "Verify a laptop",
  supply: "Shipments",
  alerts: "Alerts",
  history: "History",
  settings: "Account",
};

function parseHash() {
  const raw = window.location.hash.replace(/^#/, "") || "/";
  const parts = raw.split("/").filter(Boolean);
  return { head: parts[0] || "", parts };
}

export default function App() {
  const [token, setToken] = useState(null);
  const [me, setMe] = useState(null);
  const [route, setRoute] = useState(parseHash);
  const [alertCount, setAlertCount] = useState(0);
  // Kept in memory only: a QR payload holds the secret token, so it never goes in the address.
  const [firstCode, setFirstCode] = useState("");

  useEffect(() => {
    const onHash = () => {
      setRoute(parseHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  function go(path) {
    window.location.hash = `#${path}`;
  }

  function login(nextToken, nextMe) {
    setToken(nextToken);
    setMe(nextMe);
    go("/overview");
  }

  function logout() {
    setToken(null);
    setMe(null);
    setAlertCount(0);
    go("/login");
  }

  const refreshAlerts = useCallback(() => {
    if (!token) return Promise.resolve();
    return api("/incidents", { token })
      .then((rows) => setAlertCount(openAlerts(rows).length))
      .catch(() => setAlertCount(0));
  }, [token]);

  useEffect(() => {
    refreshAlerts();
  }, [refreshAlerts, route.head]);

  const page = TITLES[route.head] ? route.head : "overview";
  const publicTitle = route.head === "verify" ? TITLES.verify : route.head === "" ? "" : "Staff sign-in";
  const title = token ? TITLES[page] : publicTitle;

  useEffect(() => {
    document.title = title ? `${title} | TraceTrust` : "TraceTrust: check a laptop's record";
  }, [title]);

  if (!token) {
    if (route.head === "verify") {
      return (
        <PublicShell>
          <main className="workspace">
            <VerifyPage initialCode={firstCode} onInitialCodeUsed={() => setFirstCode("")} />
          </main>
        </PublicShell>
      );
    }
    if (route.head === "") {
      return (
        <PublicShell>
          <HomePage
            onCheck={(code) => {
              setFirstCode(code);
              go("/verify");
            }}
          />
        </PublicShell>
      );
    }
    return <LoginPage onLogin={login} />;
  }

  let body = <OverviewPage token={token} me={me} />;
  if (page === "products") body = <ProductsPage token={token} me={me} creating={route.parts[1] === "new"} go={go} />;
  else if (page === "verify") body = <VerifyPage token={token} />;
  else if (page === "supply") body = <SupplyPage token={token} me={me} transferUid={route.parts[1]} go={go} />;
  else if (page === "alerts") body = <AlertsPage token={token} onChange={refreshAlerts} />;
  else if (page === "history") body = <HistoryPage token={token} productUid={route.parts[1]} />;
  else if (page === "settings") body = <SettingsPage me={me} onLogout={logout} />;

  return (
    <Shell me={me} active={page} alertCount={alertCount}>
      {body}
    </Shell>
  );
}
