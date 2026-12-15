"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Brand } from "./Brand";
import { Overview } from "./Overview";
import { Expenses } from "./Expenses";
import { Field, str, num } from "./Editor";
import { Goals } from "./Goals";
import { Journal } from "./Journal";
import { Routine } from "./Routine";
import { Wealth } from "./Wealth";
import { latestGoldQuote } from "../lib/gold";
import {
  assetPath,
  localMode,
  sealedSeed,
  session,
  signOut,
} from "../lib/auth";
import {
  dateKey,
  snapshot,
  money,
  monthlyExpenses,
  type Data,
  type Update,
} from "../lib/model";
import {
  getDashboard,
  getPrivateSeed,
  readFile,
  saveDashboard,
  type RecordState,
} from "../lib/storage";

export type Section =
  | "home"
  | "countdown"
  | "net-worth"
  | "goals"
  | "journal"
  | "habits"
  | "expenses";
export default function Dashboard({ section = "home" }: { section?: Section }) {
  const [record, setRecord] = useState<RecordState | null>(null);
  const [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [savedTime, setSavedTime] = useState(false);
  const [today, setToday] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const locked = useRef(false);
  const load = useCallback(async () => {
    if (
      locked.current ||
      document.activeElement?.matches('input[type="file"]') ||
      document.querySelector("dialog[open]")
    )
      return;
    if (!session()) {
      location.replace(assetPath("/login/"));
      return;
    }
    locked.current = true;
    setBusy(true);
    try {
      let stored = await getDashboard();
      if (!stored && localMode && sealedSeed) {
        // A tab opened before automatic setup needs one fresh login to decrypt the seed.
        await signOut();
        return;
      }
      if (!stored) {
        const seed = await getPrivateSeed();
        if (seed) {
          snapshot(seed, dateKey());
          stored = await saveDashboard(seed, 0);
        }
      }
      if (stored) {
        const day = dateKey();
        const { assets } = stored.data;
        let needsSnapshot = !(day in stored.data.snapshots);
        if ((assets.bracelet || assets.chain) && assets.updated !== day) {
          const quote = await latestGoldQuote(day);
          if (quote && (!assets.updated || quote.date > assets.updated)) {
            assets.price = quote.price;
            assets.updated = quote.date;
            assets.priceSource = "ibja";
            needsSnapshot = true;
          }
        }
        if (needsSnapshot) {
          snapshot(stored.data, day);
          stored = await saveDashboard(stored.data, stored.revision);
        }
      }
      setRecord(stored);
      setReady(true);
      setError("");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not load the dashboard."
      );
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    if (!session()) {
      location.replace(assetPath("/login/"));
      return;
    }
    setSignedIn(true);
    setToday(dateKey());
    void load();
    const timer = setInterval(() => {
      if (!session()) {
        setSignedIn(false);
        location.replace(assetPath("/login/"));
        return;
      }
      setToday(dateKey());
    }, 1000);
    const hide = () => {
      document.body.style.visibility = "hidden";
    };
    const resume = () => {
      if (!session()) {
        hide();
        location.replace(assetPath("/login/"));
        return;
      }
      document.body.style.visibility = "";
      void load();
    };
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", resume);
    window.addEventListener("focus", resume);
    window.addEventListener("storage", load);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", resume);
      window.removeEventListener("focus", resume);
      window.removeEventListener("storage", load);
    };
  }, [load]);
  const update: Update = async (change) => {
    if (!record || locked.current) return false;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      const data = structuredClone(record.data);
      change(data);
      setRecord(await saveDashboard(data, record.revision));
      return true;
    } catch (e) {
      const message = e instanceof Error ? e.message : "Save failed.";
      setError(message);
      if (document.querySelector("dialog[open]")) window.alert(message);
      return false;
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  useEffect(() => {
    if (today && record && !busy && !error && !(today in record.data.snapshots))
      void load();
  }, [today, record, busy, error, load]);
  async function importData(file?: File) {
    if (!file || locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      const data = await readFile(file);
      if (record && !confirm("Replace all dashboard records with this backup?"))
        return;
      snapshot(data, dateKey());
      setRecord(await saveDashboard(data, record?.revision || 0));
      setSavedTime(false);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Import failed.";
      setError(message);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  function exportData() {
    const a = document.createElement("a");
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(record!.data, null, 2)], {
        type: "application/json",
      })
    );
    a.href = url;
    a.download = "daymark-backup-" + today + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  if (!signedIn) return null;
  const data = record?.data;
  const home = section === "home";
  const month = today.slice(0, 7);
  return (
    <>
      <header className="topbar">
        <a href={assetPath("/")} aria-label="Dashboard home">
          <Brand />
        </a>
        <nav aria-label="Dashboard navigation">
          {!home && (
            <a className="section-link" href={assetPath("/")}>
              Home
            </a>
          )}
          <button
            disabled={busy}
            onClick={() => void signOut().catch(() => {})}
          >
            Log out
          </button>
        </nav>
      </header>
      <main className="dashboard">
        <h1 className="sr-only">
          {home ? "Personal dashboard" : section + " updates"}
        </h1>
        {error && (
          <div role="alert" className="error">
            {error} <button onClick={load}>Reload</button>
          </div>
        )}
        {signedIn && !ready && !error && (
          <p aria-live="polite">Opening workspace…</p>
        )}
        {ready && !record && (
          <section className="panel setup">
            <p className="eyebrow">First sign-in</p>
            <h2>Initialize your dashboard</h2>
            <p>
              Choose your private seed file to load your starting balances,
              birthday, goals, and tasks.
            </p>
            <label>
              Private seed JSON
              <input
                type="file"
                accept=".json"
                disabled={busy}
                onChange={(e) => {
                  void importData(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </section>
        )}
        {data && (
          <fieldset disabled={busy} className="dashboard-content">
            {(home || section === "countdown") && (
              <Overview settings={data.settings} editLink={home} />
            )}
            {(home || section === "goals") && (
              <Goals data={data} update={home ? undefined : update} />
            )}
            {section === "net-worth" && <Wealth data={data} update={update} />}
            {section === "goals" && (
              <a className="section-link" href={assetPath("/net-worth/")}>
                Manage assets and liabilities
              </a>
            )}
            {(home || section === "journal") && (
              <Journal
                data={data}
                today={today}
                update={update}
                compact={home}
              />
            )}
            {(home || section === "habits") && (
              <Routine
                data={data}
                today={today}
                update={update}
                compact={home}
              />
            )}
            {section === "expenses" && (
              <Expenses
                expenses={data.expenses}
                today={today}
                update={update}
              />
            )}
            {home && (
              <section className="panel expense-overview">
                <div className="section-head">
                  <h2>Monthly expenses</h2>
                  <a className="section-link" href={assetPath("/expenses/")}>
                    Manage expenses
                  </a>
                </div>
                <small>
                  Spent in{" "}
                  {new Date(today + "T12:00:00").toLocaleDateString("en-GB", {
                    month: "long",
                    year: "numeric",
                  })}
                </small>
                <strong className="total">
                  {money(monthlyExpenses(data.expenses, month).total)}
                </strong>
              </section>
            )}
            {section === "countdown" && (
              <>
                <form
                  className="panel countdown-form"
                  key={JSON.stringify(data.settings)}
                  onChange={() => setSavedTime(false)}
                  onSubmit={async (event) => {
                    event.preventDefault();
                    const fields = new FormData(event.currentTarget);
                    setSavedTime(
                      await update((d) => {
                        const sleep = str(fields, "sleep"),
                          wake = str(fields, "wake");
                        if (sleep === wake)
                          throw new Error(
                            "Choose different sleep and wake times."
                          );
                        d.settings = {
                          birthday: str(fields, "birthday"),
                          age: num(fields, "age"),
                          sleep,
                          wake,
                        };
                      })
                    );
                  }}
                >
                  <h2>Countdown settings</h2>
                  <Field
                    label="Target birthday"
                    name="birthday"
                    type="date"
                    value={data.settings.birthday}
                  />
                  <label>
                    Age on that birthday
                    <input
                      type="number"
                      name="age"
                      required
                      min={1}
                      step={1}
                      defaultValue={data.settings.age}
                    />
                  </label>
                  <Field
                    label="Sleep begins"
                    name="sleep"
                    type="time"
                    value={data.settings.sleep}
                  />
                  <Field
                    label="Wake up"
                    name="wake"
                    type="time"
                    value={data.settings.wake}
                  />
                  <button className="primary">Save countdown</button>
                  {savedTime && <p role="status">Countdown saved.</p>}
                </form>
                {localMode && (
                  <section className="panel local-backup">
                    <h2>Local backup</h2>
                    <button onClick={exportData}>Export JSON</button>
                    <label>
                      Import JSON
                      <input
                        type="file"
                        accept=".json"
                        onChange={(e) => {
                          void importData(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </section>
                )}
              </>
            )}
          </fieldset>
        )}
      </main>
    </>
  );
}
