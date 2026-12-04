import { existsSync, readFileSync } from "node:fs";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
const seedPath = new URL("./private/seed.sealed", import.meta.url);
const sealedSeed =
  process.env.NEXT_PUBLIC_STORAGE_MODE === "local"
    ? process.env.DAYMARK_SEALED_SEED ||
      (existsSync(seedPath) ? readFileSync(seedPath, "utf8").trim() : "")
    : "";
if (sealedSeed && !/^[A-Za-z0-9+/]+={0,2}$/.test(sealedSeed)) {
  throw new Error(
    "DAYMARK_SEALED_SEED must contain the output of scripts/prepare-seed.mjs."
  );
}
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (publicKey && !publicKey.startsWith("sb_publishable_")) {
  const payload = publicKey.split(".")[1];
  const claims =
    payload && JSON.parse(Buffer.from(payload, "base64url").toString());
  if (claims?.role !== "anon") {
    throw new Error(
      "Use only a Supabase anon or publishable key in the public build."
    );
  }
}
export default {
  env: { NEXT_PUBLIC_SEALED_SEED: sealedSeed },
  output: "export",
  basePath,
  assetPrefix: basePath,
  images: { unoptimized: true },
  trailingSlash: true,
};
