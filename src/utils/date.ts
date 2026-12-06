/** A date as a form value: a `YYYY-MM-DD` string, an ISO date-time string or a Date. */
export type DateValue = string | Date;

// `2024-01-15`, or a date serialized at UTC midnight such as Laravel's
// `2024-01-15T00:00:00.000000Z`.
const CALENDAR_DAY = /^(\d{4})-(\d{2})-(\d{2})(?:T00:00(?::00(?:\.0+)?)?(?:Z|[+-]00:?00))?$/;

// Both forms are UTC midnight to `new Date()`, which is the previous day anywhere
// west of Greenwich. A calendar day has to stay on that day.
export const parseDate = (value: DateValue): Date | undefined => {
    const dateOnly = typeof value === "string" ? CALENDAR_DAY.exec(value) : null;
    const date = dateOnly
        ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
        : new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
};

// Built from the numeric getters: toLocaleString would produce non-Latin digits
// or non-Gregorian years under some locales.
export const formatDate = (date: Date) => {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
};
