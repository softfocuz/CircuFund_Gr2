import { useEffect, useState } from "react";
import { TIMEZONE } from "../../utils/dates";

/** Live Philippine date and time (Asia/Manila). */
export default function DateTime() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000 * 15);
    return () => clearInterval(timer);
  }, []);

  const time = now.toLocaleTimeString("en-PH", { timeZone: TIMEZONE, hour: "numeric", minute: "2-digit" });
  const date = now.toLocaleDateString("en-PH", { timeZone: TIMEZONE, weekday: "short", month: "short", day: "numeric", year: "numeric" });

  return (
    <time className="date-time" dateTime={now.toISOString()} title="Philippine Standard Time">
      <span className="dt-time">{time}</span>
      <span className="dt-date">{date} · PHT</span>
    </time>
  );
}
