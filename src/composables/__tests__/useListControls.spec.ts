import { beforeEach, describe, expect, it } from "vitest";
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

    it("is a no-op when the filter form has not been registered", () => {
        const store = useListFilterStore();
        const repo = useFormFilterRepository("missing");

        expect(() => {
            repo.reload();
            repo.reset();
        }).not.toThrow();
        expect(store.filters["missing"]).toBeUndefined();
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
});
