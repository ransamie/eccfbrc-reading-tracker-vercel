import { extractText, getDocumentProxy } from "unpdf";
import { readFile } from "node:fs/promises";

const file = process.argv[2];
const buf = await readFile(file);
const pdf = await getDocumentProxy(new Uint8Array(buf));
const { totalPages, text } = await extractText(pdf, { mergePages: true });
console.log("pages:", totalPages);
console.log(text.slice(0, 3000));
