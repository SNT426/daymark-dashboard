import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}
test("local login, throttling, backup validation and concurrent-write protection", async () => {
  // Only generated test credentials and synthetic records are used.
  const passcode = randomUUID();
  process.env.NEXT_PUBLIC_STORAGE_MODE = "local";
  delete process.env.NEXT_PUBLIC_LOGIN_HASH;
  process.env.NEXT_PUBLIC_PASSCODE_HASH = createHash("sha256")
    .update(passcode)
    .digest("hex");
  globalThis.localStorage = memoryStorage();
  globalThis.sessionStorage = memoryStorage();
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: { request: (_name, callback) => callback() },
  });
  const { signIn, signOut, session, key } = await import("../lib/auth.ts");
  const { getDashboard, saveDashboard, readFile } = await import(
    "../lib/storage.ts"
  );
  assert.equal(session(), null);
  await assert.rejects(getDashboard(), /Session expired/);
  await assert.rejects(signIn("", "wrong"), /Incorrect/);
  await assert.rejects(signIn("", passcode), /Try again/);
  localStorage.removeItem(key("retry"));
  await signIn("", passcode);
  assert.equal(await getDashboard(), null);
  const sample = {
    version: 4,
    settings: {
      birthday: "2035-01-01",
      age: 40,
      sleep: "21:00",
      wake: "04:00",
    },
    assets: {
      bracelet: 1,
      chain: 1,
      price: 5,
      updated: null,
      deposit: 2,
      savings: 4,
    },
    entries: [],
    expenses: [],
    goals: [],
    tasks: [],
    logs: {},
    snapshots: {},
  };
  await saveDashboard(sample, 0);
  await assert.rejects(saveDashboard(sample, 0), /Another tab/);
  const { data } = await getDashboard();
  assert.deepEqual(data, { ...sample, version: 6, journal: {} });
  data.journal["2031-02-01"] = {
    note: "Walked home.\nSaw a fox.",
    rating: 5,
    tasks: [{ id: "book", name: "Return book", done: true }],
  };
  const backup = new File([JSON.stringify(data)], "backup.json");
  const restored = await readFile(backup);
  await saveDashboard(restored, 1);
  await assert.rejects(readFile(new File(["{}"], "bad.json")), /not a valid/);
  assert.deepEqual(await getDashboard(), { data, revision: 2 });
  let redirect;
  globalThis.location = {
    replace: (path) => {
      redirect = path;
    },
  };
  await signOut();
  assert.equal(session(), null);
  assert.equal(redirect, "/login/");
});

test("ID login requires the matching ID and password", async () => {
  const id = randomUUID(),
    password = randomUUID();
  process.env.NEXT_PUBLIC_STORAGE_MODE = "local";
  process.env.NEXT_PUBLIC_LOGIN_HASH = createHash("sha256")
    .update(id + "\n" + password)
    .digest("hex");
  globalThis.localStorage = memoryStorage();
  globalThis.sessionStorage = memoryStorage();
  const { signIn, session, key } = await import("../lib/auth.ts?id-login");
  try {
    await assert.rejects(signIn("wrong", password), /Incorrect ID or password/);
    assert.equal(session(), null);
    localStorage.removeItem(key("retry"));
    await assert.rejects(signIn(id, "wrong"), /Incorrect ID or password/);
    localStorage.removeItem(key("retry"));
    await signIn(id, password);
    assert.ok(session());
  } finally {
    delete process.env.NEXT_PUBLIC_LOGIN_HASH;
  }
});

test("first login unlocks the sealed seed and repeat login preserves edits", async () => {
  const { sealSeed, openSeed } = await import("../lib/seed-crypto.ts");
  const passcode = randomUUID();
  process.env.NEXT_PUBLIC_STORAGE_MODE = "local";
  process.env.NEXT_PUBLIC_PASSCODE_HASH = createHash("sha256")
    .update(passcode)
    .digest("hex");
  const data = {
    version: 3,
    settings: {
      birthday: "2031-06-04",
      age: 32,
      sleep: "22:30",
      wake: "06:30",
    },
    assets: {
      bracelet: 1,
      chain: 2,
      price: 3,
      updated: null,
      deposit: 10,
      savings: 20,
    },
    entries: [],
    expenses: [],
    goals: [],
    tasks: [],
    snapshots: {},
    logs: {},
  };
  const sealed = await sealSeed(passcode, JSON.stringify(data));
  await assert.rejects(openSeed(process.env.NEXT_PUBLIC_PASSCODE_HASH, sealed));
  process.env.NEXT_PUBLIC_SEALED_SEED = sealed;
  globalThis.localStorage = memoryStorage();
  globalThis.sessionStorage = memoryStorage();
  try {
    const { signIn, key } = await import("../lib/auth.ts?sealed-test");
    await assert.rejects(signIn("", "incorrect"), /Incorrect/);
    assert.equal(localStorage.getItem(key("data")), null);
    localStorage.removeItem(key("retry"));
    await signIn("", passcode);
    const first = JSON.parse(localStorage.getItem(key("data")));
    assert.deepEqual(first.data.assets, data.assets);
    assert.equal(first.revision, 1);
    assert.deepEqual(Object.values(first.data.snapshots), [39]);
    first.data.assets.savings += 1;
    const edited = JSON.stringify({ ...first, revision: 2 });
    localStorage.setItem(key("data"), edited);
    await signIn("", passcode);
    assert.equal(localStorage.getItem(key("data")), edited);
  } finally {
    delete process.env.NEXT_PUBLIC_SEALED_SEED;
  }
});
