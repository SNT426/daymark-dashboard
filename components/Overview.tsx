"use client";
import { useMemo, useState, useEffect } from "react";
import { awakeSeconds, futureAwake, dateKey, type Data } from "../lib/model";
import { assetPath } from "../lib/auth";
import { CoinHeader } from "./CoinHeader";

function duration(seconds: number) {
  const n = Math.floor(seconds);
  return [
    Math.floor(n / 3600).toLocaleString("en-IN"),
    String(Math.floor(n / 60) % 60).padStart(2, "0"),
    String(n % 60).padStart(2, "0"),
  ].join(":");
}
export function Overview({
  settings,
  editLink = false,
}: {
  settings: Data["settings"];
  editLink?: boolean;
}) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const today = dateKey(now);
  const days = Math.max(
    0,
    (Date.parse(settings.birthday) - Date.parse(today)) / 86400000
  );
  const future = useMemo(() => futureAwake(today, settings), [today, settings]);
  const remaining = awakeSeconds(now, settings);
  const birthday = new Date(settings.birthday + "T00:00:00").toLocaleDateString(
    "en-GB",
    { day: "numeric", month: "long", year: "numeric" }
  );
  return (
    <section className="home-summary panel" aria-label="Birthday countdown">
      <div className="time-horizon">
        <p className="eyebrow">
          <i /> Birthday countdown
        </p>
        <div className="time-counters">
          <div>
            <strong>{days.toLocaleString("en-IN")}</strong>
            <h2>Days left</h2>
          </div>
          <div>
            <strong>{duration(days ? future + remaining : 0)}</strong>
            <h2>Usable hours left</h2>
          </div>
        </div>
        <p className="fine">
          Turning {settings.age} on {birthday}
        </p>
      </div>
      <CoinHeader />
      <div className="summary-hours">
        <span>
          Usable hours today <b>{duration(remaining)}</b>
        </span>
        {editLink && (
          <a className="section-link" href={assetPath("/countdown/")}>
            Edit countdown
          </a>
        )}
      </div>
    </section>
  );
}
