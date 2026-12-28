"use client";

import { forwardRef, useId } from "react";
import {
  formatQuoteAttribution,
  getQuotePalette,
  quoteFontSizeEm,
} from "@/lib/quotes/template";
import styles from "./QuoteCard.module.css";

// Renders the 1:1 "Quote To Devote" graphic. All sizing is em-based so the
// same component scales cleanly from the on-screen preview to a 1080/2160px
// PNG export.
const QuoteCard = forwardRef(function QuoteCard({ quote = {}, design = {}, width = 1080 }, ref) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const palette = getQuotePalette(design.paletteId);
  const text = String(quote.text || "").trim();
  const attribution = formatQuoteAttribution(quote);
  const showReference = design.showReference !== false;
  const fontScale = Number(design.fontScale) || 1;
  const baseFont = width / 67.5; // 16px at 1080, 32px at 2160
  const textEm = quoteFontSizeEm(text || "Sample quote") * fontScale;

  const rootStyle = {
    width,
    height: width,
    fontSize: `${baseFont}px`,
    "--q-ink": palette.ink,
    "--q-accent": palette.accent,
    "--q-pill": palette.pillText,
    "--q-frame": palette.frame,
    "--q-quote-mark": palette.quoteMark,
  };

  return (
    <div ref={ref} className={styles.card} style={rootStyle}>
      <svg
        className={styles.sky}
        viewBox="0 0 1080 1080"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0.25" y2="1">
            <stop offset="0%" stopColor={palette.skyTop} />
            <stop offset="52%" stopColor={palette.skyMid} />
            <stop offset="100%" stopColor={palette.skyBottom} />
          </linearGradient>
          <radialGradient id={`${uid}-sun`} cx="0.78" cy="0.16" r="0.62">
            <stop offset="0%" stopColor={palette.sun} stopOpacity="0.95" />
            <stop offset="45%" stopColor={palette.sun} stopOpacity="0.35" />
            <stop offset="100%" stopColor={palette.sun} stopOpacity="0" />
          </radialGradient>
          <filter id={`${uid}-cloud`} x="-30%" y="-60%" width="160%" height="220%">
            <feGaussianBlur stdDeviation="16" />
          </filter>
        </defs>
        <rect width="1080" height="1080" fill={`url(#${uid}-sky)`} />
        <rect width="1080" height="1080" fill={`url(#${uid}-sun)`} />
        <g filter={`url(#${uid}-cloud)`} fill={palette.cloud} opacity={palette.cloudOpacity}>
          <ellipse cx="90" cy="205" rx="165" ry="62" />
          <ellipse cx="228" cy="170" rx="122" ry="58" />
          <ellipse cx="342" cy="205" rx="105" ry="45" />
          <ellipse cx="980" cy="338" rx="150" ry="55" />
          <ellipse cx="850" cy="312" rx="105" ry="49" />
          <ellipse cx="92" cy="874" rx="155" ry="65" />
          <ellipse cx="225" cy="842" rx="120" ry="55" />
          <ellipse cx="985" cy="930" rx="165" ry="68" />
          <ellipse cx="845" cy="896" rx="120" ry="55" />
        </g>
        <g fill={palette.cloud} opacity={palette.cloudOpacity * 0.45}>
          <ellipse cx="510" cy="104" rx="175" ry="32" />
          <ellipse cx="960" cy="610" rx="100" ry="30" />
          <ellipse cx="60" cy="575" rx="96" ry="30" />
        </g>
        <g fill="none" stroke={palette.cloud} strokeOpacity="0.26" strokeWidth="2">
          <circle cx="840" cy="150" r="72" />
          <circle cx="840" cy="150" r="104" />
        </g>
      </svg>

      <div className={styles.logoLockup} aria-hidden="true">
        <img src="/quote-logo.png" alt="" className={styles.logoImg} />
      </div>

      <div className={styles.brushWrap} aria-hidden="true">
        <svg viewBox="0 0 900 600" preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient id={`${uid}-brush`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={palette.brushLight} />
              <stop offset="35%" stopColor={palette.brush} />
              <stop offset="100%" stopColor={palette.brushDark} />
            </linearGradient>
            <filter id={`${uid}-rough`} x="-12%" y="-20%" width="124%" height="140%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.012 0.085"
                numOctaves="2"
                seed="11"
                result="noise"
              />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="30" xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </defs>
          <g filter={`url(#${uid}-rough)`}>
            <path
              d="M58 134 C 150 32 318 12 474 40 C 656 72 828 108 860 242 C 892 374 786 508 612 558 C 438 608 186 578 88 458 C 6 360 8 220 58 134 Z"
              fill={`url(#${uid}-brush)`}
            />
          </g>
          <path
            d="M112 250 C 232 148 392 115 548 148"
            fill="none"
            stroke={palette.brushLight}
            strokeWidth="22"
            strokeLinecap="round"
            opacity="0.42"
          />
          <path
            d="M182 455 C 318 535 492 548 650 492"
            fill="none"
            stroke={palette.brushDark}
            strokeWidth="18"
            strokeLinecap="round"
            opacity="0.32"
          />
          <path
            d="M96 190 C 186 105 320 78 462 90"
            fill="none"
            stroke={palette.brushDark}
            strokeWidth="9"
            strokeLinecap="round"
            opacity="0.28"
          />
          <path
            d="M704 96 C 782 140 822 200 836 272"
            fill="none"
            stroke={palette.brushLight}
            strokeWidth="10"
            strokeLinecap="round"
            opacity="0.35"
          />
        </svg>
      </div>

      <div className={styles.frame}>
        <span className={styles.quoteMarkOpen} aria-hidden="true">“</span>
        <div className={styles.headingBlock}>
          <div className={styles.scriptHeading}>Quote</div>
          <div className={styles.subheading}>To Devote</div>
        </div>
        <div className={styles.quoteBody}>
          {text ? (
            <p className={styles.quoteText} style={{ fontSize: `${textEm}em` }}>{text}</p>
          ) : (
            <p className={styles.quotePlaceholder} style={{ fontSize: `${Math.min(textEm, 2.1)}em` }}>
              Your quote will appear here…
            </p>
          )}
          {showReference && attribution && (
            <div className={styles.attribution}>— {attribution}</div>
          )}
        </div>
        <span className={styles.quoteMarkClose} aria-hidden="true">”</span>
      </div>

      <div className={styles.pill}>ECCF BIBLE READING CLUB</div>
    </div>
  );
});

export default QuoteCard;
