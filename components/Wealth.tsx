"use client";
import { useState } from "react";
import {
  dateKey,
  money,
  snapshot,
  totals,
  type Data,
  type Update,
} from "../lib/model";
import { Editor, Field, num, str } from "./Editor";

function History({ snapshots }: Pick<Data, "snapshots">) {
  const points = Object.entries(snapshots).sort(([a], [b]) =>
    a.localeCompare(b)
  );
  if (!points.length) return null;
  const values = points.map((p) => p[1]);
  const low = Math.min(...values),
    high = Math.max(...values);
  const first = Date.parse(points[0][0]),
    last = Date.parse(points.at(-1)![0]);
  const coords = points.map(([date, value]) => [
    8 + (384 * (Date.parse(date) - first)) / (last - first || 1),
    58 - (50 * (value - low)) / (high - low || 1),
  ]);
  return (
    <div className="history">
      <small>Net worth history</small>
      <svg
        viewBox="0 0 400 68"
        role="img"
        aria-label="Daily net worth snapshots"
      >
        <path
          d="M0 58H400M0 33H400M0 8H400"
          stroke="#344038"
          strokeDasharray="3 6"
        />
        <polyline
          points={coords.map((p) => p.join(",")).join(" ")}
          fill="none"
          stroke="#b9dc9b"
          strokeWidth="2"
        />
        {coords.map(([x, y], i) => (
          <circle key={points[i][0]} cx={x} cy={y} r="3" fill="#c3dfaa">
            <title>
              {points[i][0]} · {money(values[i])}
            </title>
          </circle>
        ))}
      </svg>
      <details>
        <summary>
          {points.length} daily snapshot{points.length === 1 ? "" : "s"}
        </summary>
        {points
          .slice()
          .reverse()
          .map(([date, value]) => (
            <div className="list-row" key={date}>
              <span>{date}</span>
              {money(value)}
            </div>
          ))}
      </details>
    </div>
  );
}
const assets = {
  bracelet: "22K bracelet (grams)",
  chain: "22K chain (grams)",
  price: "22K gold price per gram (₹)",
  deposit: "Cash deposit (₹)",
  savings: "Cash savings before expense deductions (₹)",
} as const;
export function Wealth({ data, update }: { data: Data; update: Update }) {
  const [edit, setEdit] = useState<string | null>(null);
  const { net, gold, liquid } = totals(data);
  const entry = data.entries.find((e) => e.id === edit);
  const save: Update = (change) =>
    update((d) => {
      change(d);
      snapshot(d, dateKey());
    });
  return (
    <section id="wealth" className="panel">
      <div className="section-head">
        <h2>Net worth</h2>
        <button onClick={() => setEdit("assets")}>Edit assets</button>
      </div>
      <strong className="total">{money(net)}</strong>
      <div className="breakdown">
        <div>
          <small>Liquid cash</small>
          <b>{money(liquid)}</b>
        </div>
        <div>
          <small>22K gold · {data.assets.chain + data.assets.bracelet} g</small>
          <b>{data.assets.price ? money(gold) : "Awaiting rate"}</b>
        </div>
      </div>
      <p className="fine">
        {data.assets.price
          ? `22K rate ${money(data.assets.price)}/g`
          : "Waiting for a 22K gold rate"}
        {data.assets.updated && ` · As of ${data.assets.updated}`}
        {data.assets.priceSource === "ibja" && (
          <>
            {" "}
            · <a href="https://ibjarates.com/">IBJA benchmark</a>
          </>
        )}
        {data.assets.priceSource === "manual" && " · Your rate"}
        {!data.assets.price && " · Gold is excluded until a rate is available."}
      </p>
      <History snapshots={data.snapshots} />
      <div className="section-head">
        <h3>Entries</h3>
        <button onClick={() => setEdit("new")}>+ Add entry</button>
      </div>
      {!data.entries.length && (
        <p className="fine">Additional assets and liabilities appear here.</p>
      )}
      {data.entries.map((e) => (
        <div className="list-row" key={e.id}>
          <span>
            {e.name}
            <small>
              {e.date} · {e.type}
            </small>
          </span>
          <b>
            {e.type === "liability" ? "−" : ""}
            {money(e.amount)}
          </b>
          <button onClick={() => setEdit(e.id)}>Edit</button>
        </div>
      ))}
      {edit === "assets" && (
        <Editor
          title="Edit assets"
          close={() => setEdit(null)}
          save={(f) =>
            save((d) => {
              if (num(f, "price") !== d.assets.price) {
                d.assets.updated = num(f, "price") > 0 ? dateKey() : null;
                d.assets.priceSource = "manual";
              }
              for (const k of Object.keys(assets) as (keyof typeof assets)[])
                d.assets[k] = num(f, k);
            })
          }
        >
          {(Object.keys(assets) as (keyof typeof assets)[]).map((k) => (
            <Field
              key={k}
              label={assets[k]}
              name={k}
              type="number"
              value={data.assets[k]}
            />
          ))}
        </Editor>
      )}
      {edit && edit !== "assets" && (
        <Editor
          title={entry ? "Edit entry" : "Add to net worth"}
          close={() => setEdit(null)}
          save={(f) =>
            save((d) => {
              const row = {
                id: entry?.id || crypto.randomUUID(),
                name: str(f, "name"),
                amount: num(f, "amount"),
                type: str(f, "type") as Data["entries"][number]["type"],
                date: str(f, "date"),
              };
              if (entry)
                d.entries[d.entries.findIndex((e) => e.id === entry.id)] = row;
              else d.entries.push(row);
            })
          }
        >
          <Field label="Name" name="name" value={entry?.name} />
          <Field
            label="Amount (₹)"
            name="amount"
            type="number"
            value={entry?.amount}
          />
          <label>
            Type
            <select name="type" defaultValue={entry?.type}>
              {["liquid", "non-liquid", "liability"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <Field
            label="Date"
            name="date"
            type="date"
            value={entry?.date || dateKey()}
          />
          {entry && (
            <button
              className="danger"
              type="button"
              onClick={async () => {
                if (
                  confirm("Delete this entry?") &&
                  (await save((d) => {
                    d.entries = d.entries.filter((e) => e.id !== entry.id);
                  }))
                )
                  setEdit(null);
              }}
            >
              Delete entry
            </button>
          )}
        </Editor>
      )}
    </section>
  );
}
