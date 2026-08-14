"use client";

import { useState } from "react";
import Link from "next/link";
import styles from "./page.module.css";

const EMPTY_FORM = {
  destination_url: "",
  custom_alias: "",
  password: "",
  expires_at: "",
  max_clicks: "",
};

export default function Home() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setCopied(false);

    if (!form.destination_url) {
      setError("Please enter a destination URL.");
      return;
    }
    try {
      new URL(form.destination_url);
    } catch {
      setError("Please enter a valid URL (e.g. https://example.com).");
      return;
    }

    const payload = {
      destination_url: form.destination_url,
      custom_alias: form.custom_alias || undefined,
      password: form.password || undefined,
      expires_at: form.expires_at || undefined,
      max_clicks: form.max_clicks ? Number(form.max_clicks) : undefined,
    };

    setLoading(true);
    try {
      const res = await fetch("/api/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Something went wrong. Please try again.");
      }
      setResult(data);
      setForm(EMPTY_FORM);
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.short_url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy — please copy the URL manually.");
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand}>
          <span className={styles.brandMark}>⚡</span> LinkFlow
        </Link>
        <nav className={styles.nav}>
          <Link href="/dashboard" className={styles.navLink}>
            Dashboard
          </Link>
        </nav>
      </header>

      <main className={styles.main}>
        <section className={styles.hero}>
          <h1 className={styles.title}>Short links, made simple.</h1>
          <p className={styles.subtitle}>
            Create clean, shareable links with custom aliases, passwords, expiry
            dates, click limits, and built-in analytics.
          </p>
        </section>

        <section className={styles.card} aria-label="Create a short link">
          <h2 className={styles.cardTitle}>Create a short link</h2>
          <form onSubmit={handleSubmit} className={styles.form} noValidate>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="destination_url">
                Destination URL <span className={styles.required}>*</span>
              </label>
              <input
                id="destination_url"
                name="destination_url"
                type="url"
                className={styles.input}
                placeholder="https://example.com/very/long/path"
                value={form.destination_url}
                onChange={handleChange}
                disabled={loading}
                required
              />
            </div>

            <div className={styles.grid}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="custom_alias">
                  Custom alias <span className={styles.optional}>(optional)</span>
                </label>
                <input
                  id="custom_alias"
                  name="custom_alias"
                  type="text"
                  className={styles.input}
                  placeholder="my-link"
                  value={form.custom_alias}
                  onChange={handleChange}
                  disabled={loading}
                />
                <p className={styles.hint}>
                  Your short URL will be /{form.custom_alias || "my-link"}
                </p>
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="password">
                  Password <span className={styles.optional}>(optional)</span>
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  className={styles.input}
                  placeholder="Protect your link"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={handleChange}
                  disabled={loading}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="expires_at">
                  Expiry <span className={styles.optional}>(optional)</span>
                </label>
                <input
                  id="expires_at"
                  name="expires_at"
                  type="datetime-local"
                  className={styles.input}
                  value={form.expires_at}
                  onChange={handleChange}
                  disabled={loading}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="max_clicks">
                  Maximum clicks{" "}
                  <span className={styles.optional}>(optional)</span>
                </label>
                <input
                  id="max_clicks"
                  name="max_clicks"
                  type="number"
                  min="1"
                  step="1"
                  className={styles.input}
                  placeholder="e.g. 1000"
                  value={form.max_clicks}
                  onChange={handleChange}
                  disabled={loading}
                />
              </div>
            </div>

            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className={styles.submit}
              disabled={loading}
            >
              {loading ? "Creating…" : "Create Short Link"}
            </button>
          </form>
        </section>

        {result && (
          <section className={styles.card} aria-label="Your new short link">
            <h2 className={styles.cardTitle}>Your link is ready 🎉</h2>

            <div className={styles.resultUrlRow}>
              <a
                href={result.short_url}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.resultUrl}
              >
                {result.short_url}
              </a>
              <button
                type="button"
                onClick={handleCopy}
                className={styles.copyButton}
              >
                {copied ? "Copied!" : "Copy"}
              </button>
            </div>

            <div className={styles.resultGrid}>
              <div className={styles.qrWrap}>
                <img
                  src={`/api/links/${result.id}/qr`}
                  alt={`QR code for ${result.short_url}`}
                  width={160}
                  height={160}
                  className={styles.qr}
                />
              </div>

              <div className={styles.tokenBox}>
                <span className={styles.tokenLabel}>Edit token</span>
                <code className={styles.token}>{result.edit_token}</code>
                <p className={styles.tokenHint}>
                  You need this token to edit, delete, or view analytics for this
                  link.
                </p>
              </div>
            </div>

            <div className={styles.warning} role="alert">
              <strong>⚠️ Save this edit token now.</strong> It is shown only
              once and is required to edit or delete your link and to view its
              analytics. There is no way to recover it later.
            </div>

            {result.expires_at && (
              <p className={styles.meta}>
                Expires:{" "}
                <time dateTime={result.expires_at}>
                  {new Date(result.expires_at).toLocaleString()}
                </time>
              </p>
            )}
            {result.max_clicks && (
              <p className={styles.meta}>Max clicks: {result.max_clicks}</p>
            )}
          </section>
        )}
      </main>

      <footer className={styles.footer}>
        <span>
          Manage your links on the{" "}
          <Link href="/dashboard" className={styles.footerLink}>
            dashboard
          </Link>
          .
        </span>
      </footer>
    </div>
  );
}
