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
export const CORE_FIELD_IDS = ["first_name", "last_name", "email", "phone"];
const LOCKED_CORE_IDS = ["first_name", "last_name", "email"];
const LEGACY_NAME_ID = "name";

export const DEFAULT_FORM_SCHEMA = {
  edition: "📖 New Reading Edition",
  title: "Join the Reading Challenge",
  description: "Fill this in once and you'll get a welcome email with everything you need.",
  submitLabel: "Register",
  fields: [
    { id: "first_name", core: "first_name", type: "text", label: "First name", placeholder: "e.g. Joy", required: true, enabled: true, locked: true, options: [] },
    { id: "last_name", core: "last_name", type: "text", label: "Last name", placeholder: "e.g. Idanesi", required: true, enabled: true, locked: true, options: [] },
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
    core: CORE_FIELD_IDS.includes(field.core) ? field.core : field.core === LEGACY_NAME_ID ? LEGACY_NAME_ID : undefined,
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

function defaultCoreField(coreId) {
  const field = DEFAULT_FORM_SCHEMA.fields.find(item => item.core === coreId);
  return { ...field, options: [] };
}

// Older saved schemas collected a single "Full name". Upgrade that field to
// separate locked First name / Last name questions in the same position.
function expandLegacyNameField(fields) {
  const hasSplitNames = fields.some(
    field => field.core === "first_name" || field.core === "last_name" || field.id === "first_name" || field.id === "last_name"
  );
  // Schemas saved by the old builder always carry core "name"; an id-only
  // "name" question is treated as legacy only when no split fields exist yet.
  const isLegacyName = field =>
    field.core === LEGACY_NAME_ID || (!hasSplitNames && !field.core && field.id === LEGACY_NAME_ID);
  const hasLegacyName = fields.some(isLegacyName);
  if (!hasLegacyName) return fields;
  if (hasSplitNames) {
    return fields.filter(field => !isLegacyName(field));
  }

  const expanded = [];
  let replaced = false;
  for (const field of fields) {
    if (isLegacyName(field)) {
      if (!replaced) {
        expanded.push(defaultCoreField("first_name"), defaultCoreField("last_name"));
        replaced = true;
      }
      continue;
    }
    expanded.push(field);
  }
  return expanded;
}

function ensureCoreFields(fields) {
  for (const coreId of LOCKED_CORE_IDS) {
    const fallback = DEFAULT_FORM_SCHEMA.fields.find(item => item.core === coreId);
    const index = fields.findIndex(field => field.core === coreId || field.id === coreId);
    if (index >= 0) {
      const field = fields[index];
      field.id = coreId;
      field.core = coreId;
      field.type = fallback.type;
      field.enabled = true;
      field.required = true;
      field.locked = true;
      field.allowOther = false;
      field.options = [];
      fields.forEach((other, i) => {
        if (i !== index && other.core === coreId) other.core = undefined;
      });
      continue;
    }

    const created = defaultCoreField(coreId);
    let insertAt = 0;
    if (coreId === "last_name") {
      const firstIndex = fields.findIndex(field => field.core === "first_name");
      insertAt = firstIndex >= 0 ? firstIndex + 1 : 0;
    } else if (coreId === "email") {
      const anchor = Math.max(
        fields.findIndex(field => field.core === "first_name"),
        fields.findIndex(field => field.core === "last_name")
      );
      insertAt = anchor >= 0 ? anchor + 1 : 0;
    }
    fields.splice(insertAt, 0, created);
  }
  return fields;
}

function dedupeFieldIds(fields) {
  const seen = new Set();
  fields.forEach((field, i) => {
    let id = field.id;
    if (seen.has(id)) {
      let n = i + 1;
      let candidate = `${id}_${n}`;
      while (seen.has(candidate)) candidate = `${id}_${++n}`;
      id = candidate;
    }
    seen.add(id);
    field.id = id;
  });
}

export function normalizeSchema(raw) {
  const base = raw && typeof raw === "object" ? raw : {};
  const incoming = Array.isArray(base.fields) && base.fields.length ? base.fields : DEFAULT_FORM_SCHEMA.fields;
  let fields = incoming.map(normalizeField).filter(Boolean);
  fields = expandLegacyNameField(fields);
  fields = ensureCoreFields(fields);
  dedupeFieldIds(fields);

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

// First and last names are collected separately; all existing consumers
// (sheet Name column, emails, admin tables) still receive one full name.
export function composeFullName(values = {}) {
  const first = clean(values.first_name, 200);
  const last = clean(values.last_name, 200);
  const combined = [first, last].filter(Boolean).join(" ");
  return combined || clean(values.name, 200);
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
