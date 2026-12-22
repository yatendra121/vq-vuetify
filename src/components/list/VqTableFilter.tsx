import {
    computed,
    defineComponent,
    inject,
    mergeProps,
    onBeforeUnmount,
    onMounted,
    provide,
    ref,
    watch,
    type PropType,
    type VNode
} from "vue";
import {
    Form as VeeForm,
    FormContextKey,
    useFormValues,
    type SubmissionHandler
} from "vee-validate";
import { formValidateOnKey } from "../../composables/context";
import { useVqDefaults } from "../../composables/useVqDefaults";
import type { VqValidateOn } from "../../composables/useVqField";
import { useListStore } from "../../stores/list";
import { copyData, isSameData } from "../../utils/equal";
import type { None, OwnComponent, TemplateComponent } from "../../types";

/** Internal — renders inside VqTableFilter's form and gives its values to the list. */
const FilterValuesSync = defineComponent({
    props: {
        listId: {
            type: String,
            required: true
        },
        validOnly: Boolean
    },
    setup(props, { slots }) {
        const form = inject(FormContextKey)!;
        const values = useFormValues();
        const { filters } = useListStore();

        // The form's reactive values object itself, so the list sees every edit without
        // copying. vee-validate keeps that one object for the form's lifetime, resets and
        // setValues included, so nothing needs to replace it. With `valid-only`, a copy of
        // the last values to send.
        const read = () => (props.validOnly ? copyData(values.value) : values.value);
        let sent = read();
        const send = () => {
            filters[props.listId] = sent = read();
        };

        // Registered in setup, not on mount: a list or table placed after the filter
        // sends its first request before the filter would mount, and must see these values.
        filters[props.listId] = sent;
        // Another `id` filters another list.
        watch(
            () => props.listId,
            (id, oldId) => {
                delete filters[oldId];
                filters[id] = sent;
            }
        );

        const watched = () => (props.validOnly ? values.value : undefined);
        // The fields add their starting values as they are created, for the first request.
        onMounted(watch(watched, send, { deep: true, flush: "sync" }));
        let check = 0;
        watch(
            watched,
            async (value, oldValue) => {
                // `valid-only` was turned on or off.
                if (!value || !oldValue) return send();
                const current = ++check;
                // Silent: a field shows its error when its `validate-on` says so.
                const { valid } = await form.validate({ mode: "silent" });
                if (current !== check) return;
                // The starting values are sent as they are, like in the first request, so a
                // reset always reaches the list.
                if ((valid || !form.meta.value.dirty) && !isSameData(values.value, sent)) send();
            },
            { deep: true }
        );
        onBeforeUnmount(() => {
            check++;
            delete filters[props.listId];
        });

        return () => slots.default?.();
    }
});

const tableFilterProps = {
    /** `id` of the `VqDataTable` or `VqList` to filter. */
    id: {
        type: String,
        required: true as const
    },
    /**
     * Sends only valid values: while a field has an error, the table or list keeps the
     * last ones. The starting values are always sent.
     */
    validOnly: {
        type: Boolean,
        default: false
    },
    /**
     * When its fields validate: `"input"` (every change), `"blur"`, or `"submit"` (the
     * default), as on `VqForm`. A field's own `validate-on` wins.
     */
    validateOn: {
        type: String as PropType<VqValidateOn>,
        default: undefined
    }
};

interface TableFilterExposed {
    /** Puts every field back to its starting value, which refetches. */
    reset: () => void;
}

const VqTableFilterImpl = defineComponent({
    name: "VqTableFilter",
    inheritAttrs: false,
    props: tableFilterProps,
    setup(ownProps, { attrs, slots, expose }) {
        const { props, defaults } = useVqDefaults(ownProps);
        const form = ref<{ resetForm: () => void }>();
        provide(
            formValidateOnKey,
            computed(() => props.validateOn)
        );

        // Without an onSubmit, vee-validate falls back to a native form.submit(),
        // so pressing Enter in a filter field would reload the page.
        const noopSubmit = () => {};

        const reset = () => form.value?.resetForm();
        expose({ reset });

        return () => {
            const { onSubmit, ...rest } = attrs;
            return (
                <VeeForm
                    ref={form}
                    {...{ id: `${props.id}_filter` }}
                    {...mergeProps(defaults.value, rest)}
                    onSubmit={(onSubmit as SubmissionHandler | undefined) ?? noopSubmit}
                >
                    <FilterValuesSync
                        listId={props.id}
                        validOnly={props.validOnly}
                        v-slots={slots}
                    />
                </VeeForm>
            );
        };
    }
}) as OwnComponent<typeof tableFilterProps, None, TableFilterExposed>;

/**
 * A form whose field values filter the `VqDataTable` or `VqList` with the same `id`:
 * every change refetches from the first page. Takes vee-validate Form's props.
 */
export const VqTableFilter = VqTableFilterImpl as typeof VqTableFilterImpl &
    TemplateComponent<
        InstanceType<typeof VeeForm>["$props"] & InstanceType<typeof VqTableFilterImpl>["$props"],
        {
            /** The filter's fields. */
            default?: () => VNode[];
        }
    >;
/** The instance a template ref to `VqTableFilter` holds, with `reset()` to put its fields back to their starting values. */
export type VqTableFilter = InstanceType<typeof VqTableFilter>;
