import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { expect, it } from "vitest";
import { createVuetify } from "vuetify";
import { VqCheckbox, VqForm, VqTextField } from "../../..";

// vee-validate 4.12 drops it: the reason for the minimum version.
it("reset keeps a field's own starting value when initial-values leave it out", async () => {
    const wrapper = mount(
        () => (
            <VqForm action="users" initialValues={{ name: "Ann" }}>
                <VqTextField name="name" />
                <VqCheckbox name="active" />
            </VqForm>
        ),
        { global: { plugins: [createVuetify(), createPinia()] } }
    );
    await flushPromises();
    const form = wrapper.findComponent(VqForm).vm as unknown as VqForm;
    await wrapper.find("input[type=checkbox]").setValue(true);
    expect(form.values).toEqual({ name: "Ann", active: true });
    form.reset();
    await flushPromises();
    expect(form.values).toEqual({ name: "Ann", active: false });
});
