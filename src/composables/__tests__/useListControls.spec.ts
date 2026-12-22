import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useVqListControls } from "../useListControls";
import { useListFilterStore } from "../../stores/listFilter";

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
        const users = useVqListControls("usres");
        for (const request of [users.reload, users.reset]) {
            warn.mockClear();
            request();
            expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('the id "usres"'));
        }
        expect(useListFilterStore().filters).toEqual({});
        warn.mockRestore();
    });
});
