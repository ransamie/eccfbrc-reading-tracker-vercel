"use client";

import { forwardRef, useEffect, useRef, useState } from "react";
import {
  QUOTE_TEMPLATE_BACKGROUND,
  formatQuoteAttribution,
  getQuotePalette,
  parseCustomColor,
  quoteFontSizeEm,
} from "@/lib/quotes/template";
import { ensureQuoteTemplate, getCachedQuoteTemplate } from "@/lib/quotes/recolor";
import styles from "./QuoteCard.module.css";

// Renders the 1:1 "Quote To Devote" graphic using the exact supplied template
// artwork. Presets use pre-recolored copies of the template; custom colors are
// recolored in the browser with the same hue-rotation algorithm. Only the
// quote text and optional reference are overlaid in the empty center area.
// All sizing is em-based so the same component scales cleanly from preview to
// full-resolution PNG export.
const QuoteCard = forwardRef(function QuoteCard({ quote = {}, design = {}, width = 1080 }, ref) {
  const text = String(quote.text || "").trim();
  const attribution = formatQuoteAttribution(quote);
  const showReference = design.showReference !== false;
  const fontScale = Number(design.fontScale) || 1;
  const baseFont = width / 67.5; // 16px at 1080, 23.7px at 1600, 32px at 2160
  const maxEm = quoteFontSizeEm(text || "Sample quote") * fontScale;

  const palette = getQuotePalette(design.paletteId);
  const customColor = parseCustomColor(palette.id);
  const [generated, setGenerated] = useState(() => ({
    id: palette.id,
    url: customColor ? getCachedQuoteTemplate(palette.id) : null,
  }));

  useEffect(() => {
    if (!customColor) return undefined;
    const cached = getCachedQuoteTemplate(palette.id);
    if (cached) {
      setGenerated({ id: palette.id, url: cached });
      return undefined;
    }
    let cancelled = false;
    ensureQuoteTemplate(palette.id)
      .then(url => {
        if (!cancelled && url) setGenerated({ id: palette.id, url });
      })
      .catch(() => {
        /* fall back to the original template background */
      });
    return () => {
      cancelled = true;
    };
  }, [palette.id, customColor]);

  const customUrl = generated.id === palette.id ? generated.url : null;
  const backgroundSrc = customColor
    ? customUrl || QUOTE_TEMPLATE_BACKGROUND
    : palette.background;

  const areaRef = useRef(null);
  const contentRef = useRef(null);
  const [fitEm, setFitEm] = useState(maxEm);

  // Shrink the overlay text until every line fits inside the template's empty
  // text area. Runs again whenever the quote, reference, or scale changes.
  useEffect(() => {
    const area = areaRef.current;
    const content = contentRef.current;
    if (!area || !content) return;

    let size = maxEm;
    content.style.fontSize = `${size}em`;

    let guard = 0;
    while (
      (content.scrollHeight > area.clientHeight + 0.5 ||
        content.scrollWidth > area.clientWidth + 0.5) &&
      size > 0.45 &&
      guard < 300
    ) {
      size = Math.max(0.45, Math.round((size - 0.02) * 1000) / 1000);
      content.style.fontSize = `${size}em`;
      guard += 1;
    }

    setFitEm(size);
  }, [maxEm, text, attribution, showReference, width]);

  const rootStyle = {
    width,
    height: width,
    fontSize: `${baseFont}px`,
  };

  return (
    <div ref={ref} className={styles.card} style={rootStyle}>
      <img
        src={backgroundSrc}
        alt=""
        className={styles.template}
        draggable={false}
      />

      <div ref={areaRef} className={styles.quoteArea}>
        <div ref={contentRef} className={styles.quoteContent} style={{ fontSize: `${fitEm}em` }}>
          {text ? (
            <p className={styles.quoteText}>{text}</p>
          ) : (
            <p className={styles.quotePlaceholder}>Your quote will appear here…</p>
          )}
          {showReference && attribution && (
            <div className={styles.attribution}>{attribution}</div>
          )}
        </div>
      </div>
    </div>
  );
});

export default QuoteCard;
