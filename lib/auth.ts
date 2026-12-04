export const localMode = process.env.NEXT_PUBLIC_STORAGE_MODE === "local";
export const sealedSeed = process.env.NEXT_PUBLIC_SEALED_SEED;
export const idLogin = localMode && Boolean(process.env.NEXT_PUBLIC_LOGIN_HASH);
export const assetPath = (path: string) =>
  (process.env.NEXT_PUBLIC_BASE_PATH || "") + path;
export const key = (name: string) =>
  `daymark:${assetPath("/")}:${localMode ? "local" : "cloud"}:${name}`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export function session(): {
  token: string;
  id: string;
  expires: number;
} | null {
  const value = JSON.parse(sessionStorage.getItem(key("session")) || "null");
  return value && value.expires > Date.now() ? value : null;
}

export async function request(path: string, init: RequestInit, token?: string) {
  if (!url || !anon)
    throw new Error(
      "Set the Supabase URL and anon key, then rebuild the site."
    );
  const response = await fetch(url.replace(/\/$/, "") + path, {
    ...init,
    cache: "no-store",
    headers: {
      apikey: anon,
      ...(token && { Authorization: "Bearer " + token }),
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error(
      detail.msg ||
        detail.message ||
        "Supabase request failed. Please try again."
    );
  }
  return response;
}

export async function signIn(email: string, password: string) {
  const retry = JSON.parse(
    localStorage.getItem(key("retry")) || '{"count":0,"until":0}'
  );
  if (retry.until > Date.now())
    throw new Error(
      `Try again in ${Math.ceil((retry.until - Date.now()) / 1000)} seconds.`
    );
  let verifiedLocalLogin = false;
  try {
    let value;
    if (localMode) {
      const hash = idLogin
        ? process.env.NEXT_PUBLIC_LOGIN_HASH
        : process.env.NEXT_PUBLIC_PASSCODE_HASH;
      if (!hash?.match(/^[a-f0-9]{64}$/))
        throw new Error("Configure the public passcode hash and rebuild.");
      const login = idLogin ? email.trim() + "\n" + password : password;
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(login)
      );
      const hex = Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, "0")
      ).join("");
      if (hex !== hash)
        throw new Error(
          idLogin ? "Incorrect ID or password." : "Incorrect passcode."
        );
      verifiedLocalLogin = true;
      if (sealedSeed && localStorage.getItem(key("data")) === null) {
        const { openSeed } = await import("./seed-crypto.ts");
        const { schema, snapshot, dateKey } = await import("./model.ts");
        const data = schema.parse(await openSeed(login, sealedSeed));
        await navigator.locks.request(key("write"), () => {
          if (localStorage.getItem(key("data")) !== null) return;
          snapshot(data, dateKey());
          localStorage.setItem(
            key("data"),
            JSON.stringify({ revision: 1, data })
          );
        });
      }
      value = { id: "local", token: "", expires: Number.MAX_SAFE_INTEGER };
    } else {
      const result = await request("/auth/v1/token?grant_type=password", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      const auth = await result.json();
      value = {
        id: auth.user.id,
        token: auth.access_token,
        expires: Date.now() + auth.expires_in * 1000,
      };
    }
    sessionStorage.setItem(key("session"), JSON.stringify(value));
    localStorage.removeItem(key("retry"));
  } catch (error) {
    if (verifiedLocalLogin) {
      throw new Error(
        "Your login was accepted, but the starting data could not be opened. Check browser storage and the sealed seed for this login.",
        { cause: error }
      );
    }
    const count = Math.min(7, retry.count + 1);
    localStorage.setItem(
      key("retry"),
      JSON.stringify({ count, until: Date.now() + 1000 * 2 ** (count - 1) })
    );
    throw error;
  }
}
export async function signOut() {
  const active = session();
  try {
    if (!localMode && active)
      await request(
        "/auth/v1/logout?scope=local",
        { method: "POST" },
        active.token
      );
  } finally {
    sessionStorage.removeItem(key("session"));
    location.replace(assetPath("/login/"));
  }
}
