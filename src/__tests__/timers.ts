import { onTestFinished, vi } from "vitest";

/**
 * Puts the timers of one test under its control, for what happens during a debounce: on a
 * busy machine, a real wait of 250 ms can end after a 400 ms debounce. Call it before mounting.
 */
export const fakeTimers = () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onTestFinished(() => void vi.useRealTimers());
};

/** Lets `ms` pass, on the test's own clock after `fakeTimers()`. */
export const wait = async (ms: number) => {
    if (vi.isFakeTimers()) await vi.advanceTimersByTimeAsync(ms);
    else await new Promise((resolve) => setTimeout(resolve, ms));
};
