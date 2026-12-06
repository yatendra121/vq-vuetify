import { computed, defineComponent, onMounted, ref, toRef, watch } from "vue";
import { VAutocomplete } from "vuetify/components";
import { useVqField } from "../../composables/useVqField";
import { useListFetch } from "../../composables/useListFetch";
import type { ComponentInstance } from "../../types";

const VqAutocompleteImpl = defineComponent({
    name: "VqAutocomplete",
    // Attrs are spread by hand onto the inner component, after the bindings.
    inheritAttrs: false,
    props: {
        /** Path of the field in the enclosing form's values, e.g. `email` or `address.city`. */
        name: {
            type: String,
            required: true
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
        /** Fetching the options from `action` failed. */
        error: (_error: unknown) => true
    },
    setup(props, { attrs, slots, emit }) {
        const { value, errorMessage } = useVqField(toRef(props, "name"));

        const updateModelValue = (val: unknown) => {
            value.value = val;
        };
        const fetchedItems = ref<unknown[]>();
        const items = computed(() => (props.action && fetchedItems.value) || props.items);
        const loading = ref(false);

        const { fetchPage, abort } = useListFetch(loading, (e) => emit("error", e));
        const fetchItems = async () => {
            if (!props.action) {
                abort();
                return;
            }
            const res = await fetchPage(props.action);
            if (res) fetchedItems.value = res.items;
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
                loading={loading.value}
                modelValue={value.value}
                onUpdate:modelValue={updateModelValue}
                errorMessages={errorMessage.value}
                items={items.value}
                v-slots={slots}
                {...attrs}
            />
        );
    }
});

/**
 * A `v-autocomplete` bound to the form field `name`: it shows the field's value and its
 * validation error. Takes every VAutocomplete prop, event and slot.
 */
export const VqAutocomplete = VqAutocompleteImpl as typeof VqAutocompleteImpl & typeof VAutocomplete;
/** The instance a template ref to `VqAutocomplete` holds. */
export type VqAutocomplete = ComponentInstance<typeof VqAutocompleteImpl>;
