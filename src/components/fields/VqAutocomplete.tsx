import { computed, defineComponent, onMounted, ref, shallowRef, watch, type PropType } from "vue";
import { VAutocomplete } from "vuetify/components";
import { useVqField, vqFieldEmits, vqFieldProps } from "../../composables/useVqField";
import { useVqDefaults } from "../../composables/useVqDefaults";
import { useListFetch } from "../../composables/useListFetch";
import { useServerSearch } from "../../composables/useServerSearch";
import { useVqText } from "../../config/locale";
import { renderLoadError } from "../loadError";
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
         * `items`. Without it, the `items` prop is used. Only the options in the response can
         * be found by typing, unless `server-search` is set.
         */
        action: {
            type: String
        },
        /**
         * Options when there is no `action`, or until its options arrive. With `server-search`,
         * also the options of saved values, so their titles show: `:items="[user.role]"`.
         */
        items: {
            type: Array,
            default: () => []
        },
        /** Extra query values sent to `action`, e.g. `{ active: 1 }`. A change fetches again. */
        params: {
            type: Object as PropType<Record<string, unknown>>,
            default: undefined
        },
        /**
         * Sends the typed text to `action` as `search`, and shows the options the server
         * answers with, for an endpoint that returns only some of them. Selected options stay
         * known when later answers leave them out.
         */
        serverSearch: {
            type: Boolean,
            default: false
        },
        /** Delay in ms before typed text is sent with `server-search`. */
        filterDebounce: {
            type: Number as PropType<number>,
            default: 300
        }
    },
    emits: {
        ...vqFieldEmits,
        "update:modelValue": (_value: any) => true,
        /** Fetching the options from `action` failed. Logged to the console when nothing listens. */
        error: (_error: unknown) => true
    },
    setup(ownProps, { attrs, slots, emit }) {
        const { props, defaults, inner } = useVqDefaults(ownProps, "VqAutocomplete");
        const field = useVqField(props, attrs);
        const text = useVqText();
        const loading = ref(false);
        const error = shallowRef<unknown>();
        const fetchedItems = shallowRef<unknown[]>();
        // `?? []`: a `null` prop (`:items="null"`) gets no default from Vue.
        const options = computed(
            () => (props.action && fetchedItems.value) || (props.items ?? [])
        );

        const { fetchPage, abort } = useListFetch(loading, (e) => {
            error.value = e;
            // Options of another search would pass for matches of this one.
            if (props.serverSearch) fetchedItems.value = [];
            emit("error", e);
        });
        const search = useServerSearch({
            enabled: () => props.serverSearch && !!props.action,
            delay: () => props.filterDebounce,
            value: () => field.value.value,
            options: () => options.value,
            givenItems: () => props.items ?? [],
            attr: (name, kebab) =>
                attrs[name] ??
                attrs[kebab] ??
                defaults.value[name] ??
                inner("VAutocomplete")[name],
            onSearch: () => fetchItems()
        });
        const fetchItems = async () => {
            if (!props.action) {
                abort();
                return;
            }
            await fetchPage(
                {
                    action: props.action,
                    params: { ...props.params, ...search.params() }
                },
                (res) => {
                    error.value = undefined;
                    fetchedItems.value = res.items;
                }
            );
        };

        onMounted(fetchItems);
        // Another endpoint's options are not valid choices here, even if its fetch fails.
        watch([() => props.action, () => JSON.stringify(props.params ?? {})], () => {
            fetchedItems.value = undefined;
            error.value = undefined;
            fetchItems();
        });

        // Above the options, not in `no-data`: a failed search still has the selected ones.
        const errorSlots = () => ({
            "prepend-item": () => [
                slots["prepend-item"]?.(),
                renderLoadError(text, undefined, error.value, fetchItems)
            ],
            "no-data": () => []
        });

        return () => (
            <VAutocomplete
                {...defaults.value}
                {...search.bindings()}
                loading={loading.value}
                modelValue={field.value.value}
                onUpdate:modelValue={field.update}
                onUpdate:focused={field.onFocused}
                errorMessages={field.errorMessages()}
                items={[...search.unlisted(), ...options.value]}
                v-slots={error.value === undefined ? slots : { ...slots, ...errorSlots() }}
                {...field.inputAttrs()}
                // Nothing to choose from yet isn't "No data available".
                {...(loading.value && { noDataText: "$vuetify.dataIterator.loadingText" })}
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
