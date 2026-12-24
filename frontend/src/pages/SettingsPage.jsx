import { PageHeader } from "../components/Ui.jsx";
import { checkLabel, cleanName, roleLabel } from "../labels.js";

export default function SettingsPage({ me, onLogout }) {
  const rows = [
    ["Organization", cleanName(me?.organization_name)],
    ["Role", roleLabel(me?.organization_type)],
    ["Email", me?.email || me?.username],
    ["Account", me?.status && checkLabel(me.status)],
    ["Organization status", me?.organization_status && checkLabel(me.organization_status)],
  ];

  return (
    <>
      <PageHeader
        title="Account"
        actions={
          <button className="btn" type="button" onClick={onLogout}>
            Sign out
          </button>
        }
      />
      <section className="panel narrow">
        <dl className="facts">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value || "Not set"}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
