import { mount, flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia } from "pinia";
import { defineComponent, provide, type App } from "vue";
import { axiosInstanceKey, provideAxiosInstance, setAxiosInstance } from "@qnx/composables/axios";
import type { AxiosInstance } from "axios";
import { VqDataTable, VqDataTableItemAction, VqForm, VqList } from "..";

const page = { data: [{ id: 1, name: "Ann" }], total: 1 };
const fakeInstance = () => vi.fn(async () => ({ data: page })) as unknown as AxiosInstance;
const urls = (instance: AxiosInstance) => vi.mocked(instance).mock.calls.map(([url]) => url);

// The components send from watchers and click handlers, where `useAsyncAxios` alone
// can't see a provided instance. They find it in setup instead.
describe("the axios instance an app provides", () => {
    const global = () => ({ plugins: [createVuetify(), createPinia()] });

    afterEach(() => {
        document.body.innerHTML = "";
        setAxiosInstance({});
    });

    it("sends the table's and the list's pages", async () => {
        const instance = fakeInstance();
        const fallback = fakeInstance();
        setAxiosInstance(fallback);
        mount(
            () => (
                <div>
                    <VqDataTable action="users" headers={[{ title: "Name", key: "name" }]} />
                    <VqList action="posts" />
                </div>
            ),
            {
                global: {
                    plugins: [
                        ...global().plugins,
                        { install: (app: App) => void provideAxiosInstance(app, instance) }
                    ]
                }
            }
        );
        await flushPromises();
        expect(urls(instance).sort()).toEqual([
            "posts?page=1&page_size=10",
            "users?page=1&itemsPerPage=10"
        ]);
        expect(fallback).not.toHaveBeenCalled();
    });

    it("submits the form and sends the row action, from a component's provide too", async () => {
        const instance = fakeInstance();
        const Provider = defineComponent({
            setup(_, { slots }) {
                provide(axiosInstanceKey, instance);
                return () => slots.default?.();
            }
        });
        const wrapper = mount(
            () => (
                <Provider>
                    <VqForm action="users" initialValues={{ name: "Ann" }} />
                    <VqDataTableItemAction action="users" itemId={7} />
                </Provider>
            ),
            { global: global(), attachTo: document.body }
        );
        await wrapper.find("form").trigger("submit");
        await flushPromises();
        expect(vi.mocked(instance)).toHaveBeenCalledWith(
            "users",
            expect.objectContaining({ method: "POST", data: { name: "Ann" } })
        );

        await wrapper.find(".v-btn").trigger("click");
        await flushPromises();
        const confirm = [...document.querySelectorAll<HTMLElement>(".v-dialog .v-btn")].pop()!;
        confirm.click();
        await flushPromises();
        expect(urls(instance)).toContain("users/7");
    });
});
