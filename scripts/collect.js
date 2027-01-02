import { readFile } from "node:fs/promises";
import { collectFile } from "../worker/collect.js";
export { collectFile };

if (import.meta.main) {
  const previous = process.argv[2]
    ? await readFile(process.argv[2], "utf8")
    : undefined;
  console.log(JSON.stringify(await collectFile(previous)));
}
