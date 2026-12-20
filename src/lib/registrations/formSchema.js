// The registration form is data-driven: admins edit this schema from the
// Registrations & Email screen and /register renders whatever is configured.

export const FIELD_TYPES = [
  { id: "text", label: "Short answer" },
  { id: "textarea", label: "Paragraph" },
  { id: "radio", label: "Multiple choice" },
  { id: "checkboxes", label: "Checkboxes" },
  { id: "select", label: "Dropdown" },
  { id: "email", label: "Email" },
  { id: "tel", label: "Phone number" },
  { id: "number", label: "Number" },
  { id: "date", label: "Date" },
  { id: "checkbox", label: "Single checkbox" },
];

export const CHOICE_TYPES = new Set(["select", "radio", "checkboxes"]);
export const CORE_FIELD_IDS = ["name", "email", "phone"];

export const DEFAULT_FORM_SCHEMA = {
  edition: "📖 New Reading Edition",
  title: "Join the Reading Challenge",
  description: "Fill this in once and you'll get a welcome email with everything you need.",
  submitLabel: "Register",
  fields: [
    { id: "name", core: "name", type: "text", label: "Full name", placeholder: "e.g. Joy Idanesi", required: true, enabled: true, locked: true, options: [] },
    { id: "email", core: "email", type: "email", label: "Email address", placeholder: "you@example.com", required: true, enabled: true, locked: true, options: [] },
    { id: "phone", core: "phone", type: "tel", label: "WhatsApp number", placeholder: "e.g. 0803 123 4567", required: false, enabled: true, locked: false, options: [] },
  ],
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_TYPES = new Set(FIELD_TYPES.map(t => t.id));

function clean(value, max = 200) {
  return String(value ?? "").trim().slice(0, max);
}

export function normalizeField(field, index = 0) {
  if (!field || typeof field !== "object") return null;
  const type = ALLOWED_TYPES.has(field.type) ? field.type : "text";
  const id = clean(field.id, 60) || `field_${index + 1}`;
  const options = CHOICE_TYPES.has(type)
    ? (Array.isArray(field.options) ? field.options : String(field.options || "").split(",")).map(o => clean(o, 80)).filter(Boolean)
    : [];
  return {
    id,
    core: CORE_FIELD_IDS.includes(field.core) ? field.core : undefined,
    type,
    label: clean(field.label, 120) || `Question ${index + 1}`,
    placeholder: clean(field.placeholder, 160),
    help: clean(field.help, 200),
    required: Boolean(field.required),
    enabled: field.enabled !== false,
    locked: Boolean(field.locked),
    allowOther: CHOICE_TYPES.has(type) ? Boolean(field.allowOther) : false,
    options,
  };
}

export function normalizeSchema(raw) {
  const base = raw && typeof raw === "object" ? raw : {};
  const incoming = Array.isArray(base.fields) && base.fields.length ? base.fields : DEFAULT_FORM_SCHEMA.fields;
  const fields = incoming.map(normalizeField).filter(Boolean);

  // Name and email are what dedupe and email delivery rely on - always present.
  for (const coreId of ["name", "email"]) {
    const existing = fields.find(f => f.core === coreId || f.id === coreId);
    if (existing) {
      existing.id = coreId;
      existing.core = coreId;
      existing.enabled = true;
      existing.required = true;
      existing.locked = true;
    } else {
      fields.unshift({ ...DEFAULT_FORM_SCHEMA.fields.find(f => f.core === coreId) });
    }
  }

  const seen = new Set();
  fields.forEach((field, i) => {
    let id = field.id;
    if (seen.has(id)) id = `${id}_${i}`;
    seen.add(id);
    field.id = id;
  });

  const edition = base.edition === undefined || base.edition === null
    ? DEFAULT_FORM_SCHEMA.edition
    : clean(base.edition, 120);

  return {
    edition,
    title: clean(base.title, 120) || DEFAULT_FORM_SCHEMA.title,
    description: clean(base.description, 400) || DEFAULT_FORM_SCHEMA.description,
    submitLabel: clean(base.submitLabel, 40) || DEFAULT_FORM_SCHEMA.submitLabel,
    fields,
  };
}

export function makeFieldId(label, existingFields = []) {
  const base = String(label || "field").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "field";
  let id = base;
  let n = 2;
  const ids = new Set(existingFields.map(f => f.id));
  while (ids.has(id)) id = `${base}_${n++}`;
  return id;
}

// Resolves "__other__" choices to the free text the visitor typed.
export function resolveOtherValues(schema, values = {}) {
  const resolved = { ...values };
  for (const field of schema.fields) {
    if (!CHOICE_TYPES.has(field.type) || !field.allowOther) continue;
    const otherKey = `${field.id}__other`;
    if (field.type === "checkboxes") {
      const list = Array.isArray(values[field.id]) ? values[field.id] : [];
      resolved[field.id] = list.map(v => (v === "__other__" ? clean(values[otherKey], 300) || "__other__" : v));
    } else if (values[field.id] === "__other__") {
      resolved[field.id] = clean(values[otherKey], 300);
    }
    delete resolved[otherKey];
  }
  return resolved;
}

export function validateValues(schema, values = {}) {
  const errors = [];
  const cleanValues = {};

  for (const field of schema.fields.filter(f => f.enabled)) {
    const raw = values[field.id];

    if (field.type === "checkbox") {
      const checked = raw === true || raw === "true" || raw === "on";
      if (field.required && !checked) errors.push(`${field.label} must be checked.`);
      if (checked) cleanValues[field.id] = true;
      continue;
    }

    if (field.type === "checkboxes") {
      const list = (Array.isArray(raw) ? raw : raw ? [raw] : []).map(v => clean(v, 300)).filter(Boolean);
      if (field.required && !list.length) errors.push(`${field.label}: choose at least one option.`);
      for (const item of list) {
        if (field.options.length && !field.options.includes(item) && !field.allowOther) {
          errors.push(`${field.label}: "${item}" is not a valid option.`);
        }
      }
      if (list.length) cleanValues[field.id] = list;
      continue;
    }

    const value = clean(raw, 500);
    if (field.required && !value) {
      errors.push(`${field.label} is required.`);
      continue;
    }
    if (!value) continue;

    if (field.type === "email" && !EMAIL_RE.test(value)) errors.push(`${field.label} must be a valid email address.`);
    if (field.type === "number" && Number.isNaN(Number(value))) errors.push(`${field.label} must be a number.`);
    if ((field.type === "select" || field.type === "radio") && field.options.length && !field.options.includes(value) && !field.allowOther) {
      errors.push(`${field.label}: "${value}" is not a valid option.`);
    }
    cleanValues[field.id] = value;
  }

  return { ok: errors.length === 0, errors, values: cleanValues };
}
