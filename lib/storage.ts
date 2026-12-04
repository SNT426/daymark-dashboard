import { key, localMode, request, session } from "./auth.ts";
import { schema, type Data } from "./model.ts";

export type RecordState = { revision: number; data: Data };
const conflict =
  "Another tab or device saved first. Reload to get the latest data.";
function active() {
  const value = session();
  if (!value) throw new Error("Session expired. Sign in again.");
  return value;
}
function decode(value: RecordState): RecordState {
  return { revision: value.revision, data: schema.parse(value.data) };
}
export async function getDashboard(): Promise<RecordState | null> {
  const user = active();
  if (localMode) {
    const raw = localStorage.getItem(key("data"));
    return raw ? decode(JSON.parse(raw)) : null;
  }
  const response = await request(
    "/rest/v1/dashboard_state?select=revision,data&owner_id=eq." + user.id,
    {},
    user.token
  );
  const [record] = await response.json();
  return record ? decode(record) : null;
}
export async function saveDashboard(
  data: Data,
  revision: number
): Promise<RecordState> {
  const user = active();
  const next = { revision: revision + 1, data: schema.parse(data) };
  if (localMode) {
    return navigator.locks.request(key("write"), async () => {
      if (((await getDashboard())?.revision || 0) !== revision)
        throw new Error(conflict);
      localStorage.setItem(key("data"), JSON.stringify(next));
      return next;
    });
  }
  const path =
    "/rest/v1/dashboard_state" +
    (revision ? `?owner_id=eq.${user.id}&revision=eq.${revision}` : "");
  const response = await request(
    path,
    {
      method: revision ? "PATCH" : "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ ...next, owner_id: user.id }),
    },
    user.token
  );
  if (!(await response.json()).length) throw new Error(conflict);
  return next;
}
export async function readFile(file: File) {
  const parsed = schema.safeParse(JSON.parse(await file.text()));
  if (!parsed.success)
    throw new Error("This file is not a valid Daymark seed or backup.");
  return parsed.data;
}

export async function getPrivateSeed(): Promise<Data | null> {
  if (localMode) return null;
  const user = active();
  const response = await request(
    "/rest/v1/dashboard_owner?select=seed&user_id=eq." + user.id,
    {},
    user.token
  );
  const [owner] = await response.json();
  if (!owner)
    throw new Error("This account is not the configured dashboard owner.");
  return owner.seed ? schema.parse(owner.seed) : null;
}
