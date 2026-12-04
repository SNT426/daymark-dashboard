"use client";
import { useState } from "react";
import {
  goalProgress,
  money,
  totals,
  type Data,
  type Update,
} from "../lib/model";
import { assetPath } from "../lib/auth";
import { Editor, Field, str, num } from "./Editor";
export function Goals({ data, update }: { data: Data; update?: Update }) {
  const [edit, setEdit] = useState<string | null>(null);
  const item = data.goals.find((g) => g.id === edit);
  const [kind, setKind] = useState<Data["goals"][number]["type"]>("purchase");
  const balances = totals(data);
  return (
    <section className="goal-section" id="goals">
      <div className="section-head">
        <h2>Goal progress</h2>
        {!update && (
          <a className="section-link" href={assetPath("/goals/")}>
            Edit goals
          </a>
        )}
        {update && (
          <button
            onClick={() => {
              setEdit("new");
              setKind("purchase");
            }}
          >
            + Add goal
          </button>
        )}
      </div>
      <div className="goal-grid">
        {data.goals.map((goal) => {
          const { amount, remaining, percent, acquired } = goalProgress(
            goal,
            balances
          );
          return (
            <article
              key={goal.id}
              className={
                "goal-card " + (goal.id === "cash" ? "cash-goal" : "")
              }
            >
              <div className="goal-title">
                <h3>{goal.name}</h3>
                {update && (
                  <button
                    aria-label={"Edit goal " + goal.name}
                    onClick={() => {
                      setEdit(goal.id);
                      setKind(goal.type);
                    }}
                  >
                    Edit
                  </button>
                )}
              </div>
              <p className="goal-value">
                {money(amount)}{" "}
                <small>
                  {goal.type === "net-worth"
                    ? "current net worth"
                    : goal.type === "cash"
                    ? "liquid cash"
                    : "set aside"}
                </small>
              </p>
              {percent !== null ? (
                <>
                  <div className="goal-detail">
                    <span>Target {money(goal.target)}</span>
                    <b>{percent}%</b>
                  </div>
                  <progress
                    aria-label={goal.name + " funding"}
                    value={percent}
                    max={100}
                  />
                  <small>
                    {remaining > 0
                      ? money(remaining) + " to go"
                      : "Funding target reached"}
                  </small>
                </>
              ) : (
                <small>Target price to be set</small>
              )}
              {goal.id === "cash" && goal.type === "net-worth" && (
                <div className="goal-net-worth">
                  <div>Liquid savings <b>{money(balances.liquid)}</b></div>
                  <small>
                    {money(Math.max(0, goal.target - balances.liquid))} to go in liquid savings
                  </small>
                  <div className="goal-gold">
                    22K gold · {data.assets.chain + data.assets.bracelet} g
                    <b>{data.assets.price ? money(balances.gold) : "Awaiting rate"}</b>
                  </div>
                  <small>{data.assets.chain} g chain + {data.assets.bracelet} g bracelet</small>
                  {data.assets.price > 0 && (
                    <small>
                      {money(data.assets.price)}/g
                      {data.assets.updated && <> · <time dateTime={data.assets.updated}>{data.assets.updated}</time></>}
                    </small>
                  )}
                </div>
              )}
              {goal.type !== "purchase" && (
                <a className="section-link" href={assetPath("/net-worth/")}>
                  Update balances
                </a>
              )}
              {goal.type === "purchase" &&
                (update ? (
                  <label className="check goal-status">
                    <input
                      type="checkbox"
                      checked={acquired}
                      aria-label={"Mark " + goal.name + " as acquired"}
                      onChange={() =>
                        update((data) => {
                          data.goals.find((row) => row.id === goal.id)!.done =
                            !acquired;
                        })
                      }
                    />
                    {acquired ? "Acquired" : "Not acquired yet"}
                  </label>
                ) : (
                  <small className="goal-status">
                    {acquired ? "Acquired" : "Not acquired yet"}
                  </small>
                ))}
            </article>
          );
        })}
      </div>
      {data.goals.length === 0 && (
        <p className="fine">Add a goal to start tracking it.</p>
      )}
      {edit && update && (
        <Editor
          title={item ? "Edit goal" : "Add goal"}
          close={() => setEdit(null)}
          save={(f) =>
            update((d) => {
              const row = {
                id: item?.id || crypto.randomUUID(),
                name: str(f, "name"),
                type: kind,
                target: num(f, "target"),
                done: kind === "purchase" && (item?.done || false),
                saved: kind === "purchase" ? num(f, "saved") : 0,
              };
              if (item)
                d.goals[d.goals.findIndex((g) => g.id === item.id)] = row;
              else d.goals.push(row);
            })
          }
        >
          <Field name="name" label="Goal name" value={item?.name} />
          <label>
            Track by
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as typeof kind)}
            >
              <option value="purchase">Purchase savings</option>
              <option value="net-worth">Net worth</option>
              <option value="cash">Liquid cash</option>
            </select>
          </label>
          <Field
            name="target"
            label={
              kind === "net-worth"
                ? "Net worth target (₹)"
                : kind === "cash"
                ? "Liquid cash target (₹)"
                : "Target price (₹, optional)"
            }
            type="number"
            optional={kind === "purchase"}
            value={item?.target || ""}
            min={kind === "purchase" ? 0 : 0.01}
          />
          {kind === "purchase" && (
            <Field
              type="number"
              name="saved"
              label="Amount set aside (₹)"
              value={item?.saved || 0}
            />
          )}
          {item && (
            <button
              type="button"
              className="danger"
              onClick={async () => {
                if (
                  confirm("Delete this goal?") &&
                  (await update((d) => {
                    d.goals = d.goals.filter((g) => g.id !== item.id);
                  }))
                )
                  setEdit(null);
              }}
            >
              Delete goal
            </button>
          )}
        </Editor>
      )}
    </section>
  );
}
