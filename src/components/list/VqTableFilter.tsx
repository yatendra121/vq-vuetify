import { computed, defineComponent, onBeforeUnmount, PropType, watch, type VNode } from "vue";
import { Form as VeeForm, useFormValues, type SubmissionHandler } from "vee-validate";
import { useListFilterStore } from "../../stores/listFilter";
import type { Form as VeeFormType } from "vee-validate";
import type { ComponentInstance, TemplateComponent } from "../../types";

/**
 * Internal — renders inside VqTableFilter's form and keeps the filter store's entry for
 * the list in step with the form's values.
 */
const FilterValuesSync = defineComponent({
    props: {
        filterKey: {
            type: String,
            required: true
        }
    },
    setup(props, { slots }) {
        const values = useFormValues();
        const store = useListFilterStore();

        // Registered in setup, not on mount: a list or table placed after the filter
        // sends its first request before the filter would mount, and must see these values.
        // The entry holds the form's reactive values object, so the list sees every edit
        // without copying; only another object (another form context) is stored again.
        store.addFilter(props.filterKey, values.value);
        watch(values, (newValues) => store.updateValues(props.filterKey, newValues));
        // Another `id` filters another list: move the values to its entry.
        watch(
            () => props.filterKey,
            (key, oldKey) => {
                store.removeFilter(oldKey);
                store.addFilter(key, values.value);
            }
        );
        onBeforeUnmount(() => store.removeFilter(props.filterKey));

        return () => slots.default?.();
    }
});

const VqTableFilterImpl = defineComponent({
    name: "VqTableFilter",
    inheritAttrs: false,
    props: {
        /** `id` of the `VqDataTable` or `VqList` to filter. */
        id: {
            type: String as PropType<string>,
            required: true
        }
    },
    setup(props, { attrs, slots }) {
        const filterKey = computed(() => `${props.id}_filter`);

        // Without an onSubmit, vee-validate falls back to a native form.submit(),
        // so pressing Enter in a filter field would reload the page.
        const noopSubmit = () => {};

        return () => {
            const { onSubmit, ...rest } = attrs;
            return (
                <VeeForm
                    {...{ id: filterKey.value }}
                    {...rest}
                    onSubmit={(onSubmit as SubmissionHandler | undefined) ?? noopSubmit}
                >
                    <FilterValuesSync filterKey={filterKey.value} v-slots={slots} />
                </VeeForm>
            );
        };
    }
});

/**
 * A form whose field values filter the `VqDataTable` or `VqList` with the same `id`:
 * every change refetches from the first page. Takes vee-validate Form's props.
 */
export const VqTableFilter = VqTableFilterImpl as typeof VqTableFilterImpl &
    TemplateComponent<
        ComponentInstance<typeof VeeFormType>["$props"] &
            ComponentInstance<typeof VqTableFilterImpl>["$props"],
        { default?: () => VNode[] }
    >;
/** The instance a template ref to `VqTableFilter` holds. */
export type VqTableFilter = ComponentInstance<typeof VqTableFilterImpl>;
