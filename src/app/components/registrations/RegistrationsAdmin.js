"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Download,
  Loader2,
  Mail,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { DEFAULT_EMAIL_TEMPLATES, EMAIL_PLACEHOLDERS } from "@/lib/registrations/emailTemplates";
import { richTextToPlain } from "@/lib/registrations/richText";
import RegistrationFormBuilder from "./RegistrationFormBuilder";
import styles from "./RegistrationsAdmin.module.css";

const BATCH_SIZE = 15;

const ROLE_OPTIONS = ["Member", "Team Leader", "Assistant Leader"];

function roleOf(registration) {
  const role = String(registration?.role || "").trim();
  return ROLE_OPTIONS.includes(role) ? role : "Member";
}

function roleBadgeClass(role, styles) {
  if (role === "Team Leader") return styles.roleLeader;
  if (role === "Assistant Leader") return styles.roleAssistant;
  return styles.roleMember;
}

const TABS = [
  { id: "form", label: "Form", icon: ClipboardList },
  { id: "emails", label: "Emails", icon: Mail },
  { id: "registrants", label: "Registrants", icon: Users },
];

export default function RegistrationsAdmin() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState("");
  const [progress, setProgress] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [roleSavingId, setRoleSavingId] = useState("");
  const [answersFilter, setAnswersFilter] = useState("all");
  const [selectedQuestion, setSelectedQuestion] = useState("");
  const [reminderMessage, setReminderMessage] = useState("");
  const [formDraft, setFormDraft] = useState(null);
  const [formDirty, setFormDirty] = useState(false);
  const [formSaving, setFormSaving] = useState(false);
  const [templatesDraft, setTemplatesDraft] = useState(null);
  const [templatesDirty, setTemplatesDirty] = useState(false);
  const [templatesSaving, setTemplatesSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("form");

  function handleTabKeyDown(event, index) {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % TABS.length;
    if (event.key === "ArrowLeft") next = (index - 1 + TABS.length) % TABS.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = TABS.length - 1;
    setActiveTab(TABS[next].id);
    const tab = document.getElementById(`reg-tab-${TABS[next].id}`);
    if (tab) tab.focus();
  }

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

  async function updateRegistrantRole(id, newRole) {
    setRoleSavingId(id);
    setError("");
    try {
      const res = await fetch("/api/registrations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, patch: { role: newRole } }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || "Failed to update role");
      const savedRole = json.registration?.role || newRole;
      setData(prev => ({
        ...prev,
        registrations: prev.registrations.map(r => r.id === id ? { ...r, role: savedRole } : r)
      }));
      setToast({ type: "success", message: `Updated designation to ${savedRole}.` });
    } catch (e) {
      setError(e.message);
    } finally {
      setRoleSavingId("");
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return registrations.filter(r => {
      if (statusFilter === "opened" && (r.openCount || 0) === 0) return false;
      if (statusFilter === "unopened" && (r.openCount || 0) > 0) return false;
      if (statusFilter === "pending" && r.emailStatus === "Welcome sent") return false;
      if (statusFilter === "welcomed" && r.emailStatus !== "Welcome sent") return false;
      if (statusFilter === "unsubscribed" && !r.unsubscribed) return false;

      const role = roleOf(r);
      if (roleFilter === "leader" && role !== "Team Leader") return false;
      if (roleFilter === "assistant" && role !== "Assistant Leader") return false;
      if (roleFilter === "member" && role !== "Member") return false;
      if (roleFilter === "unassigned" && (String(r.team || "").trim() || String(r.status || "").toLowerCase() === "inactive")) return false;

      const answerKeys = Object.keys(r.formData || {});
      if (answersFilter === "has_answers" && answerKeys.length === 0) return false;
      if (answersFilter === "no_answers" && answerKeys.length > 0) return false;

      if (!q) return true;
      const baseMatch = [r.name, r.email, r.phone, r.team, r.role, r.emailStatus].some(value =>
        String(value || "").toLowerCase().includes(q)
      );
      if (baseMatch) return true;
      return Object.values(r.formData || {}).some(val =>
        (Array.isArray(val) ? val.join(" ") : String(val || "")).toLowerCase().includes(q)
      );
    });
  }, [registrations, search, statusFilter, roleFilter, answersFilter]);

  // Stored answers are keyed by field id; show the question labels the
  // registrant actually saw instead of ids like "new_question_2_copy".
  const fieldLabels = useMemo(() => {
    const map = new Map();
    for (const field of formDraft?.fields || []) {
      map.set(field.id, richTextToPlain(field.label) || field.id);
    }
    return map;
  }, [formDraft]);

  const answerLabel = key => {
    const isOther = key.endsWith("__other");
    const base = isOther ? key.slice(0, -"__other".length) : key;
    const known = fieldLabels.get(base);
    const pretty = base.replace(/[_-]+/g, " ").trim();
    const fallback = pretty ? pretty.charAt(0).toUpperCase() + pretty.slice(1) : base;
    return `${known || fallback}${isOther ? " (other)" : ""}`;
  };

  const answerEntries = formData => {
    const order = new Map((formDraft?.fields || []).map((field, index) => [field.id, index]));
    return Object.entries(formData || {}).sort((a, b) => {
      const ia = order.has(a[0]) ? order.get(a[0]) : Number.MAX_SAFE_INTEGER;
      const ib = order.has(b[0]) ? order.get(b[0]) : Number.MAX_SAFE_INTEGER;
      return ia - ib;
    });
  };

  const answersCountLabel = count => `${count} answer${count === 1 ? "" : "s"}`;

  const pendingWelcomeIds = () =>
    registrations.filter(r => !r.unsubscribed && r.email && r.emailStatus !== "Welcome sent").map(r => r.id);
  const unopenedIds = () =>
    registrations.filter(r => !r.unsubscribed && r.email && (r.openCount || 0) === 0).map(r => r.id);
  const allRecipientIds = () => registrations.filter(r => !r.unsubscribed && r.email).map(r => r.id);

  const questionOptions = useMemo(() => {
    const keys = new Set((formDraft?.fields || []).map(f => f.id));
    for (const r of registrations) {
      for (const k of Object.keys(r.formData || {})) keys.add(k);
    }
    return Array.from(keys).map(key => ({ key, label: answerLabel(key) }));
  }, [formDraft, registrations]);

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
        if (i + BATCH_SIZE < ids.length) {
          await new Promise(resolve => setTimeout(resolve, 1500));
        }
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
    const header = ["Name", "Email", "Phone", "Team", "Designation", "Email status", "Welcome sent", "Reminders", "Opens", "Opened at", "Registered on", "Form answers"];
    const rows = registrations.map(r => [
      r.name, r.email, r.phone, r.team, roleOf(r), r.emailStatus, r.welcomeSentAt, r.reminderCount, r.openCount, r.openedAt, r.timestamp,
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
          <button className={styles.btn} onClick={async () => {
            setError("");
            setToast({ type: "info", message: "Syncing teams…" });
            try {
              const res = await fetch("/api/registrations/sync", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
              });
              const json = await res.json();
              if (!res.ok || !json.ok) throw new Error(json.error || "Sync failed");
              setToast({ type: json.synced > 0 ? "success" : "warning", message: `${json.synced} team${json.synced === 1 ? "" : "s"} synced.` });
            } catch (e) {
              setToast({ type: "error", message: e.message || "Sync failed." });
            } finally {
              setTimeout(() => setToast(null), 5000);
            }
          }}>
            <RefreshCw size={15} /> Sync Teams
          </button>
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
              Email sending isn&apos;t configured, so registrations are saved but no mail can be sent. Set
              <code> RESEND_API_KEY </code> in the environment, then redeploy.
            </span>
          </div>
        )}

        <div className={styles.tabs} role="tablist" aria-label="Registrations sections">
          {TABS.map((tab, index) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`reg-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`reg-panel-${tab.id}`}
                tabIndex={active ? 0 : -1}
                className={`${styles.tab} ${active ? styles.tabActive : ""}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={event => handleTabKeyDown(event, index)}
              >
                <Icon size={15} aria-hidden="true" />
                {tab.label}
                {tab.id === "form" && formDirty ? (
                  <span className={styles.tabDot} title="Unsaved changes" aria-label="Unsaved changes" role="img" />
                ) : null}
                {tab.id === "emails" && templatesDirty ? (
                  <span className={styles.tabDot} title="Unsaved changes" aria-label="Unsaved changes" role="img" />
                ) : null}
                {tab.id === "registrants" ? <span className={styles.tabCount}>{registrations.length}</span> : null}
              </button>
            );
          })}
        </div>

        {activeTab === "form" && (
          <div className={styles.tabPanel} id="reg-panel-form" role="tabpanel" aria-labelledby="reg-tab-form">
            <RegistrationFormBuilder
              draft={formDraft}
              dirty={formDirty}
              saving={formSaving}
              onChange={next => {
                setFormDraft(next);
                setFormDirty(true);
              }}
              onSave={saveForm}
            />
          </div>
        )}

        {activeTab === "emails" && (
        <div className={styles.tabPanel} id="reg-panel-emails" role="tabpanel" aria-labelledby="reg-tab-emails">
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
                      <div className={styles.buttonFields}>
                        <label className={styles.miniLabel}>
                          Button text
                          <input
                            className={styles.input}
                            placeholder="e.g. Join the WhatsApp group"
                            value={tpl.buttonText}
                            onChange={e => patchTemplate(kind, { buttonText: e.target.value })}
                          />
                        </label>
                        <label className={styles.miniLabel}>
                          Button link
                          <input
                            className={styles.input}
                            placeholder="https://&hellip; (leave empty to hide)"
                            value={tpl.buttonUrl}
                            onChange={e => patchTemplate(kind, { buttonUrl: e.target.value })}
                          />
                        </label>
                      </div>
                      <p className={styles.tokenNote}>
                        The button only appears when a link is set. It renders as a blue button at the bottom of the email.
                      </p>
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
                disabled={Boolean(busy) || !data?.bridgeConfigured || !pendingWelcomeIds().length}
                onClick={() => sendBatch("welcome", pendingWelcomeIds())}
              >
                {busy === "welcome" ? <Loader2 size={15} className={styles.spin} /> : <Mail size={15} />} Welcome to pending / failed ({pendingWelcomeIds().length})
              </button>
              <button
                className={styles.btn}
                disabled={Boolean(busy) || !data?.bridgeConfigured || !unopenedIds().length}
                onClick={() => sendBatch("welcome", unopenedIds())}
              >
                {busy === "welcome" ? <Loader2 size={15} className={styles.spin} /> : <RotateCcw size={15} />} Resend to unopened ({unopenedIds().length})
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
                <div className={`${styles.progressFill} ${progress.total ? `progress-${Math.min(Math.round(progress.current / progress.total * 4), 4)}` : `progress-0`}`} />
              </div>
            </div>
          )}
        </section>
        </div>
        )}

        {activeTab === "registrants" && (
        <div className={styles.tabPanel} id="reg-panel-registrants" role="tabpanel" aria-labelledby="reg-tab-registrants">
        <section className={styles.statsGrid} aria-label="Email summary">
          <Stat icon={Users} label="Registrants" value={stats.total} />
          <Stat icon={Mail} label="Welcome sent" value={stats.welcomed} />
          <Stat icon={Send} label="Reminders" value={stats.reminders} />
          <Stat icon={CheckCircle2} label="Email opens" value={stats.opens} />
          <Stat icon={AlertTriangle} label="Unsubscribed" value={stats.unsubscribed} />
        </section>

        <section className={styles.panel} id="registrants-section">
          <div className={styles.panelHead}>
            <h2 className={styles.panelTitle}><Users size={16} /> Registrants ({filtered.length})</h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
              <input className={styles.search} placeholder="Search name, email, answers&hellip;" value={search} onChange={e => setSearch(e.target.value)} />
              <select className={styles.search} value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label="Filter by email status">
                <option value="all">All statuses</option>
                <option value="opened">Opened</option>
                <option value="unopened">Not opened yet</option>
                <option value="welcomed">Welcome sent</option>
                <option value="pending">Welcome pending</option>
                <option value="unsubscribed">Unsubscribed</option>
              </select>
              <select className={styles.search} value={roleFilter} onChange={e => setRoleFilter(e.target.value)} aria-label="Filter by role">
                <option value="all">All designations</option>
                <option value="leader">Team Leaders</option>
                <option value="assistant">Assistant Leaders</option>
                <option value="member">Members only</option>
                <option value="unassigned">Unassigned participants</option>
              </select>
              <select className={styles.search} value={answersFilter} onChange={e => setAnswersFilter(e.target.value)} aria-label="Filter by form answers">
                <option value="all">All registrants</option>
                <option value="has_answers">Has answers</option>
                <option value="no_answers">No answers</option>
              </select>
              {questionOptions.length > 0 && (
                <select className={styles.search} value={selectedQuestion} onChange={e => setSelectedQuestion(e.target.value)} aria-label="Inspect a question">
                  <option value="">Inspect question&hellip;</option>
                  {questionOptions.map(q => (
                    <option key={q.key} value={q.key}>{q.label}</option>
                  ))}
                </select>
              )}
            </div>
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
                    <th>Designation</th>
                    <th>Registered</th>
                    <th>Email status</th>
                    <th>Opens</th>
                    {selectedQuestion && <th>{answerLabel(selectedQuestion)}</th>}
                    <th>More answers</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(reg => {
                    const role = roleOf(reg);
                    return (
                    <tr key={reg.id}>
                      <td className={styles.nameCell}>{reg.name}</td>
                      <td>
                        <div>{reg.email}</div>
                        <div className={styles.muted}>{reg.phone}</div>
                      </td>
                      <td>{reg.team || <span className={styles.muted}>Unassigned</span>}</td>
                      <td>
                        <div className={styles.roleCell}>
                          <span className={`${styles.roleBadge} ${roleBadgeClass(role, styles)}`}>{role}</span>
                          <select
                            className={styles.roleSelect}
                            aria-label={`Designation for ${reg.name}`}
                            value={role}
                            disabled={roleSavingId === reg.id}
                            onChange={(e) => updateRegistrantRole(reg.id, e.target.value)}
                          >
                            {ROLE_OPTIONS.map(option => (
                              <option key={option} value={option}>{option}</option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td className={styles.muted}>
                        {reg.timestamp ? new Date(reg.timestamp).toLocaleString() : "—"}
                      </td>
                      <td>
                        <span className={reg.emailStatus === "Welcome sent" ? styles.chipOk : reg.emailStatus.startsWith("Failed") || reg.emailStatus.startsWith("Welcome failed") ? styles.chipError : styles.chip}>
                          {reg.emailStatus || "Pending"}
                        </span>
                      </td>
                      <td>
                        {reg.openCount}
                        {reg.openedAt ? <div className={styles.muted}>{new Date(reg.openedAt).toLocaleDateString()}</div> : null}
                      </td>
                      {selectedQuestion && (
                        <td>
                          {(() => {
                            let val = reg.formData?.[selectedQuestion];
                            if (val === undefined || val === "") {
                              if (["name", "email", "phone", "team"].includes(selectedQuestion)) {
                                val = reg[selectedQuestion];
                              } else if (selectedQuestion === "first_name" || selectedQuestion === "firstName") {
                                val = String(reg.name || "").trim().split(/\s+/)[0] || "";
                              } else if (selectedQuestion === "last_name" || selectedQuestion === "lastName") {
                                val = String(reg.name || "").trim().split(/\s+/).slice(1).join(" ") || "";
                              }
                            }
                            if (val === undefined || val === "") return <span className={styles.muted}>—</span>;
                            return Array.isArray(val) ? val.join(", ") : String(val);
                          })()}
                        </td>
                      )}
                      <td>
                        {Object.keys(reg.formData || {}).length ? (
                          <details>
                            <summary className={styles.answersSummary}>{answersCountLabel(Object.keys(reg.formData).length)}</summary>
                            <div className={styles.answersList}>
                              {answerEntries(reg.formData).map(([key, value]) => (
                                <span key={key}><b>{answerLabel(key)}:</b> {Array.isArray(value) ? value.join(", ") : String(value)}</span>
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
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
        </div>
        )}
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
