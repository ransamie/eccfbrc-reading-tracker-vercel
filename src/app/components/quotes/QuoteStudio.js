"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import html2canvas from "html2canvas";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  Download,
  ImageDown,
  Library,
  Loader2,
  Palette,
  Pencil,
  PenLine,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import QuoteCard from "./QuoteCard";
import styles from "./QuoteStudio.module.css";
import {
  DEFAULT_QUOTE_DESIGN,
  OUTPUT_PRESETS,
  QUOTE_PALETTES,
  SAMPLE_QUOTE,
  formatQuoteAttribution,
  getOutputPreset,
  getQuotePalette,
  normalizeQuotePaletteId,
  parseCustomColor,
  slugifyQuote,
} from "@/lib/quotes/template";
import { ensureQuoteTemplate } from "@/lib/quotes/recolor";

const LOCAL_QUOTES_KEY = "eccf_devotion_quotes";
const DESIGN_KEY = "eccf_quote_design";

function readLocalQuotes() {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(LOCAL_QUOTES_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalQuotes(list) {
  try {
    localStorage.setItem(LOCAL_QUOTES_KEY, JSON.stringify(list));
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

function cleanDraft(draft) {
  return {
    text: String(draft.text || "").trim(),
    reference: String(draft.reference || "").trim(),
    author: String(draft.author || "").trim(),
    category: String(draft.category || "").trim(),
    edition: String(draft.edition || "").trim(),
  };
}

function designForSave(design) {
  return {
    paletteId: normalizeQuotePaletteId(design.paletteId),
    fontScale: design.fontScale,
    showReference: design.showReference,
  };
}

function paletteDotStyle(paletteId) {
  const pal = getQuotePalette(paletteId);
  const [light, dark] = pal.swatch || ["#bfe6fb", "#118db2"];
  return { background: `linear-gradient(135deg, ${light}, ${dark})` };
}

export default function QuoteStudio() {
  const [tab, setTab] = useState("write");
  const [quotes, setQuotes] = useState([]);
  const [cloudAvailable, setCloudAvailable] = useState(true);
  const [quoteId, setQuoteId] = useState(null);
  const [quoteSource, setQuoteSource] = useState(null);
  const [draft, setDraft] = useState({ ...SAMPLE_QUOTE });
  const [design, setDesign] = useState(DEFAULT_QUOTE_DESIGN);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const [captureJob, setCaptureJob] = useState(null);

  const captureRef = useRef(null);
  const toastTimer = useRef(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const output = getOutputPreset(design.outputId);
  const palette = getQuotePalette(design.paletteId);
  const customColor = parseCustomColor(design.paletteId);
  const paletteLabel = customColor ? `Custom ${customColor.toUpperCase()}` : palette.label;

  // ---------------------------------------------------------------- persistence
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(DESIGN_KEY) || "null");
      if (saved && typeof saved === "object") {
        setDesign({
          ...DEFAULT_QUOTE_DESIGN,
          ...saved,
          paletteId: normalizeQuotePaletteId(saved.paletteId),
        });
      }
    } catch {
      /* ignore */
    }
    if (typeof document !== "undefined" && document.fonts?.load) {
      document.fonts.load("italic 500 32px 'Caveat'").catch(() => {});
      document.fonts.load("500 24px 'Caveat'").catch(() => {});
      document.fonts.load("700 16px 'Inter'").catch(() => {});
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
      const res = await fetch("/api/quotes", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Cloud unavailable");
      const cloudQuotes = (data.quotes || []).map(q => ({ ...q, source: "cloud" }));
      const cloudIds = new Set(cloudQuotes.map(q => q.id));
      const localQuotes = readLocalQuotes()
        .filter(q => q?.id && !cloudIds.has(q.id))
        .map(q => ({ ...q, source: "local" }));
      setQuotes(sortQuotes([...cloudQuotes, ...localQuotes]));
      setCloudAvailable(true);
    } catch {
      setCloudAvailable(false);
      setQuotes(sortQuotes(readLocalQuotes().map(q => ({ ...q, source: "local" }))));
    }
  }

  function sortQuotes(list) {
    return [...list].sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
  }

  function applyQuote(item) {
    setDraft({
      text: item.text || "",
      reference: item.reference || "",
      author: item.author || "",
      category: item.category || "",
      edition: item.edition || "",
    });
    const savedDesign = item.design || {};
    setDesign(prev => ({
      ...DEFAULT_QUOTE_DESIGN,
      outputId: prev.outputId,
      paletteId: normalizeQuotePaletteId(savedDesign.paletteId),
      fontScale: Number(savedDesign.fontScale) || 1,
      showReference: savedDesign.showReference !== false,
    }));
    setQuoteId(item.id);
    setQuoteSource(item.source === "local" ? "local" : "cloud");
    setTab("write");
    setError("");
  }

  function newQuote() {
    setQuoteId(null);
    setQuoteSource(null);
    setDraft({ text: "", reference: "", author: "", category: "", edition: "" });
    setError("");
    setTab("write");
  }

  function duplicateQuote(item) {
    applyQuote(item);
    setQuoteId(null);
    setQuoteSource(null);
    setTab("write");
    showToast("Copied into a new draft");
  }

  async function saveQuote() {
    const cleaned = cleanDraft(draft);
    if (!cleaned.text) {
      setError("Add some quote text before saving.");
      return;
    }
    if (cleaned.text.length > 800) {
      setError("Keep quote text under 800 characters so the graphic stays readable.");
      return;
    }
    setError("");
    setBusy("Saving…");
    const savedDesign = designForSave(design);
    const previousId = quoteId;
    const previousSource = quoteSource;

    try {
      const res = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: previousSource === "cloud" ? previousId : undefined,
          quote: { ...cleaned, design: savedDesign },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Cloud save failed");
      if (previousSource === "local" && previousId) {
        writeLocalQuotes(readLocalQuotes().filter(q => q.id !== previousId));
      }
      setQuoteId(data.id);
      setQuoteSource("cloud");
      await loadLibrary();
      showToast("Quote saved to the library");
    } catch {
      const localId = previousSource === "local" && previousId ? previousId : `local_${Date.now().toString(36)}`;
      const now = new Date().toISOString();
      const existing = readLocalQuotes().find(q => q.id === localId);
      const entry = {
        id: localId,
        ...cleaned,
        design: savedDesign,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };
      writeLocalQuotes([entry, ...readLocalQuotes().filter(q => q.id !== localId)]);
      setQuoteId(localId);
      setQuoteSource("local");
      setCloudAvailable(false);
      await loadLibrary();
      showToast("Saved locally — cloud library unavailable", "warning");
    } finally {
      setBusy("");
    }
  }

  async function deleteQuote(item) {
    if (!item?.id) return;
    const label = item.reference ? ` “${item.reference}”` : "";
    if (!window.confirm(`Delete quote${label}?`)) return;
    setError("");
    if (item.source === "cloud") {
      try {
        const res = await fetch(`/api/quotes?id=${encodeURIComponent(item.id)}`, { method: "DELETE" });
        if (!res.ok) throw new Error("Delete failed");
      } catch {
        setError("Could not delete that quote from cloud storage.");
        return;
      }
    } else {
      writeLocalQuotes(readLocalQuotes().filter(q => q.id !== item.id));
    }
    if (quoteId === item.id) {
      setQuoteId(null);
      setQuoteSource(null);
    }
    await loadLibrary();
    showToast("Quote deleted");
  }

  // ---------------------------------------------------------------- capture/export
  useEffect(() => {
    if (!captureJob || !captureRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        await document.fonts.ready;
        await Promise.all([
          document.fonts.load("italic 500 64px 'Caveat'"),
          document.fonts.load("500 32px 'Caveat'"),
          document.fonts.load("700 16px 'Inter'"),
        ]).catch(() => {});
        const img = captureRef.current.querySelector("img");
        if (img && !img.complete) {
          await new Promise(resolve => {
            img.onload = resolve;
            img.onerror = resolve;
          });
        }
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const canvas = await html2canvas(captureRef.current, {
          scale: 1,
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

  function capture(quote, designSnapshot, width) {
    return new Promise((resolve, reject) => {
      setCaptureJob({ quote, design: designSnapshot, width, nonce: Date.now(), resolve, reject });
    });
  }

  async function exportPng(quote = draft, designOverride = design) {
    const text = String(quote.text || "").trim();
    if (!text) {
      setError("Add some quote text before downloading the graphic.");
      return;
    }
    const targetOutput = getOutputPreset(designOverride.outputId);
    setError("");
    setBusy("Rendering graphic…");
    try {
      await ensureQuoteTemplate(designOverride.paletteId).catch(() => null);
      const canvas = await capture(
        { ...quote, text },
        { ...designOverride },
        targetOutput.width
      );
      download(
        canvas.toDataURL("image/png"),
        `${slugifyQuote(quote.reference || text)}-quote-to-devote.png`
      );
      showToast("Quote graphic downloaded");
    } catch (e) {
      setError(`Render failed: ${e.message}`);
    } finally {
      setBusy("");
    }
  }

  function copyCaption() {
    const text = String(draft.text || "").trim();
    if (!text) return;
    const attribution = formatQuoteAttribution(draft);
    const lines = [text];
    if (attribution) lines.push(`— ${attribution}`);
    lines.push("", "ECCF Bible Reading Club • Quote To Devote");
    navigator.clipboard?.writeText(lines.join("\n"));
    showToast("Caption copied");
  }

  function updateDesign(patch) {
    setDesign(d => ({ ...d, ...patch }));
  }

  const filteredQuotes = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return quotes;
    return quotes.filter(item =>
      [item.text, item.reference, item.author, item.category, item.edition]
        .some(value => String(value || "").toLowerCase().includes(query))
    );
  }, [quotes, search]);

  const tabs = [
    { id: "write", label: "Composer", icon: PenLine },
    { id: "library", label: `Library${quotes.length ? ` (${quotes.length})` : ""}`, icon: Library },
    { id: "design", label: "Design", icon: Palette },
  ];

  const draftAttribution = formatQuoteAttribution(draft);
  const savedLabel = quoteId
    ? quoteSource === "local" ? "Saved locally" : "Editing saved quote"
    : "New draft";

  return (
    <div className={styles.page}>
      <header className={styles.topbar}>
        <div className={styles.brand}>
          <a href="/" className={styles.backLink} title="Back to dashboard" aria-label="Back to dashboard">
            <ArrowLeft size={17} />
          </a>
          <img src="/eccfbrclogo_square.png" alt="" className={styles.brandLogo} />
          <div>
            <div className={styles.brandTitle}>
              Quote To Devote <span className={styles.brandBadge}>Admin</span>
            </div>
            <div className={styles.brandSub}>Write, preview, and export reading club quote graphics</div>
          </div>
        </div>

        <div className={styles.topActions}>
          <span className={cloudAvailable ? styles.chipOk : styles.chipWarn}>
            {cloudAvailable ? <Cloud size={12} /> : <CloudOff size={12} />}
            {cloudAvailable ? "Cloud library" : "Local drafts"}
          </span>
          <button className={styles.btn} onClick={newQuote}>
            <Plus size={15} /> New quote
          </button>
          <button
            className={`${styles.btn} ${styles.btnPrimary}`}
            onClick={saveQuote}
            disabled={Boolean(busy) || !draft.text.trim()}
          >
            {busy === "Saving…" ? <Loader2 size={15} className={styles.spin} /> : <Save size={15} />} Save quote
          </button>
        </div>
      </header>

      <nav className={styles.tabs} aria-label="Quote studio sections">
        {tabs.map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              className={`${styles.tab} ${tab === t.id ? styles.tabActive : ""}`}
              onClick={() => setTab(t.id)}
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
        {busy && (
          <div className={`${styles.banner} ${styles.bannerInfo}`}>
            <Loader2 size={16} className={styles.spin} />
            <span>{busy}</span>
          </div>
        )}

        {/* ------------------------------------------------------------ COMPOSER */}
        {tab === "write" && (
          <div className={styles.workGrid}>
            <section className={styles.panel}>
              <div className={styles.panelHead}>
                <h2 className={styles.panelTitle}><PenLine size={17} /> Write the quote</h2>
                <span className={styles.savedState}>{savedLabel}</span>
              </div>

              <label className={styles.control}>
                <span>Quote text <b>{draft.text.length}/800</b></span>
                <textarea
                  className={styles.textarea}
                  rows={7}
                  maxLength={800}
                  placeholder="Type the quote exactly as it should appear on the graphic…"
                  value={draft.text}
                  onChange={e => setDraft(d => ({ ...d, text: e.target.value }))}
                />
                <small>No quotation marks needed — the frame adds the oversized opening and closing quotes.</small>
              </label>

              <div className={styles.fieldRow}>
                <label className={styles.control}>
                  <span>Reference / Scripture</span>
                  <input
                    className={styles.input}
                    maxLength={160}
                    placeholder="e.g. Proverbs 3:5–6"
                    value={draft.reference}
                    onChange={e => setDraft(d => ({ ...d, reference: e.target.value }))}
                  />
                </label>
                <label className={styles.control}>
                  <span>Author / Attribution <small>optional</small></span>
                  <input
                    className={styles.input}
                    maxLength={160}
                    placeholder="e.g. ECCF Devotional"
                    value={draft.author}
                    onChange={e => setDraft(d => ({ ...d, author: e.target.value }))}
                  />
                </label>
              </div>

              <div className={styles.fieldRow}>
                <label className={styles.control}>
                  <span>Category <small>library tag</small></span>
                  <input
                    className={styles.input}
                    maxLength={80}
                    placeholder="Faith, Hope, Grace…"
                    value={draft.category}
                    onChange={e => setDraft(d => ({ ...d, category: e.target.value }))}
                  />
                </label>
                <label className={styles.control}>
                  <span>Edition <small>library tag</small></span>
                  <input
                    className={styles.input}
                    maxLength={80}
                    placeholder="e.g. 2026"
                    value={draft.edition}
                    onChange={e => setDraft(d => ({ ...d, edition: e.target.value }))}
                  />
                </label>
              </div>

              <div className={styles.actionRow}>
                <button
                  className={`${styles.btn} ${styles.btnPrimary}`}
                  onClick={saveQuote}
                  disabled={Boolean(busy) || !draft.text.trim()}
                >
                  <Save size={15} /> Save quote
                </button>
                <button className={styles.btn} onClick={newQuote}>
                  <Plus size={15} /> New blank quote
                </button>
                {quoteId && (
                  <button
                    className={`${styles.btn} ${styles.btnDangerGhost}`}
                    onClick={() => deleteQuote({ id: quoteId, source: quoteSource, reference: draft.reference })}
                  >
                    <Trash2 size={15} /> Delete
                  </button>
                )}
              </div>

              <div className={styles.tipBox}>
                <strong>Make it fit beautifully</strong>
                <span>
                  Quotes around 20–150 words look strongest. Longer passages automatically step down in size
                  so everything stays inside the teal frame. {draftAttribution ? `Preview attribution: “${draftAttribution}”.` : "Add a reference to show it beneath the quote."}
                </span>
              </div>
            </section>

            <section className={`${styles.panel} ${styles.previewPanel}`}>
              <div className={styles.panelHead}>
                <h2 className={styles.panelTitle}><Sparkles size={17} /> Live preview</h2>
                <span className={styles.muted}>{output.width} × {output.width}px · {paletteLabel}</span>
              </div>
              <CardPreview quote={draft} design={design} maxWidth={640} />
              <div className={styles.exportRow}>
                <button
                  className={`${styles.btn} ${styles.btnPrimary}`}
                  onClick={() => exportPng()}
                  disabled={Boolean(busy) || !draft.text.trim()}
                >
                  {busy === "Rendering graphic…" ? <Loader2 size={15} className={styles.spin} /> : <ImageDown size={15} />} Download PNG
                </button>
                <button className={styles.btn} onClick={copyCaption} disabled={!draft.text.trim()}>
                  <Copy size={15} /> Copy caption
                </button>
                <button className={styles.btn} onClick={() => setTab("design")}>
                  <Palette size={15} /> Customize design
                </button>
              </div>
            </section>
          </div>
        )}

        {/* ------------------------------------------------------------- LIBRARY */}
        {tab === "library" && (
          <section className={styles.panel}>
            <div className={styles.panelHead}>
              <h2 className={styles.panelTitle}>
                <Library size={17} /> Saved quotes
                <span className={styles.count}>{quotes.length}</span>
              </h2>
              <div className={styles.libraryTools}>
                <div className={styles.searchWrap}>
                  <Search size={14} />
                  <input
                    className={styles.searchInput}
                    placeholder="Search quotes, references, tags…"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                  {search && (
                    <button className={styles.clearSearch} onClick={() => setSearch("")} aria-label="Clear search">
                      <X size={12} />
                    </button>
                  )}
                </div>
                <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={newQuote}>
                  <Plus size={15} /> New quote
                </button>
              </div>
            </div>

            {quotes.length === 0 ? (
              <div className={styles.emptyLarge}>
                <Library size={36} />
                <strong>No saved quotes yet</strong>
                <span>Write a quote in the Composer and press Save quote to keep it here.</span>
                <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setTab("write")}>
                  <PenLine size={15} /> Open Composer
                </button>
              </div>
            ) : filteredQuotes.length === 0 ? (
              <div className={styles.empty}>
                <Search size={28} />
                <strong>No quotes match “{search}”</strong>
                <span>Try a different word or clear the search.</span>
              </div>
            ) : (
              <div className={styles.quoteList}>
                {filteredQuotes.map(item => {
                  const attribution = formatQuoteAttribution(item);
                  return (
                    <article key={`${item.source}-${item.id}`} className={styles.quoteItem}>
                      <div className={styles.quoteItemMain}>
                        <div className={styles.quoteItemTop}>
                          <span
                            className={styles.paletteDot}
                            style={paletteDotStyle(item.design?.paletteId || DEFAULT_QUOTE_DESIGN.paletteId)}
                          />
                          <span className={styles.quoteItemSource}>
                            {item.source === "cloud" ? "Cloud" : "Local draft"}
                          </span>
                          {item.category && <span className={styles.tag}>{item.category}</span>}
                          {item.edition && <span className={styles.tag}>{item.edition}</span>}
                        </div>
                        <p className={styles.quoteItemText}>“{item.text}”</p>
                        <div className={styles.quoteItemMeta}>
                          {attribution || "No reference"}
                          {item.updatedAt ? ` · Updated ${new Date(item.updatedAt).toLocaleDateString()}` : ""}
                        </div>
                      </div>
                      <div className={styles.quoteItemActions}>
                        <button className={styles.btnSmall} onClick={() => applyQuote(item)}>
                          <Pencil size={13} /> Edit
                        </button>
                        <button
                          className={styles.btnSmall}
                          onClick={() => exportPng(item, { ...design, ...(item.design || {}) })}
                          disabled={Boolean(busy)}
                          title="Download this quote as a PNG"
                        >
                          <ImageDown size={13} /> PNG
                        </button>
                        <button className={styles.btnSmall} onClick={() => duplicateQuote(item)} title="Duplicate quote">
                          <Copy size={13} />
                        </button>
                        <button
                          className={`${styles.btnSmall} ${styles.btnDanger}`}
                          onClick={() => deleteQuote(item)}
                          title="Delete quote"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* -------------------------------------------------------------- DESIGN */}
        {tab === "design" && (
          <div className={styles.designGrid}>
            <section className={styles.panel}>
              <h2 className={styles.panelTitle}><Palette size={17} /> Graphic design</h2>

              <div className={styles.templateCard}>
                <img
                  src={customColor ? "/quotes/quote-template.jpg" : palette.background}
                  alt=""
                  className={styles.templateThumb}
                />
                <div className={styles.templateCopy}>
                  <strong>Exact template artwork — recolorable</strong>
                  <span>
                    The brush frame, heading, logo, and club pill keep the supplied layout and texture.
                    Choose a color theme or custom shade below — the logo stays in its original colors.
                  </span>
                </div>
              </div>

              <div className={styles.control}>
                <span>Color theme <b>{paletteLabel}</b></span>
                <div className={styles.swatchGrid} role="group" aria-label="Color theme">
                  {QUOTE_PALETTES.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      className={`${styles.swatch} ${palette.id === p.id ? styles.swatchActive : ""}`}
                      onClick={() => updateDesign({ paletteId: p.id })}
                      aria-pressed={palette.id === p.id}
                    >
                      <span
                        className={styles.swatchPreview}
                        style={{
                          backgroundImage: `url(${p.background})`,
                          backgroundSize: "cover",
                          backgroundPosition: "center",
                        }}
                      />
                      <span className={styles.swatchLabel}>{p.label}</span>
                    </button>
                  ))}
                </div>
                <div className={styles.customColorRow}>
                  <label className={styles.customColorLabel}>
                    <span>Custom shade</span>
                    <input
                      type="color"
                      className={styles.colorInput}
                      value={customColor || "#118db2"}
                      onChange={e => updateDesign({ paletteId: `custom:${e.target.value.toLowerCase()}` })}
                      aria-label="Pick a custom theme color"
                    />
                  </label>
                  <span className={styles.customColorValue}>
                    {customColor ? customColor.toUpperCase() : "Pick any color"}
                  </span>
                  {customColor && (
                    <button
                      type="button"
                      className={styles.btnSmall}
                      onClick={() => updateDesign({ paletteId: DEFAULT_QUOTE_DESIGN.paletteId })}
                    >
                      Use original
                    </button>
                  )}
                </div>
                <small>Every shade recolors the same template artwork; the white text and logo stay untouched.</small>
              </div>

              <label className={styles.control}>
                <span>Quote text size <b>{Math.round(design.fontScale * 100)}%</b></span>
                <input
                  type="range"
                  min="0.8"
                  max="1.25"
                  step="0.01"
                  value={design.fontScale}
                  onChange={e => updateDesign({ fontScale: Number(e.target.value) })}
                />
                <small>Base size already auto-fits to the quote length; nudge it up or down here.</small>
              </label>

              <div className={styles.toggleRow}>
                <label className={styles.toggle}>
                  <input
                    type="checkbox"
                    checked={design.showReference !== false}
                    onChange={e => updateDesign({ showReference: e.target.checked })}
                  />
                  <span>Show reference / attribution under the quote</span>
                </label>
              </div>

              <label className={styles.control}>
                <span>Export resolution</span>
                <select
                  className={styles.input}
                  value={design.outputId}
                  onChange={e => updateDesign({ outputId: e.target.value })}
                >
                  {OUTPUT_PRESETS.map(o => (
                    <option key={o.id} value={o.id}>{o.label} — {o.width}×{o.width}px</option>
                  ))}
                </select>
              </label>

              <button
                className={styles.btn}
                onClick={() => setDesign(d => ({ ...DEFAULT_QUOTE_DESIGN, outputId: d.outputId }))}
              >
                <RefreshCw size={14} /> Reset design
              </button>

              <div className={styles.tipBox}>
                <strong>Each quote remembers its look</strong>
                <span>
                  Color theme, text size, and attribution visibility are saved with the quote, so it loads
                  back exactly as you styled it. Export resolution is remembered for your next download.
                </span>
              </div>
            </section>

            <section className={`${styles.panel} ${styles.previewPanel}`}>
              <div className={styles.panelHead}>
                <h2 className={styles.panelTitle}><Sparkles size={17} /> Live preview</h2>
                <span className={styles.muted}>{output.width} × {output.width}px · {paletteLabel}</span>
              </div>
              <CardPreview quote={draft} design={design} maxWidth={640} />
              <div className={styles.exportRow}>
                <button
                  className={`${styles.btn} ${styles.btnPrimary}`}
                  onClick={() => exportPng()}
                  disabled={Boolean(busy) || !draft.text.trim()}
                >
                  {busy === "Rendering graphic…" ? <Loader2 size={15} className={styles.spin} /> : <Download size={15} />} Download PNG
                </button>
                <button className={styles.btn} onClick={() => setTab("write")}>
                  <PenLine size={15} /> Back to writing
                </button>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Hidden full-resolution card used when capturing PNG exports. */}
      <div style={{ position: "fixed", left: -100000, top: 0, pointerEvents: "none" }} aria-hidden>
        {captureJob && (
          <QuoteCard
            ref={captureRef}
            quote={captureJob.quote}
            design={captureJob.design}
            width={captureJob.width}
          />
        )}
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

function CardPreview({ quote, design, maxWidth = 640 }) {
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const available = el.clientWidth - 12;
      setWidth(Math.max(220, Math.min(maxWidth, Math.floor(available))));
    };
    measure();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(measure);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [maxWidth]);

  return (
    <div ref={wrapRef} className={styles.cardPreview}>
      {width > 0 && <QuoteCard quote={quote} design={design} width={width} />}
    </div>
  );
}
