"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, ChevronDown, Loader2 } from "lucide-react";
import { composeFullName, resolveOtherValues } from "@/lib/registrations/formSchema";
import styles from "./register.module.css";

const FOOTER_NOTE = "We only use these details for the reading challenge.";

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
          setSchemaError("The registration form could not be loaded. Please refresh and try again.");
        }
      })
      .catch(() => setSchemaError("The registration form could not be loaded. Please refresh and try again."));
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

  const edition = schema?.edition || "";
  const fields = schema?.fields?.filter(f => f.enabled) || [];
  const emailValue = values.email || "";
  const displayName = result?.name || composeFullName(values);
  const title = schema?.title || "Join the Reading Challenge";
  const description = schema?.description || "Fill this in once and you'll get a welcome email with everything you need.";

  return (
    <div className={styles.page}>
      <main className={styles.shell}>
        <FormHeader
          title={title}
          description={description}
          edition={edition}
          showRequired={status !== "done" && Boolean(schema) && !schemaError}
        />

        {status === "done" ? (
          <section className={`${styles.card} ${styles.successCard}`} aria-live="polite">
            <div className={styles.accentBar} aria-hidden="true" />
            <div className={styles.success}>
              <div className={styles.successIcon}>
                <CheckCircle2 size={34} />
              </div>
              <h2 className={styles.successTitle}>
                {result?.alreadyRegistered ? "You're already registered" : "Your response has been recorded"}
              </h2>
              <p className={styles.successText}>
                {result?.alreadyRegistered
                  ? `We already have a registration for ${displayName}. You're all set.`
                  : result?.welcomeEmailSent
                    ? `Welcome aboard, ${displayName}. A welcome email is on its way to ${emailValue}.`
                    : `Welcome aboard, ${displayName}. Your registration is saved; your team leader will reach out with the next steps.`}
              </p>
              <p className={styles.successNote}>
                <CheckCircle2 size={14} /> You can close this page now.
              </p>
            </div>
          </section>
        ) : !schema ? (
          schemaError ? (
            <div className={`${styles.card} ${styles.statusCard} ${styles.statusError}`} role="alert">
              <AlertCircle size={22} aria-hidden="true" />
              <span>{schemaError}</span>
            </div>
          ) : (
            <div className={`${styles.card} ${styles.statusCard}`} role="status">
              <Loader2 size={20} className="spin" aria-hidden="true" />
              <span>Loading form&hellip;</span>
            </div>
          )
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

function FormHeader({ title, description, edition, showRequired }) {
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
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.description}>{description}</p>
        {showRequired ? (
          <p className={styles.requiredNote}>
            <span aria-hidden="true">*</span> Indicates required question
          </p>
        ) : null}
      </div>
    </header>
  );
}

function RequiredMark({ show }) {
  if (!show) return null;
  return <span className={styles.required} aria-hidden="true">*</span>;
}

function FieldInput({ field, values, setValue }) {
  const id = `reg-${field.id}`;
  const value = values[field.id];
  const otherKey = `${field.id}__other`;
  const otherValue = values[otherKey] || "";
  const required = field.required;
  const help = field.help ? <p className={styles.help}>{field.help}</p> : null;

  if (field.type === "checkbox") {
    return (
      <div className={`${styles.card} ${styles.questionCard}`}>
        <label className={styles.singleCheck}>
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={e => setValue(field.id, e.target.checked)}
            required={required}
          />
          <span>
            {field.label}
            <RequiredMark show={required} />
          </span>
        </label>
        {field.help ? <p className={`${styles.help} ${styles.singleHelp}`}>{field.help}</p> : null}
      </div>
    );
  }

  if (field.type === "radio") {
    return (
      <div className={`${styles.card} ${styles.questionCard}`}>
        <fieldset className={styles.fieldset}>
          <legend className={styles.fieldLabel}>
            {field.label}
            <RequiredMark show={required} />
          </legend>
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
                      aria-label={`${field.label} — Other`}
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
          <legend className={styles.fieldLabel}>
            {field.label}
            <RequiredMark show={required} />
          </legend>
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
                      aria-label={`${field.label} — Other`}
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
        <label htmlFor={id} className={styles.fieldLabel}>
          {field.label}
          <RequiredMark show={required} />
        </label>
        {help}
        <div className={styles.selectWrap}>
          <select
            id={id}
            className={`${styles.input} ${styles.select}`}
            value={value || ""}
            onChange={e => setValue(field.id, e.target.value)}
            required={required}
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
              aria-label={`${field.label} — Other`}
            />
          </div>
        )}
      </div>
    );
  }

  if (field.type === "textarea") {
    return (
      <div className={`${styles.card} ${styles.questionCard}`}>
        <label htmlFor={id} className={styles.fieldLabel}>
          {field.label}
          <RequiredMark show={required} />
        </label>
        {help}
        <textarea
          id={id}
          rows={4}
          className={`${styles.input} ${styles.textarea}`}
          placeholder={field.placeholder || "Your answer"}
          value={value || ""}
          onChange={e => setValue(field.id, e.target.value)}
          required={required}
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
      <label htmlFor={id} className={styles.fieldLabel}>
        {field.label}
        <RequiredMark show={required} />
      </label>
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
      />
    </div>
  );
}
