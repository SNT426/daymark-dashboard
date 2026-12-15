"use client";
import { useState } from "react";
import { assetPath } from "../lib/auth";
import { journalWeek, previous, type Data, type Update } from "../lib/model";
import { Editor, Field, str } from "./Editor";

const ratings = ["Rough", "Low", "Okay", "Good", "Great"];
type Entry = Data["journal"][string];

function dayLabel(date: string) {
  return new Date(date + "T12:00:00").toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function Journal({
  data,
  today,
  update,
  compact,
}: {
  data: Data;
  today: string;
  update: Update;
  compact: boolean;
}) {
  const [selected, setSelected] = useState(today);
  const [end, setEnd] = useState(today);
  const [edit, setEdit] = useState<"note" | { id?: string } | null>(null);
  const date = compact ? today : selected;
  const entry = data.journal[date];
  const tasks = entry?.tasks ?? [];
  const done = tasks.filter((task) => task.done).length;
  const task = edit && edit !== "note" && tasks.find((t) => t.id === edit.id);
  const checked = data.logs[date]?.checked ?? [];

  function change(mutate: (entry: Entry) => void) {
    return update((d) => {
      const row = (d.journal[date] ??= { note: "", tasks: [] });
      mutate(row);
      if (!row.note && !row.rating && !row.tasks.length) delete d.journal[date];
    });
  }

  const rating = (
    <fieldset className="day-rating">
      <legend>How was your day?</legend>
      <div>
        {ratings.map((label, i) => {
          const score = i + 1;
          const active = entry?.rating === score;
          return (
            <button
              key={label}
              aria-label={`${label}, ${score} out of 5`}
              aria-pressed={active}
              title={active ? "Clear rating" : `${score} out of 5`}
              onClick={() =>
                change((row) => {
                  if (active) delete row.rating;
                  else row.rating = score;
                })
              }
            >
              <svg
                viewBox="0 0 24 24"
                width="26"
                height="26"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M8.5 9.5v1m7-1v1" />
                <path d={`M8 15 Q12 ${9 + 3 * i} 16 15`} />
              </svg>
              {label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );

  if (compact)
    return (
      <section className="panel journal-preview">
        <div>
          <div className="section-head">
            <h2>Daily journal</h2>
            <a className="section-link" href={assetPath("/journal/")}>
              Open journal
            </a>
          </div>
          <p className="fine">
            {dayLabel(today)} ·{" "}
            {tasks.length ? `${done} of ${tasks.length} tasks done` : "No tasks yet"}
            {entry?.note && " · Entry saved"}
          </p>
        </div>
        {rating}
      </section>
    );

  const { days, rated, average, completed } = journalWeek(data.journal, end);
  const nextWeek = previous(end, -7);
  function select(day: string) {
    setSelected(day);
    if (day < days[0] || day > end) setEnd(day);
  }
  return (
    <section className="journal">
      <div className="section-head">
        <h2>Daily journal</h2>
        <div className="task-tools">
          <input
            aria-label="Journal date"
            type="date"
            value={date}
            min="1000-01-01"
            max={today}
            onChange={({ target }) => {
              if (target.value && target.validity.valid) select(target.value);
            }}
          />
          <button onClick={() => select(today)}>Today</button>
        </div>
      </div>
      <div className="journal-columns">
        <section className="panel">
          <p className="eyebrow">
            <i /> {dayLabel(date)}
          </p>
          {rating}
          <div className="section-head">
            <h3>Reflection</h3>
            <button onClick={() => setEdit("note")}>
              {entry?.note ? "Edit entry" : "Write entry"}
            </button>
          </div>
          {entry?.note ? (
            <p className="journal-note">{entry.note}</p>
          ) : (
            <p className="fine">
              What stood out today? What would you do differently tomorrow?
            </p>
          )}
        </section>
        <section className="panel">
          <div className="section-head">
            <h3>
              Tasks · {done} of {tasks.length} done
            </h3>
            <button onClick={() => setEdit({})}>+ Add task</button>
          </div>
          {tasks.length ? (
            <progress aria-label="Tasks completed" value={done} max={tasks.length} />
          ) : (
            <p className="fine">Add a task for this day only.</p>
          )}
          {tasks.map((item, index) => (
            <div className="list-row" key={item.id}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() =>
                    change((row) => {
                      row.tasks[index].done = !item.done;
                    })
                  }
                />
                <span className={item.done ? "line-through" : ""}>{item.name}</span>
              </label>
              <button aria-label={"Edit task " + item.name} onClick={() => setEdit(item)}>
                Edit
              </button>
            </div>
          ))}
          <div className="section-head habit-review">
            <h3>Completed habits · {checked.length}</h3>
            {date === today && (
              <a className="section-link" href={assetPath("/habits/")}>
                Track habits
              </a>
            )}
          </div>
          {!checked.length && <p className="fine">No habits checked off.</p>}
          <ul>
            {checked.map((id) => (
              <li key={id}>
                ✓ {data.tasks.find((t) => t.id === id)?.name ?? "Retired habit"}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <section className="panel journal-history">
        <div className="section-head">
          <div>
            <h3>
              {dayLabel(days[0])} – {dayLabel(end)}
            </h3>
            <p className="fine">
              {average === null
                ? "No ratings yet"
                : `${average.toFixed(1)}/5 average · ${rated} of 7 days rated`}
              {" · "}
              {completed} {completed === 1 ? "task" : "tasks"} done
            </p>
          </div>
          <div className="task-tools">
            <button aria-label="Previous week" onClick={() => select(previous(end, 7))}>
              ←
            </button>
            <button
              aria-label="Next week"
              disabled={end === today}
              onClick={() => select(nextWeek > today ? today : nextWeek)}
            >
              →
            </button>
          </div>
        </div>
        <div className="journal-week">
          {days.map((day) => {
            const score = data.journal[day]?.rating;
            return (
              <button
                key={day}
                onClick={() => select(day)}
                aria-pressed={date === day}
                aria-label={`${dayLabel(day)}, ${
                  score ? score + " out of 5" : "unrated"
                }`}
              >
                <span>{score ?? "–"}</span>
                <i style={{ height: score ? score * 10 : 2 }} />
                <span>
                  {dayLabel(day).slice(0, 3)} <span>{Number(day.slice(-2))}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>
      {edit === "note" && (
        <Editor
          title={dayLabel(date)}
          close={() => setEdit(null)}
          save={async (form) => {
            const note = str(form, "note");
            if (entry?.note && !note && !confirm("Clear this reflection?")) return false;
            return change((row) => {
              row.note = note;
            });
          }}
        >
          <label>
            Reflection
            <textarea
              name="note"
              rows={12}
              maxLength={10000}
              defaultValue={entry?.note}
              placeholder="What do you want to remember about this day?"
            />
          </label>
        </Editor>
      )}
      {edit && edit !== "note" && (
        <Editor
          title={task ? "Edit task" : "Add task"}
          close={() => setEdit(null)}
          save={(form) =>
            change((row) => {
              const name = str(form, "name");
              if (!name) throw new Error("Enter a task name.");
              if (task) row.tasks.find((t) => t.id === task.id)!.name = name;
              else row.tasks.push({ id: crypto.randomUUID(), name, done: false });
            })
          }
        >
          <Field label="Task name" name="name" value={task ? task.name : ""} />
          {task && (
            <button
              type="button"
              className="danger"
              onClick={async () => {
                if (
                  confirm("Delete this task?") &&
                  (await change((row) => {
                    row.tasks = row.tasks.filter((t) => t.id !== task.id);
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
