import { computed, defineComponent, onMounted, shallowRef, watch, type PropType } from "vue";
import { VAutocomplete } from "vuetify/components";
import { objectToQueryString } from "@qnx/composables";
import { useVqField, vqFieldProps, type VqFieldMethods } from "../../composables/useVqField";
import { useVqDefaults } from "../../composables/useVqDefaults";
import { useListFetch } from "../../composables/useListFetch";
import { useServerSearch } from "../../composables/useServerSearch";
import { useVqText } from "../../config/locale";
import { renderLoadError } from "../loadError";
import type { EmitsOf, OwnComponent } from "../../types";

const autocompleteProps = {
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
        type: [Number, String] as PropType<number | string>,
        default: 300
    }
};

interface AutocompleteEvents {
    /** The field's value changed, from the input or from the form. */
    "onUpdate:modelValue"?: (value: any) => any;
    /** Fetching the options from `action` failed. Logged to the console when nothing listens. */
    onError?: (error: unknown) => any;
}
const autocompleteEmits: EmitsOf<AutocompleteEvents> = {
    "update:modelValue": () => true,
    error: () => true
};

const VqAutocompleteImpl = defineComponent({
    name: "VqAutocomplete",
    // Attrs are spread by hand onto the inner component, after the bindings.
    inheritAttrs: false,
    props: { ...vqFieldProps, ...autocompleteProps },
    emits: autocompleteEmits,
    setup(ownProps, { attrs, slots, emit, expose }) {
        const { props, defaults, given, nested } = useVqDefaults(ownProps);
        const field = useVqField(props, attrs);
        expose(field.exposed);
        const text = useVqText();
        const fetchedItems = shallowRef<unknown[]>();
        // `?? []`: a `null` prop (`:items="null"`) gets no default from Vue.
        const options = computed(() => (props.action && fetchedItems.value) || (props.items ?? []));

        const { loading, error, fetchPage, abort } = useListFetch((e) => {
            // Options of another search would pass for matches of this one.
            if (props.serverSearch) fetchedItems.value = [];
            emit("error", e);
        });
        const search = useServerSearch({
            enabled: () => props.serverSearch && !!props.action,
            delay: () => Number(props.filterDebounce),
            value: () => field.value.value,
            options: () => options.value,
            givenItems: () => props.items ?? [],
            given: (prop) => given("VAutocomplete", prop),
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
                (res) => (fetchedItems.value = res.items)
            );
        };

        onMounted(fetchItems);
        // Another endpoint's options are not valid choices here, even if its fetch fails.
        watch([() => props.action, () => objectToQueryString(props.params ?? {})], () => {
            fetchedItems.value = undefined;
            error.value = undefined;
            fetchItems();
        });

        // Above the options, not in `no-data`: a failed search still has the selected ones.
        const errorSlots = () => ({
            "prepend-item": () => [
                slots["prepend-item"]?.(),
                renderLoadError(text, undefined, error.value, fetchItems, nested("VBtn"))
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
}) as OwnComponent<
    Omit<typeof vqFieldProps, "modelValue"> & typeof autocompleteProps,
    AutocompleteEvents,
    VqFieldMethods
>;

/**
 * A `v-autocomplete` bound to the form field `name`: it shows the field's value and its
 * validation error. Takes every VAutocomplete prop, event and slot.
 */
// VAutocomplete is generic, so the field type can't be built from it: its constructor
// would hide this component's own props. Its `v-model` is untyped in Vuetify too.
export const VqAutocomplete = VqAutocompleteImpl as typeof VqAutocompleteImpl &
    typeof VAutocomplete;
/** The instance a template ref to `VqAutocomplete` holds. */
export type VqAutocomplete = InstanceType<typeof VqAutocomplete>;
