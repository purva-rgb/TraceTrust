import { useState } from "react";
import { api } from "../api.js";
import { PublicShell } from "../components/Shell.jsx";
import { ErrorNote } from "../components/Ui.jsx";

export default function LoginPage({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("MANUFACTURER");
  const [organizationName, setOrganizationName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const registering = mode === "register";

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (registering) {
        await api("/auth/register", {
          method: "POST",
          body: { email, password, role, organization_name: organizationName },
        });
      }
      const tokenRes = await api("/auth/login", {
        method: "POST",
        body: { email, password },
      });
      const me = await api("/auth/me", { token: tokenRes.access_token });
      onLogin(tokenRes.access_token, me);
    } catch (err) {
      setError(err.message || "Sign-in failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function switchMode() {
    setError("");
    setMode(registering ? "login" : "register");
  }

  return (
    <PublicShell signIn={false}>
      <main className="carton signin">
        <div className="tape" aria-hidden="true">
          <span>Do not accept if this seal is broken</span>
          <span>Do not accept if this seal is broken</span>
        </div>
        <form className="label" onSubmit={submit}>
          <h1>{registering ? "Register your organization" : "Staff sign-in"}</h1>
          <ErrorNote>{error}</ErrorNote>
          {registering ? (
            <>
              <label className="field">
                Organization name
                <input value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} autoComplete="organization" required />
              </label>
              <label className="field">
                Role in the supply chain
                <select value={role} onChange={(event) => setRole(event.target.value)}>
                  <option value="MANUFACTURER">Manufacturer</option>
                  <option value="DISTRIBUTOR">Distributor</option>
                  <option value="RETAILER">Retailer</option>
                </select>
              </label>
            </>
          ) : null}
          <label className="field">
            Email
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
          </label>
          <label className="field">
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={registering ? "new-password" : "current-password"}
              minLength={registering ? 8 : 1}
              aria-describedby={registering ? "password-help" : undefined}
              required
            />
          </label>
          {registering ? (
            <p className="small" id="password-help">
              At least 8 characters.
            </p>
          ) : null}
          <button className="btn primary wide" type="submit" disabled={busy}>
            {busy ? "Please wait…" : registering ? "Create account" : "Sign in"}
          </button>
          <p className="signin-switch">
            {registering ? "Already registered?" : "New organization?"}{" "}
            <button type="button" className="link" onClick={switchMode}>
              {registering ? "Sign in" : "Create an account"}
            </button>
          </p>
          <p className="small">You are signed out when you reload or close this tab.</p>
        </form>
      </main>
    </PublicShell>
  );
}
