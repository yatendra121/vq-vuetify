/** A date as a form value: a `YYYY-MM-DD` string, an ISO date-time string or a Date. */
export type DateValue = string | Date;

// `2024-01-15`, or a date serialized at UTC midnight such as Laravel's
// `2024-01-15T00:00:00.000000Z`.
const CALENDAR_DAY = /^(\d{4})-(\d{2})-(\d{2})(?:T00:00(?::00(?:\.0+)?)?(?:Z|[+-]00:?00))?$/;

// Both forms are UTC midnight to `new Date()`, which is the previous day anywhere
// west of Greenwich. A calendar day has to stay on that day.
export const parseDate = (value: DateValue): Date | undefined => {
    const dateOnly = typeof value === "string" ? CALENDAR_DAY.exec(value) : null;
    if (dateOnly) {
        const [year, month, day] = [1, 2, 3].map((group) => Number(dateOnly[group]));
        const date = new Date(year, month - 1, day);
        // Years 0-99 are read as 1900-1999 by the constructor.
        date.setFullYear(year);
        // `2024-02-30` would roll over to March 1st: a day that doesn't exist is invalid.
        const exists = date.getMonth() === month - 1 && date.getDate() === day;
        return exists ? date : undefined;
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
};

// Built from the numeric getters: toLocaleString would produce non-Latin digits
// or non-Gregorian years under some locales.
export const formatDate = (date: Date) => {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const year = String(date.getFullYear()).padStart(4, "0");
    return `${year}-${month}-${day}`;
};
