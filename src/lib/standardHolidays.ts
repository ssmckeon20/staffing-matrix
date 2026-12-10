// Shared library of standard US holidays, generated for a given year.
// Used to apply a baseline holiday calendar to any cost center workspace.

const nthWeekday = (year: number, month: number, weekday: number, n: number): Date => {
  const first = new Date(year, month, 1);
  const offset = (weekday - first.getDay() + 7) % 7;
  return new Date(year, month, 1 + offset + (n - 1) * 7);
};

const lastWeekday = (year: number, month: number, weekday: number): Date => {
  const last = new Date(year, month + 1, 0);
  const offset = (last.getDay() - weekday + 7) % 7;
  return new Date(year, month, last.getDate() - offset);
};

const observed = (date: Date): Date => {
  const day = date.getDay();
  // Federal holidays falling on Saturday are observed Friday; Sunday observed Monday.
  if (day === 6) return new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  if (day === 0) return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  return date;
};

export interface StandardHoliday {
  date: string; // ISO yyyy-mm-dd
  name: string;
}

export function standardHolidaysForYear(year: number): StandardHoliday[] {
  const iso = (d: Date) => {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const fixed = (month: number, day: number, name: string): StandardHoliday => ({
    date: iso(observed(new Date(year, month, day))),
    name,
  });
  const float = (d: Date, name: string): StandardHoliday => ({ date: iso(d), name });

  return [
    fixed(0, 1, "New Year's Day"),
    float(nthWeekday(year, 0, 1, 3), "MLK Day"),
    float(nthWeekday(year, 1, 1, 3), "Presidents' Day"),
    float(lastWeekday(year, 4, 1), "Memorial Day"),
    fixed(5, 19, "Juneteenth"),
    fixed(6, 4, "Independence Day"),
    float(nthWeekday(year, 8, 1, 1), "Labor Day"),
    fixed(10, 11, "Veterans Day"),
    float(nthWeekday(year, 10, 4, 4), "Thanksgiving"),
    fixed(11, 25, "Christmas Day"),
  ];
}
