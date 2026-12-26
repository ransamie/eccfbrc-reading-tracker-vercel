const base = "http://localhost:3000";

const orig = await (await fetch(`${base}/api/registrations/form`)).json();
const original = orig.form;

const modified = {
  ...original,
  fields: [
    ...original.fields,
    { id: "gender", type: "radio", label: "Gender", required: true, enabled: true, options: ["Male", "Female"], allowOther: true },
  ],
};

const put = await (
  await fetch(`${base}/api/registrations/form`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ schema: modified }),
  })
).json();
const last = put.form.fields.at(-1);
console.log("saved fields:", put.form.fields.length, "| last:", last.label, last.type, last.options.join("/"), "allowOther:", last.allowOther);

const readback = await (await fetch(`${base}/api/registrations/form`)).json();
console.log("readback fields:", readback.form.fields.length);

const restored = await (
  await fetch(`${base}/api/registrations/form`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ schema: original }),
  })
).json();
console.log("restored fields:", restored.form.fields.length, "|", restored.form.fields.map(f => f.label).join(", "));
