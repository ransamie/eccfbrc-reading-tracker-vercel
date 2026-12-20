"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Sliders,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { CHOICE_TYPES, FIELD_TYPES, makeFieldId } from "@/lib/registrations/formSchema";
import { DEFAULT_EMAIL_TEMPLATES, EMAIL_PLACEHOLDERS } from "@/lib/registrations/emailTemplates";
import styles from "./RegistrationsAdmin.module.css";

const BATCH_SIZE = 15;

export default function RegistrationsAdmin() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState("");
  const [progress, setProgress] = useState(null);
  const [search, setSearch] = useState("");
  const [reminderMessage, setReminderMessage] = useState("");
  const [formDraft, setFormDraft] = useState(null);
  const [formDirty, setFormDirty] = useState(false);
  const [formSaving, setFormSaving] = useState(false);
  const [templatesDraft, setTemplatesDraft] = useState(null);
  const [templatesDirty, setTemplatesDirty] = useState(false);
  const [templatesSaving, setTemplatesSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/registrations", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || "Could not load registrations.");
      setData(json);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    fetch("/api/registrations/form", { cache: "no-store" })
      .then(res => res.json())
      .then(json => {
        if (json.ok && json.form) setFormDraft(json.form);
      })
      .catch(() => {});
    fetch("/api/registrations/email-templates", { cache: "no-store" })
      .then(res => res.json())
      .then(json => {
        if (json.ok && json.templates) setTemplatesDraft(json.templates);
      })
      .catch(() => {});
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const registrations = data?.registrations || [];

  const stats = useMemo(
    () => ({
      total: registrations.length,
      welcomed: registrations.filter(r => r.emailStatus === "Welcome sent").length,
      reminders: registrations.reduce((sum, r) => sum + (r.reminderCount || 0), 0),
      opens: registrations.reduce((sum, r) => sum + (r.openCount || 0), 0),
      unsubscribed: registrations.filter(r => r.unsubscribed).length,
    }),
    [registrations]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return registrations;
    return registrations.filter(r =>
      [r.name, r.email, r.phone, r.team, r.emailStatus].some(value => String(value || "").toLowerCase().includes(q))
    );
  }, [registrations, search]);

  const pendingWelcomeIds = () =>
    registrations.filter(r => !r.unsubscribed && r.email && r.emailStatus !== "Welcome sent").map(r => r.id);
  const allRecipientIds = () => registrations.filter(r => !r.unsubscribed && r.email).map(r => r.id);

  async function sendBatch(action, ids) {
    if (!ids.length) {
      setToast({ type: "warning", message: "Nobody is eligible for that email." });
      return;
    }
    setBusy(action);
    setProgress({ current: 0, total: ids.length });
    let sent = 0;
    let failed = 0;
    try {
      for (let i = 0; i < ids.length; i += BATCH_SIZE) {
        const chunk = ids.slice(i, i + BATCH_SIZE);
        const res = await fetch("/api/registrations/email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, ids: chunk, message: reminderMessage }),
        });
        const json = await res.json();
        if (!res.ok || !json.ok) throw new Error(json.error || "Sending failed.");
        sent += json.sent;
        failed += json.failed;
        setProgress({ current: Math.min(i + BATCH_SIZE, ids.length), total: ids.length });
      }
      setToast({
        type: failed ? "warning" : "success",
        message: `${sent} email${sent === 1 ? "" : "s"} sent${failed ? `, ${failed} failed` : ""}.`,
      });
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
      setProgress(null);
    }
  }

  function patchField(index, patch) {
    setFormDraft(draft => ({
      ...draft,
      fields: draft.fields.map((field, i) => (i === index ? { ...field, ...patch } : field)),
    }));
    setFormDirty(true);
  }

  function addField() {
    setFormDraft(draft => {
      const label = "New question";
      return {
        ...draft,
        fields: [
          ...draft.fields,
          {
            id: makeFieldId(label, draft.fields),
            type: "text",
            label,
            placeholder: "",
            help: "",
            required: false,
            enabled: true,
            locked: false,
            allowOther: false,
            options: [],
          },
        ],
      };
    });
    setFormDirty(true);
  }

  function removeField(index) {
    setFormDraft(draft => ({ ...draft, fields: draft.fields.filter((_, i) => i !== index) }));
    setFormDirty(true);
  }

  function moveField(index, delta) {
    setFormDraft(draft => {
      const target = index + delta;
      if (target < 0 || target >= draft.fields.length) return draft;
      const fields = [...draft.fields];
      [fields[index], fields[target]] = [fields[target], fields[index]];
      return { ...draft, fields };
    });
    setFormDirty(true);
  }

  async function saveForm() {
    if (!formDraft) return;
    setFormSaving(true);
    setError("");
    try {
      const res = await fetch("/api/registrations/form", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schema: formDraft }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || "Could not save the form.");
      setFormDraft(json.form);
      setFormDirty(false);
      setToast({ type: "success", message: "Registration form saved." });
    } catch (e) {
      setError(e.message);
    } finally {
      setFormSaving(false);
    }
  }

  async function saveTemplates() {
    if (!templatesDraft) return;
    setTemplatesSaving(true);
    setError("");
    try {
      const res = await fetch("/api/registrations/email-templates", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templates: templatesDraft }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || "Could not save email templates.");
      setTemplatesDraft(json.templates);
      setTemplatesDirty(false);
      setToast({ type: "success", message: "Email templates saved." });
    } catch (e) {
      setError(e.message);
    } finally {
      setTemplatesSaving(false);
    }
  }

  function patchTemplate(kind, patch) {
    setTemplatesDraft(draft => ({
      ...draft,
      [kind]: { ...draft[kind], ...patch },
    }));
    setTemplatesDirty(true);
  }

  function resetTemplates() {
    setTemplatesDraft({
      welcome: { ...DEFAULT_EMAIL_TEMPLATES.welcome },
      reminder: { ...DEFAULT_EMAIL_TEMPLATES.reminder },
    });
    setTemplatesDirty(true);
  }

  async function removeRegistration(reg) {
    if (!window.confirm(`Delete the registration for ${reg.name}? This cannot be undone.`)) return;
    try {
      const res = await fetch(`/api/registrations?id=${encodeURIComponent(reg.id)}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || "Delete failed.");
      setToast({ type: "success", message: "Registration deleted." });
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  function exportCsv() {
    const header = ["Name", "Email", "Phone", "Team", "Email status", "Welcome sent", "Reminders", "Opens", "Opened at", "Registered on", "Form answers"];
    const rows = registrations.map(r => [
      r.name, r.email, r.phone, r.team, r.emailStatus, r.welcomeSentAt, r.reminderCount, r.openCount, r.openedAt, r.timestamp,
      JSON.stringify(r.formData || {}),
    ]);
    const csv = [header, ...rows]
      .map(row => row.map(value => `"${String(value ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "registrations.csv";
    a.click();
  }

  return (
    <div className={styles.page}>
      <header className={styles.topbar}>
        <div className={styles.brand}>
          <a href="/" className={styles.backLink} title="Back to dashboard">
            <ArrowLeft size={16} />
          </a>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="ECCF" className={styles.brandLogo} />
          <div>
            <div className={styles.brandTitle}>
              Registrations &amp; Email
              <span className={styles.brandBadge}>Admin</span>
            </div>
            <div className={styles.brandSub}>Welcome emails, reminders and open tracking</div>
          </div>
        </div>

        <div className={styles.topActions}>
          <a className={styles.btn} href="/register" target="_blank" rel="noreferrer">
            <UserPlus size={15} /> Registration form
          </a>
          <button className={styles.btn} onClick={load} disabled={loading}>
            <RefreshCw size={15} className={loading ? styles.spin : ""} /> Refresh
          </button>
        </div>
      </header>

      <main className={styles.main}>
        {error && (
          <div className={`${styles.banner} ${styles.bannerError}`}>
            <AlertTriangle size={16} /> <span>{error}</span>
          </div>
        )}
        {data && !data.bridgeConfigured && (
          <div className={`${styles.banner} ${styles.bannerWarn}`}>
            <AlertTriangle size={16} />
            <span>
              The email bridge isn&apos;t configured, so registrations are saved but no mail can be sent. Set
              <code> APPS_SCRIPT_WEBHOOK_URL </code> and <code> APPS_SCRIPT_SECRET </code> in the environment, then redeploy.
            </span>
          </div>
        )}

        <section className={styles.statsGrid}>
          <Stat icon={Users} label="Registrants" value={stats.total} />
          <Stat icon={Mail} label="Welcome sent" value={stats.welcomed} />
          <Stat icon={Send} label="Reminders" value={stats.reminders} />
          <Stat icon={CheckCircle2} label="Email opens" value={stats.opens} />
          <Stat icon={AlertTriangle} label="Unsubscribed" value={stats.unsubscribed} />
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <h2 className={styles.panelTitle}><Sliders size={16} /> Registration form</h2>
            <div className={styles.sendActions}>
              <a className={styles.btn} href="/register" target="_blank" rel="noreferrer">
                <ExternalLink size={14} /> Preview
              </a>
              <button className={styles.btn} onClick={addField} disabled={!formDraft}>
                <Plus size={14} /> Add question
              </button>
              <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={saveForm} disabled={!formDirty || formSaving}>
                {formSaving ? <Loader2 size={14} className={styles.spin} /> : <Save size={14} />} Save form
              </button>
            </div>
          </div>

          {!formDraft ? (
            <div className={styles.empty}><Loader2 size={22} className={styles.spin} /><span>Loading form&hellip;</span></div>
          ) : (
            <div className={styles.formEditor}>
              <div className={styles.formMetaRow}>
                <label className={styles.miniLabel}>
                  Form title
                  <input className={styles.input} value={formDraft.title} onChange={e => { setFormDraft(d => ({ ...d, title: e.target.value })); setFormDirty(true); }} />
                </label>
                <label className={styles.miniLabel}>
                  Edition tag
                  <input
                    className={styles.input}
                    placeholder="e.g. 📖 January – March NT Edition"
                    value={formDraft.edition || ""}
                    onChange={e => { setFormDraft(d => ({ ...d, edition: e.target.value })); setFormDirty(true); }}
                  />
                </label>
                <label className={styles.miniLabel}>
                  Submit button
                  <input className={styles.input} value={formDraft.submitLabel} onChange={e => { setFormDraft(d => ({ ...d, submitLabel: e.target.value })); setFormDirty(true); }} />
                </label>
              </div>
              <p className={styles.formHint}>
                The edition tag sits at the top of <code>/register</code> and in welcome/reminder emails. Set it to the edition people are registering for — it does not follow the tracker&apos;s active edition.
              </p>
              <label className={styles.miniLabel}>
                Intro text
                <textarea className={styles.input} rows={2} value={formDraft.description} onChange={e => { setFormDraft(d => ({ ...d, description: e.target.value })); setFormDirty(true); }} />
              </label>

              <div className={styles.fieldList}>
                {formDraft.fields.map((field, index) => (
                  <div key={field.id} className={styles.fieldRow}>
                    <div className={styles.fieldRowTop}>
                      <span className={styles.fieldIndex}>{index + 1}</span>
                      <input className={styles.input} value={field.label} onChange={e => patchField(index, { label: e.target.value })} />
                      <select className={styles.input} value={field.type} onChange={e => patchField(index, { type: e.target.value })} disabled={field.locked}>
                        {FIELD_TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                      </select>
                      <div className={styles.fieldFlags}>
                        <label className={styles.toggle}>
                          <input type="checkbox" checked={field.required} disabled={field.locked} onChange={e => patchField(index, { required: e.target.checked })} /> Required
                        </label>
                        <label className={styles.toggle}>
                          <input type="checkbox" checked={field.enabled} disabled={field.locked} onChange={e => patchField(index, { enabled: e.target.checked })} /> Shown
                        </label>
                      </div>
                      <div className={styles.rowActions}>
                        <button className={styles.iconBtn} onClick={() => moveField(index, -1)} disabled={index === 0} title="Move up"><ArrowUp size={13} /></button>
                        <button className={styles.iconBtn} onClick={() => moveField(index, 1)} disabled={index === formDraft.fields.length - 1} title="Move down"><ArrowDown size={13} /></button>
                        <button className={styles.iconBtn} onClick={() => removeField(index)} disabled={field.locked} title={field.locked ? "Required field" : "Remove question"}><Trash2 size={13} /></button>
                      </div>
                    </div>

                    {!field.locked && field.type !== "checkbox" && (
                      <input
                        className={styles.input}
                        placeholder="Placeholder / helper text"
                        value={field.placeholder}
                        onChange={e => patchField(index, { placeholder: e.target.value })}
                      />
                    )}

                    {CHOICE_TYPES.has(field.type) && (
                      <div className={styles.fieldRowBottom}>
                        <input
                          className={styles.input}
                          placeholder="Options separated by commas (e.g. Yes, No, Maybe)"
                          value={field.options.join(", ")}
                          onChange={e => patchField(index, { options: e.target.value.split(",").map(s => s.trim()).filter(Boolean) })}
                        />
                        <label className={styles.toggle}>
                          <input type="checkbox" checked={field.allowOther} onChange={e => patchField(index, { allowOther: e.target.checked })} /> Allow &ldquo;Other&rdquo;
                        </label>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <h2 className={styles.panelTitle}><Mail size={16} /> Email templates</h2>
            <div className={styles.sendActions}>
              <button className={styles.btn} onClick={resetTemplates} disabled={!templatesDraft || templatesSaving}>
                <RotateCcw size={14} /> Reset to defaults
              </button>
              <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={saveTemplates} disabled={!templatesDirty || templatesSaving}>
                {templatesSaving ? <Loader2 size={14} className={styles.spin} /> : <Save size={14} />} Save templates
              </button>
            </div>
          </div>

          {!templatesDraft ? (
            <div className={styles.empty}><Loader2 size={22} className={styles.spin} /><span>Loading email templates&hellip;</span></div>
          ) : (
            <div className={styles.emailEditor}>
              <p className={styles.formHint}>
                Plain text: blank lines start new paragraphs, single new lines stay as line breaks, and <code>**bold**</code> makes text bold. Tokens in braces are filled in per recipient when sent, and changes apply to future emails.
              </p>
              <div className={styles.emailGrid}>
                {["welcome", "reminder"].map(kind => {
                  const tpl = templatesDraft[kind];
                  const label = kind === "welcome" ? "Welcome email" : "Reminder email";
                  const hint = kind === "welcome"
                    ? "Sent after a new registration and from Welcome to pending."
                    : "Sent from Reminder to everyone and the row send buttons.";
                  return (
                    <div key={kind} className={styles.templateCard}>
                      <div className={styles.templateHead}>
                        <strong>{label}</strong>
                        <span>{hint}</span>
                      </div>
                      <label className={styles.miniLabel}>
                        Subject
                        <input className={styles.input} value={tpl.subject} onChange={e => patchTemplate(kind, { subject: e.target.value })} />
                      </label>
                      <label className={styles.miniLabel}>
                        Header title
                        <input className={styles.input} value={tpl.heading} onChange={e => patchTemplate(kind, { heading: e.target.value })} />
                      </label>
                      <label className={styles.miniLabel}>
                        Body
                        <textarea
                          className={`${styles.input} ${styles.emailBody}`}
                          rows={kind === "welcome" ? 10 : 8}
                          value={tpl.body}
                          onChange={e => patchTemplate(kind, { body: e.target.value })}
                        />
                      </label>
                      <div className={styles.tokenList} aria-label={`${label} tokens`}>
                        {EMAIL_PLACEHOLDERS[kind].map(item => (
                          <span key={item.token} className={styles.token} title={item.label}>{item.token}</span>
                        ))}
                      </div>
                      {kind === "reminder" && (
                        <p className={styles.tokenNote}>
                          <code>{"{message}"}</code> becomes the optional note typed in Send emails &mdash; or a gentle nudge mentioning the edition when no note was typed. If you remove it from the body, a typed note is added at the end.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <h2 className={styles.panelTitle}><Send size={16} /> Send emails</h2>
          </div>
          <div className={styles.sendGrid}>
            <input
              className={styles.input}
              placeholder="Optional note to include in the reminder (fills {message})…"
              value={reminderMessage}
              onChange={e => setReminderMessage(e.target.value)}
              maxLength={200}
            />
            <div className={styles.sendActions}>
              <button
                className={`${styles.btn} ${styles.btnPrimary}`}
                disabled={Boolean(busy) || !data?.bridgeConfigured}
                onClick={() => sendBatch("welcome", pendingWelcomeIds())}
              >
                {busy === "welcome" ? <Loader2 size={15} className={styles.spin} /> : <Mail size={15} />} Welcome to pending
              </button>
              <button
                className={styles.btn}
                disabled={Boolean(busy) || !data?.bridgeConfigured}
                onClick={() => sendBatch("reminder", allRecipientIds())}
              >
                {busy === "reminder" ? <Loader2 size={15} className={styles.spin} /> : <Send size={15} />} Reminder to everyone
              </button>
              <button className={styles.btn} onClick={exportCsv} disabled={!registrations.length}>
                <Download size={15} /> Export CSV
              </button>
            </div>
          </div>

          {progress && (
            <div className={styles.progressWrap}>
              <div className={styles.progressText}>Sending {progress.current} of {progress.total}&hellip;</div>
              <div className={styles.progressBar}>
                <div className={styles.progressFill} style={{ width: `${progress.total ? (progress.current / progress.total) * 100 : 0}%` }} />
              </div>
            </div>
          )}
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <h2 className={styles.panelTitle}><Users size={16} /> Registrants</h2>
            <input className={styles.search} placeholder="Search name, email, team&hellip;" value={search} onChange={e => setSearch(e.target.value)} />
          </div>

          {loading && !registrations.length ? (
            <div className={styles.empty}><Loader2 size={24} className={styles.spin} /><span>Loading registrations&hellip;</span></div>
          ) : filtered.length === 0 ? (
            <div className={styles.empty}>
              <UserPlus size={28} />
              <strong>{registrations.length ? "No matches" : "No registrations yet"}</strong>
              <span>{registrations.length ? "Try another search." : "Share the registration form to get started."}</span>
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Contact</th>
                    <th>Team</th>
                    <th>Email status</th>
                    <th>Opens</th>
                    <th>More answers</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(reg => (
                    <tr key={reg.id}>
                      <td className={styles.nameCell}>{reg.name}</td>
                      <td>
                        <div>{reg.email}</div>
                        <div className={styles.muted}>{reg.phone}</div>
                      </td>
                      <td>{reg.team || <span className={styles.muted}>Unassigned</span>}</td>
                      <td>
                        <span className={reg.emailStatus === "Welcome sent" ? styles.chipOk : reg.emailStatus.startsWith("Failed") || reg.emailStatus.startsWith("Welcome failed") ? styles.chipError : styles.chip}>
                          {reg.emailStatus || "Pending"}
                        </span>
                      </td>
                      <td>
                        {reg.openCount}
                        {reg.openedAt ? <div className={styles.muted}>{new Date(reg.openedAt).toLocaleDateString()}</div> : null}
                      </td>
                      <td>
                        {Object.keys(reg.formData || {}).length ? (
                          <details>
                            <summary className={styles.answersSummary}>{Object.keys(reg.formData).length} answers</summary>
                            <div className={styles.answersList}>
                              {Object.entries(reg.formData).map(([key, value]) => (
                                <span key={key}><b>{key}:</b> {Array.isArray(value) ? value.join(", ") : String(value)}</span>
                              ))}
                            </div>
                          </details>
                        ) : (
                          <span className={styles.muted}>None</span>
                        )}
                      </td>
                      <td>
                        <div className={styles.rowActions}>
                          <button
                            className={styles.iconBtn}
                            title="Resend welcome email"
                            disabled={Boolean(busy) || !data?.bridgeConfigured || reg.unsubscribed}
                            onClick={() => sendBatch("welcome", [reg.id])}
                          >
                            <Mail size={14} />
                          </button>
                          <button
                            className={styles.iconBtn}
                            title="Send reminder"
                            disabled={Boolean(busy) || !data?.bridgeConfigured || reg.unsubscribed}
                            onClick={() => sendBatch("reminder", [reg.id])}
                          >
                            <Send size={14} />
                          </button>
                          <button
                            className={`${styles.iconBtn} ${styles.iconDanger}`}
                            title="Delete registration"
                            onClick={() => removeRegistration(reg)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {toast && (
        <div className={`${styles.toast} ${toast.type === "warning" ? styles.toastWarn : ""}`}>
          {toast.type === "warning" ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
          {toast.message}
        </div>
      )}
    </div>
  );
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className={styles.stat}>
      <Icon size={16} />
      <div>
        <div className={styles.statLabel}>{label}</div>
        <div className={styles.statValue}>{value}</div>
      </div>
    </div>
  );
}
