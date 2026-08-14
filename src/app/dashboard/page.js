"use client";

import { useState } from "react";
import Link from "next/link";
import styles from "./page.module.css";

const EMPTY_EDIT = {
  destination_url: "",
  expires_at: "",
  max_clicks: "",
};

// Convert a datetime-local value (or "") to an ISO string with timezone info,
// so the backend stores/compares it correctly. "" -> null (clears the value).
function toIso(value) {
  if (!value) return null;
  return new Date(value).toISOString();
}

// Convert an ISO timestamp to a local datetime-local input value.
function toDatetimeLocal(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

// Aggregate an array of click records by a key field.
function breakdown(clicks, key) {
  const counts = {};
  clicks.forEach((c) => {
    const k = c[key] || "Unknown";
    counts[k] = (counts[k] || 0) + 1;
  });
  return Object.entries(counts).sort((a, b) => b[1] - a[1]);
}

export default function Dashboard() {
  const [linkId, setLinkId] = useState("");
  const [editToken, setEditToken] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [data, setData] = useState(null);
  const [link, setLink] = useState(null); // full link row, refreshed on each PATCH

  const [edit, setEdit] = useState(EMPTY_EDIT);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState(null);

  function handleAccessChange(e) {
    const { name, value } = e.target;
    if (name === "link_id") setLinkId(value);
    if (name === "edit_token") setEditToken(value);
  }

  function handleEditChange(e) {
    const { name, value } = e.target;
    setEdit((prev) => ({ ...prev, [name]: value }));
  }

  async function loadDashboard(e) {
    e?.preventDefault();
    setError(null);
    setNotice(null);

    if (!linkId.trim() || !editToken.trim()) {
      setError("Please enter both the link ID and the edit token.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(
        `/api/links/${encodeURIComponent(linkId)}/analytics?edit_token=${encodeURIComponent(
          editToken
        )}`
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to load analytics.");
      }
      setData(json);
      setLink(null);
      setEdit({ ...EMPTY_EDIT, destination_url: json.destination_url || "" });
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
      setData(null);
      setLink(null);
    } finally {
      setLoading(false);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const payload = {
      edit_token: editToken,
      destination_url: edit.destination_url.trim() || undefined,
      expires_at: toIso(edit.expires_at),
      max_clicks: edit.max_clicks ? Number(edit.max_clicks) : null,
    };

    if (payload.destination_url) {
      try {
        new URL(payload.destination_url);
      } catch {
        setError("Please enter a valid destination URL.");
        return;
      }
    }
    if (payload.max_clicks !== null && payload.max_clicks !== undefined) {
      if (!Number.isInteger(payload.max_clicks) || payload.max_clicks < 1) {
        setError("Maximum clicks must be a whole number of at least 1.");
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/links/${encodeURIComponent(linkId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to update the link.");
      }
      setLink(json);
      setEdit({
        destination_url: json.destination_url || "",
        expires_at: toDatetimeLocal(json.expires_at),
        max_clicks: json.max_clicks ?? "",
      });
      setData((prev) =>
        prev
          ? { ...prev, destination_url: json.destination_url || prev.destination_url }
          : prev
      );
      setNotice("Link updated successfully.");
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive() {
    setError(null);
    setNotice(null);
    const next = !(link?.is_active ?? true);
    setSaving(true);
    try {
      const res = await fetch(`/api/links/${encodeURIComponent(linkId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ edit_token: editToken, is_active: next }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to update the link.");
      }
      setLink(json);
      setNotice(next ? "Link enabled." : "Link disabled.");
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    const confirmed = window.confirm(
      `Delete link "${linkId}"? This cannot be undone.`
    );
    if (!confirmed) return;

    setError(null);
    setNotice(null);
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/links/${encodeURIComponent(linkId)}?edit_token=${encodeURIComponent(
          editToken
        )}`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to delete the link.");
      }
      setData(null);
      setLink(null);
      setEdit(EMPTY_EDIT);
      setNotice("Link deleted.");
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  const devices = data ? breakdown(data.recent_clicks, "device") : [];
  const browsers = data ? breakdown(data.recent_clicks, "browser") : [];
  const days = data ? Object.entries(data.clicks_by_day || {}).sort() : [];
  const maxDay = days.length ? Math.max(...days.map(([, n]) => n)) : 1;
  const referrers = data ? Object.entries(data.top_referrers || {}) : [];

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand}>
          <span className={styles.brandMark}>⚡</span> LinkFlow
        </Link>
        <nav className={styles.nav}>
          <Link href="/" className={styles.navLink}>
            Home
          </Link>
        </nav>
      </header>

      <main className={styles.main}>
        <section className={styles.hero}>
          <h1 className={styles.title}>Dashboard</h1>
          <p className={styles.subtitle}>
            Enter your link ID and edit token to view analytics and manage your
            link.
          </p>
        </section>

        <section className={styles.card} aria-label="Access your link">
          <form onSubmit={loadDashboard} className={styles.accessForm}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="link_id">
                Link ID
              </label>
              <input
                id="link_id"
                name="link_id"
                type="text"
                className={styles.input}
                placeholder="e.g. abc123"
                value={linkId}
                onChange={handleAccessChange}
                disabled={loading}
                required
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="edit_token">
                Edit token
              </label>
              <input
                id="edit_token"
                name="edit_token"
                type="password"
                className={styles.input}
                placeholder="Paste your edit token"
                value={editToken}
                onChange={handleAccessChange}
                disabled={loading}
                required
              />
            </div>
            <button type="submit" className={styles.primaryButton} disabled={loading}>
              {loading ? "Loading…" : "Load analytics"}
            </button>
          </form>
        </section>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {notice && !error && (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        )}

        {data && (
          <>
            <section className={styles.card} aria-label="Link overview">
              <div className={styles.overview}>
                <div className={styles.overviewInfo}>
                  <p className={styles.overviewLabel}>Destination</p>
                  <a
                    href={data.destination_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.overviewUrl}
                  >
                    {data.destination_url}
                  </a>
                  <p className={styles.overviewMeta}>
                    Link ID: <code className={styles.inlineCode}>{data.link_id}</code>
                  </p>
                  <p className={styles.overviewMeta}>
                    Created:{" "}
                    <time dateTime={data.created_at}>
                      {new Date(data.created_at).toLocaleString()}
                    </time>
                  </p>
                  <p className={styles.overviewMeta}>
                    Status:{" "}
                    <span
                      className={
                        (link?.is_active ?? true) ? styles.badgeActive : styles.badgeInactive
                      }
                    >
                      {(link?.is_active ?? true) ? "Active" : "Disabled"}
                    </span>
                  </p>
                </div>
                <div className={styles.overviewStats}>
                  <div className={styles.stat}>
                    <span className={styles.statValue}>{data.total_clicks}</span>
                    <span className={styles.statLabel}>Total clicks</span>
                  </div>
                  <div className={styles.stat}>
                    <span className={styles.statValue}>
                      {data.recent_clicks?.length ?? 0}
                    </span>
                    <span className={styles.statLabel}>Recent clicks</span>
                  </div>
                </div>
                <div className={styles.overviewQr}>
                  <img
                    src={`/api/links/${data.link_id}/qr`}
                    alt={`QR code for ${data.link_id}`}
                    width={96}
                    height={96}
                    className={styles.qr}
                  />
                </div>
              </div>
            </section>

            <div className={styles.grid}>
              <section className={styles.card} aria-label="Clicks by day">
                <h2 className={styles.cardTitle}>Clicks by day</h2>
                {days.length === 0 ? (
                  <p className={styles.empty}>No clicks yet.</p>
                ) : (
                  <ul className={styles.barList}>
                    {days.map(([day, count]) => (
                      <li key={day} className={styles.barRow}>
                        <span className={styles.barLabel}>{day}</span>
                        <div className={styles.barTrack}>
                          <div
                            className={styles.barFill}
                            style={{
                              width: `${Math.max((count / maxDay) * 100, 4)}%`,
                            }}
                          />
                        </div>
                        <span className={styles.barCount}>{count}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className={styles.card} aria-label="Top referrers">
                <h2 className={styles.cardTitle}>Top referrers</h2>
                {referrers.length === 0 ? (
                  <p className={styles.empty}>No referrer data yet.</p>
                ) : (
                  <ul className={styles.list}>
                    {referrers.map(([ref, count]) => (
                      <li key={ref} className={styles.listRow}>
                        <span className={styles.listName} title={ref}>
                          {ref}
                        </span>
                        <span className={styles.listCount}>{count}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className={styles.card} aria-label="Devices">
                <h2 className={styles.cardTitle}>Devices</h2>
                {devices.length === 0 ? (
                  <p className={styles.empty}>No device data yet.</p>
                ) : (
                  <ul className={styles.list}>
                    {devices.map(([device, count]) => (
                      <li key={device} className={styles.listRow}>
                        <span className={styles.listName}>{device}</span>
                        <span className={styles.listCount}>{count}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className={styles.card} aria-label="Browsers">
                <h2 className={styles.cardTitle}>Browsers</h2>
                {browsers.length === 0 ? (
                  <p className={styles.empty}>No browser data yet.</p>
                ) : (
                  <ul className={styles.list}>
                    {browsers.map(([browser, count]) => (
                      <li key={browser} className={styles.listRow}>
                        <span className={styles.listName}>{browser}</span>
                        <span className={styles.listCount}>{count}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <section className={styles.card} aria-label="Recent clicks">
              <h2 className={styles.cardTitle}>Recent clicks</h2>
              {!data.recent_clicks?.length ? (
                <p className={styles.empty}>No clicks yet.</p>
              ) : (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>Referrer</th>
                        <th>Device</th>
                        <th>Browser</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recent_clicks.map((c, i) => (
                        <tr key={`${c.clicked_at}-${i}`}>
                          <td>
                            <time dateTime={c.clicked_at}>
                              {new Date(c.clicked_at).toLocaleString()}
                            </time>
                          </td>
                          <td title={c.referrer || undefined}>
                            {c.referrer || "Direct"}
                          </td>
                          <td>{c.device || "Unknown"}</td>
                          <td>{c.browser || "Unknown"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className={styles.card} aria-label="Manage link">
              <h2 className={styles.cardTitle}>Manage link</h2>
              <form onSubmit={handleSave} className={styles.editForm}>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="edit_destination">
                    Destination URL
                  </label>
                  <input
                    id="edit_destination"
                    name="destination_url"
                    type="url"
                    className={styles.input}
                    value={edit.destination_url}
                    onChange={handleEditChange}
                    disabled={saving}
                    required
                  />
                </div>
                <div className={styles.grid}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="edit_expiry">
                      Expiry <span className={styles.optional}>(blank = no expiry)</span>
                    </label>
                    <input
                      id="edit_expiry"
                      name="expires_at"
                      type="datetime-local"
                      className={styles.input}
                      value={edit.expires_at}
                      onChange={handleEditChange}
                      disabled={saving}
                    />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="edit_max_clicks">
                      Maximum clicks{" "}
                      <span className={styles.optional}>(blank = unlimited)</span>
                    </label>
                    <input
                      id="edit_max_clicks"
                      name="max_clicks"
                      type="number"
                      min="1"
                      step="1"
                      className={styles.input}
                      value={edit.max_clicks}
                      onChange={handleEditChange}
                      disabled={saving}
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className={styles.primaryButton}
                  disabled={saving}
                >
                  {saving ? "Saving…" : "Save changes"}
                </button>
              </form>

              <div className={styles.manageRow}>
                <button
                  type="button"
                  onClick={handleToggleActive}
                  className={styles.secondaryButton}
                  disabled={saving || deleting}
                >
                  {(link?.is_active ?? true) ? "Disable link" : "Enable link"}
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  className={styles.dangerButton}
                  disabled={saving || deleting}
                >
                  {deleting ? "Deleting…" : "Delete link"}
                </button>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className={styles.footer}>
        <span>
          Don&apos;t have a link yet?{" "}
          <Link href="/" className={styles.footerLink}>
            Create one
          </Link>
          .
        </span>
      </footer>
    </div>
  );
}
