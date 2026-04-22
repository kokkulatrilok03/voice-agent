export function nowIso(): string {
  return new Date().toISOString();
}

export function demoNow(): Date {
  return new Date(process.env.DEMO_DATE ?? "2026-04-22T09:00:00+05:30");
}

export function demoNowMs(): number {
  return demoNow().getTime();
}

export function roundToMinute(date: Date): Date {
  const rounded = new Date(date);
  rounded.setSeconds(0, 0);
  return rounded;
}

export function asDayKey(iso: string): string {
  return iso.slice(0, 10);
}

export function timeLabel(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  });
}

export function isPast(iso: string): boolean {
  return new Date(iso).getTime() < demoNowMs();
}

export function addDays(base: Date, days: number): Date {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next;
}

export function normalizeDateToken(token: string): string {
  const today = roundToMinute(demoNow());
  if (token === "today") {
    return today.toISOString().slice(0, 10);
  }
  if (token === "tomorrow") {
    return addDays(today, 1).toISOString().slice(0, 10);
  }
  return token;
}
