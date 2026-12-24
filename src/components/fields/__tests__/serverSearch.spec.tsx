import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { createVuetify } from "vuetify";
import { VAutocomplete } from "vuetify/components";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import { VqAutocomplete } from "../VqAutocomplete";
import { fakeTimers, wait } from "../../../__tests__/timers";

const people = Array.from({ length: 50 }, (_, i) => ({ id: i + 1, name: `Person ${i + 1}` }));
const Autocomplete = VqAutocomplete as any;

// An endpoint that sends 10 of its 50 rows, those whose name contains `search`.
describe("VqAutocomplete server-search", () => {
    const urls = () => vi.mocked(useAsyncAxios).mock.calls.map(([url]) => String(url));
    const settle = async (ms = 30) => {
        await wait(ms);
        await flushPromises();
    };
    const render = (
        props: Record<string, unknown> = {},
        defaults = {},
        slots = {},
        keys = true
    ) => {
        const wrapper = mount(Autocomplete, {
            props: {
                name: "owner",
                action: "people",
                serverSearch: true,
                filterDebounce: 0,
                ...(keys ? { "item-title": "name", "item-value": "id" } : {}),
                ...props
            },
            slots,
            global: { plugins: [createVuetify({ defaults })] },
            attachTo: document.body
        });
        const input = wrapper.find("input[type=text]");
        return {
            wrapper,
            input,
            shown: () => (input.element as HTMLInputElement).value,
            type: async (text: string) => {
                // Not setValue(): it fires `change` too, which VAutocomplete takes for autofill.
                const element = input.element as HTMLInputElement;
                element.focus();
                element.value = text;
                await input.trigger("input");
                await settle();
            },
            items: () => wrapper.findComponent(VAutocomplete).props("items") as { name: string }[],
            menu: () =>
                [...document.querySelectorAll(".v-overlay [role=option]")].map((option) =>
                    option.textContent?.trim()
                )
        };
    };

    beforeEach(() => {
        vi.mocked(useAsyncAxios).mockReset();
        vi.mocked(useAsyncAxios).mockImplementation((async (url: string) => {
            const search = new URLSearchParams(url.split("?")[1]).get("search") ?? "";
            return { data: people.filter((p) => p.name.includes(search)).slice(0, 10), total: 50 };
        }) as never);
    });
    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("finds an option that isn't in the first response, and keeps its title", async () => {
        const values: unknown[] = [];
        const field = render({ "onUpdate:modelValue": (v: unknown) => values.push(v) });
        await settle();
        await field.type("Person 42");
        expect(urls()).toEqual(["people", "people?search=Person%2042"]);
        expect(field.menu()).toEqual(["Person 42"]);

        document.querySelector<HTMLElement>(".v-overlay [role=option]")!.click();
        await settle();
        expect(values).toEqual([42]);
        // The search is over: the first options are back, with the selected one.
        expect(urls().slice(2)).toEqual(["people"]);
        expect(field.shown()).toBe("Person 42");
        expect(field.items()).toHaveLength(11);
    });

    it("shows a selected option only among matches of its search", async () => {
        const field = render({ items: [people[41]], modelValue: 42 });
        await settle();
        expect(field.shown()).toBe("Person 42");
        await field.type("Person 1");
        expect(field.menu()).not.toContain("Person 42");
        expect(field.menu()).toHaveLength(10);
    });

    it("shows the title of a saved value given with `items`", async () => {
        const field = render({ modelValue: 42, multiple: false });
        await settle();
        expect(field.shown()).toBe("42");
        // A value without a title isn't an option.
        expect(field.items()).toHaveLength(10);
        await field.wrapper.setProps({ items: [people[41]] });
        await settle();
        expect(field.shown()).toBe("Person 42");
        // Neither title was typed.
        expect(urls()).toEqual(["people"]);
    });

    it("needs no `items` with return-object", async () => {
        const field = render({ modelValue: people[41], "return-object": "" });
        await settle();
        expect(field.shown()).toBe("Person 42");
        await field.input.trigger("focus");
        await settle();
        expect(urls()).toEqual(["people"]);
    });

    it("lists a return-object value once when the server sends it too", async () => {
        const field = render({ modelValue: { ...people[1] }, returnObject: true });
        await settle();
        expect(field.items()).toEqual(people.slice(0, 10));
    });

    it("keeps every selected option with `multiple`", async () => {
        const values = ref<number[]>([]);
        const field = render({
            multiple: true,
            "onUpdate:modelValue": (v: number[]) => (values.value = v)
        });
        await settle();
        await field.type("Person 42");
        document.querySelector<HTMLElement>(".v-overlay [role=option]")!.click();
        await settle();
        await field.type("Person 43");
        document
            .querySelector<HTMLElement>(".v-overlay [role=option]:not([aria-selected=true])")!
            .click();
        await settle();
        expect(values.value).toEqual([42, 43]);
        expect(field.wrapper.text()).toContain("Person 42");
        expect(field.wrapper.text()).toContain("Person 43");
    });

    it("waits for a pause in typing, and sends `params` with the search", async () => {
        fakeTimers();
        const field = render({ filterDebounce: 250, params: { active: 1 } });
        await settle();
        await field.type("Pers");
        await field.type("Person 5");
        expect(urls()).toEqual(["people?active=1"]);
        await settle(300);
        expect(urls().slice(1)).toEqual(["people?active=1&search=Person%205"]);
    });

    it("drops a search still waiting when it unmounts", async () => {
        fakeTimers();
        const field = render({ filterDebounce: 250 });
        await settle();
        await field.type("Pers");
        field.wrapper.unmount();
        await settle(300);
        expect(urls()).toEqual(["people"]);
    });

    it("reads item keys and the search settings from the app's defaults", async () => {
        const field = render(
            { modelValue: 42, items: [people[41]] },
            { VAutocomplete: { itemTitle: "name" }, VqAutocomplete: { itemValue: "id" } },
            {},
            false
        );
        await settle();
        expect(field.shown()).toBe("Person 42");
        expect(field.items()).toHaveLength(11);
    });

    it("reads an option's `title` and `value` without item keys, as Vuetify does", async () => {
        vi.mocked(useAsyncAxios).mockResolvedValue({ data: [{ title: "Ann", value: 1 }] } as never);
        const field = render({ modelValue: 7, items: [{ title: "Zoe", value: 7 }] }, {}, {}, false);
        await settle();
        expect(field.shown()).toBe("Zoe");
        expect(field.items()).toHaveLength(2);
        // Its title in the input isn't a search.
        expect(urls()).toEqual(["people"]);
    });

    it("takes options that are strings", async () => {
        vi.mocked(useAsyncAxios).mockResolvedValue({ data: ["Ann", "Bob"] } as never);
        const field = render({ modelValue: "Zoe", items: ["Zoe"] }, {}, {}, false);
        await settle();
        expect(field.items()).toEqual(["Zoe", "Ann", "Bob"]);
    });

    it("shows a failed search with a retry button, and drops the old options", async () => {
        const onError = vi.fn();
        const field = render({ onError }, {}, { "prepend-item": () => <i class="own">Own</i> });
        await settle();
        const failure = new Error("down");
        vi.mocked(useAsyncAxios).mockRejectedValueOnce(failure);
        await field.type("Person 42");
        expect(onError).toHaveBeenCalledWith(failure);
        const list = document.querySelector(".v-overlay .v-list")!;
        expect(list.textContent).toContain("Something went wrong");
        expect(list.textContent).not.toContain("No data available");
        expect(list.querySelector(".own")).not.toBeNull();
        expect(field.menu()).toEqual([]);

        list.querySelector<HTMLElement>(".v-btn")!.click();
        await settle();
        expect(urls().at(-1)).toBe("people?search=Person%2042");
        expect(field.menu()).toEqual(["Person 42"]);
        expect(list.textContent).not.toContain("Something went wrong");
    });

    it("without it, asks once and filters in the browser", async () => {
        const field = render({ serverSearch: false, params: { active: 1 } });
        await settle();
        await field.type("Person 42");
        expect(urls()).toEqual(["people?active=1"]);
        expect(field.menu()).toEqual([]);
    });

    it("fetches again when `params` change the query, not for an equal or an empty one", async () => {
        const field = render({ serverSearch: false, params: { country: 1 } });
        await settle();
        await field.wrapper.setProps({ params: { country: 1 } });
        await settle();
        // Empty values aren't sent, so a cleared parent field asks for the same options.
        await field.wrapper.setProps({ params: { country: 1, city: null } });
        await settle();
        await field.wrapper.setProps({ params: { country: 1, city: "" } });
        await settle();
        expect(urls()).toHaveLength(1);
        await field.wrapper.setProps({ params: { country: 2 }, action: "cities" });
        await settle();
        expect(urls().slice(1)).toEqual(["cities?country=2"]);
    });
});
