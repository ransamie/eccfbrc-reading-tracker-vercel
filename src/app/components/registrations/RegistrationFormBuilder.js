"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Copy,
  Eye,
  GripHorizontal,
  Loader2,
  Lock,
  MessageSquareText,
  Plus,
  Save,
  Trash2,
  Type,
  X,
} from "lucide-react";
import {
  CHOICE_TYPES,
  DEFAULT_FORM_SCHEMA,
  DESCRIPTION_MAX,
  FIELD_TYPES,
  HELP_MAX,
  SUCCESS_MESSAGE_MAX,
  makeFieldId,
} from "@/lib/registrations/formSchema";
import { normalizeRichValue, richTextToPlain } from "@/lib/registrations/richText";
import RichTextEditor from "./RichTextEditor";
import styles from "./RegistrationFormBuilder.module.css";

const DEFAULT_CHOICE_OPTIONS = ["Option 1", "Option 2"];

export default function RegistrationFormBuilder({ draft, dirty, saving, onChange, onSave }) {
  const [selectedId, setSelectedId] = useState(null);
  const [dragIndex, setDragIndex] = useState(null);
  const [overIndex, setOverIndex] = useState(null);
  const [focusId, setFocusId] = useState(null);
  const fieldTitleRefs = useRef(new Map());
  const titleRef = useRef(null);
  const fieldIds = useMemo(() => new Set((draft?.fields || []).map(field => field.id)), [draft]);

  useEffect(() => {
    if (!focusId) return;
    const editor = fieldTitleRefs.current.get(focusId);
    if (editor) {
      if (editor.focusAndSelect) editor.focusAndSelect();
      else {
        editor.focus();
        editor.select?.();
      }
    }
    setFocusId(null);
  }, [focusId, draft]);

  useEffect(() => {
    if (selectedId && !fieldIds.has(selectedId)) setSelectedId(null);
  }, [fieldIds, selectedId]);

  function commit(next) {
    onChange(next);
  }

  function patchMeta(patch) {
    commit({ ...draft, ...patch });
  }

  function patchSuccess(patch) {
    commit({ ...draft, success: { ...(draft.success || {}), ...patch } });
  }

  function patchField(index, patch) {
    commit({
      ...draft,
      fields: draft.fields.map((field, i) => (i === index ? { ...field, ...patch } : field)),
    });
  }

  function changeType(index, type) {
    const field = draft.fields[index];
    const patch = { type };
    if (CHOICE_TYPES.has(type)) {
      if (!Array.isArray(field.options) || field.options.length === 0) {
        patch.options = [...DEFAULT_CHOICE_OPTIONS];
      }
    } else {
      patch.allowOther = false;
    }
    patchField(index, patch);
  }

  function addField(atEnd = false) {
    const label = "New question";
    const id = makeFieldId("new_question", draft.fields);
    const field = {
      id,
      type: "text",
      label,
      placeholder: "",
      help: "",
      required: false,
      enabled: true,
      locked: false,
      allowOther: false,
      options: [],
    };
    const fields = [...draft.fields];
    const selectedIndex = atEnd ? -1 : draft.fields.findIndex(item => item.id === selectedId);
    const insertAt = selectedIndex >= 0 ? selectedIndex + 1 : fields.length;
    fields.splice(insertAt, 0, field);
    commit({ ...draft, fields });
    setSelectedId(id);
    setFocusId(id);
  }

  function duplicateField(index) {
    const source = draft.fields[index];
    const id = makeFieldId(`${source.id}_copy`, draft.fields);
    const label = normalizeRichValue(`${source.label || "Question"} (copy)`, {
      multiline: false,
      allowLists: false,
      maxChars: 120,
    });
    const copy = {
      ...source,
      id,
      label,
      core: undefined,
      locked: false,
      options: Array.isArray(source.options) ? [...source.options] : [],
    };
    const fields = [...draft.fields];
    fields.splice(index + 1, 0, copy);
    commit({ ...draft, fields });
    setSelectedId(id);
    setFocusId(id);
  }

  function removeField(index) {
    const target = draft.fields[index];
    if (!target || target.locked) return;
    const fields = draft.fields.filter((_, i) => i !== index);
    commit({ ...draft, fields });
    if (selectedId === target.id) setSelectedId(null);
  }

  function moveField(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= draft.fields.length) return;
    const fields = [...draft.fields];
    [fields[index], fields[target]] = [fields[target], fields[index]];
    commit({ ...draft, fields });
    setSelectedId(draft.fields[index].id);
  }

  function updateOption(index, optionIndex, value) {
    const options = (draft.fields[index].options || []).map((option, i) => (i === optionIndex ? value : option));
    patchField(index, { options });
  }

  function addOption(index) {
    const field = draft.fields[index];
    const options = Array.isArray(field.options) ? field.options : [];
    const existing = new Set(options);
    let n = options.length + 1;
    let candidate = `Option ${n}`;
    while (existing.has(candidate)) {
      n += 1;
      candidate = `Option ${n}`;
    }
    patchField(index, { options: [...options, candidate] });
  }

  function removeOption(index, optionIndex) {
    const field = draft.fields[index];
    const options = field.options || [];
    if (options.length <= 1) return;
    patchField(index, { options: options.filter((_, i) => i !== optionIndex) });
  }

  function handleDragStart(event, index) {
    setSelectedId(draft.fields[index].id);
    setDragIndex(index);
    setOverIndex(index);
    event.dataTransfer.effectAllowed = "move";
    try {
      event.dataTransfer.setData("text/plain", String(index));
    } catch {
      // Some browsers restrict custom drag data.
    }
  }

  function handleDragOver(event, index) {
    if (dragIndex === null) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (overIndex !== index) setOverIndex(index);
  }

  function handleDrop(event, index) {
    event.preventDefault();
    let from = dragIndex;
    if (from === null) {
      const raw = event.dataTransfer.getData("text/plain");
      from = raw === "" ? null : Number(raw);
    }
    setDragIndex(null);
    setOverIndex(null);
    if (from === null || Number.isNaN(from) || from === index) return;
    if (from < 0 || from >= draft.fields.length) return;
    const fields = [...draft.fields];
    const [moved] = fields.splice(from, 1);
    fields.splice(index, 0, moved);
    commit({ ...draft, fields });
    setSelectedId(moved.id);
  }

  function handleDragEnd() {
    setDragIndex(null);
    setOverIndex(null);
  }

  function focusHeader() {
    setSelectedId(null);
    if (titleRef.current) {
      if (titleRef.current.focusAndSelect) titleRef.current.focusAndSelect();
      else {
        titleRef.current.focus();
        titleRef.current.select?.();
      }
    }
  }

  const success = { ...DEFAULT_FORM_SCHEMA.success, ...(draft?.success || {}) };

  return (
    <section className={styles.editorShell} aria-label="Registration form editor">
      <div className={styles.topbar}>
        <div className={styles.docBlock}>
          <span className={styles.docIcon} aria-hidden="true">
            <ClipboardList size={19} />
          </span>
          <div className={styles.docText}>
            <span className={styles.docName}>Registration form</span>
            <span className={`${styles.docStatus} ${dirty ? styles.docStatusDirty : ""}`}>
              {!draft ? "Loading form…" : dirty ? "Unsaved changes" : "All changes saved"}
            </span>
          </div>
        </div>
        <div className={styles.topActions}>
          <a className={styles.btnGhost} href="/register" target="_blank" rel="noreferrer">
            <Eye size={15} /> Preview
          </a>
          <button
            type="button"
            className={styles.btnPrimary}
            onClick={onSave}
            disabled={!draft || !dirty || saving}
          >
            {saving ? <Loader2 size={15} className={styles.spin} /> : <Save size={15} />}
            {saving ? "Saving…" : "Save form"}
          </button>
        </div>
      </div>

      {!draft ? (
        <div className={styles.loadingWrap} role="status">
          <Loader2 size={22} className={styles.spin} />
          <span>Loading form editor&hellip;</span>
        </div>
      ) : (
        <div className={styles.workspace}>
          <div className={styles.canvas}>
            <div className={`${styles.formCard} ${styles.headerCard}`} onMouseDown={() => setSelectedId(null)}>
              <div className={styles.headerBody}>
                <div className={styles.headerBrand}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/logo.png" alt="" className={styles.headerLogo} />
                  <span>ECCF Bible Reading Club</span>
                </div>
                <RichTextEditor
                  ref={titleRef}
                  className={styles.titleField}
                  editorClassName={styles.formTitleInput}
                  value={draft.title || ""}
                  onChange={html => patchMeta({ title: html })}
                  placeholder="Form title"
                  ariaLabel="Form title"
                  multiline={false}
                  allowLists={false}
                  maxChars={120}
                />
                <RichTextEditor
                  className={styles.descriptionField}
                  editorClassName={styles.formDescInput}
                  value={draft.description || ""}
                  onChange={html => patchMeta({ description: html })}
                  placeholder="Form description"
                  ariaLabel="Form description"
                  multiline
                  allowLists
                  maxChars={DESCRIPTION_MAX}
                />

                <div className={styles.headerSettings}>
                  <label className={styles.settingField}>
                    <span className={styles.settingLabel}>Edition tag</span>
                    <input
                      className={styles.settingInput}
                      placeholder="e.g. 📖 New Reading Edition"
                      value={draft.edition || ""}
                      onChange={e => patchMeta({ edition: e.target.value })}
                      maxLength={120}
                    />
                  </label>
                  <label className={styles.settingField}>
                    <span className={styles.settingLabel}>Submit button</span>
                    <input
                      className={styles.settingInput}
                      placeholder="Submit"
                      value={draft.submitLabel || ""}
                      onChange={e => patchMeta({ submitLabel: e.target.value })}
                      maxLength={40}
                    />
                  </label>
                  <label className={styles.settingField}>
                    <span className={styles.settingLabel}>Close responses on</span>
                    <input
                      type="datetime-local"
                      className={styles.settingInput}
                      value={draft.closeAt || ""}
                      onChange={e => patchMeta({ closeAt: e.target.value })}
                    />
                  </label>
                </div>
                <p className={styles.headerHint}>
                  Click a field to reveal its formatting toolbar: bold, italic, underline, links, lists and
                  remove formatting. The edition tag sits at the top of <code>/register</code> and in
                  welcome/reminder emails; clear it to hide the pill.
                </p>
                <p className={styles.requiredNote}>
                  <span aria-hidden="true">*</span> Indicates required question
                </p>
              </div>
            </div>

            <div className={styles.questionList}>
              {draft.fields.map((field, index) => {
                const selected = field.id === selectedId;
                const isChoice = CHOICE_TYPES.has(field.type);
                const showPlaceholder = !isChoice && field.type !== "checkbox";
                const dropTarget =
                  dragIndex !== null && overIndex === index && dragIndex !== index ? styles.questionDropTarget : "";
                const plainLabel = richTextToPlain(field.label) || `question ${index + 1}`;

                return (
                  <article
                    key={field.id}
                    className={[
                      styles.formCard,
                      styles.questionCard,
                      selected ? styles.questionSelected : "",
                      dropTarget,
                    ].filter(Boolean).join(" ")}
                    onMouseDown={() => setSelectedId(field.id)}
                    onFocusCapture={() => setSelectedId(field.id)}
                    onDragOver={event => handleDragOver(event, index)}
                    onDrop={event => handleDrop(event, index)}
                  >
                    <div className={styles.questionTop}>
                      <button
                        type="button"
                        className={styles.dragHandle}
                        draggable
                        onDragStart={event => handleDragStart(event, index)}
                        onDragEnd={handleDragEnd}
                        title="Drag to reorder"
                        aria-label={`Drag ${plainLabel} to reorder`}
                      >
                        <GripHorizontal size={16} />
                      </button>
                      {field.locked ? (
                        <span className={styles.lockMark} title="Core question">
                          <Lock size={13} />
                        </span>
                      ) : null}
                      <RichTextEditor
                        ref={el => {
                          if (el) fieldTitleRefs.current.set(field.id, el);
                          else fieldTitleRefs.current.delete(field.id);
                        }}
                        className={styles.questionTitleWrap}
                        editorClassName={styles.questionTitleEditor}
                        value={field.label || ""}
                        onChange={html => patchField(index, { label: html })}
                        placeholder="Question"
                        ariaLabel={`Question ${index + 1}`}
                        multiline={false}
                        allowLists={false}
                        maxChars={120}
                      />
                      <div className={styles.typeSelectWrap}>
                        <select
                          className={styles.typeSelect}
                          value={field.type}
                          onChange={e => changeType(index, e.target.value)}
                          disabled={field.locked}
                          aria-label={`Question type for ${plainLabel}`}
                        >
                          {FIELD_TYPES.map(type => (
                            <option key={type.id} value={type.id}>{type.label}</option>
                          ))}
                        </select>
                        <ChevronDown size={16} className={styles.typeChevron} aria-hidden="true" />
                      </div>
                    </div>

                    <div className={`${styles.subGrid} ${showPlaceholder ? "" : styles.subGridSingle}`}>
                      <div className={styles.subField}>
                        <span className={styles.subLabel}>Description</span>
                        <RichTextEditor
                          editorClassName={styles.subInput}
                          value={field.help || ""}
                          onChange={html => patchField(index, { help: html })}
                          placeholder="Optional helper text"
                          ariaLabel={`Description for ${plainLabel}`}
                          multiline
                          allowLists
                          maxChars={HELP_MAX}
                        />
                      </div>
                      {showPlaceholder ? (
                        <label className={styles.subField}>
                          <span className={styles.subLabel}>Placeholder</span>
                          <input
                            className={styles.subInput}
                            placeholder="Placeholder shown in the answer field"
                            value={field.placeholder || ""}
                            onChange={e => patchField(index, { placeholder: e.target.value })}
                            maxLength={160}
                          />
                        </label>
                      ) : null}
                    </div>

                    {isChoice && (
                      <div className={styles.optionsBlock}>
                        <div className={styles.optionList}>
                          {(field.options || []).map((option, optionIndex) => (
                            <div key={optionIndex} className={styles.optionRow}>
                              <span
                                className={`${styles.optionGlyph} ${field.type === "checkboxes" ? styles.optionGlyphCheckbox : ""}`}
                                aria-hidden="true"
                              />
                              <input
                                className={styles.optionInput}
                                value={option}
                                placeholder={`Option ${optionIndex + 1}`}
                                onChange={e => updateOption(index, optionIndex, e.target.value)}
                                aria-label={`Option ${optionIndex + 1} for ${plainLabel}`}
                                maxLength={80}
                              />
                              <button
                                type="button"
                                className={styles.removeOptionBtn}
                                onClick={() => removeOption(index, optionIndex)}
                                disabled={(field.options || []).length <= 1}
                                title={(field.options || []).length <= 1 ? "At least one option is needed" : "Remove option"}
                                aria-label={`Remove option ${optionIndex + 1}`}
                              >
                                <X size={16} />
                              </button>
                            </div>
                          ))}
                          {field.allowOther && (
                            <div className={`${styles.optionRow} ${styles.otherOptionRow}`}>
                              <span
                                className={`${styles.optionGlyph} ${field.type === "checkboxes" ? styles.optionGlyphCheckbox : ""}`}
                                aria-hidden="true"
                              />
                              <span className={styles.otherOptionText}>Other</span>
                              <button
                                type="button"
                                className={styles.removeOptionBtn}
                                onClick={() => patchField(index, { allowOther: false })}
                                title="Remove “Other”"
                                aria-label="Remove Other option"
                              >
                                <X size={16} />
                              </button>
                            </div>
                          )}
                        </div>
                        <div className={styles.optionActions}>
                          <button type="button" className={styles.linkBtn} onClick={() => addOption(index)}>
                            <Plus size={15} /> Add option
                          </button>
                          {!field.allowOther && (
                            <button
                              type="button"
                              className={styles.linkBtn}
                              onClick={() => patchField(index, { allowOther: true })}
                            >
                              <Plus size={15} /> Add &ldquo;Other&rdquo;
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {field.type === "checkbox" && (
                      <p className={styles.singleCheckPreview}>
                        <span className={styles.optionGlyph} aria-hidden="true" />
                        Respondents tick a single checkbox for this question.
                      </p>
                    )}

                    <div className={styles.questionFooter}>
                      <div className={styles.footerSwitches}>
                        <SwitchButton
                          label="Shown"
                          checked={field.enabled}
                          disabled={field.locked}
                          onChange={checked => patchField(index, { enabled: checked })}
                          title={field.locked ? "Core questions are always shown" : "Show this question on /register"}
                        />
                        <SwitchButton
                          label="Required"
                          checked={field.required}
                          disabled={field.locked}
                          onChange={checked => patchField(index, { required: checked })}
                          title={field.locked ? "Core questions are always required" : "Require an answer"}
                        />
                      </div>
                      <div className={styles.cardActions}>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          onClick={() => moveField(index, -1)}
                          disabled={index === 0}
                          title="Move up"
                          aria-label="Move question up"
                        >
                          <ArrowUp size={16} />
                        </button>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          onClick={() => moveField(index, 1)}
                          disabled={index === draft.fields.length - 1}
                          title="Move down"
                          aria-label="Move question down"
                        >
                          <ArrowDown size={16} />
                        </button>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          onClick={() => duplicateField(index)}
                          title="Duplicate question"
                          aria-label="Duplicate question"
                        >
                          <Copy size={15} />
                        </button>
                        <button
                          type="button"
                          className={`${styles.iconBtn} ${styles.iconDanger}`}
                          onClick={() => removeField(index)}
                          disabled={field.locked}
                          title={field.locked ? "Core questions cannot be deleted" : "Delete question"}
                          aria-label="Delete question"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className={styles.addQuestionRow}>
              <button
                type="button"
                className={styles.addQuestionBtn}
                onClick={() => addField(true)}
                title="Add a question to the end of the form"
              >
                <Plus size={18} /> Add question
              </button>
            </div>

            <div className={styles.submitPreview}>
              <span className={styles.submitPreviewBtn}>{draft.submitLabel || "Submit"}</span>
              <span className={styles.submitPreviewHint}>Button shown at the bottom of the public form</span>
            </div>

            <div className={styles.finalScreen}>
              <div className={styles.finalHeader}>
                <h2 className={styles.finalHeading}>
                  <MessageSquareText size={16} aria-hidden="true" /> Final screen
                </h2>
                <p className={styles.finalHint}>
                  Shown after someone registers. Use <code>{"{name}"}</code> for the registrant&rsquo;s name and{" "}
                  <code>{"{email}"}</code> for their email. Format text with the toolbar on any field.
                </p>
              </div>
              <div className={styles.finalGrid}>
                <div className={styles.finalGroup}>
                  <h3 className={styles.finalGroupTitle}>New registration</h3>
                  <div className={styles.finalField}>
                    <span className={styles.subLabel}>Title</span>
                    <RichTextEditor
                      editorClassName={styles.finalTitleInput}
                      value={success.title || ""}
                      onChange={html => patchSuccess({ title: html })}
                      placeholder="Your response has been recorded"
                      ariaLabel="Final screen title"
                      multiline={false}
                      allowLists={false}
                      maxChars={120}
                    />
                  </div>
                  <div className={styles.finalField}>
                    <span className={styles.subLabel}>Message with welcome email</span>
                    <RichTextEditor
                      editorClassName={styles.finalMessageInput}
                      value={success.message || ""}
                      onChange={html => patchSuccess({ message: html })}
                      placeholder="Welcome aboard, {name}. A welcome email is on its way to {email}."
                      ariaLabel="Final screen message when the welcome email is sent"
                      multiline
                      allowLists
                      maxChars={SUCCESS_MESSAGE_MAX}
                    />
                  </div>
                  <div className={styles.finalField}>
                    <span className={styles.subLabel}>Message if email isn&rsquo;t sent</span>
                    <RichTextEditor
                      editorClassName={styles.finalMessageInput}
                      value={success.noEmailMessage || ""}
                      onChange={html => patchSuccess({ noEmailMessage: html })}
                      placeholder="Welcome aboard, {name}. Your registration is saved; your team leader will reach out with the next steps."
                      ariaLabel="Final screen message when the welcome email is not sent"
                      multiline
                      allowLists
                      maxChars={SUCCESS_MESSAGE_MAX}
                    />
                  </div>
                </div>
                <div className={styles.finalGroup}>
                  <h3 className={styles.finalGroupTitle}>Already registered</h3>
                  <div className={styles.finalField}>
                    <span className={styles.subLabel}>Title</span>
                    <RichTextEditor
                      editorClassName={styles.finalTitleInput}
                      value={success.alreadyTitle || ""}
                      onChange={html => patchSuccess({ alreadyTitle: html })}
                      placeholder="You're already registered"
                      ariaLabel="Already registered screen title"
                      multiline={false}
                      allowLists={false}
                      maxChars={120}
                    />
                  </div>
                  <div className={styles.finalField}>
                    <span className={styles.subLabel}>Message</span>
                    <RichTextEditor
                      editorClassName={styles.finalMessageInput}
                      value={success.alreadyMessage || ""}
                      onChange={html => patchSuccess({ alreadyMessage: html })}
                      placeholder="We already have a registration for {name}. You're all set."
                      ariaLabel="Already registered screen message"
                      multiline
                      allowLists
                      maxChars={SUCCESS_MESSAGE_MAX}
                    />
                  </div>
                </div>
              </div>
              <p className={styles.finalNotePreview}>
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>You can close this page now.</span>
                <span className={styles.finalNoteFixed}>Always shown on the final screen</span>
              </p>
            </div>
          </div>

          <aside className={styles.floatingToolbar} role="toolbar" aria-label="Add content">
            <button
              type="button"
              className={`${styles.toolBtn} ${styles.toolBtnPrimary}`}
              onClick={() => addField(false)}
              title="Add question"
              aria-label="Add question"
            >
              <Plus size={22} />
            </button>
            <button
              type="button"
              className={styles.toolBtn}
              onClick={focusHeader}
              title="Edit title and description"
              aria-label="Edit title and description"
            >
              <Type size={19} />
            </button>
            <a
              className={styles.toolBtn}
              href="/register"
              target="_blank"
              rel="noreferrer"
              title="Preview form"
              aria-label="Preview form"
            >
              <Eye size={19} />
            </a>
          </aside>
        </div>
      )}
    </section>
  );
}

function SwitchButton({ label, checked, disabled, onChange, title }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={`${styles.switch} ${disabled ? styles.switchLocked : ""}`}
      onClick={() => onChange(!checked)}
      disabled={disabled}
      title={title}
    >
      <span>{label}</span>
      <span className={`${styles.switchTrack} ${checked ? styles.switchTrackOn : ""}`} aria-hidden="true">
        <span className={styles.switchThumb} />
      </span>
    </button>
  );
}
