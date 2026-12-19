"use client";

import { forwardRef } from "react";
import { TEMPLATE } from "@/lib/schedule/template";
import { buildCardContent, cardColorForSlot, chunkCards } from "@/lib/schedule/poster";

// Renders one round poster at an arbitrary width. All geometry is derived from
// the measured master template, so every size is a faithful scale.
const RoundPoster = forwardRef(function RoundPoster({ round, design = {}, width = 1600 }, ref) {
  if (!round) return null;

  const scale = width / TEMPLATE.sourceWidth;
  const height = Math.round(TEMPLATE.sourceHeight * scale);
  const palette = design.palette || {};
  const blue = palette.blue || TEMPLATE.colors.blue;
  const black = palette.black || TEMPLATE.colors.black;

  const cardW = TEMPLATE.card.widthRatio * width;
  const cardH = TEMPLATE.card.heightRatio * height;
  const xs = TEMPLATE.card.xRatios.map(r => r * width);
  const ys = TEMPLATE.card.yRatios.map(r => r * height);
  const tenthY = TEMPLATE.card.tenthYRatio * height;
  const gapX = xs[1] - xs[0] - cardW;
  const gapY = ys[1] - ys[0] - cardH;

  const rows = chunkCards(round.days, 3);
  const total = round.days.length;

  const title = String(design.titlePattern || "BIBLE READING ROUND {n}").replace(/\{n\}/g, String(round.number));
  const titleSize = TEMPLATE.title.sizeRatio * width * (design.titleScale || 1);

  const baseFont = width * 0.02875 * (design.fontScale || 1);
  const padding = width * TEMPLATE.cardText.paddingRatio;

  return (
    <div
      ref={ref}
      style={{
        width,
        height,
        position: "relative",
        overflow: "hidden",
        background: "#eaf6fd",
        fontFamily: "Inter, 'Helvetica Neue', Arial, sans-serif",
        color: "#000",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/schedule/template-bg.jpg"
        alt=""
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
      />

      {design.showTitle !== false && (
        <div
          style={{
            position: "absolute",
            top: TEMPLATE.title.topRatio * height,
            left: 0,
            right: 0,
            textAlign: "center",
            fontSize: titleSize,
            fontWeight: 800,
            letterSpacing: TEMPLATE.title.letterSpacing,
            lineHeight: 1,
            color: "#000",
          }}
        >
          {title}
        </div>
      )}

      {rows.map((row, rowIndex) =>
        row.map((day, colIndex) => {
          const slot = rowIndex * 3 + colIndex + 1;
          let x;
          if (row.length === 3) x = xs[colIndex];
          else if (row.length === 1) x = xs[1];
          else x = (width - (row.length * cardW + (row.length - 1) * gapX)) / 2;
          const y = rowIndex < 3 ? ys[rowIndex] : tenthY + (rowIndex - 3) * (cardH + gapY);
          const color = cardColorForSlot(slot, total, { mode: design.colorMode || "checker", blue, black });
          const content = buildCardContent(day, { cardWidth: cardW, cardHeight: cardH, baseFontSize: baseFont, padding });

          return (
            <div
              key={day.day}
              style={{
                position: "absolute",
                left: x,
                top: y,
                width: cardW,
                height: cardH,
                background: color,
                color: TEMPLATE.colors.text,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                padding,
                overflow: "hidden",
              }}
            >
              {design.showDayLabel !== false && (
                <div style={{ fontSize: content.fontSize * 0.76, fontWeight: 700, lineHeight: 1.1, marginBottom: width * 0.006 }}>
                  {content.dayLabel}
                </div>
              )}
              {content.lines.map((line, i) => (
                <div key={i} style={{ fontSize: content.fontSize, fontWeight: 800, lineHeight: TEMPLATE.cardText.lineHeight, whiteSpace: "nowrap" }}>
                  {line}
                </div>
              ))}
            </div>
          );
        })
      )}
    </div>
  );
});

export default RoundPoster;
