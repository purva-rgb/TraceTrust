import { AlertTriangle, CheckCircle2 } from "./Icons.jsx";

export function PageHeader({ title, children, actions }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {children ? <p>{children}</p> : null}
      </div>
      {actions ? <div className="actions">{actions}</div> : null}
    </header>
  );
}

export function ErrorNote({ children }) {
  if (!children) return null;
  return (
    <p className="note bad" role="alert">
      <AlertTriangle />
      <span>{children}</span>
    </p>
  );
}

export function InfoNote({ children }) {
  if (!children) return null;
  return (
    <p className="note" role="status">
      <CheckCircle2 />
      <span>{children}</span>
    </p>
  );
}

export function Status({ tone = "", children }) {
  return <span className={`status ${tone}`}>{children}</span>;
}

export function Empty({ title, children }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      {children ? <p>{children}</p> : null}
    </div>
  );
}

export function Brand() {
  return (
    <span className="brand">
      <img src="/favicon.svg" alt="" width="30" height="30" />
      TraceTrust
    </span>
  );
}
