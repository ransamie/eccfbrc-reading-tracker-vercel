"use client";

import { useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import { BOOKS } from "@/lib/schedule/books";
import { countRangeChapters, generatePlan } from "@/lib/schedule/generate";
import styles from "./ScheduleStudio.module.css";

const SCOPES = [
  { id: "bible", label: "Entire Bible" },
  { id: "nt", label: "New Testament" },
  { id: "custom", label: "Custom range" },
];

const PACE_PRESETS = [1, 2, 3, 4, 5];

export default function ScheduleWizard({ onGenerated }) {
  const [scope, setScope] = useState("bible");
  const [chaptersPerDay, setChaptersPerDay] = useState(4);
  const [startBook, setStartBook] = useState(0);
  const [startChapter, setStartChapter] = useState(1);
  const [endBook, setEndBook] = useState(65);
  const [endChapter, setEndChapter] = useState(22);
  const [error, setError] = useState("");

  const range = useMemo(() => {
    const isBible = scope === "bible";
    const isNT = scope === "nt";
    const sb = isBible ? 0 : isNT ? 39 : Number(startBook);
    const sc = isBible || isNT ? 1 : Number(startChapter);
    const eb = isBible || isNT ? 65 : Number(endBook);
    const ec = isBible || isNT ? 22 : Number(endChapter);
    const chapters = countRangeChapters(sb, sc, eb, ec);
    const perDay = Math.max(1, Math.min(20, Number(chaptersPerDay) || 1));
    const days = chapters ? Math.ceil(chapters / perDay) : 0;
    return { sb, sc, eb, ec, chapters, days, rounds: days ? Math.ceil(days / 10) : 0 };
  }, [scope, chaptersPerDay, startBook, startChapter, endBook, endChapter]);

  const generate = () => {
    setError("");
    try {
      if (!range.chapters) throw new Error("Choose a valid reading range.");
      const plan = generatePlan({
        startBookIndex: range.sb,
        startChapter: range.sc,
        endBookIndex: range.eb,
        endChapter: range.ec,
        chaptersPerDay,
      });
      const label = scope === "bible" ? "Entire Bible" : scope === "nt" ? "New Testament" : "Custom range";
      plan.name = `${label} · ${chaptersPerDay} chapters/day`;
      onGenerated(plan);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className={styles.wizard}>
      <div className={styles.control}>
        <span>What are you reading?</span>
        <div className={styles.scopeRow}>
          {SCOPES.map(s => (
            <button
              type="button"
              key={s.id}
              className={`${styles.scopeBtn} ${scope === s.id ? styles.scopeActive : ""}`}
              onClick={() => setScope(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {scope === "custom" && (
        <div className={styles.rangeGrid}>
          <label className={styles.control}>
            <span>Start</span>
            <div className={styles.rangeInputs}>
              <select
                className={styles.input}
                value={startBook}
                onChange={e => {
                  const index = Number(e.target.value);
                  setStartBook(index);
                  setStartChapter(c => Math.min(c, BOOKS[index].chapters));
                }}
              >
                {BOOKS.map((b, i) => <option key={b.name} value={i}>{b.name}</option>)}
              </select>
              <input
                className={styles.input}
                type="number"
                min="1"
                max={BOOKS[startBook].chapters}
                value={startChapter}
                onChange={e => setStartChapter(Math.max(1, Math.min(BOOKS[startBook].chapters, Number(e.target.value) || 1)))}
              />
            </div>
          </label>
          <label className={styles.control}>
            <span>End</span>
            <div className={styles.rangeInputs}>
              <select
                className={styles.input}
                value={endBook}
                onChange={e => {
                  const index = Number(e.target.value);
                  setEndBook(index);
                  setEndChapter(c => Math.min(c, BOOKS[index].chapters));
                }}
              >
                {BOOKS.map((b, i) => <option key={b.name} value={i}>{b.name}</option>)}
              </select>
              <input
                className={styles.input}
                type="number"
                min="1"
                max={BOOKS[endBook].chapters}
                value={endChapter}
                onChange={e => setEndChapter(Math.max(1, Math.min(BOOKS[endBook].chapters, Number(e.target.value) || 1)))}
              />
            </div>
          </label>
        </div>
      )}

      <div className={styles.control}>
        <span>Chapters per day</span>
        <div className={styles.presetRow}>
          {PACE_PRESETS.map(n => (
            <button
              type="button"
              key={n}
              className={`${styles.preset} ${Number(chaptersPerDay) === n ? styles.presetActive : ""}`}
              onClick={() => setChaptersPerDay(n)}
            >
              {n}
            </button>
          ))}
          <input
            className={styles.input}
            style={{ maxWidth: "80px" }}
            type="number"
            min="1"
            max="20"
            value={chaptersPerDay}
            onChange={e => setChaptersPerDay(Number(e.target.value) || 1)}
            aria-label="Custom chapters per day"
          />
        </div>
      </div>

      <div className={styles.wizardSummary}>
        <div><strong>{range.chapters}</strong><span>chapters</span></div>
        <div><strong>{range.days}</strong><span>days</span></div>
        <div><strong>{range.rounds}</strong><span>rounds</span></div>
      </div>

      {error && <div className={styles.wizardError}>{error}</div>}

      <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={generate}>
        <Sparkles size={15} /> Generate schedule
      </button>

      <div className={styles.tipBox}>
        <strong>Same engine, same posters</strong>
        <span>
          A generated plan flows into the round sheets exactly like a parsed PDF: validation, editing, round
          previews and every export format all work the same way.
        </span>
      </div>
    </div>
  );
}
