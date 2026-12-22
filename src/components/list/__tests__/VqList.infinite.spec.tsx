import { mount, flushPromises } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { VInfiniteScroll } from "vuetify/components";
import { createPinia, setActivePinia, type Pinia } from "pinia";
import { defineComponent, onMounted, ref } from "vue";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import { VqList } from "../VqList";
import type { VqListSlotProps } from "../VqList";

const page = (n: number, total: number) => ({
    data: Array.from({ length: n }, (_, i) => ({ id: i })),
    total
});
const urls = () => vi.mocked(useAsyncAxios).mock.calls.map(([url]) => String(url));

describe("VqList paging", () => {
    const vuetify = createVuetify();
    let pinia: Pinia;
    const global = () => ({ plugins: [vuetify, pinia] });

    beforeEach(() => {
        pinia = createPinia();
        setActivePinia(pinia);
        vi.mocked(useAsyncAxios).mockReset();
    });

    it("renders the load-more slot below the list, where the button goes", async () => {
        vi.mocked(useAsyncAxios).mockResolvedValue(page(2, 9) as never);
        const wrapper = mount(VqList, {
            props: { action: "posts" },
            slots: { "load-more": () => <span class="mine">more</span> },
            global: global()
        });
        await flushPromises();
        expect(wrapper.find(".v-list .mine").exists()).toBe(false);
        expect(wrapper.find(".v-list + .mine").exists()).toBe(true);
    });

    describe("loadMore()", () => {
        const mountList = async () => {
            let slot!: VqListSlotProps;
            const wrapper = mount(VqList, {
                props: { action: "posts", itemsPerPage: 2 },
                slots: { default: (p: VqListSlotProps) => ((slot = p), []) },
                global: global()
            });
            await flushPromises();
            return { wrapper, loadMore: () => slot.loadMore() };
        };

        it("resolves to ok, then empty once every item is loaded", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page(2, 3) as never);
            const { loadMore } = await mountList();
            vi.mocked(useAsyncAxios).mockResolvedValue(page(1, 3) as never);
            expect(await loadMore()).toBe("empty");
            expect(await loadMore()).toBe("empty");
            expect(urls()).toHaveLength(2);
        });

        it("resolves to ok while more remain", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page(2, 9) as never);
            const { loadMore } = await mountList();
            expect(await loadMore()).toBe("ok");
        });

        it("resolves to error when the request fails, and retries the same page", async () => {
            const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
            vi.mocked(useAsyncAxios).mockResolvedValue(page(2, 9) as never);
            const { loadMore } = await mountList();
            vi.mocked(useAsyncAxios).mockRejectedValueOnce(new Error("down") as never);
            expect(await loadMore()).toBe("error");
            expect(await loadMore()).toBe("ok");
            expect(
                urls()
                    .slice(1)
                    .map((u) => u.match(/page=\d/)![0])
            ).toEqual(["page=2", "page=2"]);
            errorSpy.mockRestore();
        });

        it("waits for the page in flight instead of sending another", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page(2, 4) as never);
            const { loadMore } = await mountList();
            // Both know what that page brought: the end of the list.
            expect(await Promise.all([loadMore(), loadMore()])).toEqual(["empty", "empty"]);
            expect(urls()).toHaveLength(2);
        });

        it("called while the parent mounts, joins the first load", async () => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page(2, 9) as never);
            const list = ref<VqList>();
            const Parent = defineComponent({
                setup() {
                    onMounted(() => list.value!.loadMore());
                    return () => <VqList ref={list} action="posts" itemsPerPage={2} />;
                }
            });
            mount(Parent, { global: global() });
            await flushPromises();
            expect(urls()).toEqual(["posts?page=1&itemsPerPage=2"]);
        });
    });

    describe("infinite", () => {
        const mountInfinite = async (props: Record<string, unknown> = {}, slots = {}) => {
            vi.mocked(useAsyncAxios).mockResolvedValue(page(2, 4) as never);
            const wrapper = mount(VqList, {
                props: { action: "posts", itemsPerPage: 2, infinite: true, ...props },
                slots,
                global: global()
            });
            await flushPromises();
            return wrapper;
        };
        const load = async (wrapper: Awaited<ReturnType<typeof mountInfinite>>) => {
            const done = vi.fn();
            wrapper.findComponent(VInfiniteScroll).vm.$emit("load", { side: "end", done });
            await flushPromises();
            return done;
        };

        it("wraps the list in VInfiniteScroll, without a load-more button", async () => {
            const wrapper = await mountInfinite({ infiniteProps: { height: 300 } });
            const scroll = wrapper.findComponent(VInfiniteScroll);
            expect(scroll.find(".v-list").exists()).toBe(true);
            expect(scroll.props("height")).toBe(300);
            expect(wrapper.findAll(".v-btn")).toHaveLength(0);
        });

        it("keeps the list at full height, so the VInfiniteScroll is what scrolls", async () => {
            // VList is `overflow: auto`: shrunk to the scroll's height, it would scroll
            // itself, leaving the end in view and loading every page at once.
            const wrapper = await mountInfinite({
                infiniteProps: { height: 300 },
                style: "color: red"
            });
            const style = (wrapper.find(".v-list").element as HTMLElement).style;
            expect(style.flexShrink).toBe("0");
            expect(style.color).toBe("red");

            const plain = mount(VqList, { props: { action: "posts" }, global: global() });
            await flushPromises();
            expect((plain.find(".v-list").element as HTMLElement).style.flexShrink).toBe("");
        });

        it("loads the next page on load and reports its status to done", async () => {
            const wrapper = await mountInfinite();
            expect(await load(wrapper)).toHaveBeenCalledWith("empty");
            expect(urls()[1]).toContain("page=2");
        });

        it("resets the scroll when the list restarts from the first page", async () => {
            const list = ref<VqList>();
            vi.mocked(useAsyncAxios).mockResolvedValue(page(2, 2) as never);
            const wrapper = mount(
                () => <VqList ref={list} action="posts" itemsPerPage={2} infinite />,
                {
                    global: global()
                }
            );
            await flushPromises();
            const reset = vi.spyOn(wrapper.findComponent(VInfiniteScroll).vm as any, "reset");
            await list.value!.reload();
            expect(reset).toHaveBeenCalled();
        });

        it("offers a retry button after an error, and takes VqList's loading/empty/error slots", async () => {
            const wrapper = await mountInfinite();
            const onClick = vi.fn();
            const errorSlot = wrapper.findComponent(VInfiniteScroll).vm.$slots.error!;
            const retry = mount(() => errorSlot({ side: "end", props: { onClick } }), {
                global: global()
            });
            expect(retry.text()).toContain("Retry");
            await retry.find(".v-btn").trigger("click");
            expect(onClick).toHaveBeenCalled();

            const custom = await mountInfinite(
                {},
                { empty: () => <p>No more posts</p>, loading: () => <p>One moment</p> }
            );
            const { empty, loading } = custom.findComponent(VInfiniteScroll).vm.$slots;
            expect(mount(() => empty!({ side: "end", props: {} })).text()).toBe("No more posts");
            expect(mount(() => loading!({ side: "end", props: {} })).text()).toBe("One moment");
        });
    });
});
