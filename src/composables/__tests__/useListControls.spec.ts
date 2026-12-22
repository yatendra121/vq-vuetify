import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useFormFilterRepository, useVqListControls } from "../useListControls";
import { useListFilterStore } from "../../stores/listFilter";

describe("useFormFilterRepository", () => {
    beforeEach(() => {
        setActivePinia(createPinia());
    });

    it("reload() flips reloadRequired on the matching filter form", () => {
        const store = useListFilterStore();
        store.addFilter("users", {});

        useFormFilterRepository("users").reload();

        expect(store.filters["users"].reloadRequired).toBe(true);
        expect(store.filters["users"].resetRequired).toBe(false);
    });

    it("reset() flips resetRequired on the matching filter form", () => {
        const store = useListFilterStore();
        store.addFilter("users", {});

        useFormFilterRepository("users").reset();

        expect(store.filters["users"].resetRequired).toBe(true);
        expect(store.filters["users"].reloadRequired).toBe(false);
    });

    it("only warns when the filter form has not been registered", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const store = useListFilterStore();
        const repo = useFormFilterRepository("missing");

        expect(() => {
            repo.reload();
            repo.reset();
        }).not.toThrow();
        expect(store.filters["missing"]).toBeUndefined();
        expect(warn).toHaveBeenCalledTimes(2);
        warn.mockRestore();
    });
});

describe("useVqListControls", () => {
    beforeEach(() => {
        setActivePinia(createPinia());
    });

    it("targets the filter form of the table or list with that id", () => {
        const store = useListFilterStore();
        store.addFilter("users_filter", {});

        const { reload, reset } = useVqListControls("users");
        reload();
        expect(store.filters["users_filter"].reloadRequired).toBe(true);
        reset();
        expect(store.filters["users_filter"].resetRequired).toBe(true);
    });

    it("warns when no table or list has that id", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        useVqListControls("usres").reload();
        expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('the id "usres"'));
        warn.mockRestore();
    });
});
