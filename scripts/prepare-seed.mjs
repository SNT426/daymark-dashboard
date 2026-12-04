import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { schema } from "../lib/model.ts";
import { sealSeed } from "../lib/seed-crypto.ts";

if (process.stdin.isTTY)
  throw new Error("Supply the configured login through stdin.");
let login = "";
process.stdin.setEncoding("utf8");
for await (const chunk of process.stdin) login += chunk;
login = login.replace(/\r?\n$/, "");
const verifier =
  process.env.NEXT_PUBLIC_LOGIN_HASH || process.env.NEXT_PUBLIC_PASSCODE_HASH;
if (!login || createHash("sha256").update(login).digest("hex") !== verifier)
  throw new Error(
    "The supplied login does not match this build's configured login."
  );
const seed = schema.parse(
  JSON.parse(await readFile("private/seed.json", "utf8"))
);
await writeFile(
  "private/seed.sealed",
  await sealSeed(login, JSON.stringify(seed)),
  { mode: 0o600 }
);
console.log("Prepared the encrypted starting data.");
