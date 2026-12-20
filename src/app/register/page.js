"use client";

import { useEffect, useState } from "react";
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Mail } from "lucide-react";
import { resolveOtherValues } from "@/lib/registrations/formSchema";

export default function RegisterPage() {
  const [schema, setSchema] = useState(null);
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
        }
      })
      .catch(() => {});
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

  return (
    <div className="container" style={{ maxWidth: "580px", marginTop: "4vh", paddingBottom: "3rem" }}>
      <a
        href="/"
        style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", color: "var(--text-secondary)", fontSize: "0.85rem", marginBottom: "1.25rem" }}
      >
        <ArrowLeft size={15} /> Back to the tracker
      </a>

      <div
        style={{
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: "1rem",
          padding: "2rem",
          background: "rgba(17, 24, 39, 0.55)",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
          boxShadow: "0 8px 32px rgba(0,0,0,0.25)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.35rem" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="ECCF" style={{ width: 44, height: 44, borderRadius: "50%" }} />
          <div>
            <h1 style={{ fontSize: "1.35rem", fontWeight: 800, margin: 0 }}>{schema?.title || "Join the Reading Challenge"}</h1>
            <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "0.8rem" }}>
              {settings?.Challenge_Edition || "ECCF Bible Reading Challenge"}
            </p>
          </div>
        </div>

        {status === "done" ? (
          <div style={{ textAlign: "center", padding: "1.5rem 0.5rem" }}>
            <CheckCircle2 size={46} style={{ color: "#34d399", marginBottom: "0.75rem" }} />
            <h2 style={{ fontSize: "1.15rem", marginBottom: "0.4rem" }}>
              {result?.alreadyRegistered ? "You're already registered" : "You're registered!"}
            </h2>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.88rem", lineHeight: 1.6 }}>
              {result?.alreadyRegistered
                ? `We already have a registration for ${result?.name || values.name}.`
                : result?.welcomeEmailSent
                  ? `Welcome aboard, ${result?.name || values.name}. A welcome email is on its way to ${emailValue}.`
                  : `Welcome aboard, ${result?.name || values.name}. Your registration is saved; your leader will send the welcome email shortly.`}
            </p>
            <a href="/" className="btn-primary" style={{ display: "inline-block", marginTop: "1rem", textDecoration: "none" }}>
              Go to the tracker
            </a>
          </div>
        ) : (
          <>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", lineHeight: 1.6, margin: "0.75rem 0 1.25rem" }}>
              {schema?.description || "Fill this in once and you'll get a welcome email with everything you need."}
            </p>

            <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {fields.map(field => (
                <FieldInput key={field.id} field={field} values={values} setValue={setValue} />
              ))}

              {errors.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                  {errors.map((message, i) => (
                    <div key={i} style={{ display: "flex", gap: "0.4rem", alignItems: "center", color: "#fca5a5", fontSize: "0.82rem" }}>
                      <AlertCircle size={15} /> {message}
                    </div>
                  ))}
                </div>
              )}

              <button className="btn-primary" type="submit" disabled={status === "sending" || !schema} style={{ padding: "0.7rem", fontWeight: 700 }}>
                {status === "sending" ? <Loader2 size={16} className="spin" /> : null}{" "}
                {status === "sending" ? "Registering…" : schema?.submitLabel || "Register"}
              </button>
              <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "0.7rem", textAlign: "center" }}>
                We only use these details for the reading challenge.
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

const labelStyle = { fontWeight: 700, fontSize: "0.85rem", marginBottom: "0.35rem", display: "block" };
const optionStyle = { display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.88rem", padding: "0.2rem 0", cursor: "pointer" };

function FieldInput({ field, values, setValue }) {
  const value = values[field.id];
  const otherKey = `${field.id}__other`;
  const otherValue = values[otherKey] || "";

  const label = (
    <label htmlFor={`reg-${field.id}`} className="label" style={labelStyle}>
      {field.label}
      {field.required ? " *" : ""}
      {field.type === "email" ? <Mail size={13} style={{ verticalAlign: "-2px", marginLeft: 4, color: "#38bdf8" }} /> : null}
    </label>
  );

  const help = field.help ? <div style={{ color: "var(--text-secondary)", fontSize: "0.72rem", marginBottom: "0.4rem" }}>{field.help}</div> : null;

  if (field.type === "checkbox") {
    return (
      <label style={{ display: "flex", alignItems: "flex-start", gap: "0.55rem", cursor: "pointer", fontSize: "0.88rem", lineHeight: 1.5 }}>
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={e => setValue(field.id, e.target.checked)}
          required={field.required}
          style={{ marginTop: "3px", accentColor: "var(--accent)", width: 16, height: 16 }}
        />
        <span>{field.label}{field.required ? " *" : ""}</span>
      </label>
    );
  }

  if (field.type === "radio") {
    return (
      <div>
        {label}
        {help}
        {field.options.map(option => (
          <label key={option} style={optionStyle}>
            <input type="radio" name={field.id} checked={value === option} onChange={() => setValue(field.id, option)} required={field.required} />
            {option}
          </label>
        ))}
        {field.allowOther && (
          <>
            <label style={optionStyle}>
              <input type="radio" name={field.id} checked={value === "__other__"} onChange={() => setValue(field.id, "__other__")} required={field.required} />
              Other
            </label>
            {value === "__other__" && (
              <input className="input-field" placeholder="Please specify" value={otherValue} onChange={e => setValue(otherKey, e.target.value)} required />
            )}
          </>
        )}
      </div>
    );
  }

  if (field.type === "checkboxes") {
    const list = Array.isArray(value) ? value : [];
    const toggle = option => setValue(field.id, list.includes(option) ? list.filter(v => v !== option) : [...list, option]);
    return (
      <div>
        {label}
        {help}
        {field.options.map(option => (
          <label key={option} style={optionStyle}>
            <input type="checkbox" checked={list.includes(option)} onChange={() => toggle(option)} />
            {option}
          </label>
        ))}
        {field.allowOther && (
          <>
            <label style={optionStyle}>
              <input type="checkbox" checked={list.includes("__other__")} onChange={() => toggle("__other__")} />
              Other
            </label>
            {list.includes("__other__") && (
              <input className="input-field" placeholder="Please specify" value={otherValue} onChange={e => setValue(otherKey, e.target.value)} />
            )}
          </>
        )}
      </div>
    );
  }

  if (field.type === "select") {
    return (
      <div>
        {label}
        {help}
        <select id={`reg-${field.id}`} className="input-field" value={value || ""} onChange={e => setValue(field.id, e.target.value)} required={field.required}>
          <option value="">Select an option…</option>
          {field.options.map(option => <option key={option} value={option}>{option}</option>)}
          {field.allowOther && <option value="__other__">Other…</option>}
        </select>
        {field.allowOther && value === "__other__" && (
          <input className="input-field" style={{ marginTop: "0.4rem" }} placeholder="Please specify" value={otherValue} onChange={e => setValue(otherKey, e.target.value)} required />
        )}
      </div>
    );
  }

  if (field.type === "textarea") {
    return (
      <div>
        {label}
        {help}
        <textarea id={`reg-${field.id}`} className="input-field" rows={3} placeholder={field.placeholder} value={value || ""} onChange={e => setValue(field.id, e.target.value)} required={field.required} />
      </div>
    );
  }

  return (
    <div>
      {label}
      {help}
      <input
        id={`reg-${field.id}`}
        className="input-field"
        type={field.type}
        inputMode={field.type === "tel" ? "tel" : undefined}
        placeholder={field.placeholder}
        value={value || ""}
        onChange={e => setValue(field.id, e.target.value)}
        required={field.required}
      />
    </div>
  );
}
