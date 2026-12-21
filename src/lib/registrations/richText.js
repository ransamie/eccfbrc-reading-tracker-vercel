// Small rich-text helpers shared by the form builder, schema normalizer and
// /register. Formatting mirrors Google Forms: bold, italic, underline, links
// and lists. Values are stored as sanitized HTML so they can be rendered on
// the public form without allowing arbitrary markup.

const ALLOWED_TAGS = new Set(["b", "strong", "i", "em", "u", "a", "br", "div", "p", "ul", "ol", "li"]);
const LIST_TAGS = new Set(["ul", "ol", "li"]);

const NAMED_ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00a0",
  ndash: "\u2013",
  mdash: "\u2014",
  hellip: "\u2026",
  lsquo: "\u2018",
  rsquo: "\u2019",
  ldquo: "\u201c",
  rdquo: "\u201d",
  copy: "\u00a9",
  reg: "\u00ae",
  trade: "\u2122",
};

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function decodeHtmlEntities(value) {
  return String(value ?? "").replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (match, entity) => {
    const lower = entity.toLowerCase();
    if (lower.startsWith("#x") || lower.startsWith("#")) {
      const code = lower.startsWith("#x") ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return "";
      return String.fromCodePoint(code);
    }
    return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, lower) ? NAMED_ENTITIES[lower] : match;
  });
}

// Accepts web/mail/phone links (and friendly forms such as example.com or
// name@example.com). Anything with a dangerous or unknown scheme returns "".
export function normalizeLinkHref(raw) {
  let value = decodeHtmlEntities(String(raw ?? "")).trim();
  if (!value) return "";
  value = value.replace(/[\u0000-\u001f\u007f]/g, "");
  if (/^(https?:|mailto:|tel:)/i.test(value)) return value;
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) return `mailto:${value}`;
  if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(value)) {
    return `https://${value}`;
  }
  return "";
}

function extractHref(attrs) {
  const match = String(attrs || "").match(/(?:^|\s)href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i);
  if (!match) return "";
  return match[1] ?? match[2] ?? match[3] ?? "";
}

export function richTextToPlain(input) {
  const source = String(input ?? "");
  if (!source) return "";
  const text = source
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(div|p|li|ul|ol)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, "");
  return decodeHtmlEntities(text)
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function isRichEmpty(input) {
  return richTextToPlain(input) === "";
}

export function plainTextToHtml(text, { multiline = true } = {}) {
  let value = String(text ?? "").replace(/\r\n?/g, "\n");
  if (!multiline) value = value.replace(/\s*\n+\s*/g, " ");
  return escapeHtml(value).replace(/\n/g, "<br>");
}

// Sanitises stored/editor HTML to the small allowlist above and closes any
// open tags. Raw newlines in text become <br> so legacy plain-text values keep
// their line breaks. If maxChars is set, visible text is truncated at a tag
// boundary.
export function sanitizeRichHtml(input, { allowLists = true, maxChars = 0 } = {}) {
  let html = String(input ?? "");
  if (!html) return "";

  html = html.replace(/<!--[\s\S]*?-->/g, "");
  let previous;
  do {
    previous = html;
    html = html.replace(
      /<(script|style|iframe|object|embed|template|noscript|svg|math|textarea|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
      ""
    );
  } while (html !== previous);

  const out = [];
  const stack = [];
  let remaining = maxChars > 0 ? maxChars : Infinity;
  let truncated = false;

  function emitText(raw) {
    if (!raw || truncated) return;
    let text = decodeHtmlEntities(raw).replace(/\r\n?/g, "\n");
    if (remaining !== Infinity) {
      const chars = Array.from(text);
      if (chars.length >= remaining) {
        text = chars.slice(0, remaining).join("");
        truncated = true;
      }
      remaining -= chars.length;
    }
    if (text) out.push(escapeHtml(text).replace(/\n/g, "<br>"));
  }

  let i = 0;
  while (i < html.length && !truncated) {
    const lt = html.indexOf("<", i);
    if (lt === -1) {
      emitText(html.slice(i));
      break;
    }
    if (lt > i) emitText(html.slice(i, lt));
    if (truncated) break;

    let gt = -1;
    let quote = null;
    for (let j = lt + 1; j < html.length; j += 1) {
      const ch = html[j];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === ">") {
        gt = j;
        break;
      }
    }
    if (gt === -1) {
      emitText(html.slice(lt));
      break;
    }

    const inner = html.slice(lt + 1, gt);
    i = gt + 1;
    const match = inner.match(/^\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9:-]*)([\s\S]*)$/);
    if (!match) {
      emitText("<");
      i = lt + 1;
      continue;
    }

    const closing = match[1] === "/";
    const tag = match[2].toLowerCase();
    const attrs = match[3] || "";
    if (!ALLOWED_TAGS.has(tag)) continue;
    if (!allowLists && LIST_TAGS.has(tag)) continue;

    if (tag === "br") {
      if (!closing) out.push("<br>");
      continue;
    }

    if (closing) {
      const index = stack.lastIndexOf(tag);
      if (index === -1) continue;
      while (stack.length > index) {
        out.push(`</${stack.pop()}>`);
      }
      continue;
    }

    if (tag === "a") {
      const href = normalizeLinkHref(extractHref(attrs));
      if (!href) continue;
      if (stack.includes("a")) {
        while (stack.length) {
          const open = stack.pop();
          out.push(`</${open}>`);
          if (open === "a") break;
        }
      }
      out.push(`<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">`);
      stack.push("a");
      continue;
    }

    if (tag === "li" && stack[stack.length - 1] === "li") {
      out.push(`</${stack.pop()}>`);
    }
    if (tag === "p" && stack[stack.length - 1] === "p") {
      out.push(`</${stack.pop()}>`);
    }

    out.push(`<${tag}>`);
    stack.push(tag);
  }

  while (stack.length) {
    out.push(`</${stack.pop()}>`);
  }

  const result = out.join("");
  return richTextToPlain(result) === "" ? "" : result;
}

export function normalizeRichValue(
  value,
  { multiline = true, allowLists = true, maxChars = 0 } = {}
) {
  let source = String(value ?? "").replace(/\r\n?/g, "\n");
  if (!multiline) source = source.replace(/\s*\n+\s*/g, " ");
  return sanitizeRichHtml(source, { allowLists: multiline && allowLists, maxChars });
}

// Replaces the small set of final-screen tokens with escaped visitor details.
// Only text nodes are touched, so tokens inside link URLs stay untouched.
export function fillRichTokens(html, vars = {}) {
  const source = String(html ?? "");
  if (!source) return "";
  return source.replace(/(<[^>]*>)|(\{(?:name|email)\})/g, (match, tag, token) => {
    if (tag) return tag;
    const key = token.slice(1, -1);
    return escapeHtml(vars[key] ?? "");
  });
}

function trimUrlEnd(value) {
  let url = value;
  while (/[.,;:!?'"\u201d\u2019\]]$/.test(url)) url = url.slice(0, -1);
  while (/\)$/.test(url) && (url.match(/\)/g) || []).length > (url.match(/\(/g) || []).length) {
    url = url.slice(0, -1);
  }
  return url;
}

function linkifyTextSegment(segment) {
  const pattern = /\b(?:https?:\/\/|www\.)[^\s<]+/gi;
  let out = "";
  let last = 0;
  for (const match of segment.matchAll(pattern)) {
    const display = trimUrlEnd(match[0]);
    const href = normalizeLinkHref(decodeHtmlEntities(display));
    if (!href) continue;
    out += segment.slice(last, match.index);
    out += `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${display}</a>`;
    last = match.index + display.length;
  }
  out += segment.slice(last);
  return out;
}

// Turns bare URLs in sanitized rich text into links, like Google Forms does,
// so a pasted link (e.g. a WhatsApp group) is clickable. Existing links are
// left untouched.
export function linkifyRichHtml(input) {
  const html = String(input ?? "");
  if (!html) return "";
  let anchorDepth = 0;
  return html
    .split(/(<[^>]*>)/)
    .map(part => {
      if (!part) return "";
      if (part.startsWith("<")) {
        const tag = part.match(/^<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9:-]*)/);
        if (tag && tag[2].toLowerCase() === "a") {
          if (tag[1]) anchorDepth = Math.max(0, anchorDepth - 1);
          else if (!/\/>$/.test(part)) anchorDepth += 1;
        }
        return part;
      }
      return anchorDepth > 0 ? part : linkifyTextSegment(part);
    })
    .join("");
}
