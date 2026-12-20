"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import JSZip from "jszip";
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  Download,
  FileDown,
  FileJson,
  FileText,
  Layers,
  Library,
  Loader2,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Table,
  Trash2,
  UploadCloud,
  X,
  XCircle,
} from "lucide-react";
import RoundPoster from "./RoundPoster";
import ScheduleWizard from "./ScheduleWizard";
import styles from "./ScheduleStudio.module.css";
import { validatePlan } from "@/lib/schedule/validate";
import { buildRounds } from "@/lib/schedule/rounds";
import { updateDayReading } from "@/lib/schedule/parser";
import { OUTPUT_PRESETS } from "@/lib/schedule/template";
import { compactPlan, hydratePlan } from "@/lib/schedule/plan";

const LOCAL_PLANS_KEY = "eccf_schedule_plans";
const DESIGN_KEY = "eccf_schedule_design";

const PALETTES = [
  { id: "classic", label: "Classic", blue: "#37A6D5", black: "#000000" },
  { id: "ocean", label: "Ocean", blue: "#0EA5E9", black: "#0F172A" },
  { id: "royal", label: "Royal", blue: "#2563EB", black: "#111827" },
  { id: "sunset", label: "Sunset", blue: "#F59E0B", black: "#1F2937" },
];

const DEFAULT_DESIGN = {
  titlePattern: "BIBLE READING ROUND {n}",
  showTitle: true,
  showDayLabel: true,
  titleScale: 1,
  fontScale: 1,
  colorMode: "checker",
  paletteId: "classic",
  outputId: "social",
};

function readLocalPlans() {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(LOCAL_PLANS_KEY) || "[]");
  } catch {
    return [];
  }
}

function writeLocalPlans(list) {
  try {
    localStorage.setItem(LOCAL_PLANS_KEY, JSON.stringify(list));
  } catch {
    /* quota exceeded: keep in memory only */
  }
}

function download(dataUrl, filename) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function slugify(text) {
  return String(text || "plan").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "plan";
}

export default function ScheduleStudio() {
  const [tab, setTab] = useState("source");
  const [plan, setPlan] = useState(null);
  const [planId, setPlanId] = useState(null);
  const [validation, setValidation] = useState(null);
  const [library, setLibrary] = useState([]);
  const [cloudAvailable, setCloudAvailable] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [sourceMode, setSourceMode] = useState("import"); // import | wizard
  const [selectedRound, setSelectedRound] = useState(1);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null); // { day, value }
  const [batch, setBatch] = useState(null); // { current, total }
  const [design, setDesign] = useState(DEFAULT_DESIGN);
  const [captureJob, setCaptureJob] = useState(null);

  const fileInputRef = useRef(null);
  const captureRef = useRef(null);
  const toastTimer = useRef(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const palette = PALETTES.find(p => p.id === design.paletteId) || PALETTES[0];
  const output = OUTPUT_PRESETS.find(o => o.id === design.outputId) || OUTPUT_PRESETS[0];
  const posterDesign = useMemo(() => ({ ...design, palette }), [design, palette]);

  const rounds = plan?.rounds || [];
  const activeRound = rounds.find(r => r.number === selectedRound) || rounds[0] || null;

  // ---------------------------------------------------------------- persistence
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DESIGN_KEY) || "null");
      if (saved) setDesign({ ...DEFAULT_DESIGN, ...saved });
    } catch {
      /* ignore */
    }
    loadLibrary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(DESIGN_KEY, JSON.stringify(design));
    } catch {
      /* ignore */
    }
  }, [design]);

  async function loadLibrary() {
    try {
      const res = await fetch("/api/schedules/plans", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Cloud unavailable");
      const localdrafts = readLocalPlans();
      const cloudIds = new Set(data.plans.map(p => p.id));
      setLibrary([
        ...data.plans.map(p => ({ ...p, source: "cloud" })),
        ...localdrafts
          .filter(p => !cloudIds.has(p.id))
          .map(p => ({ id: p.id, name: p.name, updatedAt: p.updatedAt, totalDays: p.totalDays, totalRounds: p.totalRounds, source: "local" })),
      ]);
      setCloudAvailable(true);
    } catch {
      setCloudAvailable(false);
      setLibrary(readLocalPlans().map(p => ({ id: p.id, name: p.name, updatedAt: p.updatedAt, totalDays: p.totalDays, totalRounds: p.totalRounds, source: "local" })));
    }
  }

  function applyPlan(nextPlan, nextValidation = null) {
    const hydrated = nextPlan.days ? { ...nextPlan, rounds: nextPlan.rounds?.length ? nextPlan.rounds : buildRounds(nextPlan.days, nextPlan.roundsTable) } : nextPlan;
    setPlan(hydrated);
    setValidation(nextValidation || validatePlan(hydrated));
    setSelectedRound(hydrated.rounds?.[0]?.number || 1);
    setTab("schedule");
  }

  async function importFile(file) {
    if (!file) return;
    setBusy("Reading document…");
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/schedules/parse", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Could not parse that document.");
      applyPlan({ ...data.plan, name: data.plan.name || file.name.replace(/\.pdf$/i, "") }, data.validation);
      setPlanId(null);
      showToast(`Parsed ${data.plan.days.length} days from ${file.name}`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  async function importPastedText() {
    if (!pasteText.trim()) return;
    setBusy("Parsing text…");
    setError("");
    try {
      const res = await fetch("/api/schedules/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: pasteText, name: "Pasted schedule" }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Could not parse that text.");
      applyPlan({ ...data.plan, name: "Pasted schedule" }, data.validation);
      setPlanId(null);
      setPasteText("");
      showToast(`Parsed ${data.plan.days.length} days`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  async function savePlan() {
    if (!plan) return;
    setBusy("Saving…");
    const compact = { ...compactPlan(plan), name: plan.name };
    try {
      const res = await fetch("/api/schedules/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: planId, plan: compact }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Cloud save failed");
      setPlanId(data.id);
      showToast("Saved to the schedule library");
      loadLibrary();
    } catch {
      const id = planId || `local_${Date.now()}`;
      const drafts = readLocalPlans();
      const entry = { id, name: plan.name || "Untitled plan", updatedAt: new Date().toISOString(), totalDays: plan.days.length, totalRounds: plan.rounds?.length || 0, plan: compact };
      writeLocalPlans([entry, ...drafts.filter(d => d.id !== id)].slice(0, 12));
      setPlanId(id);
      setCloudAvailable(false);
      showToast("Saved locally — cloud library unavailable", "warning");
      loadLibrary();
    } finally {
      setBusy("");
    }
  }

  async function openSavedPlan(item) {
    setBusy("Opening…");
    setError("");
    try {
      if (item.source === "cloud") {
        const res = await fetch("/api/schedules/plans", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item.id }) });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || "Could not open plan");
        applyPlan(hydratePlan(data.plan));
        setPlanId(item.id);
      } else {
        const draft = readLocalPlans().find(d => d.id === item.id);
        if (!draft) throw new Error("Local draft not found");
        applyPlan(hydratePlan(draft.plan));
        setPlanId(item.id);
      }
      showToast(`Opened “${item.name}”`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  async function deleteSavedPlan(item) {
    if (!window.confirm(`Delete “${item.name}”?`)) return;
    if (item.source === "cloud") {
      await fetch(`/api/schedules/plans?id=${encodeURIComponent(item.id)}`, { method: "DELETE" }).catch(() => {});
    } else {
      writeLocalPlans(readLocalPlans().filter(d => d.id !== item.id));
    }
    if (planId === item.id) setPlanId(null);
    loadLibrary();
    showToast("Plan deleted");
  }

  function newPlan() {
    setPlan(null);
    setPlanId(null);
    setValidation(null);
    setEditing(null);
    setSearch("");
    setTab("source");
  }

  function commitDayEdit() {
    if (!editing) return;
    const updated = updateDayReading(plan, editing.day, editing.value);
    const next = { ...updated, rounds: buildRounds(updated.days, updated.roundsTable) };
    setPlan(next);
    setValidation(validatePlan(next));
    setEditing(null);
  }

  // ---------------------------------------------------------------- capture/export
  useEffect(() => {
    if (!captureJob || !captureRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        await document.fonts.ready;
        const img = captureRef.current.querySelector("img");
        if (img && !img.complete) {
          await new Promise(resolve => {
            img.onload = resolve;
            img.onerror = resolve;
          });
        }
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const canvas = await html2canvas(captureRef.current, {
          scale: Math.min(2, 4000 / output.width),
          useCORS: true,
          backgroundColor: "#ffffff",
          logging: false,
        });
        if (!cancelled) captureJob.resolve(canvas);
      } catch (e) {
        if (!cancelled) captureJob.reject(e);
      } finally {
        if (!cancelled) setCaptureJob(null);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [captureJob]);

  function capture(round) {
    return new Promise((resolve, reject) => {
      setCaptureJob({ round, nonce: Date.now(), resolve, reject });
    });
  }

  function makePdf() {
    return new jsPDF({ orientation: "portrait", unit: "px", format: [output.width, output.height], hotfixes: ["px_scaling"] });
  }

  function addCanvasToPdf(pdf, canvas, isFirst) {
    if (!isFirst) pdf.addPage([output.width, output.height], "portrait");
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, output.width, output.height);
  }

  async function exportRoundPng() {
    if (!activeRound) return;
    setBusy("Rendering poster…");
    try {
      const canvas = await capture(activeRound);
      download(canvas.toDataURL("image/png"), `${slugify(plan.name)}-round-${activeRound.number}.png`);
      showToast("PNG downloaded");
    } catch (e) {
      setError(`Render failed: ${e.message}`);
    } finally {
      setBusy("");
    }
  }

  async function exportRoundPdf() {
    if (!activeRound) return;
    setBusy("Rendering PDF…");
    try {
      const canvas = await capture(activeRound);
      const pdf = makePdf();
      addCanvasToPdf(pdf, canvas, true);
      pdf.save(`${slugify(plan.name)}-round-${activeRound.number}.pdf`);
      showToast("PDF downloaded");
    } catch (e) {
      setError(`Render failed: ${e.message}`);
    } finally {
      setBusy("");
    }
  }

  async function exportAllPdf() {
    if (!rounds.length) return;
    setBusy("Rendering all rounds…");
    setError("");
    const pdf = makePdf();
    try {
      for (let i = 0; i < rounds.length; i++) {
        setBatch({ current: i + 1, total: rounds.length });
        const canvas = await capture(rounds[i]);
        addCanvasToPdf(pdf, canvas, i === 0);
      }
      pdf.save(`${slugify(plan.name)}-all-rounds.pdf`);
      showToast(`Exported ${rounds.length} rounds`);
    } catch (e) {
      setError(`Batch render failed: ${e.message}`);
    } finally {
      setBatch(null);
      setBusy("");
    }
  }

  async function exportAllZip() {
    if (!rounds.length) return;
    setBusy("Rendering all rounds…");
    setError("");
    try {
      const zip = new JSZip();
      const folder = zip.folder(slugify(plan.name)) || zip;
      for (let i = 0; i < rounds.length; i++) {
        setBatch({ current: i + 1, total: rounds.length });
        const canvas = await capture(rounds[i]);
        const base64 = canvas.toDataURL("image/png").split(",")[1];
        folder.file(`round-${String(rounds[i].number).padStart(2, "0")}.png`, base64, { base64: true });
      }
      const blob = await zip.generateAsync({ type: "blob", compression: "STORE" });
      download(URL.createObjectURL(blob), `${slugify(plan.name)}-all-rounds-png.zip`);
      showToast(`Exported ${rounds.length} PNGs as a ZIP`);
    } catch (e) {
      setError(`ZIP export failed: ${e.message}`);
    } finally {
      setBatch(null);
      setBusy("");
    }
  }

  function exportPlanJson() {
    if (!plan) return;
    const blob = new Blob([JSON.stringify(plan, null, 2)], { type: "application/json" });
    download(URL.createObjectURL(blob), `${slugify(plan.name)}-plan.json`);
    showToast("Plan JSON downloaded");
  }

  function exportCsv() {
    if (!plan) return;
    const rows = [["Day", "Reading", "Chapters"], ...plan.days.map(d => [d.day, d.reading, d.chapters])];
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    download(URL.createObjectURL(blob), `${slugify(plan.name)}-schedule.csv`);
    showToast("CSV downloaded");
  }

  function copyRoundCaption() {
    if (!activeRound) return;
    const lines = activeRound.days.map(d => `Day ${d.day}: ${d.reading}`).join("\n");
    navigator.clipboard?.writeText(`BIBLE READING ROUND ${activeRound.number}\nDays ${activeRound.startDay}–${activeRound.endDay}\n\n${lines}`);
    showToast("Round caption copied");
  }

  // ---------------------------------------------------------------- derived lists
  const filteredDays = useMemo(() => {
    if (!plan) return [];
    const q = search.trim().toLowerCase();
    if (!q) return plan.days;
    return plan.days.filter(d => String(d.day) === q || d.reading.toLowerCase().includes(q) || d.segments.some(s => s.book.toLowerCase().includes(q)));
  }, [plan, search]);

  const roundsWithDays = plan?.rounds || [];
  const stats = validation?.stats;

  const tabs = [
    { id: "source", label: "Source", icon: UploadCloud },
    { id: "schedule", label: "Schedule", icon: Table, disabled: !plan },
    { id: "rounds", label: "Rounds", icon: CalendarDays, disabled: !plan },
    { id: "design", label: "Design", icon: Palette, disabled: !plan },
    { id: "export", label: "Export", icon: Download, disabled: !plan },
  ];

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
              Schedule Studio
              <span className={styles.brandBadge}>Admin</span>
            </div>
            <div className={styles.brandSub}>Round-by-round reading schedule designer</div>
          </div>
        </div>

        <div className={styles.topActions}>
          {plan && (
            <input
              className={styles.planNameInput}
              value={plan.name || ""}
              onChange={e => setPlan(p => ({ ...p, name: e.target.value }))}
              placeholder="Plan name"
              aria-label="Plan name"
            />
          )}
          <button className={styles.btn} onClick={newPlan}>
            <Plus size={15} /> New
          </button>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={savePlan} disabled={!plan || Boolean(busy)}>
            {busy === "Saving…" ? <Loader2 size={15} className={styles.spin} /> : <Save size={15} />} Save
          </button>
        </div>
      </header>

      <nav className={styles.tabs} aria-label="Studio sections">
        {tabs.map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              className={`${styles.tab} ${tab === t.id ? styles.tabActive : ""}`}
              onClick={() => !t.disabled && setTab(t.id)}
              disabled={t.disabled}
            >
              <Icon size={15} /> {t.label}
            </button>
          );
        })}
      </nav>

      <main className={styles.main}>
        {error && (
          <div className={`${styles.banner} ${styles.bannerError}`}>
            <XCircle size={16} />
            <span>{error}</span>
            <button className={styles.bannerClose} onClick={() => setError("")} aria-label="Dismiss">
              <X size={14} />
            </button>
          </div>
        )}
        {busy && !batch && (
          <div className={`${styles.banner} ${styles.bannerInfo}`}>
            <Loader2 size={16} className={styles.spin} />
            <span>{busy}</span>
          </div>
        )}

        {/* ------------------------------------------------------------- SOURCE */}
        {tab === "source" && (
          <div className={styles.sourceGrid}>
            <section className={styles.panel}>
              <div className={styles.panelHead}>
                <h2 className={styles.panelTitle}><FileText size={17} /> Add a schedule</h2>
                <div className={styles.modeSwitch}>
                  <button type="button" className={sourceMode === "import" ? styles.modeActive : styles.mode} onClick={() => setSourceMode("import")}>Import</button>
                  <button type="button" className={sourceMode === "wizard" ? styles.modeActive : styles.mode} onClick={() => setSourceMode("wizard")}>Wizard</button>
                </div>
              </div>

              {sourceMode === "wizard" ? (
                <ScheduleWizard
                  onGenerated={generated => {
                    applyPlan(generated);
                    setPlanId(null);
                    showToast(`Generated ${generated.days.length} days across ${generated.rounds.length} rounds`);
                  }}
                />
              ) : (
                <>
              <p className={styles.muted}>
                Upload the reading-plan PDF (Entire Bible, New Testament, or any custom plan). The parser reads
                day/reading pairs, then verifies that every chapter is accounted for exactly once.
              </p>

              <div
                className={`${styles.dropzone} ${dragOver ? styles.dropzoneActive : ""}`}
                onDragOver={e => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={e => {
                  e.preventDefault();
                  setDragOver(false);
                  importFile(e.dataTransfer.files?.[0]);
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={e => (e.key === "Enter" || e.key === " ") && fileInputRef.current?.click()}
              >
                <UploadCloud size={34} />
                <strong>Drop a PDF here, or click to browse</strong>
                <span className={styles.muted}>PDF or TXT · up to 15 MB</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.txt,text/plain,application/pdf"
                  hidden
                  onChange={e => {
                    importFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </div>

              <div className={styles.divider}><span>or paste schedule text</span></div>

              <textarea
                className={styles.textarea}
                rows={7}
                placeholder={"Day 1  Matthew 1–3\nDay 2  Matthew 4–6\n…"}
                value={pasteText}
                onChange={e => setPasteText(e.target.value)}
              />
              <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={importPastedText} disabled={!pasteText.trim() || Boolean(busy)}>
                <Layers size={15} /> Parse text
              </button>

              <div className={styles.tipBox}>
                <strong>Works with both club plans</strong>
                <span>
                  The 4-chapters-a-day plan (298 days, 30 rounds) and the New Testament 3-chapters-a-day plan
                  (87 days, 9 rounds) both parse with the same engine.
                </span>
              </div>
                </>
              )}
            </section>

            <section className={styles.panel}>
              <div className={styles.panelHead}>
                <h2 className={styles.panelTitle}><Library size={17} /> Plan library</h2>
                <span className={cloudAvailable ? styles.chipOk : styles.chipWarn}>
                  {cloudAvailable ? <Cloud size={12} /> : <CloudOff size={12} />}
                  {cloudAvailable ? "Cloud" : "Local drafts"}
                </span>
              </div>
              {library.length === 0 ? (
                <div className={styles.empty}>
                  <Library size={30} />
                  <strong>No saved plans yet</strong>
                  <span>Import a schedule, then press Save to keep it here.</span>
                </div>
              ) : (
                <ul className={styles.libraryList}>
                  {library.map(item => (
                    <li key={`${item.source}-${item.id}`} className={styles.libraryItem}>
                      <div className={styles.libraryMeta}>
                        <strong>{item.name || "Untitled plan"}</strong>
                        <span>
                          {item.totalDays || 0} days · {item.totalRounds || 0} rounds
                          {item.updatedAt ? ` · ${new Date(item.updatedAt).toLocaleDateString()}` : ""}
                          {item.source === "local" ? " · local" : ""}
                        </span>
                      </div>
                      <div className={styles.libraryActions}>
                        <button className={styles.btnSmall} onClick={() => openSavedPlan(item)} disabled={Boolean(busy)}>
                          <FileDown size={13} /> Open
                        </button>
                        <button className={`${styles.btnSmall} ${styles.btnDanger}`} onClick={() => deleteSavedPlan(item)} title="Delete plan">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}

        {/* ----------------------------------------------------------- SCHEDULE */}
        {tab === "schedule" && plan && (
          <div className={styles.stack}>
            <section className={styles.statsGrid}>
              <Stat label="Days" value={stats?.days ?? plan.days.length} icon={CalendarDays} />
              <Stat label="Chapters" value={stats?.chapters ?? "—"} icon={BookOpen} />
              <Stat label="Rounds" value={roundsWithDays.length} icon={Layers} />
              <Stat label="Books" value={stats?.books ?? "—"} icon={Library} />
              <Stat label="Span" value={stats?.firstRef && stats?.lastRef ? `${stats.firstRef} → ${stats.lastRef}` : "—"} icon={FileText} wide />
            </section>

            <ValidationPanel validation={validation} />

            <section className={styles.panel}>
              <div className={styles.panelHead}>
                <h2 className={styles.panelTitle}><Table size={17} /> Reading days</h2>
                <div className={styles.searchWrap}>
                  <Search size={14} />
                  <input className={styles.searchInput} placeholder="Search day, book or reference…" value={search} onChange={e => setSearch(e.target.value)} />
                  {search && <button className={styles.clearSearch} onClick={() => setSearch("")} aria-label="Clear"><X size={12} /></button>}
                </div>
              </div>

              <div className={styles.dayList}>
                {search ? (
                  filteredDays.length ? filteredDays.map(day => (
                    <DayRow key={day.day} day={day} editing={editing} setEditing={setEditing} commitDayEdit={commitDayEdit} />
                  )) : <div className={styles.empty}><Search size={26} /><strong>No days match</strong></div>
                ) : (
                  roundsWithDays.map(round => (
                    <div key={round.number} className={styles.roundGroup}>
                      <div className={styles.roundGroupHead}>
                        <span>Round {round.number}</span>
                        <span>Days {round.startDay}–{round.endDay} · {round.chapters} chapters</span>
                      </div>
                      {round.days.map(day => (
                        <DayRow key={day.day} day={day} editing={editing} setEditing={setEditing} commitDayEdit={commitDayEdit} />
                      ))}
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {/* -------------------------------------------------------------- ROUNDS */}
        {tab === "rounds" && plan && (
          <section className={styles.panel}>
            <div className={styles.panelHead}>
              <h2 className={styles.panelTitle}><CalendarDays size={17} /> {roundsWithDays.length} rounds</h2>
              <span className={styles.muted}>{plan.roundsTable?.length ? "Grouping from the PDF rounds table" : "Grouped in 10-day blocks"}</span>
            </div>
            <div className={styles.roundGrid}>
              {roundsWithDays.map(round => (
                <button
                  key={round.number}
                  className={styles.roundCard}
                  onClick={() => {
                    setSelectedRound(round.number);
                    setTab("export");
                  }}
                >
                  <div className={styles.roundCardTop}>
                    <span className={styles.roundNumber}>Round {round.number}</span>
                    <span className={styles.roundDays}>{round.days.length}d</span>
                  </div>
                  <div className={styles.roundRange}>Days {round.startDay}–{round.endDay}</div>
                  <div className={styles.roundSummary}>{round.days[0]?.reading}</div>
                  <div className={styles.roundSummary}>… {round.days.at(-1)?.reading}</div>
                  <div className={styles.roundFoot}>
                    <span>{round.chapters} chapters</span>
                    <ChevronRight size={14} />
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* -------------------------------------------------------------- DESIGN */}
        {tab === "design" && plan && (
          <div className={styles.designGrid}>
            <section className={styles.panel}>
              <h2 className={styles.panelTitle}><Palette size={17} /> Design</h2>

              <label className={styles.control}>
                <span>Round title</span>
                <input className={styles.input} value={design.titlePattern} onChange={e => setDesign(d => ({ ...d, titlePattern: e.target.value }))} />
                <small>Use {"{n}"} for the round number.</small>
              </label>

              <label className={styles.control}>
                <span>Title size <b>{Math.round(design.titleScale * 100)}%</b></span>
                <input type="range" min="0.7" max="1.25" step="0.01" value={design.titleScale} onChange={e => setDesign(d => ({ ...d, titleScale: Number(e.target.value) }))} />
              </label>

              <label className={styles.control}>
                <span>Reading size <b>{Math.round(design.fontScale * 100)}%</b></span>
                <input type="range" min="0.8" max="1.15" step="0.01" value={design.fontScale} onChange={e => setDesign(d => ({ ...d, fontScale: Number(e.target.value) }))} />
              </label>

              <div className={styles.control}>
                <span>Card palette</span>
                <div className={styles.swatchRow}>
                  {PALETTES.map(p => (
                    <button
                      key={p.id}
                      className={`${styles.swatch} ${design.paletteId === p.id ? styles.swatchActive : ""}`}
                      onClick={() => setDesign(d => ({ ...d, paletteId: p.id }))}
                      title={p.label}
                    >
                      <span style={{ background: p.blue }} />
                      <span style={{ background: p.black }} />
                    </button>
                  ))}
                </div>
              </div>

              <label className={styles.control}>
                <span>Card pattern</span>
                <select className={styles.input} value={design.colorMode} onChange={e => setDesign(d => ({ ...d, colorMode: e.target.value }))}>
                  <option value="checker">Checkerboard</option>
                  <option value="alternate-rows">Alternate rows</option>
                  <option value="solid">Solid accent</option>
                </select>
              </label>

              <div className={styles.toggleRow}>
                <label className={styles.toggle}>
                  <input type="checkbox" checked={design.showTitle} onChange={e => setDesign(d => ({ ...d, showTitle: e.target.checked }))} />
                  <span>Show round title</span>
                </label>
                <label className={styles.toggle}>
                  <input type="checkbox" checked={design.showDayLabel} onChange={e => setDesign(d => ({ ...d, showDayLabel: e.target.checked }))} />
                  <span>Show day labels</span>
                </label>
              </div>

              <label className={styles.control}>
                <span>Export resolution</span>
                <select className={styles.input} value={design.outputId} onChange={e => setDesign(d => ({ ...d, outputId: e.target.value }))}>
                  {OUTPUT_PRESETS.map(o => <option key={o.id} value={o.id}>{o.label} — {o.width}×{o.height}</option>)}
                </select>
              </label>

              <button className={styles.btn} onClick={() => setDesign(DEFAULT_DESIGN)}>
                <RefreshCw size={14} /> Reset design
              </button>
            </section>

            <section className={`${styles.panel} ${styles.previewPanel}`}>
              <div className={styles.panelHead}>
                <h2 className={styles.panelTitle}><Layers size={17} /> Live preview</h2>
                <div className={styles.roundNav}>
                  <button className={styles.iconBtn} onClick={() => setSelectedRound(r => Math.max(rounds[0]?.number || 1, r - 1))} aria-label="Previous round"><ChevronLeft size={15} /></button>
                  <span>Round {activeRound?.number} · Days {activeRound?.startDay}–{activeRound?.endDay}</span>
                  <button className={styles.iconBtn} onClick={() => setSelectedRound(r => Math.min(rounds.at(-1)?.number || 1, r + 1))} aria-label="Next round"><ChevronRight size={15} /></button>
                </div>
              </div>
              <PosterPreview round={activeRound} design={posterDesign} maxWidth={640} />
            </section>
          </div>
        )}

        {/* -------------------------------------------------------------- EXPORT */}
        {tab === "export" && plan && (
          <div className={styles.exportGrid}>
            <section className={`${styles.panel} ${styles.previewPanel}`}>
              <div className={styles.panelHead}>
                <h2 className={styles.panelTitle}><Download size={17} /> Round poster</h2>
                <div className={styles.roundNav}>
                  <button className={styles.iconBtn} onClick={() => setSelectedRound(r => Math.max(rounds[0]?.number || 1, r - 1))} aria-label="Previous round"><ChevronLeft size={15} /></button>
                  <select className={styles.roundSelect} value={activeRound?.number || 1} onChange={e => setSelectedRound(Number(e.target.value))}>
                    {rounds.map(r => <option key={r.number} value={r.number}>Round {r.number} (Days {r.startDay}–{r.endDay})</option>)}
                  </select>
                  <button className={styles.iconBtn} onClick={() => setSelectedRound(r => Math.min(rounds.at(-1)?.number || 1, r + 1))} aria-label="Next round"><ChevronRight size={15} /></button>
                </div>
              </div>
              <PosterPreview round={activeRound} design={posterDesign} maxWidth={720} />
            </section>

            <section className={styles.panel}>
              <h2 className={styles.panelTitle}><FileDown size={17} /> Export</h2>
              <p className={styles.muted}>
                {output.label} · {output.width}×{output.height}px. Posters are rendered from the club&apos;s master template.
              </p>

              <div className={styles.exportButtons}>
                <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={exportRoundPng} disabled={Boolean(busy)}>
                  <Download size={15} /> This round as PNG
                </button>
                <button className={styles.btn} onClick={exportRoundPdf} disabled={Boolean(busy)}>
                  <FileText size={15} /> This round as PDF
                </button>
                <button className={styles.btn} onClick={exportAllPdf} disabled={Boolean(busy)}>
                  <Layers size={15} /> All {rounds.length} rounds as PDF
                </button>
                <button className={styles.btn} onClick={exportAllZip} disabled={Boolean(busy)}>
                  <Archive size={15} /> All {rounds.length} rounds as PNGs (.zip)
                </button>
                <button className={styles.btn} onClick={exportPlanJson}>
                  <FileJson size={15} /> Plan JSON
                </button>
                <button className={styles.btn} onClick={exportCsv}>
                  <Table size={15} /> Schedule CSV
                </button>
                <button className={styles.btn} onClick={copyRoundCaption}>
                  <FileText size={15} /> Copy round caption
                </button>
              </div>

              {batch && (
                <div className={styles.progressWrap}>
                  <div className={styles.progressText}>Rendering round {batch.current} of {batch.total}…</div>
                  <div className={styles.progressBar}>
                    <div className={styles.progressFill} style={{ width: `${(batch.current / batch.total) * 100}%` }} />
                  </div>
                </div>
              )}

              <div className={styles.tipBox}>
                <strong>Consistency is automatic</strong>
                <span>
                  Every poster uses the same measured grid, typography tiers, and colour rules, so rounds generated
                  months apart still match.
                </span>
              </div>
            </section>
          </div>
        )}

        {!plan && tab !== "source" && (
          <div className={styles.emptyLarge}>
            <CalendarDays size={40} />
            <strong>No schedule loaded</strong>
            <span>Import a reading plan first.</span>
            <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setTab("source")}>
              <UploadCloud size={15} /> Go to Source
            </button>
          </div>
        )}
      </main>

      {/* Hidden full-resolution poster used for capturing exports. */}
      <div style={{ position: "fixed", left: -100000, top: 0, pointerEvents: "none" }} aria-hidden>
        {captureJob && <RoundPoster ref={captureRef} round={captureJob.round} design={posterDesign} width={output.width} />}
      </div>

      {toast && (
        <div className={`${styles.toast} ${toast.type === "warning" ? styles.toastWarn : ""}`}>
          {toast.type === "warning" ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
          {toast.message}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, icon: Icon, wide }) {
  return (
    <div className={`${styles.stat} ${wide ? styles.statWide : ""}`}>
      <Icon size={16} />
      <div>
        <div className={styles.statLabel}>{label}</div>
        <div className={styles.statValue}>{value}</div>
      </div>
    </div>
  );
}

function ValidationPanel({ validation }) {
  if (!validation) return null;
  const { ok, errors, warnings, stats } = validation;
  return (
    <section className={`${styles.panel} ${styles.validationPanel}`}>
      <div className={styles.validationHead}>
        {ok ? <CheckCircle2 size={18} className={styles.okIcon} /> : <XCircle size={18} className={styles.errorIcon} />}
        <div>
          <strong>{ok ? "Schedule verified" : "Schedule needs attention"}</strong>
          <span>
            {ok
              ? `${stats.chapters} chapters accounted for${stats.coversFullBible ? " — complete Bible coverage" : stats.coversNewTestamentOnly ? " — New Testament coverage" : ""}.`
              : `${errors.length} error${errors.length === 1 ? "" : "s"} found.`}
          </span>
        </div>
      </div>
      {errors.length > 0 && (
        <ul className={styles.issueList}>
          {errors.slice(0, 6).map((e, i) => <li key={i} className={styles.issueError}><XCircle size={13} /> {e}</li>)}
          {errors.length > 6 && <li className={styles.issueMore}>+ {errors.length - 6} more errors</li>}
        </ul>
      )}
      {warnings.length > 0 && (
        <ul className={styles.issueList}>
          {warnings.slice(0, 5).map((w, i) => <li key={i} className={styles.issueWarn}><AlertTriangle size={13} /> {w}</li>)}
          {warnings.length > 5 && <li className={styles.issueMore}>+ {warnings.length - 5} more warnings</li>}
        </ul>
      )}
    </section>
  );
}

function PosterPreview({ round, design, maxWidth = 720 }) {
  const containerRef = useRef(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const available = el.clientWidth - 16;
      setWidth(Math.max(260, Math.min(maxWidth, Math.floor(available))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [maxWidth]);

  return (
    <div ref={containerRef} className={styles.posterPreview}>
      {round && width > 0 && <RoundPoster round={round} design={design} width={width} />}
    </div>
  );
}

function DayRow({ day, editing, setEditing, commitDayEdit }) {  const isEditing = editing?.day === day.day;
  return (
    <div className={styles.dayRow}>
      <span className={styles.dayBadge}>{day.day}</span>
      {isEditing ? (
        <>
          <input
            className={styles.dayInput}
            autoFocus
            value={editing.value}
            onChange={e => setEditing({ day: day.day, value: e.target.value })}
            onKeyDown={e => {
              if (e.key === "Enter") commitDayEdit();
              if (e.key === "Escape") setEditing(null);
            }}
          />
          <div className={styles.dayRowActions}>
            <button className={styles.iconBtn} onClick={commitDayEdit} title="Save"><Check size={14} /></button>
            <button className={styles.iconBtn} onClick={() => setEditing(null)} title="Cancel"><X size={14} /></button>
          </div>
        </>
      ) : (
        <>
          <span className={styles.dayReading}>
            {day.reading}
            {day.parseErrors?.length > 0 && <span className={styles.dayErrorDot} title={day.parseErrors.join("; ")} />}
          </span>
          <span className={styles.dayChapters}>{day.chapters} ch</span>
          <button className={styles.iconBtn} onClick={() => setEditing({ day: day.day, value: day.reading })} title="Edit reading"><Pencil size={13} /></button>
        </>
      )}
    </div>
  );
}
