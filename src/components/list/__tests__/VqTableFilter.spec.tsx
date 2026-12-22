import { mount, flushPromises } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { createPinia } from "pinia";
import { ref } from "vue";

vi.mock("@qnx/composables", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@qnx/composables")>()),
    useAsyncAxios: vi.fn()
}));

import { useAsyncAxios } from "@qnx/composables";
import { VqDataTable } from "../VqDataTable";
import { VqTableFilter } from "../VqTableFilter";
import { VqTextField } from "../../fields/VqTextField";

const request = vi.mocked(useAsyncAxios);
const lastUrl = () => decodeURIComponent(request.mock.calls.at(-1)![0]);

describe("VqTableFilter", () => {
    beforeEach(() => {
        request.mockReset();
        request.mockResolvedValue({ data: [{ id: 1 }], total: 1 } as never);
    });

    const mountPair = async () => {
        const show = ref({ filter: true, table: true });
        const wrapper = mount(
            () => (
                <div>
                    {show.value.filter && (
                        <VqTableFilter id="users">
                            <VqTextField name="q" />
                        </VqTableFilter>
                    )}
                    {show.value.table && <VqDataTable id="users" action="users" />}
                </div>
            ),
            { global: { plugins: [createVuetify(), createPinia()] } }
        );
        await flushPromises();
        return { wrapper, show };
    };

    it("renders a form with the id `${id}_filter`", async () => {
        const { wrapper } = await mountPair();
        expect(wrapper.find("form").attributes("id")).toBe("users_filter");
    });

    it("sends its values with the table's requests until it unmounts", async () => {
        const { wrapper, show } = await mountPair();
        await wrapper.find("input").setValue("ann");
        await flushPromises();
        expect(lastUrl()).toContain("q=ann");

        show.value.filter = false;
        await flushPromises();
        expect(request).toHaveBeenCalledTimes(3);
        expect(lastUrl()).not.toContain("q=");
    });

    it("keeps its values for a table that mounts again", async () => {
        const { wrapper, show } = await mountPair();
        await wrapper.find("input").setValue("ann");
        show.value.table = false;
        await flushPromises();
        request.mockClear();

        show.value.table = true;
        await flushPromises();
        expect(request).toHaveBeenCalledTimes(1);
        expect(lastUrl()).toContain("q=ann");
    });
});
