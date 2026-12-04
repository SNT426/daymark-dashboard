"use client";
import { useState } from "react";
import {
  complete,
  dateKey,
  habitCounts,
  previous,
  streak,
  type Data,
  type Update,
} from "../lib/model";
import { assetPath } from "../lib/auth";
import { Editor, Field, num, str } from "./Editor";
export function Routine({
  data,
  update,
  today,
  compact = false,
}: {
  data: Data;
  update: Update;
  today: string;
  compact?: boolean;
}) {
  const [edit, setEdit] = useState<string | null>(null);
  const [manage, setManage] = useState(false);
  const task = data.tasks.find((t) => t.id === edit);
  const checked = data.logs[today]?.checked || [];
  const counts = habitCounts(data.logs);
  const totalToday = data.logs[today]?.total ?? data.tasks.length;
  const pct = totalToday ? Math.round((100 * checked.length) / totalToday) : 0;
  const change: Update = (mutate) =>
    update((d) => {
      const date = dateKey();
      mutate(d);
      const log = (d.logs[date] ||= { total: 0, checked: [] });
      // Keep completed tasks in today’s history even if the task is deleted.
      const retired = log.checked.filter(
        (id) => !d.tasks.some((task) => task.id === id)
      );
      log.total = d.tasks.length + retired.length;
    });
  function move(id: string, offset: number) {
    return change((d) => {
      const i = d.tasks.findIndex((t) => t.id === id);
      [d.tasks[i], d.tasks[i + offset]] = [d.tasks[i + offset], d.tasks[i]];
    });
  }
  return (
    <section className="panel" id="routine">
      <div className="section-head">
        <h2>Habit tracker</h2>
        {compact ? (
          <a className="section-link" href={assetPath("/habits/")}>
            Manage habits
          </a>
        ) : (
          <button onClick={() => setManage(!manage)}>
            {manage ? "Done editing" : "Edit tasks"}
          </button>
        )}
      </div>
      <div className="routine-summary">
        <strong>{pct}%</strong>
        <span>
          {checked.length} of {totalToday} complete
        </span>
        <b>{streak(data, today)} day streak</b>
      </div>
      <p className="habit-count">
        {counts.total.toLocaleString("en-IN")}{" "}
        {counts.total === 1 ? "completion" : "completions"} across all days
      </p>
      <progress aria-label="Today's completion" max="100" value={pct} />
      {data.tasks.map((t, i) => (
        <div className="list-row" key={t.id}>
          <label className="check">
            <input
              type="checkbox"
              checked={checked.includes(t.id)}
              onChange={() =>
                change((d) => {
                  const log = (d.logs[dateKey()] ||= {
                    total: d.tasks.length,
                    checked: [],
                  });
                  log.checked = log.checked.includes(t.id)
                    ? log.checked.filter((id) => id !== t.id)
                    : [...log.checked, t.id];
                })
              }
            />
            <span>
              {t.name}
              <small>
                {counts.byTask.get(t.id) || 0}{" "}
                {counts.byTask.get(t.id) === 1 ? "day" : "days"} completed
              </small>
            </span>
          </label>
          {t.hours > 0 && <small>{t.hours}h</small>}
          {manage && (
            <div className="task-tools">
              <button
                disabled={!i}
                aria-label={"Move " + t.name + " up"}
                onClick={() => move(t.id, -1)}
              >
                Up
              </button>
              <button
                disabled={i === data.tasks.length - 1}
                aria-label={"Move " + t.name + " down"}
                onClick={() => move(t.id, 1)}
              >
                Down
              </button>
              <button onClick={() => setEdit(t.id)}>Edit</button>
            </div>
          )}
        </div>
      ))}
      {manage && (
        <button className="mt-3" onClick={() => setEdit("new")}>
          + Add task
        </button>
      )}
      <div className="heat-header">
        <small>Last 30 days</small>
        <small>Today</small>
      </div>
      <div className="heatmap">
        {Array.from({ length: 30 }, (_, i) => {
          const date = previous(today, 29 - i),
            percent = complete(data, date);
          return (
            <span
              key={date}
              title={date + " · " + Math.round(percent * 100) + "%"}
              aria-label={date + " · " + Math.round(percent * 100) + "%"}
              style={{
                background: `color-mix(in srgb, #bce1a4 ${
                  percent * 100
                }%, #2c342f)`,
              }}
            />
          );
        })}
      </div>
      {edit && (
        <Editor
          title={task ? "Edit task" : "Add task"}
          close={() => setEdit(null)}
          save={(f) =>
            change((d) => {
              const row = {
                id: task?.id || crypto.randomUUID(),
                name: str(f, "name"),
                hours: num(f, "hours"),
              };
              if (task)
                d.tasks[d.tasks.findIndex((t) => t.id === task.id)] = row;
              else d.tasks.push(row);
            })
          }
        >
          <Field name="name" label="Task name" value={task?.name} />
          <Field
            name="hours"
            type="number"
            label="Hours (optional)"
            max={24}
            optional
            value={task?.hours || ""}
          />
          {task && (
            <button
              className="danger"
              type="button"
              onClick={async () => {
                if (
                  confirm(
                    "Delete this task? Earlier dates keep their completion history."
                  ) &&
                  (await change((d) => {
                    d.tasks = d.tasks.filter((t) => t.id !== task.id);
                  }))
                )
                  setEdit(null);
              }}
            >
              Delete task
            </button>
          )}
        </Editor>
      )}
    </section>
  );
}
