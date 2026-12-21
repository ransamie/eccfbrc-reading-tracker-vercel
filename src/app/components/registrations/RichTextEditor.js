import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import {
  Bold,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  RemoveFormatting,
  Underline,
  X,
} from "lucide-react";
import {
  escapeHtml,
  normalizeLinkHref,
  plainTextToHtml,
  richTextToPlain,
  sanitizeRichHtml,
} from "@/lib/registrations/richText";
import styles from "./RichTextEditor.module.css";

const EMPTY_MARKS = {
  bold: false,
  italic: false,
  underline: false,
  unorderedList: false,
  orderedList: false,
};

function sameMarks(a, b) {
  return (
    a.bold === b.bold
    && a.italic === b.italic
    && a.underline === b.underline
    && a.unorderedList === b.unorderedList
    && a.orderedList === b.orderedList
  );
}

function selectionRangeIn(editor) {
  if (!editor || typeof window === "undefined") return null;
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0);
  if (!editor.contains(range.commonAncestorContainer)) return null;
  return range;
}

function closestLinkFrom(node, editor) {
  if (!node || !editor) return null;
  let current = node.nodeType === 3 ? node.parentElement : node;
  while (current && current !== editor) {
    if (current.tagName && current.tagName.toLowerCase() === "a") return current;
    current = current.parentElement;
  }
  return null;
}

const RichTextEditor = forwardRef(function RichTextEditor(
  {
    value = "",
    onChange,
    placeholder = "",
    multiline = true,
    allowLists = true,
    maxChars = 0,
    className = "",
    editorClassName = "",
    ariaLabel,
    ariaLabelledBy,
    ariaDescribedBy,
  },
  ref
) {
  const listsEnabled = Boolean(multiline && allowLists);
  const initialHtml = sanitizeRichHtml(value, { allowLists: listsEnabled, maxChars });
  const rootRef = useRef(null);
  const editorRef = useRef(null);
  const savedRangeRef = useRef(null);
  const editingLinkRef = useRef(null);
  const lastHtmlRef = useRef(initialHtml);
  const linkInputRef = useRef(null);
  const [active, setActive] = useState(false);
  const [marks, setMarks] = useState(EMPTY_MARKS);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState("");
  const [editingLink, setEditingLink] = useState(false);

  function cleanHtml(raw) {
    return sanitizeRichHtml(raw, { allowLists: listsEnabled, maxChars });
  }

  function updateMarks() {
    const editor = editorRef.current;
    const range = selectionRangeIn(editor);
    if (!editor || !range) return;
    const state = command => {
      try {
        return Boolean(document.queryCommandState(command));
      } catch {
        return false;
      }
    };
    const isUnderline = () => {
      if (!range) return false;
      // Browsers report anchors as underlined because of their default link
      // styling. Only show the Underline toggle for actual underlined text.
      return Boolean(state("underline")) && !closestLinkFrom(range.startContainer, editor);
    };
    const next = {
      bold: state("bold"),
      italic: state("italic"),
      underline: isUnderline(),
      unorderedList: listsEnabled && state("insertUnorderedList"),
      orderedList: listsEnabled && state("insertOrderedList"),
    };
    setMarks(previous => (sameMarks(previous, next) ? previous : next));
  }

  function rememberSelection() {
    const range = selectionRangeIn(editorRef.current);
    if (range) savedRangeRef.current = range.cloneRange();
    return range;
  }

  function markLinkAttributes(link) {
    if (!link) return;
    link.setAttribute("target", "_blank");
    link.setAttribute("rel", "noopener noreferrer");
  }

  function focusAndRestoreSelection() {
    const editor = editorRef.current;
    if (!editor) return null;
    const current = selectionRangeIn(editor);
    if (current && document.activeElement === editor) return current;

    const saved = savedRangeRef.current;
    editor.focus({ preventScroll: true });
    if (saved) {
      try {
        if (editor.contains(saved.commonAncestorContainer)) {
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(saved);
          return saved;
        }
      } catch {
        // Range became stale after a DOM change; fall back to the caret.
      }
    }
    const fallback = selectionRangeIn(editor);
    if (fallback) return fallback;
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    savedRangeRef.current = range.cloneRange();
    return range;
  }

  function ensureSemanticMarkup() {
    try {
      document.execCommand("styleWithCSS", false, false);
    } catch {
      // Older browsers ignore styleWithCSS; their markup is still sanitized.
    }
  }

  function syncEditorDom(editor, clean) {
    // Replacing innerHTML can move the caret, so only do it when the visible
    // content actually has to change (empty cleanup or over the limit).
    if (editor.innerHTML === clean) return false;
    editor.innerHTML = clean;
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    savedRangeRef.current = range.cloneRange();
    return true;
  }

  function emitChange() {
    const editor = editorRef.current;
    if (!editor) return "";
    const clean = cleanHtml(editor.innerHTML);
    if (clean === "") {
      // contentEditable leaves a stray <br> when cleared; remove it so the
      // placeholder shows again.
      if (editor.innerHTML !== "") syncEditorDom(editor, "");
    } else if (maxChars > 0 && richTextToPlain(editor.innerHTML).length > maxChars) {
      // Enforce the character limit in the DOM as well as the emitted value,
      // otherwise extra characters would stay visible until blur.
      syncEditorDom(editor, clean);
    }
    lastHtmlRef.current = clean;
    if (onChange) onChange(clean);
    return clean;
  }

  function flushDom() {
    const editor = editorRef.current;
    if (!editor) return;
    const clean = cleanHtml(editor.innerHTML);
    if (editor.innerHTML !== clean) editor.innerHTML = clean;
    if (clean !== lastHtmlRef.current) {
      lastHtmlRef.current = clean;
      if (onChange) onChange(clean);
    }
  }

  function closeLinkEditor(returnFocus = false) {
    setLinkOpen(false);
    setLinkError("");
    setEditingLink(false);
    editingLinkRef.current = null;
    if (returnFocus) {
      const editor = editorRef.current;
      if (editor) focusAndRestoreSelection();
    }
  }

  function openLinkEditor() {
    const editor = editorRef.current;
    if (!editor) return;
    const range = rememberSelection() || focusAndRestoreSelection();
    const link = range ? closestLinkFrom(range.startContainer, editor) : null;
    editingLinkRef.current = link;
    setEditingLink(Boolean(link));
    setLinkUrl(link ? link.getAttribute("href") || "" : "");
    setLinkError("");
    setLinkOpen(true);
  }

  function runCommand(command, argument = null) {
    ensureSemanticMarkup();
    focusAndRestoreSelection();
    try {
      document.execCommand(command, false, argument);
    } catch {
      // Ignore unsupported commands and still sync whatever the browser did.
    }
    emitChange();
    updateMarks();
  }

  function removeFormatting() {
    ensureSemanticMarkup();
    focusAndRestoreSelection();
    try {
      document.execCommand("removeFormat", false, null);
      document.execCommand("unlink", false, null);
    } catch {
      // Keep going; lists below are removed separately.
    }
    if (listsEnabled) {
      try {
        if (document.queryCommandState("insertUnorderedList")) {
          document.execCommand("insertUnorderedList", false, null);
        }
        if (document.queryCommandState("insertOrderedList")) {
          document.execCommand("insertOrderedList", false, null);
        }
      } catch {
        // Ignore list-state errors and sync the DOM below.
      }
    }
    emitChange();
    updateMarks();
  }

  function applyLink() {
    const editor = editorRef.current;
    if (!editor) return;
    const href = normalizeLinkHref(linkUrl);
    if (!href) {
      setLinkError("Enter a valid web, email or phone link.");
      const input = linkInputRef.current;
      if (input) {
        input.focus();
        input.select();
      }
      return;
    }

    ensureSemanticMarkup();
    const existing = editingLinkRef.current;
    if (existing && editor.contains(existing)) {
      existing.setAttribute("href", href);
      existing.setAttribute("target", "_blank");
      existing.setAttribute("rel", "noopener noreferrer");
    } else {
      const range = focusAndRestoreSelection();
      const label = linkUrl.trim() || href;
      if (range && !range.collapsed) {
        try {
          const created = document.execCommand("createLink", false, href);
          if (!created) {
            const html = `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(range.toString())}</a>`;
            document.execCommand("insertHTML", false, html);
          } else {
            const liveRange = selectionRangeIn(editor) || range;
            const link = closestLinkFrom(liveRange.startContainer, editor)
              || closestLinkFrom(liveRange.endContainer, editor)
              || Array.from(editor.querySelectorAll("a")).find(anchor => range.intersectsNode(anchor));
            markLinkAttributes(link);
          }
        } catch {
          const html = `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(range.toString())}</a>`;
          try {
            document.execCommand("insertHTML", false, html);
          } catch {
            // Leave the selection untouched if the browser rejects insertHTML.
          }
        }
      } else {
        const html = `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
        try {
          if (!document.execCommand("insertHTML", false, html)) throw new Error("insertHTML");
        } catch {
          if (range) {
            const link = document.createElement("a");
            link.setAttribute("href", href);
            link.setAttribute("target", "_blank");
            link.setAttribute("rel", "noopener noreferrer");
            link.textContent = label;
            range.insertNode(link);
            range.setStartAfter(link);
            range.collapse(true);
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
          }
        }
      }
    }

    emitChange();
    closeLinkEditor(true);
    rememberSelection();
    updateMarks();
  }

  function removeLink() {
    const editor = editorRef.current;
    const existing = editingLinkRef.current;
    if (!editor || !existing || !editor.contains(existing)) {
      closeLinkEditor(true);
      return;
    }

    ensureSemanticMarkup();
    editor.focus({ preventScroll: true });
    const range = document.createRange();
    range.selectNodeContents(existing);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    try {
      document.execCommand("unlink", false, null);
    } catch {
      // Fall through to unwrapping below if needed.
    }
    if (existing.parentNode) {
      const parent = existing.parentNode;
      while (existing.firstChild) parent.insertBefore(existing.firstChild, existing);
      parent.removeChild(existing);
    }
    emitChange();
    closeLinkEditor(true);
    rememberSelection();
    updateMarks();
  }

  function handleInput() {
    emitChange();
    updateMarks();
  }

  function handleFocusCapture(event) {
    setActive(true);
    if (event.target === editorRef.current) {
      ensureSemanticMarkup();
      rememberSelection();
      updateMarks();
    }
  }

  function handleBlurCapture(event) {
    const root = rootRef.current;
    const next = event.relatedTarget;
    if (root && next && root.contains(next)) return;
    setActive(false);
    setLinkOpen(false);
    setLinkError("");
    setEditingLink(false);
    editingLinkRef.current = null;
    flushDom();
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" && !multiline) {
      event.preventDefault();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" && !linkOpen) {
      event.preventDefault();
      openLinkEditor();
      return;
    }
    if (event.key === "Escape" && linkOpen) {
      event.preventDefault();
      closeLinkEditor(true);
    }
  }

  function handlePaste(event) {
    const text = event.clipboardData ? event.clipboardData.getData("text/plain") : "";
    event.preventDefault();
    let pasteValue = String(text || "").replace(/\r\n?/g, "\n");
    if (!multiline) pasteValue = pasteValue.replace(/\s*\n+\s*/g, " ");
    if (!pasteValue) return;
    ensureSemanticMarkup();
    focusAndRestoreSelection();
    try {
      const inserted = document.execCommand("insertText", false, pasteValue);
      if (!inserted) throw new Error("insertText");
    } catch {
      try {
        document.execCommand("insertHTML", false, plainTextToHtml(pasteValue, { multiline }));
      } catch {
        // Ignore paste if the browser rejects both commands.
      }
    }
    handleInput();
  }

  function preventToolbarFocus(event) {
    // Keep the editor selection/focus intact while clicking toolbar controls.
    event.preventDefault();
    rememberSelection();
  }

  function handleLinkInputKeyDown(event) {
    if (event.key === "Enter") {
      event.preventDefault();
      applyLink();
    } else if (event.key === "Escape") {
      event.preventDefault();
      closeLinkEditor(true);
    }
  }

  function selectAllContents() {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus({ preventScroll: true });
    const range = document.createRange();
    range.selectNodeContents(editor);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    savedRangeRef.current = range.cloneRange();
    setActive(true);
  }

  useImperativeHandle(ref, () => ({
    focus() {
      const editor = editorRef.current;
      if (editor) editor.focus({ preventScroll: true });
    },
    select() {
      selectAllContents();
    },
    focusAndSelect() {
      selectAllContents();
    },
  }));

  // Seed the contentEditable DOM once. After that the browser owns its content,
  // so React re-renders (toolbar state, marks, etc.) cannot overwrite edits or
  // collapse the active selection.
  useEffect(() => {
    const editor = editorRef.current;
    if (editor && editor.innerHTML !== lastHtmlRef.current) {
      editor.innerHTML = lastHtmlRef.current;
    }
  }, []);

  useEffect(() => {
    const next = sanitizeRichHtml(value, { allowLists: listsEnabled, maxChars });
    if (next === lastHtmlRef.current) return;
    lastHtmlRef.current = next;
    const editor = editorRef.current;
    if (editor && editor.innerHTML !== next) editor.innerHTML = next;
  }, [value, listsEnabled, maxChars]);

  useEffect(() => {
    if (!active) return undefined;
    function handleSelectionChange() {
      const range = selectionRangeIn(editorRef.current);
      if (!range) return;
      savedRangeRef.current = range.cloneRange();
      updateMarks();
    }
    document.addEventListener("selectionchange", handleSelectionChange);
    return () => document.removeEventListener("selectionchange", handleSelectionChange);
  }, [active, listsEnabled]);

  useEffect(() => {
    if (!linkOpen) return;
    const input = linkInputRef.current;
    if (input) {
      input.focus();
      input.select();
    }
  }, [linkOpen]);

  const toolbar = (
    <div className={styles.toolbar} role="toolbar" aria-label="Text formatting">
      <ToolbarButton
        label="Bold"
        shortcut="Ctrl+B"
        pressed={marks.bold}
        onMouseDown={preventToolbarFocus}
        onClick={() => runCommand("bold")}
      >
        <Bold size={15} />
      </ToolbarButton>
      <ToolbarButton
        label="Italic"
        shortcut="Ctrl+I"
        pressed={marks.italic}
        onMouseDown={preventToolbarFocus}
        onClick={() => runCommand("italic")}
      >
        <Italic size={15} />
      </ToolbarButton>
      <ToolbarButton
        label="Underline"
        shortcut="Ctrl+U"
        pressed={marks.underline}
        onMouseDown={preventToolbarFocus}
        onClick={() => runCommand("underline")}
      >
        <Underline size={15} />
      </ToolbarButton>
      <ToolbarButton
        label={editingLink ? "Edit link" : "Add link"}
        shortcut="Ctrl+K"
        onMouseDown={preventToolbarFocus}
        onClick={openLinkEditor}
        expanded={linkOpen}
      >
        <LinkIcon size={15} />
      </ToolbarButton>
      {listsEnabled ? (
        <>
          <ToolbarButton
            label="Bulleted list"
            pressed={marks.unorderedList}
            onMouseDown={preventToolbarFocus}
            onClick={() => runCommand("insertUnorderedList")}
          >
            <List size={15} />
          </ToolbarButton>
          <ToolbarButton
            label="Numbered list"
            pressed={marks.orderedList}
            onMouseDown={preventToolbarFocus}
            onClick={() => runCommand("insertOrderedList")}
          >
            <ListOrdered size={15} />
          </ToolbarButton>
        </>
      ) : null}
      <ToolbarButton
        label="Remove formatting"
        onMouseDown={preventToolbarFocus}
        onClick={removeFormatting}
      >
        <RemoveFormatting size={15} />
      </ToolbarButton>
    </div>
  );

  return (
    <div
      ref={rootRef}
      className={`${styles.root} ${className}`.trim()}
      onFocusCapture={handleFocusCapture}
      onBlurCapture={handleBlurCapture}
      onKeyDownCapture={event => {
        if (event.key === "Escape" && linkOpen) {
          event.preventDefault();
          event.stopPropagation();
          closeLinkEditor(true);
        }
      }}
    >
      <div
        ref={editorRef}
        className={`${styles.editor} ${editorClassName}`.trim()}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline={multiline}
        aria-label={ariaLabel || undefined}
        aria-labelledby={ariaLabelledBy || undefined}
        aria-describedby={ariaDescribedBy || undefined}
        data-placeholder={placeholder}
        spellCheck="true"
        onInput={handleInput}
        onKeyDown={handleKeyDown}
        onKeyUp={updateMarks}
        onMouseUp={() => {
          rememberSelection();
          updateMarks();
        }}
        onPaste={handlePaste}
        onDrop={event => event.preventDefault()}
      />

      {active ? toolbar : null}

      {active && linkOpen ? (
        <div className={styles.linkRow} role="group" aria-label="Link settings">
          <input
            ref={linkInputRef}
            className={styles.linkInput}
            value={linkUrl}
            onChange={event => {
              setLinkUrl(event.target.value);
              if (linkError) setLinkError("");
            }}
            onKeyDown={handleLinkInputKeyDown}
            placeholder="Paste link (e.g. example.com)"
            aria-label="Link URL"
            inputMode="url"
          />
          <button
            type="button"
            className={`${styles.linkButton} ${styles.linkButtonPrimary}`}
            onMouseDown={event => event.preventDefault()}
            onClick={applyLink}
          >
            Apply
          </button>
          {editingLink ? (
            <button
              type="button"
              className={styles.linkButton}
              onMouseDown={event => event.preventDefault()}
              onClick={removeLink}
            >
              Remove link
            </button>
          ) : null}
          <button
            type="button"
            className={styles.linkClose}
            onMouseDown={event => event.preventDefault()}
            onClick={() => closeLinkEditor(true)}
            title="Cancel link"
            aria-label="Cancel link"
          >
            <X size={14} />
          </button>
          {linkError ? (
            <span className={styles.linkError} role="alert">{linkError}</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
});

function ToolbarButton({ label, shortcut, pressed, expanded, onMouseDown, onClick, children }) {
  const isToggle = typeof pressed === "boolean";
  const title = shortcut ? `${label} (${shortcut})` : label;
  return (
    <button
      type="button"
      className={`${styles.toolButton} ${pressed ? styles.toolActive : ""}`}
      onMouseDown={onMouseDown}
      onClick={onClick}
      title={title}
      aria-label={label}
      aria-pressed={isToggle ? pressed : undefined}
      aria-expanded={typeof expanded === "boolean" ? expanded : undefined}
    >
      {children}
    </button>
  );
}

export default RichTextEditor;
