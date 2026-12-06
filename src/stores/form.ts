import { defineStore } from "pinia";

/** The state of one mounted VqForm / useVqForm form, keyed by its id. */
export interface FormState {
    /** Its request is running; VqSubmitBtn shows a loading state. */
    busy: boolean;
    /** The form is disabled; VqSubmitBtn is disabled too. */
    disabled: boolean;
}

export const useFormStore = defineStore("form_data_lib", {
    state: () => ({ forms: {} as Record<string, FormState> }),
    actions: {
        addForm(key: string, disabled = false) {
            this.forms[key] = { busy: false, disabled };
        },
        removeForm(key: string) {
            delete this.forms[key];
        },
        changeBusy(key: string, val: boolean) {
            if (this.forms[key]) this.forms[key].busy = val;
        },
        changeDisabled(key: string, val: boolean) {
            if (this.forms[key]) this.forms[key].disabled = val;
        }
    }
});
