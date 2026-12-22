import {
    computed,
    defineComponent,
    nextTick,
    onBeforeUnmount,
    PropType,
    ref,
    useId,
    watch,
    type Component
} from "vue";
import {
    VBtn,
    VCard,
    VCardActions,
    VCardText,
    VCardTitle,
    VDialog,
    VSpacer,
    VTooltip
} from "vuetify/components";
import { readErrorResponse, useAsyncAxios, type ApiResponse, type ApiResponseValue } from "@qnx/composables";
import { useMessageInstance } from "../../composables/useMessageInstance";
import { injectTableListId } from "../../composables/context";
import { useListFilterStore } from "../../stores/listFilter";
import { isAbortError } from "../../utils/abort";
import { isResponseBody, toApiResponse } from "../../utils/apiResponse";
import { useVqText } from "../../config/locale";
import { useVqDefaults } from "../../composables/useVqDefaults";
import type { ComponentInstance, HttpMethod, TemplateComponent } from "../../types";

type VBtnProps = ComponentInstance<typeof VBtn>["$props"];
/** Vuetify's icon value, whose own type it doesn't export. */
type Icon = string | (string | [path: string, opacity: number])[] | Component;
type VDialogProps = ComponentInstance<typeof VDialog>["$props"];

// The mdiDelete path, inlined so the component doesn't need @mdi/js installed. `svg:` makes
// Vuetify draw it as an SVG whatever icon set the app uses, such as the default mdi font.
const DELETE_ICON =
    "svg:M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z";

const VqDataTableItemActionImpl = defineComponent({
    name: "VqDataTableItemAction",
    // Attrs go to the trigger button, which renders inside the tooltip's slot.
    inheritAttrs: false,
    props: {
        /** Title of the confirmation dialog. Defaults to the locale's `confirmTitle`. */
        title: {
            type: String as PropType<string>,
            default: undefined
        },
        /** Text of the confirmation dialog. Defaults to the locale's `confirmDeleteDescription`. */
        description: {
            type: String as PropType<string>,
            default: undefined
        },
        /** URL of the request; `/{itemId}` is appended to its path. */
        action: {
            type: String as PropType<string>,
            required: true
        },
        /** HTTP method of the request. Set it, with `icon` and `tooltip`, for an action other than delete. */
        method: {
            type: String as PropType<HttpMethod>,
            default: "DELETE"
        },
        /** Icon of the button, in any form Vuetify takes one. Defaults to a delete icon. */
        icon: {
            type: [String, Array, Object, Function] as PropType<Icon>,
            default: DELETE_ICON
        },
        /** Id of the row, appended to `action`. */
        itemId: {
            type: [String, Number] as PropType<string | number>,
            required: true
        },
        /** Tooltip and accessible label of the button. Defaults to the locale's `deleteTooltip`. */
        tooltip: {
            type: String as PropType<string>,
            default: undefined
        },
        /**
         * `id` of the `VqDataTable` or `VqList` to reload once the request succeeds.
         * Defaults to the table or list the button is in.
         */
        id: {
            type: String as PropType<string>,
            default: undefined
        },
        /**
         * Props for the confirmation VDialog, such as `{ maxWidth: 600 }`. It is 400px wide
         * unless these, or the app's `defaults: { VDialog }`, set a width.
         */
        dialogProps: {
            type: Object as PropType<VDialogProps>
        }
    },
    emits: {
        /** The request succeeded. The table or list is about to reload. */
        success: (_response: ApiResponse) => true,
        /** The request failed, with what it threw, usually an AxiosError. Its message is shown either way. */
        error: (_error: unknown) => true
    },
    setup(ownProps, { attrs, emit }) {
        const useMessage = useMessageInstance();
        // Resolved in setup: once the request returns, the active Pinia may belong to another app.
        const filterStore = useListFilterStore();
        const enclosingListId = injectTableListId();
        const text = useVqText();
        const { props, defaults, inner } = useVqDefaults(ownProps, "VqDataTableItemAction", {
            color: "primary",
            variant: "text",
            // 36px, so it fits a compact table row without making it taller.
            density: "comfortable"
        });

        const dialog = ref(false);
        const loading = ref(false);
        const ids = useId();
        const titleId = `${ids}-title`;
        const descriptionId = `${ids}-description`;
        // The button that opened the dialog, from its click.
        let opener: HTMLElement | undefined;

        // VDialog gives focus back only to an activator; this one opens through v-model.
        // Unless the user moved focus elsewhere (clicked another field), it goes back to
        // the button, so a keyboard user carries on from the row they were on.
        watch(dialog, (open) => {
            if (open) return;
            // Read before the dialog's content goes.
            const content = document.getElementById(titleId)?.closest('[role="alertdialog"]');
            nextTick(() => {
                const active = document.activeElement;
                const lost = !active || active === document.body || !!content?.contains(active);
                if (lost && opener?.isConnected) opener.focus();
            });
        });
        let abortController: AbortController | undefined;
        onBeforeUnmount(() => abortController?.abort());

        const dialogTitle = computed(() => props.title ?? text("confirmTitle"));
        const dialogDescription = computed(
            () => props.description ?? text("confirmDeleteDescription")
        );
        const tooltipText = computed(() => props.tooltip ?? text("deleteTooltip"));

        // 400px, unless the app sizes its dialogs with `defaults: { VDialog }`.
        const maxWidth = () => {
            const { width, maxWidth } = inner("VDialog");
            return (width ?? maxWidth) == null ? 400 : undefined;
        };

        const onConfirm = () => {
            // VBtn's loading state doesn't block clicks; don't repeat the request.
            if (loading.value) return;
            loading.value = true;
            abortController = new AbortController();
            // Encoded: an id such as `a/b` or `x?y` is one path segment.
            // It goes at the end of the path, before a query the action may have.
            const id = encodeURIComponent(String(props.itemId));
            const url = props.action.replace(/(?=\?|$)/, `/${id}`);
            useAsyncAxios<ApiResponseValue>(url, {
                method: props.method,
                signal: abortController.signal
            })
                .then((res) => {
                    const response = toApiResponse(res);
                    const message = response.getMessage();
                    if (message) useMessage.success(message);
                    dialog.value = false;
                    // Read now, so a changed `id` reloads the table it names today.
                    const listId = props.id ?? enclosingListId?.value;
                    if (listId) {
                        // A deleted row can't stay selected.
                        if (props.method.toUpperCase() === "DELETE") {
                            filterStore.markRemoved(`${listId}_filter`, props.itemId);
                        }
                        filterStore.setReloadValue(`${listId}_filter`, true);
                    }
                    emit("success", response);
                })
                .catch((err) => {
                    if (isAbortError(err)) return;
                    let message: string | undefined;
                    try {
                        const { data } = readErrorResponse(err);
                        if (isResponseBody(data)) {
                            const body = toApiResponse(data);
                            message =
                                body.getError() || body.getMessage() || text("submitErrorMessage");
                        }
                    } catch {
                        // No error body to read, such as a network error or a 5xx page.
                    }
                    useMessage.error(message || text("requestErrorMessage"));
                    emit("error", err);
                })
                .finally(() => {
                    loading.value = false;
                });
        };

        return () => (
            <>
                <VTooltip text={tooltipText.value}>
                    {{
                        activator: ({
                            props: tooltipProps
                        }: {
                            props: Record<string, unknown>;
                        }) => (
                            <VBtn
                                {...tooltipProps}
                                {...defaults.value}
                                icon={props.icon as VBtnProps["icon"]}
                                aria-label={tooltipText.value}
                                aria-haspopup="dialog"
                                {...{
                                    onClick: (event: MouseEvent) => {
                                        opener = event.currentTarget as HTMLElement;
                                        dialog.value = true;
                                    }
                                }}
                                {...attrs}
                            />
                        )
                    }}
                </VTooltip>
                <VDialog
                    v-model={dialog.value}
                    maxWidth={maxWidth()}
                    // A confirmation of a destructive action: read at once, named by its
                    // title and described by its text.
                    {...{
                        role: "alertdialog",
                        "aria-labelledby": titleId,
                        "aria-describedby": descriptionId
                    }}
                    {...props.dialogProps}
                    persistent={loading.value || props.dialogProps?.persistent}
                >
                    <VCard>
                        <VCardTitle {...({ id: titleId } as Record<string, unknown>)}>
                            {dialogTitle.value}
                        </VCardTitle>
                        <VCardText {...({ id: descriptionId } as Record<string, unknown>)}>
                            {dialogDescription.value}
                        </VCardText>
                        <VCardActions>
                            <VSpacer />
                            <VBtn
                                variant="text"
                                disabled={loading.value}
                                text={text("cancel")}
                                {...{ onClick: () => (dialog.value = false) }}
                            />
                            <VBtn
                                color={(attrs.color as string | undefined) ?? defaults.value.color}
                                loading={loading.value}
                                text={text("confirm")}
                                {...{ onClick: onConfirm }}
                            />
                        </VCardActions>
                    </VCard>
                </VDialog>
            </>
        );
    }
});

/**
 * An icon button for a table row that asks for confirmation, then sends a request for
 * the row (`{action}/{itemId}`), shows the response message and reloads the table it is
 * in (or the one `id` names).
 * Other attrs go to the button, so VBtn's props (`color`, `size`, `variant`, ...) are
 * suggested; it has no slots.
 */
export const VqDataTableItemAction = VqDataTableItemActionImpl as typeof VqDataTableItemActionImpl &
    TemplateComponent<
        Omit<VBtnProps, "icon"> & ComponentInstance<typeof VqDataTableItemActionImpl>["$props"],
        Record<never, never>
    >;
/** The instance a template ref to `VqDataTableItemAction` holds. */
export type VqDataTableItemAction = ComponentInstance<typeof VqDataTableItemActionImpl>;

/** @deprecated Renamed to `VqDataTableItemAction`, spelled like `VqDataTable`. */
// Typed by reference, so the declarations don't spell out every VBtn prop a second time.
export const VqDatatableItemAction: typeof VqDataTableItemAction = VqDataTableItemAction;
/** @deprecated Renamed to `VqDataTableItemAction`. */
export type VqDatatableItemAction = VqDataTableItemAction;
