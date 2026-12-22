import { ref } from "vue";
import { defineStore } from "pinia";

/** The state of a mounted form that its `VqSubmitBtn`s show, inside it or not. */
interface FormState {
    /** Its request is running. */
    busy: boolean;
    disabled: boolean;
}

/** The mounted VqForm / useVqForm forms, by id. */
// Top-level calls are marked pure, so a bundler drops the stores an app never uses.
export const useFormStore = /* @__PURE__ */ defineStore("form_data_lib", () => ({
    forms: ref<Record<string, FormState>>({})
}));
