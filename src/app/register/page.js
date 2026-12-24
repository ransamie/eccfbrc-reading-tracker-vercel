"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, ChevronDown, Loader2 } from "lucide-react";
import { DEFAULT_SUCCESS_SCREEN, composeFullName, isFormClosed, resolveOtherValues } from "@/lib/registrations/formSchema";
import { fillRichTokens, linkifyRichHtml, richTextToPlain, sanitizeRichHtml } from "@/lib/registrations/richText";
import styles from "./register.module.css";

const FOOTER_NOTE = "We only use these details for the reading challenge.";
const LOAD_ERROR = "The registration form could not be loaded. Please refresh and try again.";

// Sanitizes admin copy and makes bare pasted URLs clickable.
function richHtml(value, options) {
  return linkifyRichHtml(sanitizeRichHtml(value, options));
}

export default function RegisterPage() {
  const [schema, setSchema] = useState(null);
  const [schemaError, setSchemaError] = useState("");
  const [values, setValues] = useState({});
  const [status, setStatus] = useState("idle"); // idle | sending | done
  const [errors, setErrors] = useState([]);
  const [result, setResult] = useState(null);

  useEffect(() => {
    fetch("/api/registrations/form", { cache: "no-store" })
      .then(res => res.json())
      .then(data => {
        if (data.ok && data.form) {
          setSchema(data.form);
          const initial = {};
          data.form.fields.forEach(field => {
            initial[field.id] = field.type === "checkboxes" ? [] : field.type === "checkbox" ? false : "";
          });
          setValues(initial);
        } else {
          setSchemaError(LOAD_ERROR);
        }
      })
      .catch(() => setSchemaError(LOAD_ERROR));
  }, []);

  const setValue = (id, value) => setValues(v => ({ ...v, [id]: value }));

  const submit = async e => {
    e.preventDefault();
    setStatus("sending");
    setErrors([]);
    try {
      const payload = resolveOtherValues(schema, values);
      const res = await fetch("/api/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ values: payload }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrors(data.errors || [data.error || "Registration failed."]);
        setStatus("idle");
        return;
      }
      setResult(data);
      setStatus("done");
    } catch (err) {
      setErrors([err.message || "Registration failed."]);
      setStatus("idle");
    }
  };

  const fields = schema?.fields?.filter(f => f.enabled) || [];
  const emailValue = values.email || "";
  const displayName = result?.name || composeFullName(values);

  return (
    <div className={styles.page}>
      <main className={styles.shell}>
        {schema ? (
          <FormHeader
            title={schema.title || ""}
            description={schema.description || ""}
            edition={schema.edition || ""}
            showRequired={status !== "done" && !schemaError}
          />
        ) : null}

        {status === "done" ? (
          <SuccessCard
            result={result}
            schema={schema}
            displayName={displayName}
            emailValue={emailValue}
          />
        ) : !schema ? (
          schemaError ? (
            <div className={`${styles.card} ${styles.statusCard} ${styles.statusError}`} role="alert">
              <AlertCircle size={22} aria-hidden="true" />
              <span>{schemaError}</span>
            </div>
          ) : (
            <>
              <LoadingHeader />
              <div className={`${styles.card} ${styles.statusCard}`} role="status">
                <Loader2 size={20} className="spin" aria-hidden="true" />
                <span>Loading form&hellip;</span>
              </div>
            </>
          )
        ) : isFormClosed(schema) ? (
          <div className={`${styles.card} ${styles.statusCard}`} role="status">
            <AlertCircle size={20} aria-hidden="true" />
            <div>
              <strong>Registration closed</strong>
              <p style={{ margin: "0.25rem 0 0" }}>
                This form stopped accepting responses on {new Date(schema.closeAt).toLocaleString()}.
              </p>
            </div>
          </div>
        ) : (
          <form className={styles.form} onSubmit={submit} noValidate={false}>
            {fields.map(field => (
              <FieldInput key={field.id} field={field} values={values} setValue={setValue} />
            ))}

            {errors.length > 0 && (
              <div className={styles.errors} role="alert">
                {errors.map((message, i) => (
                  <div key={i} className={styles.errorItem}>
                    <AlertCircle size={15} aria-hidden="true" />
                    <span>{message}</span>
                  </div>
                ))}
              </div>
            )}

            <div className={styles.submitRow}>
              <button className={styles.submitBtn} type="submit" disabled={status === "sending"}>
                {status === "sending" ? (
                  <>
                    <Loader2 size={17} className="spin" aria-hidden="true" /> Submitting&hellip;
                  </>
                ) : (
                  schema.submitLabel || "Submit"
                )}
              </button>
            </div>
          </form>
        )}

        <p className={styles.footer}>
          {FOOTER_NOTE}
          <span>Never submit passwords through this form.</span>
        </p>
      </main>
    </div>
  );
}

function LoadingHeader() {
  return (
    <section className={`${styles.card} ${styles.headerCard}`} aria-hidden="true">
      <div className={styles.accentBar} />
      <div className={styles.headerBody}>
        <div className={styles.brandRow}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" className={styles.logo} />
          <span className={styles.brandName}>ECCF Bible Reading Club</span>
        </div>
        <div className={`${styles.skeletonBar} ${styles.skeletonTitle}`} />
        <div className={`${styles.skeletonBar} ${styles.skeletonLine}`} />
        <div className={`${styles.skeletonBar} ${styles.skeletonLineShort}`} />
      </div>
    </section>
  );
}

function FormHeader({ title, description, edition, showRequired }) {
  const titleHtml = richHtml(title, { allowLists: false });
  const descriptionHtml = richHtml(description);

  return (
    <header className={`${styles.card} ${styles.headerCard}`}>
      <div className={styles.accentBar} aria-hidden="true" />
      <div className={styles.headerBody}>
        <div className={styles.brandRow}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" className={styles.logo} />
          <span className={styles.brandName}>ECCF Bible Reading Club</span>
          {edition ? <span className={styles.editionPill}>{edition}</span> : null}
        </div>
        {titleHtml ? (
          <h1
            className={`${styles.title} ${styles.richContent}`}
            dangerouslySetInnerHTML={{ __html: titleHtml }}
          />
        ) : null}
        {descriptionHtml ? (
          <div
            className={`${styles.description} ${styles.richContent}`}
            dangerouslySetInnerHTML={{ __html: descriptionHtml }}
          />
        ) : null}
        {showRequired ? (
          <p className={styles.requiredNote}>
            <span aria-hidden="true">*</span> Indicates required question
          </p>
        ) : null}
      </div>
    </header>
  );
}

function SuccessCard({ result, schema, displayName, emailValue }) {
  const success = schema?.success || {};
  const already = Boolean(result?.alreadyRegistered);
  const titleTemplate = already
    ? success.alreadyTitle ?? DEFAULT_SUCCESS_SCREEN.alreadyTitle
    : success.title ?? DEFAULT_SUCCESS_SCREEN.title;
  const messageTemplate = already
    ? success.alreadyMessage ?? DEFAULT_SUCCESS_SCREEN.alreadyMessage
    : result?.welcomeEmailSent
      ? success.message ?? DEFAULT_SUCCESS_SCREEN.message
      : success.noEmailMessage ?? DEFAULT_SUCCESS_SCREEN.noEmailMessage;

  const vars = {
    name: displayName || "",
    email: emailValue || "",
  };
  const titleHtml = richHtml(fillRichTokens(titleTemplate, vars), { allowLists: false });
  const messageHtml = richHtml(fillRichTokens(messageTemplate, vars));

  return (
    <section className={`${styles.card} ${styles.successCard}`} aria-live="polite">
      <div className={styles.accentBar} aria-hidden="true" />
      <div className={styles.success}>
        <div className={styles.successIcon}>
          <CheckCircle2 size={34} aria-hidden="true" />
        </div>
        {titleHtml ? (
          <h2
            className={`${styles.successTitle} ${styles.richContent}`}
            dangerouslySetInnerHTML={{ __html: titleHtml }}
          />
        ) : null}
        {messageHtml ? (
          <div
            className={`${styles.successText} ${styles.richContent}`}
            dangerouslySetInnerHTML={{ __html: messageHtml }}
          />
        ) : null}
        <p className={styles.successNote}>
          <CheckCircle2 size={14} aria-hidden="true" /> You can close this page now.
        </p>
      </div>
    </section>
  );
}

function RequiredMark({ show }) {
  if (!show) return null;
  return <span className={styles.required} aria-hidden="true">*</span>;
}

function FieldLabel({ id, html, required, as: Tag = "div" }) {
  return (
    <Tag id={id} className={`${styles.fieldLabel} ${styles.richContent}`}>
      <span dangerouslySetInnerHTML={{ __html: html }} />
      <RequiredMark show={required} />
    </Tag>
  );
}

function FieldInput({ field, values, setValue }) {
  const id = `reg-${field.id}`;
  const labelId = `${id}-label`;
  const value = values[field.id];
  const otherKey = `${field.id}__other`;
  const otherValue = values[otherKey] || "";
  const required = field.required;
  const labelHtml = richHtml(field.label, { allowLists: false }) || "Question";
  const plainLabel = richTextToPlain(field.label) || "Question";
  const helpHtml = richHtml(field.help);
  const help = helpHtml ? (
    <div
      className={`${styles.help} ${styles.richContent}`}
      dangerouslySetInnerHTML={{ __html: helpHtml }}
    />
  ) : null;

  if (field.type === "checkbox") {
    return (
      <div className={`${styles.card} ${styles.questionCard}`}>
        <div className={styles.singleCheck}>
          <input
            id={id}
            type="checkbox"
            checked={Boolean(value)}
            onChange={e => setValue(field.id, e.target.checked)}
            required={required}
            aria-labelledby={labelId}
          />
          <span id={labelId} className={`${styles.singleCheckText} ${styles.richContent}`}>
            <span dangerouslySetInnerHTML={{ __html: labelHtml }} />
            <RequiredMark show={required} />
          </span>
        </div>
        {helpHtml ? (
          <div
            className={`${styles.help} ${styles.singleHelp} ${styles.richContent}`}
            dangerouslySetInnerHTML={{ __html: helpHtml }}
          />
        ) : null}
      </div>
    );
  }

  if (field.type === "radio") {
    return (
      <div className={`${styles.card} ${styles.questionCard}`}>
        <fieldset className={styles.fieldset}>
          <FieldLabel as="legend" html={labelHtml} required={required} />
          {help}
          <div className={styles.options}>
            {field.options.map(option => (
              <label key={option} className={styles.option}>
                <input
                  type="radio"
                  name={field.id}
                  checked={value === option}
                  onChange={() => setValue(field.id, option)}
                  required={required}
                />
                <span>{option}</span>
              </label>
            ))}
            {field.allowOther && (
              <>
                <label className={styles.option}>
                  <input
                    type="radio"
                    name={field.id}
                    checked={value === "__other__"}
                    onChange={() => setValue(field.id, "__other__")}
                    required={required}
                  />
                  <span>Other</span>
                </label>
                {value === "__other__" && (
                  <div className={styles.otherInputWrap}>
                    <input
                      type="text"
                      className={`${styles.input} ${styles.otherInput}`}
                      placeholder="Your answer"
                      value={otherValue}
                      onChange={e => setValue(otherKey, e.target.value)}
                      required
                      aria-label={`${plainLabel} — Other`}
                      autoFocus
                    />
                  </div>
                )}
              </>
            )}
          </div>
        </fieldset>
      </div>
    );
  }

  if (field.type === "checkboxes") {
    const list = Array.isArray(value) ? value : [];
    const toggle = option => setValue(field.id, list.includes(option) ? list.filter(v => v !== option) : [...list, option]);
    return (
      <div className={`${styles.card} ${styles.questionCard}`}>
        <fieldset className={styles.fieldset}>
          <FieldLabel as="legend" html={labelHtml} required={required} />
          {help}
          <div className={styles.options}>
            {field.options.map(option => {
              const checked = list.includes(option);
              return (
                <label key={option} className={styles.option}>
                  <input type="checkbox" checked={checked} onChange={() => toggle(option)} />
                  <span>{option}</span>
                </label>
              );
            })}
            {field.allowOther && (
              <>
                <label className={styles.option}>
                  <input type="checkbox" checked={list.includes("__other__")} onChange={() => toggle("__other__")} />
                  <span>Other</span>
                </label>
                {list.includes("__other__") && (
                  <div className={styles.otherInputWrap}>
                    <input
                      type="text"
                      className={`${styles.input} ${styles.otherInput}`}
                      placeholder="Your answer"
                      value={otherValue}
                      onChange={e => setValue(otherKey, e.target.value)}
                      required
                      aria-label={`${plainLabel} — Other`}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        </fieldset>
      </div>
    );
  }

  if (field.type === "select") {
    return (
      <div className={`${styles.card} ${styles.questionCard}`}>
        <FieldLabel id={labelId} html={labelHtml} required={required} />
        {help}
        <div className={styles.selectWrap}>
          <select
            id={id}
            className={`${styles.input} ${styles.select}`}
            value={value || ""}
            onChange={e => setValue(field.id, e.target.value)}
            required={required}
            aria-labelledby={labelId}
          >
            <option value="">Select an option&hellip;</option>
            {field.options.map(option => (
              <option key={option} value={option}>{option}</option>
            ))}
            {field.allowOther && <option value="__other__">Other&hellip;</option>}
          </select>
          <ChevronDown size={20} className={styles.selectArrow} aria-hidden="true" />
        </div>
        {field.allowOther && value === "__other__" && (
          <div className={styles.otherInputWrap}>
            <input
              type="text"
              className={`${styles.input} ${styles.otherInput}`}
              placeholder="Your answer"
              value={otherValue}
              onChange={e => setValue(otherKey, e.target.value)}
              required
              aria-label={`${plainLabel} — Other`}
            />
          </div>
        )}
      </div>
    );
  }

  if (field.type === "textarea") {
    return (
      <div className={`${styles.card} ${styles.questionCard}`}>
        <FieldLabel id={labelId} html={labelHtml} required={required} />
        {help}
        <textarea
          id={id}
          rows={4}
          className={`${styles.input} ${styles.textarea}`}
          placeholder={field.placeholder || "Your answer"}
          value={value || ""}
          onChange={e => setValue(field.id, e.target.value)}
          required={required}
          aria-labelledby={labelId}
        />
      </div>
    );
  }

  const autoComplete =
    field.id === "first_name" ? "given-name"
      : field.id === "last_name" ? "family-name"
        : field.type === "email" ? "email"
          : field.type === "tel" ? "tel"
            : undefined;

  return (
    <div className={`${styles.card} ${styles.questionCard}`}>
      <FieldLabel id={labelId} html={labelHtml} required={required} />
      {help}
      <input
        id={id}
        className={styles.input}
        type={field.type}
        inputMode={field.type === "tel" ? "tel" : field.type === "number" ? "numeric" : undefined}
        autoComplete={autoComplete}
        placeholder={field.placeholder || "Your answer"}
        value={value || ""}
        onChange={e => setValue(field.id, e.target.value)}
        required={required}
        aria-labelledby={labelId}
      />
    </div>
  );
}
