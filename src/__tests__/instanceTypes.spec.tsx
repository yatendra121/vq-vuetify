import { mount, flushPromises } from "@vue/test-utils";
import { describe, expect, expectTypeOf, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia } from "pinia";
import { defineComponent, ref } from "vue";

vi.mock("@qnx/composables/axios", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables/axios")>()),
    useAsyncAxios: vi.fn().mockResolvedValue({ data: { data: [], total: 0 } })
}));

import {
    VqDataTable,
    VqForm,
    VqSubmitBtn,
    VqTextField,
    type VqDataTable as VqDataTableInstance,
    type VqForm as VqFormInstance,
    type VqSubmitBtn as VqSubmitBtnInstance,
    type VqTextField as VqTextFieldInstance
} from "..";

// Each component's same-name type is the instance a template ref holds,
// as `VTextField` is in Vuetify, so `ref<VqTextField>()` types the ref.
describe("component instance types", () => {
    it("are the instance types, with the component's own props", () => {
        expectTypeOf<VqTextFieldInstance["$props"]["name"]>().toEqualTypeOf<string>();
        expectTypeOf<VqDataTableInstance["$props"]["action"]>().toEqualTypeOf<string>();
        expectTypeOf<VqFormInstance["$props"]["action"]>().toEqualTypeOf<string>();
        type IsConstructor<T> = T extends abstract new (...args: any) => any ? true : false;
        expectTypeOf<IsConstructor<VqSubmitBtnInstance>>().toEqualTypeOf<false>();
        expectTypeOf<IsConstructor<VqDataTableInstance>>().toEqualTypeOf<false>();
    });

    it("type what a template ref holds at runtime", async () => {
        const field = ref<VqTextFieldInstance>();
        const table = ref<VqDataTableInstance>();
        const form = ref<VqFormInstance>();
        const button = ref<VqSubmitBtnInstance>();

        const Page = defineComponent(() => () => (
            <div>
                <VqForm ref={form} id="f" action="users">
                    <VqTextField ref={field} name="email" />
                    <VqSubmitBtn ref={button} />
                </VqForm>
                <VqDataTable ref={table} id="t" action="users" />
            </div>
        ));

        mount(Page, { global: { plugins: [createVuetify(), createPinia()] } });
        await flushPromises();

        expect(field.value?.$props.name).toBe("email");
        expect(table.value?.$props.id).toBe("t");
        expect(form.value?.$props.action).toBe("users");
        expect(button.value?.$el).toBeTruthy();
    });
});
