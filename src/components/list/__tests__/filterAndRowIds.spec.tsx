import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ref, type VNode } from "vue";
import { createVuetify } from "vuetify";
import { VDialog } from "vuetify/components";
import { createPinia, setActivePinia } from "pinia";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import {
    useVqListControls,
    VqCheckbox,
    VqDataTable,
    VqDataTableItemAction,
    VqList,
    VqTableFilter,
    VqTextField
} from "../../..";

const settle = async () => {
    await flushPromises();
    await new Promise((r) => setTimeout(r, 30));
    await flushPromises();
};
const urls = () => vi.mocked(useAsyncAxios).mock.calls.map(([url]) => String(url));
const headers = [{ title: "Name", key: "name" }];
const min3 = [(v: unknown) => !v || String(v).length >= 3 || "Too short"];

const render = (ui: () => VNode | VNode[], defaults = {}) => {
    const pinia = createPinia();
    setActivePinia(pinia);
    return mount(ui as () => VNode, {
        global: { plugins: [createVuetify({ defaults }), pinia] },
        attachTo: document.body
    });
};

beforeEach(() => {
    vi.mocked(useAsyncAxios).mockReset();
    vi.mocked(useAsyncAxios).mockImplementation((async () => ({
        data: [
            { uuid: "a", id: 1, name: "Ann", meta: { code: "x1" } },
            { uuid: "b", id: 2, name: "Bob", meta: { code: "x2" } }
        ],
        total: 2
    })) as never);
});
afterEach(() => {
    document.body.innerHTML = "";
});

describe("rows found by item-value", () => {
    const cases: [string, Record<string, unknown>, Record<string, unknown>, string][] = [
        ["a key", { "item-value": "uuid" }, {}, "b"],
        ["a path", { itemValue: "meta.code" }, {}, "x2"],
        ["a function", { itemValue: (row: { uuid: string }) => `#${row.uuid}` }, {}, "#b"],
        ["VqDataTable's defaults", {}, { VqDataTable: { itemValue: "uuid" } }, "b"],
        ["VDataTableServer's defaults", {}, { VDataTableServer: { itemValue: "uuid" } }, "b"]
    ];
    it.each(cases)("updates and removes a row by %s", async (_name, attrs, defaults, id) => {
        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        const selected = ref<unknown[]>([id]);
        const wrapper = render(
            () => (
                <VqDataTable
                    id="users"
                    action="users"
                    headers={headers}
                    show-select
                    v-model={selected.value}
                    {...attrs}
                />
            ),
            defaults
        );
        await settle();
        const users = useVqListControls("users");
        users.updateItem(id, "name", "Bea");
        await settle();
        expect(wrapper.text()).toContain("Bea");
        users.removeItem(id);
        await settle();
        expect(wrapper.text()).not.toContain("Bea");
        expect(selected.value).toEqual([]);
        expect(error).not.toHaveBeenCalled();
        error.mockRestore();
    });

    it("still finds a row by its `id`, and drops the value it was selected by", async () => {
        const selected = ref<unknown[]>(["a", "b"]);
        const wrapper = render(() => (
            <VqList
                id="users"
                action="users"
                itemTitle="name"
                item-value="uuid"
                v-model:selected={selected.value}
            />
        ));
        await settle();
        useVqListControls("users").removeItem(2);
        await settle();
        expect(wrapper.text()).toContain("Ann");
        expect(wrapper.text()).not.toContain("Bob");
        expect(selected.value).toEqual(["a"]);
    });
});

it.each([undefined, [1]])(
    "removes an unselected row of a VqList (selected: %j)",
    async (selected) => {
        const onSelect = vi.fn();
        const wrapper = render(() => (
            <VqList
                id="users"
                action="users"
                itemTitle="name"
                selected={selected}
                {...{ "onUpdate:selected": onSelect }}
            />
        ));
        await settle();
        useVqListControls("users").removeItem(2);
        await settle();
        expect(wrapper.text()).toContain("Ann");
        expect(wrapper.text()).not.toContain("Bob");
        expect(onSelect).not.toHaveBeenCalled();
    }
);

describe("VqTableFilter", () => {
    const filtered = (props: Record<string, unknown>, before = true, defaults = {}) => {
        const filter = ref<VqTableFilter>();
        const table = () => <VqDataTable id="users" action="users" headers={headers} page={2} />;
        const wrapper = render(
            () => [
                ...(before ? [] : [table()]),
                <VqTableFilter ref={filter} id="users" {...props}>
                    <VqTextField name="search" rules={min3} />
                    <VqCheckbox name="active" />
                    <button type="reset">Clear</button>
                </VqTableFilter>,
                ...(before ? [table()] : [])
            ],
            defaults
        );
        return { wrapper, filter, input: wrapper.find("form input") };
    };
    const query = (search: string) =>
        `users?${search && `search=${search}&`}active=false&page=1&itemsPerPage=10`;

    it("puts its fields back with reset() and with a reset button", async () => {
        const { wrapper, filter, input } = filtered({
            initialValues: { search: "ann", active: false }
        });
        await settle();
        for (const reset of [
            () => filter.value!.reset(),
            () => wrapper.find("[type=reset]").trigger("reset")
        ]) {
            await input.setValue("bob");
            await settle();
            expect(urls().at(-1)).toBe(query("bob"));
            reset();
            await settle();
            expect((input.element as HTMLInputElement).value).toBe("ann");
            expect(urls().at(-1)).toBe(query("ann"));
        }
    });

    it("sends values with an error, unless valid-only is set", async () => {
        const { input } = filtered({});
        await settle();
        await input.setValue("ab");
        await settle();
        expect(urls().at(-1)).toBe(query("ab"));
    });

    it.each([true, false])(
        "valid-only keeps the last valid values (filter first: %s)",
        async (before) => {
            const { wrapper, filter, input } = filtered({ validOnly: true }, before);
            await settle();
            // One first request, with the fields' starting values.
            expect(urls()).toHaveLength(1);
            expect(urls()[0]).toContain("active=false");
            if (before) expect(urls()[0]).toContain("page=2");

            await input.setValue("ab");
            await settle();
            useVqListControls("users").reload();
            await settle();
            expect(urls()).toHaveLength(2);
            expect(urls()[1]).not.toContain("search");
            // No error yet: a field shows it when its own validate-on says so.
            expect(wrapper.text()).not.toContain("Too short");

            await input.setValue("abc");
            await settle();
            expect(urls().slice(2)).toEqual([query("abc")]);

            await input.setValue("a");
            await input.setValue("abc");
            await settle();
            expect(urls()).toHaveLength(3);

            filter.value!.reset();
            await settle();
            expect(urls().slice(3)).toEqual([query("")]);
        }
    );

    it.each([
        ["input", true],
        ["blur", false]
    ] as const)("validates its fields on %s with validate-on", async (validateOn, shown) => {
        const wrapper = render(() => (
            <VqTableFilter id="users" validateOn={validateOn}>
                <VqTextField name="name" rules={min3} />
            </VqTableFilter>
        ));
        expect(wrapper.find("form").attributes("validateon")).toBeUndefined();
        const input = wrapper.find("input");
        await input.trigger("focus");
        await input.setValue("ab");
        await settle();
        expect(wrapper.text().includes("Too short")).toBe(shown);
        await input.trigger("blur");
        await settle();
        expect(wrapper.text()).toContain("Too short");
    });

    it("valid-only sends the starting values though they are invalid, first and on reset", async () => {
        const { filter, input } = filtered(
            { initialValues: { search: "a", active: false } },
            true,
            {
                VqTableFilter: { validOnly: true }
            }
        );
        await settle();
        expect(urls()[0]).toContain("search=a&");
        await input.setValue("abc");
        await settle();
        filter.value!.reset();
        await settle();
        expect(urls().slice(1)).toEqual([query("abc"), query("a")]);
    });

    it.each(["name.first", "roles[0]"])(
        "valid-only doesn't let the list see edits inside a value, at %s",
        async (name) => {
            const filter = render(() => [
                <VqTableFilter
                    id="users"
                    validOnly
                    initialValues={{ roles: ["admin"], name: { first: "Ann" } }}
                >
                    <VqTextField name={name} rules={min3} />
                </VqTableFilter>,
                <VqDataTable id="users" action="users" headers={headers} />
            ]);
            await settle();
            const [first] = urls();
            await filter.find("input").setValue("An");
            useVqListControls("users").reload();
            await settle();
            expect(urls()).toEqual([first, first]);
            expect(decodeURIComponent(first!)).toContain("admin");
        }
    );

    it("follows valid-only being turned on and off, and a changed id", async () => {
        const validOnly = ref(false);
        const id = ref("users");
        const wrapper = render(() => [
            <VqTableFilter id={id.value} validOnly={validOnly.value}>
                <VqTextField name="search" rules={min3} />
            </VqTableFilter>,
            <VqDataTable id={id.value} action="users" headers={headers} />
        ]);
        await settle();
        validOnly.value = true;
        await settle();
        const count = urls().length;
        await wrapper.find("input").setValue("ab");
        await settle();
        id.value = "members";
        await settle();
        expect(urls().slice(count).join()).not.toContain("search");
        validOnly.value = false;
        await settle();
        expect(urls().at(-1)).toContain("search=ab");
    });

    it("valid-only ignores the answer for a value that has changed since", async () => {
        // As a server-side check: the first value's answer comes last.
        const rule = async (value: string) => {
            await new Promise((resolve) => setTimeout(resolve, value === "slow" ? 25 : 0));
            return value !== "bad" || "Not allowed";
        };
        const wrapper = render(() => [
            <VqTableFilter id="users" validOnly initialValues={{ search: "" }}>
                <VqTextField name="search" rules={[rule]} />
            </VqTableFilter>,
            <VqDataTable id="users" action="users" headers={headers} />
        ]);
        await settle();
        await wrapper.find("input").setValue("slow");
        await wrapper.find("input").setValue("bad");
        await settle();
        await settle();
        expect(urls()).toEqual(["users?page=1&itemsPerPage=10"]);
    });

    it.each([false, true])("takes its values with it when removed (valid-only: %s)", async (on) => {
        const shown = ref(true);
        const wrapper = render(() => [
            shown.value ? (
                <VqTableFilter id="users" validOnly={on} initialValues={{ team: 1 }}>
                    <VqTextField name="search" />
                </VqTableFilter>
            ) : (
                <i />
            ),
            <VqDataTable id="users" action="users" headers={headers} />
        ]);
        await settle();
        await wrapper.find("input").setValue("ann");
        await settle();
        shown.value = false;
        await settle();
        expect(urls().slice(1)).toEqual([
            "users?team=1&search=ann&page=1&itemsPerPage=10",
            "users?page=1&itemsPerPage=10"
        ]);
    });

    it("drops a check that is still running when it unmounts", async () => {
        const shown = ref(true);
        const wrapper = render(() => [
            ...(shown.value
                ? [
                      <VqTableFilter id="users" validOnly>
                          <VqTextField name="search" rules={min3} />
                      </VqTableFilter>
                  ]
                : []),
            <VqDataTable id="users" action="users" headers={headers} />
        ]);
        await settle();
        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        await wrapper.find("input").setValue("abcd");
        shown.value = false;
        await settle();
        expect(urls().join()).not.toContain("abcd");
        expect(error).not.toHaveBeenCalled();
        error.mockRestore();
    });
});

describe("VqDataTableItemAction", () => {
    const act = async (listeners: Record<string, unknown>) => {
        const wrapper = render(() => (
            <VqDataTableItemAction action="users" itemId={1} {...listeners} />
        ));
        await wrapper.find("button").trigger("click");
        await flushPromises();
        [...document.querySelectorAll<HTMLElement>(".v-dialog .v-btn")].at(-1)!.click();
        await settle();
    };

    it("emits success with the response", async () => {
        vi.mocked(useAsyncAxios).mockResolvedValue({ message: "Deleted" } as never);
        const onSuccess = vi.fn();
        const onError = vi.fn();
        await act({ onSuccess, onError });
        expect(onSuccess).toHaveBeenCalledTimes(1);
        expect(onSuccess.mock.calls[0]![0].getMessage()).toBe("Deleted");
        expect(onError).not.toHaveBeenCalled();
    });

    it("emits error with what the request threw", async () => {
        const failure = new Error("down");
        vi.mocked(useAsyncAxios).mockRejectedValue(failure);
        const onSuccess = vi.fn();
        const onError = vi.fn();
        await act({ onSuccess, onError });
        expect(onError).toHaveBeenCalledWith(failure);
        expect(onSuccess).not.toHaveBeenCalled();
    });

    it.each([
        [{}, 400],
        [{ VDialog: { maxWidth: 480 } }, 480],
        [{ VqDataTableItemAction: { VDialog: { maxWidth: 520 } } }, 520]
    ])("sizes its dialog from the app's defaults: %j", (defaults, width) => {
        const wrapper = render(() => <VqDataTableItemAction action="users" itemId={1} />, defaults);
        const dialog = wrapper.findComponent(VDialog);
        const style = async () => {
            await wrapper.find("button").trigger("click");
            await flushPromises();
            return document.querySelector<HTMLElement>(".v-dialog .v-overlay__content")!.style
                .maxWidth;
        };
        expect(dialog.exists()).toBe(true);
        return expect(style()).resolves.toBe(`${width}px`);
    });

    it.each([
        ["the attr", { color: "error" }, {}, "text-error"],
        ["the defaults", {}, { VqDataTableItemAction: { color: "warning" } }, "text-warning"],
        ["the library", {}, {}, "text-primary"]
    ])("gives Confirm the button's color, from %s", async (_name, attrs, defaults, name) => {
        const wrapper = render(
            () => <VqDataTableItemAction action="users" itemId={1} {...attrs} />,
            defaults
        );
        const button = wrapper.find("button");
        await button.trigger("click");
        await flushPromises();
        const confirm = [...document.querySelectorAll(".v-dialog .v-btn")].at(-1)!;
        expect(button.classes()).toContain(name);
        expect([...confirm.classList]).toContain(name);
    });

    it("takes a component as its icon", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const Bin = () => <i class="bin" />;
        const wrapper = render(() => <VqDataTableItemAction action="a" itemId={1} icon={Bin} />);
        expect(wrapper.find("button .bin").exists()).toBe(true);
        expect(warn).not.toHaveBeenCalled();
    });

    it("doesn't cap a width set in VDialog's defaults", async () => {
        const wrapper = render(() => <VqDataTableItemAction action="users" itemId={1} />, {
            VDialog: { width: 600 }
        });
        await wrapper.find("button").trigger("click");
        await flushPromises();
        const { style } = document.querySelector<HTMLElement>(".v-dialog .v-overlay__content")!;
        expect([style.width, style.maxWidth]).toEqual(["600px", ""]);
    });
});
