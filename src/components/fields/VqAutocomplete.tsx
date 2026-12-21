import { computed, defineComponent, onMounted, ref, watch, type PropType } from "vue";
import { VAutocomplete } from "vuetify/components";
import { useVqField, vqFieldEmits, vqFieldProps } from "../../composables/useVqField";
import { useVqDefaults } from "../../composables/useVqDefaults";
import { useListFetch } from "../../composables/useListFetch";
import type { ComponentInstance } from "../../types";

const VqAutocompleteImpl = defineComponent({
    name: "VqAutocomplete",
    // Attrs are spread by hand onto the inner component, after the bindings.
    inheritAttrs: false,
    props: {
        ...vqFieldProps,
        // Untyped, as VAutocomplete's own `v-model` is: its value depends on `item-value`,
        // `return-object` and `multiple`, which its generic type can't follow here.
        modelValue: {
            type: null as unknown as PropType<any>,
            default: undefined
        },
        /**
         * URL the options are fetched from (on mount and when it changes). The response is
         * `{ data: Item[] }` or `{ data: { data: Item[] } }`, and those items are used as
         * `items`. Without it, the `items` prop is used.
         */
        action: {
            type: String
        },
        /** Options when there is no `action`. */
        items: {
            type: Array,
            default: () => []
        }
    },
    emits: {
        ...vqFieldEmits,
        "update:modelValue": (_value: any) => true,
        /** Fetching the options from `action` failed. Logged to the console when nothing listens. */
        error: (_error: unknown) => true
    },
    setup(ownProps, { attrs, slots, emit }) {
        const { props, defaults } = useVqDefaults(ownProps, "VqAutocomplete");
        const field = useVqField(props, attrs);
        const fetchedItems = ref<unknown[]>();
        // `?? []`: a `null` prop (`:items="null"`) gets no default from Vue.
        const items = computed(() => (props.action && fetchedItems.value) || (props.items ?? []));
        const loading = ref(false);

        const { fetchPage, abort } = useListFetch(loading, (e) => emit("error", e));
        const fetchItems = async () => {
            if (!props.action) {
                abort();
                return;
            }
            await fetchPage({ action: props.action }, (res) => (fetchedItems.value = res.items));
        };

        onMounted(fetchItems);
        // Another endpoint's options are not valid choices here, even if its fetch fails.
        watch(
            () => props.action,
            () => {
                fetchedItems.value = undefined;
                fetchItems();
            }
        );

        return () => (
            <VAutocomplete
                {...defaults.value}
                loading={loading.value}
                modelValue={field.value.value}
                onUpdate:modelValue={field.update}
                onUpdate:focused={field.onFocused}
                errorMessages={field.errorMessages()}
                items={items.value}
                v-slots={slots}
                {...field.inputAttrs()}
            />
        );
    }
});

/**
 * A `v-autocomplete` bound to the form field `name`: it shows the field's value and its
 * validation error. Takes every VAutocomplete prop, event and slot.
 */
// VAutocomplete is generic, so the field type can't be built from it: its constructor
// would hide this component's own props. Its `v-model` is untyped in Vuetify too.
export const VqAutocomplete = VqAutocompleteImpl as typeof VqAutocompleteImpl &
    typeof VAutocomplete;
/** The instance a template ref to `VqAutocomplete` holds. */
export type VqAutocomplete = ComponentInstance<typeof VqAutocompleteImpl>;
