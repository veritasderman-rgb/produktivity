import { pragueOffsetMinutes } from "@/lib/newsletter-schedule";

/** Vydávání rubriky Flash: 7:00 až 21:00 českého času po hodině, při velkém počtu po půlhodině. */
export const FIRST_HOUR = 7;
export const LAST_HOUR = 21;
/** Víc zpráv denně nevyjde ani v nabitý den. */
export const MAX_PER_DAY = 20;

const HOUR = 3_600_000;

/** Okamžik pro daný český den a počet minut od půlnoci. */
export function pragueInstant(day: string, minutes: number): Date {
  const guess = new Date(`${day}T00:00:00Z`).getTime() + minutes * 60_000;
  return new Date(guess - pragueOffsetMinutes(new Date(guess - HOUR)) * 60_000);
}

/**
 * Časy vydání pro `count` zpráv daného dne. Bere jen časy po `now` a mimo
 * `taken`. Když je zpráv méně než hodin, rozprostře je přes celý den.
 * Když se do dne nevejdou, vrátí jich méně.
 */
export function slotsFor(day: string, count: number, now: Date, taken: Date[] = []): Date[] {
  const used = new Set(taken.map((t) => t.getTime()));
  const grid = (step: number) => {
    const out: Date[] = [];
    for (let m = FIRST_HOUR * 60; m <= LAST_HOUR * 60; m += step) {
      const at = pragueInstant(day, m);
      if (at > now && !used.has(at.getTime())) out.push(at);
    }
    return out;
  };
  if (count <= 0) return [];
  const hourly = grid(60);
  const slots = count > hourly.length ? grid(30) : hourly;
  if (count >= slots.length) return slots;
  if (count === 1) return [slots[0]];
  return Array.from({ length: count }, (_, i) => slots[Math.round((i * (slots.length - 1)) / (count - 1))]);
}
