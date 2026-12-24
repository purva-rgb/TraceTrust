import { useEffect, useRef, useState } from "react";
import { Bell, Box, History, LayoutDashboard, Menu, QrCode, Truck, UserRound, X } from "./Icons.jsx";
import { Brand } from "./Ui.jsx";
import { cleanName, roleLabel } from "../labels.js";

const NAV = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "products", label: "Products", icon: Box },
  { key: "supply", label: "Shipments", icon: Truck },
  { key: "verify", label: "Verify", icon: QrCode },
  { key: "alerts", label: "Alerts", icon: Bell },
  { key: "history", label: "History", icon: History },
  { key: "settings", label: "Account", icon: UserRound },
];

export default function Shell({ me, active, alertCount = 0, children }) {
  const [open, setOpen] = useState(false);
  const menuButton = useRef(null);

  useEffect(() => setOpen(false), [active]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      menuButton.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="shell">
      <aside className={`side ${open ? "open" : ""}`}>
        <div className="side-top">
          <a href="#/overview" aria-label="TraceTrust overview">
            <Brand />
          </a>
          <button
            ref={menuButton}
            type="button"
            className="menu-button"
            aria-expanded={open}
            aria-controls="main-menu"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X /> : <Menu />}
            {open ? "Close" : "Menu"}
          </button>
        </div>
        <div className="side-body" id="main-menu">
          <nav aria-label="Main">
            {NAV.map(({ key, label, icon: Icon }) => (
              <a key={key} href={`#/${key}`} aria-current={active === key ? "page" : undefined} onClick={() => setOpen(false)}>
                <Icon />
                {label}
                {key === "alerts" && alertCount > 0 ? (
                  <span className="count">
                    {alertCount}
                    <span className="sr-only"> open</span>
                  </span>
                ) : null}
              </a>
            ))}
          </nav>
          <p className="side-org">
            <strong>{cleanName(me?.organization_name || me?.username)}</strong>
            {roleLabel(me?.organization_type)}
          </p>
        </div>
      </aside>
      <main className="workspace">{children}</main>
    </div>
  );
}

export function PublicShell({ children, signIn = true }) {
  return (
    <div className="public">
      <header className="public-bar">
        <a href="#/" aria-label="TraceTrust home">
          <Brand />
        </a>
        {signIn ? (
          <a className="btn" href="#/login">
            Staff sign-in
          </a>
        ) : (
          <a className="btn" href="#/verify">
            Verify a laptop
          </a>
        )}
      </header>
      {children}
    </div>
  );
}
