import { z } from "zod";

const number = z.number().nonnegative().max(Number.MAX_SAFE_INTEGER);
const text = z.string().trim().min(1).max(160);
const day = z.iso.date();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const named = z.object({ id: text, name: text });
const entries = named.extend({
  type: z.enum(["liquid", "non-liquid", "liability"]),
  amount: number,
  date: day,
});
const goals = named.extend({
  type: z.enum(["net-worth", "cash", "purchase"]),
  target: number,
  done: z.boolean(),
  saved: number.default(0),
});
const tasks = named.extend({ hours: number.max(24) });
const unique = (rows: { id: string }[]) =>
  new Set(rows.map((row) => row.id)).size === rows.length;
export const schema = z
  .object({
    version: z.literal([1, 2, 3, 4, 5, 6]),
    settings: z
      .object({
        birthday: day,
        age: z.number().int().positive(),
        sleep: time,
        wake: time,
      })
      .refine(
        (s) => s.sleep !== s.wake && s.birthday < "2200",
        "Check birthday and sleep hours"
      ),
    assets: z.object({
      bracelet: number,
      chain: number,
      price: number,
      updated: day.nullable(),
      priceSource: z.enum(["ibja", "manual"]).optional(),
      deposit: number,
      savings: number,
    }),
    entries: z.array(entries).refine(unique),
    expenses: z
      .array(
        named.extend({
          amount: number.positive().multipleOf(0.01),
          date: day,
          // Older expenses may already have been reconciled manually.
          deduct: z.boolean().default(false),
        })
      )
      .refine(unique)
      .default([]),
    goals: z.array(goals).refine(unique),
    tasks: z.array(tasks).refine(unique),
    journal: z
      .record(
        day,
        z.object({
          rating: z.number().int().min(1).max(5).optional(),
          note: z.string().max(10000),
          tasks: z.array(named.extend({ done: z.boolean() })).refine(unique),
        })
      )
      .default({}),
    snapshots: z.record(day, z.number()),
    logs: z.record(
      day,
      z
        .object({
          total: z.number().int().nonnegative(),
          checked: z.array(text),
        })
        .refine(
          (log) =>
            new Set(log.checked).size === log.checked.length &&
            log.checked.length <= log.total
        )
    ),
  })
  .transform((data) => {
    if (data.version < 4) {
      for (const goal of data.goals) {
        if (
          goal.id === "cash" &&
          goal.type === "cash" &&
          ["Liquid savings", "40 lakh in liquid cash"].includes(goal.name)
        ) {
          goal.type = "net-worth";
          goal.name = "Net worth";
        }
        if (data.version === 1 && goal.type === "purchase" && !goal.target) {
          if (goal.id === "car") goal.target = 1000000;
          if (goal.id === "bike") goal.target = 300000;
        }
      }
    }
    return { ...data, version: 6 as const };
  });
export type Data = z.infer<typeof schema>;
export type Update = (edit: (data: Data) => void) => Promise<boolean>;
export const money = (value: number) =>
  value.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  });
export function dateKey(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export function totals(data: Data) {
  const a = data.assets;
  const gold = (a.bracelet + a.chain) * a.price;
  let liquid = a.deposit + a.savings;
  let other = 0;
  for (const e of data.entries) {
    if (e.type === "liquid") liquid += e.amount;
    else other += e.type === "liability" ? -e.amount : e.amount;
  }
  const spent = expensePaise(data.expenses.filter((row) => row.deduct));
  liquid = (Math.round(liquid * 100) - spent) / 100;
  return { gold, liquid, net: gold + liquid + other };
}
export function awakeSeconds(date: Date, settings: Data["settings"]) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  function at(time: string) {
    const instant = new Date(start);
    const [hour, minute] = time.split(":").map(Number);
    return instant.setHours(hour, minute, 0, 0);
  }
  const wake = at(settings.wake),
    sleep = at(settings.sleep);
  const seconds = (a: number, b: number) =>
    Math.max(0, b - Math.max(+date, a)) / 1000;
  return wake < sleep
    ? seconds(wake, sleep)
    : seconds(+start, sleep) + seconds(wake, +end);
}
export function futureAwake(today: string, settings: Data["settings"]) {
  const cursor = new Date(today + "T00:00:00"),
    target = new Date(settings.birthday + "T00:00:00");
  cursor.setDate(cursor.getDate() + 1);
  let seconds = 0;
  while (cursor < target) {
    seconds += awakeSeconds(cursor, settings);
    cursor.setDate(cursor.getDate() + 1);
  }
  return seconds;
}
export function complete(data: Data, date: string) {
  const log = data.logs[date];
  return log && log.total ? log.checked.length / log.total : 0;
}
export function previous(date: string, days = 1) {
  const d = new Date(date + "T12:00:00");
  d.setDate(d.getDate() - days);
  return dateKey(d);
}
export function journalWeek(journal: Data["journal"], end: string) {
  const days = Array.from({ length: 7 }, (_, i) => previous(end, 6 - i));
  let sum = 0,
    rated = 0,
    completed = 0;
  for (const day of days) {
    const entry = journal[day];
    if (!entry) continue;
    if (entry.rating) {
      sum += entry.rating;
      rated++;
    }
    completed += entry.tasks.filter((task) => task.done).length;
  }
  return { days, rated, average: rated ? sum / rated : null, completed };
}
export function streak(data: Data, today: string) {
  let date = complete(data, today) === 1 ? today : previous(today);
  let count = 0;
  while (complete(data, date) === 1) {
    count++;
    date = previous(date);
  }
  return count;
}
export function snapshot(data: Data, today: string) {
  data.snapshots[today] = totals(data).net;
}

export function monthlyExpenses(expenses: Data["expenses"], month: string) {
  const rows = expenses
    .filter((row) => row.date.slice(0, 7) === month)
    .sort((a, b) => b.date.localeCompare(a.date));
  return { rows, total: expensePaise(rows) / 100 };
}

function expensePaise(rows: Data["expenses"]) {
  return rows.reduce(
    (sum, row) => sum + Math.round(row.amount * 100),
    0
  );
}

export function goalProgress(
  goal: Data["goals"][number],
  balances: ReturnType<typeof totals>
) {
  const amount =
    goal.type === "net-worth"
      ? balances.net
      : goal.type === "cash"
      ? balances.liquid
      : goal.saved;
  const acquired = goal.type === "purchase" && goal.done;
  const remaining = Math.max(0, goal.target - amount);
  const percent = goal.target
    ? Math.max(
        0,
        Math.min(100, Math.round((10000 * amount) / goal.target) / 100)
      )
    : null;
  return { amount, remaining, percent, acquired };
}

export function habitCounts(logs: Data["logs"]) {
  const byTask = new Map<string, number>();
  let total = 0;
  for (const log of Object.values(logs)) {
    for (const id of log.checked) {
      byTask.set(id, (byTask.get(id) || 0) + 1);
      total++;
    }
  }
  return { total, byTask };
}
