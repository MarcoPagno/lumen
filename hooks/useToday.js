import { useEffect, useState } from "react";
import localDate from "infra/date.js";

function getNow() {
  const now = new Date();
  const hour = new Intl.DateTimeFormat("en-GB", {
    timeZone: localDate.getTimezone(),
    hour: "2-digit",
    hourCycle: "h23",
  }).format(now);
  return { date: localDate.toLocalDateOnlyString(now), hour: Number(hour) };
}

// `null` until mounted, so that the server never renders its own idea of
// "today". Keeps up when the app stays open past midnight.
export function useToday() {
  const [today, setToday] = useState(null);

  useEffect(() => {
    function refresh() {
      setToday((current) => {
        const now = getNow();
        const isSame = current?.date === now.date && current?.hour === now.hour;
        return isSame ? current : now;
      });
    }

    refresh();
    const interval = setInterval(refresh, 60 * 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  return today;
}
