import { createHash } from "node:crypto";
if (process.stdin.isTTY) {
  console.error(
    "Pipe the passcode on stdin. See the hidden-input command in README."
  );
  process.exit(1);
}
let input = "";
process.stdin.setEncoding("utf8");
for await (const part of process.stdin) input += part;
input = input.replace(/\r?\n$/, "");
if (!input) throw new Error("Passcode cannot be empty");
console.log(createHash("sha256").update(input).digest("hex"));
