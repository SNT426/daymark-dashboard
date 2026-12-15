import assert from "node:assert/strict";
import { test } from "node:test";
import {
  awakeSeconds,
  monthlyExpenses,
  goalProgress,
  habitCounts,
  journalWeek,
  complete,
  futureAwake,
  previous,
  schema,
  snapshot,
  streak,
  totals,
} from "../lib/model.ts";

const settings = {
  birthday: "2031-02-03",
  age: 35,
  sleep: "23:00",
  wake: "05:00",
};
const sample = {
  version: 1,
  settings,
  assets: {
    bracelet: 1,
    chain: 2,
    price: 25,
    deposit: 100,
    savings: 50,
    updated: null,
  },
  entries: [],
  expenses: [],
  goals: [],
  tasks: [],
  logs: {},
  snapshots: {},
};
test("awake time clips today at the sleep boundaries and excludes the birthday", () => {
  const seconds = (t) => awakeSeconds(new Date("2031-02-01T" + t), settings);
  assert.equal(seconds("03:00:00"), 18 * 3600);
  assert.equal(seconds("22:59:59"), 1);
  assert.equal(seconds("23:00:00"), 0);
  assert.equal(futureAwake("2031-02-01", settings), 18 * 3600);
  assert.equal(futureAwake(settings.birthday, settings), 0);
  assert.equal(
    awakeSeconds(new Date("2031-02-01T03:30:00"), {
      ...settings,
      sleep: "09:00",
      wake: "17:00",
    }),
    12.5 * 3600
  );
});
test("liabilities affect net worth and gold stays out of liquid cash", () => {
  const data = structuredClone(sample);
  data.entries = ["liquid", "non-liquid", "liability"].map((type, i) => ({
    id: String(i),
    name: type,
    date: "2031-02-01",
    type,
    amount: (i + 1) * 10,
  }));
  assert.deepEqual(totals(data), { liquid: 160, gold: 75, net: 225 });
  snapshot(data, "2031-02-01");
  data.assets.price = 30;
  snapshot(data, "2031-02-01");
  assert.deepEqual(data.snapshots, { "2031-02-01": 240 });
});
test("streak uses each day's recorded denominator, allowing an unfinished today", () => {
  const data = structuredClone(sample);
  data.logs = {
    "2031-01-31": { checked: ["a", "b"], total: 2 },
    "2031-02-01": { checked: ["b"], total: 1 },
  };
  assert.equal(streak(data, "2031-02-02"), 2);
  assert.equal(complete(data, "2031-02-02"), 0);
  assert.equal(streak(data, "2031-02-03"), 0);
  assert.equal(previous("2032-03-01"), "2032-02-29");
});
test("invalid backups fail before replacing any records", () => {
  assert.equal(schema.safeParse(sample).success, true);
  assert.equal(schema.safeParse({ ...sample, version: 7 }).success, false);
  assert.equal(
    schema.safeParse({
      ...sample,
      assets: { ...sample.assets, deposit: "wrong" },
    }).success,
    false
  );
  assert.equal(
    schema.safeParse({
      ...sample,
      logs: { "2031-02-01": { total: 1, checked: ["duplicate", "duplicate"] } },
    }).success,
    false
  );
});

test("old records acquire an empty journal, expenses and purchase savings on read", () => {
  const legacyGoal = {
    id: "ride",
    name: "Transport",
    type: "purchase",
    target: 400,
    done: false,
  };
  const data = schema.parse({ ...sample, goals: [legacyGoal] });
  assert.deepEqual(data.journal, {});
  assert.deepEqual(data.expenses, []);
  assert.equal(data.goals[0].saved, 0);
});
test("weekly ratings skip missing days and count only completed one-off tasks", () => {
  const task = { id: "a", name: "Post letter", done: true };
  const entry = { note: "A quiet day.", tasks: [task] };
  const { journal } = schema.parse({
    ...sample,
    journal: {
      "2032-02-23": { ...entry, rating: 5 },
      "2032-02-24": { ...entry, rating: 1 },
      "2032-02-29": entry,
      "2032-03-01": { ...entry, rating: 4, tasks: [{ ...task, done: false }] },
      "2032-03-02": { ...entry, rating: 5 },
    },
  });
  const week = journalWeek(journal, "2032-03-01");
  assert.equal(week.days.length, 7);
  assert.equal(week.days[0], "2032-02-24");
  assert.equal(week.days[6], "2032-03-01");
  assert.equal(week.rated, 2);
  assert.equal(week.average, 2.5);
  assert.equal(week.completed, 2);
  assert.equal(journalWeek({}, "2032-03-01").average, null);
});
test("journal backups validate dates, ratings, notes and daily tasks", () => {
  const task = { id: "a", name: "Post letter", done: true };
  const valid = (fields, date = "2031-02-01") =>
    schema.safeParse({
      ...sample,
      journal: { [date]: { note: "", tasks: [], ...fields } },
    }).success;
  assert.equal(valid({}, "2031-02-30"), false);
  for (const rating of [0, 1.5, 6]) assert.equal(valid({ rating }), false);
  assert.equal(valid({ note: "x".repeat(10001) }), false);
  assert.equal(valid({ tasks: [task, task] }), false);
  assert.equal(valid({ tasks: [{ ...task, name: "  " }] }), false);
});
test("monthly expenses group by local date and keep paise precision", () => {
  const expenses = [
    { id: "1", name: "First", date: "2031-12-01", amount: 0.1 },
    { id: "2", name: "Last", date: "2031-12-31", amount: 0.2 },
    { id: "3", name: "Next year", date: "2032-01-01", amount: 1 },
  ];
  const december = monthlyExpenses(expenses, "2031-12");
  assert.equal(december.total, 0.3);
  assert.deepEqual(
    december.rows.map((row) => row.id),
    ["2", "1"]
  );
  assert.equal(monthlyExpenses(expenses, "2031-01").total, 0);
  assert.equal(
    schema.safeParse({ ...sample, expenses: [{ ...expenses[0], amount: 0 }] })
      .success,
    false
  );
});
test("cash and purchase goals calculate progress from their respective balances", () => {
  const goal = { target: 100, type: "purchase", saved: 25, done: false };
  assert.deepEqual(goalProgress(goal, { net: 70, liquid: 60 }), {
    amount: 25,
    remaining: 75,
    percent: 25,
    acquired: false,
  });
  assert.equal(
    goalProgress({ ...goal, type: "cash" }, { net: 70, liquid: 60 }).percent,
    60
  );
  assert.equal(
    goalProgress({ ...goal, target: 0 }, { net: 70, liquid: 60 }).percent,
    null
  );
  assert.equal(
    goalProgress({ ...goal, saved: 110 }, { net: 70, liquid: 60 }).percent,
    100
  );
  assert.equal(
    goalProgress({ ...goal, done: true }, { net: 70, liquid: 60 }).acquired,
    true
  );
});

test("legacy cash goals track liquid funds and use default vehicle targets once", () => {
  const goal = (id, type, target) => ({
    id,
    name: id,
    type,
    target,
    saved: 10,
    done: false,
  });
  const data = schema.parse({
    ...sample,
    goals: [
      goal("cash", "cash", 4000000),
      goal("car", "purchase", 0),
      goal("bike", "purchase", 0),
      goal("custom", "cash", 500),
    ],
  });
  assert.deepEqual(
    data.goals.map((g) => [g.type, g.target]),
    [
      ["cash", 4000000],
      ["purchase", 1000000],
      ["purchase", 300000],
      ["cash", 500],
    ]
  );
  assert.equal(
    goalProgress(data.goals[0], { net: 350000, liquid: 200000 }).remaining,
    3800000
  );
  assert.equal(
    goalProgress(data.goals[0], { net: -100, liquid: 200000 }).percent,
    5
  );
  data.goals[1].target = 0;
  assert.deepEqual(schema.parse(data), data);
  const oldNetGoal = { ...data.goals[0], name: "Net worth", type: "net-worth" };
  const migrated = schema.parse({ ...data, version: 2, goals: [oldNetGoal] });
  assert.deepEqual(migrated.goals[0], oldNetGoal);
  const oldLiquidGoal = { ...data.goals[0], name: "Liquid savings" };
  const upgraded = schema.parse({ ...data, version: 3, goals: [oldLiquidGoal] });
  assert.deepEqual(upgraded.goals[0], oldNetGoal);
  assert.equal(goalProgress(upgraded.goals[0], totals(upgraded)).amount, 225);
  assert.deepEqual(schema.parse({ ...upgraded, goals: [oldLiquidGoal] }).goals[0], oldLiquidGoal);
  const custom = { ...oldNetGoal, id: "custom" };
  assert.deepEqual(
    schema.parse({ ...data, version: 2, goals: [custom] }).goals[0],
    custom
  );
});
test("habit completions accumulate per task and date, including retired tasks", () => {
  const logs = {
    "2031-02-01": { total: 2, checked: ["a", "retired"] },
    "2031-02-02": { total: 1, checked: ["a"] },
  };
  assert.equal(habitCounts(logs).total, 3);
  assert.equal(habitCounts(logs).byTask.get("a"), 2);
  logs["2031-02-02"].checked = [];
  assert.equal(habitCounts(logs).total, 2);
});

test("expenses adjust savings and net worth once across months, edits and deletion", () => {
  const old = { id: "old", date: "2030-12-01", amount: 40, name: "Taxi" };
  const data = schema.parse({ ...sample, version: 5, expenses: [old] });
  assert.equal(totals(data).liquid, 150);
  data.expenses.push({ ...old, id: "new", date: "2031-01-01", amount: 10.15, deduct: true });
  assert.deepEqual(totals(schema.parse(data)), { liquid: 139.85, gold: 75, net: 214.85 });
  data.expenses[1].amount = 12.25;
  snapshot(data, "2031-02-01");
  assert.equal(data.snapshots["2031-02-01"], 212.75);
  data.expenses[0].deduct = true;
  assert.equal(totals(data).liquid, 97.75);
  data.expenses.pop();
  assert.equal(totals(data).liquid, 110);
});
