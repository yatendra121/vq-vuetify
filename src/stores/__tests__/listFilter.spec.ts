import { beforeEach, describe, expect, it } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useListFilterStore } from "../listFilter";

describe("useListFilterStore", () => {
    beforeEach(() => {
        setActivePinia(createPinia());
    });

    it("starts with an empty forms map", () => {
        const store = useListFilterStore();
        expect(store.filters).toEqual({});
    });

    it("addFilter creates an entry with the values and default flags", () => {
        const store = useListFilterStore();
        store.addFilter("users", { search: "ann" });

        expect(store.filters["users"]).toEqual({
            values: { search: "ann" },
            resetRequired: false,
            reloadRequired: false,
            removedIds: []
        });
    });

    it("markRemoved queues an id on an existing entry only", () => {
        const store = useListFilterStore();
        store.markRemoved("none", 1);
        expect(store.filters["none"]).toBeUndefined();

        store.ensureFilter("users");
        store.markRemoved("users", 7);
        store.addFilter("users", {});
        expect(store.filters["users"].removedIds).toEqual([7]);
    });

    it("addFilter overwrites an existing key", () => {
        const store = useListFilterStore();
        store.addFilter("users", { search: "ann" });
        store.addFilter("users", { search: "bob" });

        expect(store.filters["users"].values).toEqual({ search: "bob" });
    });

    it("removeFilter deletes the entry", () => {
        const store = useListFilterStore();
        store.addFilter("users", { search: "ann" });
        store.removeFilter("users");

        expect(store.filters["users"]).toBeUndefined();
    });

    it("updateValues replaces the values of an existing form", () => {
        const store = useListFilterStore();
        store.addFilter("users", { search: "ann" });
        store.updateValues("users", { search: "bob", page: 2 });

        expect(store.filters["users"].values).toEqual({ search: "bob", page: 2 });
    });

    it("updateValues is a no-op when the key does not exist", () => {
        const store = useListFilterStore();
        store.updateValues("missing", { search: "x" });

        expect(store.filters["missing"]).toBeUndefined();
    });

    it("setReloadValue toggles reloadRequired only for an existing form", () => {
        const store = useListFilterStore();
        store.addFilter("users", {});

        store.setReloadValue("users", true);
        expect(store.filters["users"].reloadRequired).toBe(true);

        store.setReloadValue("users", false);
        expect(store.filters["users"].reloadRequired).toBe(false);

        // no-op for unknown key (must not create one)
        store.setReloadValue("missing", true);
        expect(store.filters["missing"]).toBeUndefined();
    });

    it("setResetValue toggles resetRequired only for an existing form", () => {
        const store = useListFilterStore();
        store.addFilter("users", {});

        store.setResetValue("users", true);
        expect(store.filters["users"].resetRequired).toBe(true);

        store.setResetValue("users", false);
        expect(store.filters["users"].resetRequired).toBe(false);

        store.setResetValue("missing", true);
        expect(store.filters["missing"]).toBeUndefined();
    });

    it("ensureFilter creates a value-less entry but never replaces an existing one", () => {
        const store = useListFilterStore();

        store.ensureFilter("users");
        expect(store.filters["users"].values).toBeUndefined();

        store.addFilter("posts", { search: "x" });
        store.ensureFilter("posts");
        expect(store.filters["posts"].values).toEqual({ search: "x" });
    });
});
