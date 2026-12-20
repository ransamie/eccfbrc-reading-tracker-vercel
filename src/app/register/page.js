"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, ChevronDown, Loader2, Mail } from "lucide-react";
import { resolveOtherValues } from "@/lib/registrations/formSchema";
import styles from "./register.module.css";

export default function RegisterPage() {
  const [schema, setSchema] = useState(null);
  const [schemaError, setSchemaError] = useState("");
  const [settings, setSettings] = useState(null);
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
    fetch("/api/data?type=valid_teams")
      .then(res => res.json())
      .then(data => setSettings(data.settings || null))
      .catch(() => {});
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
  const title = schema?.title || "Join the Reading Challenge";
  const description = schema?.description || "Fill this in once and you'll get a welcome email with everything you need.";

  return (
    <div className={styles.page}>
      <div className={styles.shell}>
        <div className={styles.surface}>
          <header className={styles.header}>
            <div className={styles.headerTop}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="ECCF" className={styles.logo} />
              <span className={styles.edition}>
                {settings?.Challenge_Edition || "ECCF Bible Reading Challenge"}
              </span>
            </div>
            <h1 className={styles.title}>{title}</h1>
            <p className={styles.description}>{description}</p>
            {status !== "done" && schema ? (
              <p className={styles.requiredHint}>
                <span>*</span> Required
              </p>
            ) : null}
          </header>

          {status === "done" ? (
            <div className={styles.success}>
              <div className={styles.successIcon}>
                <CheckCircle2 size={34} />
              </div>
              <h2 className={styles.successTitle}>
                {result?.alreadyRegistered ? "You're already registered" : "You're registered!"}
              </h2>
              <p className={styles.successText}>
                {result?.alreadyRegistered
                  ? `We already have a registration for ${result?.name || values.name}. You're all set.`
                  : result?.welcomeEmailSent
                    ? `Welcome aboard, ${result?.name || values.name}. A welcome email is on its way to ${emailValue}.`
                    : `Welcome aboard, ${result?.name || values.name}. Your registration is saved; your team leader will reach out with the next steps.`}
              </p>
              <p className={styles.successNote}>
                <CheckCircle2 size={14} /> You can close this page now.
              </p>
            </div>
          ) : !schema ? (
            schemaError ? (
              <div className={styles.success}>
                <div className={styles.successIcon} style={{ background: "rgba(239, 68, 68, 0.12)", color: "#f87171" }}>
                  <AlertCircle size={32} />
                </div>
                <p className={styles.successText}>{schemaError}</p>
              </div>
            ) : (
              <div className={styles.loading}>
                <Loader2 size={18} className="spin" /> Loading form&hellip;
              </div>
            )
          ) : (
            <form className={styles.body} onSubmit={submit} noValidate={false}>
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
                <p className={styles.privacy}>We only use these details for the reading challenge.</p>
                <button className={styles.submitBtn} type="submit" disabled={status === "sending"}>
                  {status === "sending" ? (
                    <>
                      <Loader2 size={17} className="spin" /> Registering&hellip;
                    </>
                  ) : (
                    schema.submitLabel || "Register"
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function FieldInput({ field, values, setValue }) {
  const id = `reg-${field.id}`;
  const value = values[field.id];
  const otherKey = `${field.id}__other`;
  const otherValue = values[otherKey] || "";
  const required = field.required;
  const requiredMark = required ? <span className={styles.required} aria-hidden="true">*</span> : null;
  const help = field.help ? <p className={styles.help}>{field.help}</p> : null;

  if (field.type === "checkbox") {
    return (
      <div className={styles.field}>
        <label className={`${styles.option} ${value ? styles.optionSelected : ""}`}>
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={e => setValue(field.id, e.target.checked)}
            required={required}
          />
          <span>
            {field.label}
            {required ? <> <span className={styles.required}>*</span></> : null}
          </span>
        </label>
        {help}
      </div>
    );
  }

  if (field.type === "radio") {
    return (
      <fieldset className={styles.fieldset}>
        <legend className={`${styles.label} ${styles.legend}`}>
          {field.label} {requiredMark}
        </legend>
        {help}
        <div className={styles.options} role="radiogroup" aria-label={field.label}>
          {field.options.map(option => {
            const checked = value === option;
            return (
              <label key={option} className={`${styles.option} ${checked ? styles.optionSelected : ""}`}>
                <input
                  type="radio"
                  name={field.id}
                  className={styles.radio}
                  checked={checked}
                  onChange={() => setValue(field.id, option)}
                  required={required}
                />
                <span>{option}</span>
              </label>
            );
          })}
          {field.allowOther && (
            <>
              <label className={`${styles.option} ${value === "__other__" ? styles.optionSelected : ""}`}>
                <input
                  type="radio"
                  name={field.id}
                  className={styles.radio}
                  checked={value === "__other__"}
                  onChange={() => setValue(field.id, "__other__")}
                  required={required}
                />
                <span>Other</span>
              </label>
              {value === "__other__" && (
                <div className={styles.otherWrap}>
                  <input
                    type="text"
                    className={styles.input}
                    placeholder="Please specify"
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
    );
  }

  if (field.type === "checkboxes") {
    const list = Array.isArray(value) ? value : [];
    const toggle = option => setValue(field.id, list.includes(option) ? list.filter(v => v !== option) : [...list, option]);
    return (
      <fieldset className={styles.fieldset}>
        <legend className={`${styles.label} ${styles.legend}`}>
          {field.label} {requiredMark}
        </legend>
        {help}
        <div className={styles.options} role="group" aria-label={field.label}>
          {field.options.map(option => {
            const checked = list.includes(option);
            return (
              <label key={option} className={`${styles.option} ${checked ? styles.optionSelected : ""}`}>
                <input type="checkbox" checked={checked} onChange={() => toggle(option)} />
                <span>{option}</span>
              </label>
            );
          })}
          {field.allowOther && (
            <>
              <label className={`${styles.option} ${list.includes("__other__") ? styles.optionSelected : ""}`}>
                <input type="checkbox" checked={list.includes("__other__")} onChange={() => toggle("__other__")} />
                <span>Other</span>
              </label>
              {list.includes("__other__") && (
                <div className={styles.otherWrap}>
                  <input
                    type="text"
                    className={styles.input}
                    placeholder="Please specify"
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
    );
  }

  if (field.type === "select") {
    return (
      <div className={styles.field}>
        <label htmlFor={id} className={styles.label}>
          {field.label} {requiredMark}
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
          <ChevronDown size={17} className={styles.selectArrow} aria-hidden="true" />
        </div>
        {field.allowOther && value === "__other__" && (
          <input
            type="text"
            className={`${styles.input} ${styles.otherInput}`}
            placeholder="Please specify"
            value={otherValue}
            onChange={e => setValue(otherKey, e.target.value)}
            required
            aria-label={`${field.label} — Other`}
          />
        )}
      </div>
    );
  }

  if (field.type === "textarea") {
    return (
      <div className={styles.field}>
        <label htmlFor={id} className={styles.label}>
          {field.label} {requiredMark}
        </label>
        {help}
        <textarea
          id={id}
          rows={4}
          className={`${styles.input} ${styles.textarea}`}
          placeholder={field.placeholder}
          value={value || ""}
          onChange={e => setValue(field.id, e.target.value)}
          required={required}
        />
      </div>
    );
  }

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {field.label} {requiredMark}
        {field.type === "email" ? <Mail size={13} className={styles.mailIcon} aria-hidden="true" /> : null}
      </label>
      {help}
      <input
        id={id}
        className={styles.input}
        type={field.type}
        inputMode={field.type === "tel" ? "tel" : field.type === "number" ? "numeric" : undefined}
        placeholder={field.placeholder}
        value={value || ""}
        onChange={e => setValue(field.id, e.target.value)}
        required={required}
      />
    </div>
  );
}
