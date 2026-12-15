"use client";
import { useState } from "react";
import { dateKey, money, monthlyExpenses, snapshot, totals, type Data, type Update } from "../lib/model";
import { Editor, Field, num, str } from "./Editor";

export function Expenses({
  data,
  today,
  update,
}: {
  data: Data;
  today: string;
  update?: Update;
}) {
  const [selectedMonth, setMonth] = useState("");
  const [edit, setEdit] = useState<string | null>(null);
  const { expenses } = data;
  const month = selectedMonth || today.slice(0, 7);
  const { rows, total } = monthlyExpenses(expenses, month);
  const item = expenses.find((row) => row.id === edit);
  return (
    <section className="panel" id="expenses">
      <div className="section-head">
        <h2>Monthly expenses</h2>
        {update && (
          <button onClick={() => setEdit("new")}>+ Add expense</button>
        )}
      </div>
      <div className="expense-summary">
        <div>
          <small>Total spent</small>
          <strong className="total">{money(total)}</strong>
        </div>
        <div>
          <small>Liquid savings remaining</small>
          <strong className="total">{money(totals(data).liquid)}</strong>
        </div>
        <label>
          Month
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        </label>
      </div>
      {rows.length === 0 && (
        <p className="fine">No expenses recorded for this month.</p>
      )}
      {rows.map((row) => (
        <div className="list-row" key={row.id}>
          <span>
            {row.name}
            <small>{row.date} · {row.deduct ? "Deducted from savings" : "No deduction"}</small>
          </span>
          <b>{money(row.amount)}</b>
          {update && (
            <button
              onClick={() => setEdit(row.id)}
              aria-label={"Edit expense " + row.name}
            >
              Edit
            </button>
          )}
        </div>
      ))}
      {edit && update && (
        <Editor
          title={item ? "Edit expense" : "Add expense"}
          close={() => setEdit(null)}
          save={async (form) => {
            const expense = {
              id: item?.id || crypto.randomUUID(),
              name: str(form, "name"),
              date: str(form, "date"),
              amount: num(form, "amount"),
              deduct: form.has("deduct"),
            };
            const saved = await update((data) => {
              if (item)
                data.expenses[
                  data.expenses.findIndex((row) => row.id === item.id)
                ] = expense;
              else data.expenses.push(expense);
              snapshot(data, dateKey());
            });
            if (saved) setMonth(expense.date.slice(0, 7));
            return saved;
          }}
        >
          <Field
            name="name"
            label="What did you spend on?"
            value={item?.name}
          />
          <Field
            name="amount"
            type="number"
            label="Amount (₹)"
            min={0.01}
            value={item?.amount}
          />
          <Field
            name="date"
            type="date"
            label="Expense date"
            value={
              item?.date || (today.startsWith(month) ? today : month + "-01")
            }
          />
          <label className="check">
            <input type="checkbox" name="deduct" defaultChecked={item?.deduct ?? true} />
            Deduct from liquid savings
          </label>
          {item && (
            <button
              type="button"
              className="danger"
              onClick={async () => {
                if (
                  confirm("Delete this expense?") &&
                  (await update((data) => {
                    data.expenses = data.expenses.filter(
                      (row) => row.id !== item.id
                    );
                    snapshot(data, dateKey());
                  }))
                )
                  setEdit(null);
              }}
            >
              Delete expense
            </button>
          )}
        </Editor>
      )}
    </section>
  );
}
