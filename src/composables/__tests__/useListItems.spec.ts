import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { mount } from "@vue/test-utils";
import { defineComponent, nextTick, ref, type Ref } from "vue";
import { useListDataStore, type List } from "../../stores/list";
import {
    useStoredList,
    useListRepository,
    updateItemKeyValue,
    updateItemValue,
    deleteItemValue
} from "../useListItems";

// The repository is backed by a Pinia store, so a fresh pinia per test gives
// each case an isolated, empty list map.
const seed = (key: string, items: any[], totalItems = items.length) => {
    const repo = useListRepository(key);
    const lists = useListDataStore().lists;
    lists[key] = { items, totalItems, finished: false, loading: false };
    return { repo, list: lists[key] };
};

describe("useListRepository", () => {
    let errorSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
        setActivePinia(createPinia());
        errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        errorSpy.mockRestore();
    });

    it("updateListItemValue replaces the whole item when no key is given", () => {
        const { repo, list } = seed("d", [{ id: "1", name: "ann" }]);
        repo.updateListItemValue("1", { id: "1", name: "bob" });
        expect(list.items[0]).toEqual({ id: "1", name: "bob" });
    });

    it('matches ids loosely, as the selection does: a route\'s "7" finds id 7', () => {
        const { repo, list } = seed("d", [null, { name: "no id" }, { id: 7, name: "ann" }]);
        repo.updateListItemValue("7", "bob", "name");
        expect(list.items[2]).toEqual({ id: 7, name: "bob" });
        repo.deleteListItemValue("7");
        expect(list.items).toHaveLength(2);
        expect(errorSpy).not.toHaveBeenCalled();
    });

    it("updateListItemValue updates a single field when a key is given", () => {
        const { repo, list } = seed("d", [{ id: "1", name: "ann", active: false }]);
        repo.updateListItemValue("1", true, "active");
        expect(list.items[0]).toEqual({ id: "1", name: "ann", active: true });
    });

    it("deleteListItemValue removes the matching item and decrements totalItems", () => {
        const { repo, list } = seed("e", [{ id: "1" }, { id: "2" }], 2);
        repo.deleteListItemValue("1");
        expect(list.items).toEqual([{ id: "2" }]);
        expect(list.totalItems).toBe(1);
    });

    it("logs an error (and does not throw) when operating on a non-existent list", () => {
        const repo = useListRepository("f"); // never collected -> no list
        expect(() => repo.updateListItemValue("1", "x")).not.toThrow();
        expect(() => repo.deleteListItemValue("1")).not.toThrow();
        expect(errorSpy).toHaveBeenCalledWith('[@qnx/vuetify] No loaded row has id "1" in the list "f".');
    });

    it("does not delete the last item when the id is unknown", () => {
        const { repo, list } = seed("g", [{ id: "1" }, { id: "2" }], 2);
        repo.deleteListItemValue("nope");
        expect(list.items).toEqual([{ id: "1" }, { id: "2" }]);
        expect(list.totalItems).toBe(2);
        expect(errorSpy).toHaveBeenCalledWith(
            '[@qnx/vuetify] No loaded row has id "nope" in the list "g".'
        );
    });

    it("does not throw when updating an unknown id on an existing list", () => {
        const { repo, list } = seed("h", [{ id: "1", name: "ann" }]);
        expect(() => repo.updateListItemValue("nope", "bob", "name")).not.toThrow();
        expect(list.items).toEqual([{ id: "1", name: "ann" }]);
    });

    it("matches numeric ids", () => {
        const { repo, list } = seed("i", [{ id: 1 }, { id: 2 }], 2);
        repo.deleteListItemValue(1);
        expect(list.items).toEqual([{ id: 2 }]);
    });

    describe("global filter-scoped helpers (append `_filter` to the id)", () => {
        it("updateItemKeyValue updates a single field on the *_filter list", () => {
            const { list } = seed("users_filter", [{ id: "1", status: "off" }]);
            updateItemKeyValue("users", "1", "status", "on");
            expect(list.items[0].status).toBe("on");
        });

        it("updateItemValue replaces the whole item on the *_filter list", () => {
            const { list } = seed("users_filter", [{ id: "1", name: "ann" }]);
            updateItemValue("users", "1", { id: "1", name: "bob" });
            expect(list.items[0]).toEqual({ id: "1", name: "bob" });
        });

        it("deleteItemValue removes the item from the *_filter list", () => {
            const { list } = seed("posts_filter", [{ id: "1" }, { id: "2" }], 2);
            deleteItemValue("posts", "1");
            expect(list.items).toEqual([{ id: "2" }]);
            expect(list.totalItems).toBe(1);
        });
    });
});

describe("useStoredList", () => {
    beforeEach(() => setActivePinia(createPinia()));

    // A component using the list stored under `key`, as VqList / VqDataTable do.
    const user = (key: Ref<string>, out: { list?: List<any> } = {}) =>
        defineComponent({
            setup() {
                out.list = useStoredList(
                    () => key.value,
                    () => undefined
                );
                return () => null;
            }
        });

    it("creates an empty list under the key, and removes it on unmount", () => {
        const key = ref("a_filter");
        const out: { list?: List<any> } = {};
        const wrapper = mount(user(key, out));
        const lists = useListDataStore().lists;

        expect(lists.a_filter).toEqual({
            items: [],
            totalItems: 0,
            finished: false,
            loading: false
        });
        expect(lists.a_filter).toBe(out.list);
        wrapper.unmount();
        expect(lists.a_filter).toBeUndefined();
    });

    it("uses a list already stored under the key", () => {
        const lists = useListDataStore().lists;
        lists.b_filter = { items: [{ id: 1 }], totalItems: 1, finished: true, loading: false };
        const out: { list?: List<any> } = {};
        mount(user(ref("b_filter"), out));

        expect(out.list?.items).toEqual([{ id: 1 }]);
    });

    it("moves the rows to a new key", async () => {
        const key = ref("c_filter");
        const out: { list?: List<any> } = {};
        mount(user(key, out));
        out.list!.items.push({ id: 1 });

        key.value = "d_filter";
        await nextTick();

        const lists = useListDataStore().lists;
        expect(lists.c_filter).toBeUndefined();
        expect(lists.d_filter?.items).toEqual([{ id: 1 }]);
    });

    it("keeps the entry while another mounted list with the key uses it", () => {
        const key = ref("e_filter");
        const old = mount(user(key));
        const replacement = mount(user(key));
        const lists = useListDataStore().lists;

        // A keyed swap or a transition unmounts the old list after the new one's setup.
        old.unmount();
        expect(lists.e_filter).toBeDefined();
        replacement.unmount();
        expect(lists.e_filter).toBeUndefined();
    });
});
