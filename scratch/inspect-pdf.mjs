import { readFile } from "node:fs/promises";
import { getDocumentProxy } from "unpdf";

const file = process.argv[2];
const buf = await readFile(file);
const pdf = await getDocumentProxy(new Uint8Array(buf));
console.log("pages:", pdf.numPages);
for (let i = 1; i <= pdf.numPages; i++) {
  const page = await pdf.getPage(i);
  const viewport = page.getViewport({ scale: 1 });
  console.log(`page ${i}: ${Math.round(viewport.width)}x${Math.round(viewport.height)}`);
}
