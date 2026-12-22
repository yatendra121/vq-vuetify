<!--
    Type test, checked by `vue-tsc --noEmit` (pnpm type-check), never rendered: what an app's
    templates get from the components. Each `@vue-expect-error` must hit an error, so a type
    that widens to `any` again fails the check.
-->
<script setup lang="ts">
import { ref, useTemplateRef } from "vue";
import {
    VqAutocomplete,
    VqCheckbox,
    VqCombobox,
    VqDataTable,
    VqDatePicker,
    VqFileInput,
    VqForm,
    VqList,
    VqNumberInput,
    VqOtpInput,
    VqRadioGroup,
    VqRangeSlider,
    VqSelect,
    VqSwitch,
    VqTextField,
    VqTimePicker,
    useVqDataTable,
    useVqForm,
    useVqList
} from "../..";
import { VqTextEditor } from "../../integrations";

interface User {
    id: number;
    name: string;
}
const UserTable = useVqDataTable<User>();
const UserList = useVqList<User>();
const { wrapper: Login } = useVqForm<{ email: string }>();
const text = ref("");
const time = ref<string | null>(null);
const count = ref(0);
const files = ref<File | File[]>([]);
const ids = ref<number[]>([]);
const users: User[] = [];

// A template ref to a field has what one to its Vuetify input has, and the form's validation.
const email = ref<VqTextField>();
const role = ref<VqSelect>();
const city = ref<VqAutocomplete>();
const code = useTemplateRef("code");
const useRefs = async () => {
    const errors: string[] | undefined = await email.value?.validate();
    if (errors?.length) email.value?.focus();
    role.value!.menu = true;
    city.value?.select();
    await code.value?.validate();
    code.value?.focus();
    // @ts-expect-error not on VTextField
    email.value?.nope();
};
</script>

<template>
    <!-- Form events carry typed payloads. -->
    <VqForm action="users" @success="(r) => r.getMessage()" @error="(r) => r.getErrors()" />
    <VqForm action="users" @invalid="(c) => c.errors" @request-error="(e) => e.message" />
    <VqForm action="users" @error="(r, error) => error.response?.status === 409 && r.getError()" />
    <!-- @vue-expect-error error's second argument is the AxiosError -->
    <VqForm action="users" @error="(_, error) => error.nope" />
    <!-- @vue-expect-error invalid gets vee-validate's context -->
    <VqForm action="users" @invalid="(c) => c.nope" />
    <!-- @vue-expect-error request-error gets an Error -->
    <VqForm action="users" @request-error="(e) => e.nope" />

    <!-- Fields keep the v-model type of the Vuetify input they render. -->
    <VqTextField name="email" v-model="text" />
    <VqFileInput name="avatar" v-model="files" />
    <VqTextEditor name="content" v-model="text" tinymce-script-src="/tinymce/tinymce.min.js" />
    <!-- @vue-expect-error VqTextEditor's value is its HTML string -->
    <VqTextEditor name="content" v-model="count" />
    <!-- @vue-expect-error VTextField's value is a string -->
    <VqTextField name="email" v-model="count" />
    <!-- @vue-expect-error VCheckbox's value isn't any -->
    <VqCheckbox name="agree" @update:model-value="(v) => v.nope" />
    <VqSelect name="role" :items="['admin', 'user']" multiple />
    <VqNumberInput name="age" v-model="count" :min="0" />
    <!-- @vue-expect-error VNumberInput's value is a number -->
    <VqNumberInput name="age" v-model="text" />
    <!-- @vue-expect-error VRangeSlider's min is a number or string -->
    <VqRangeSlider name="price" :min="[]" />

    <!-- Every field needs a name, those on a generic Vuetify input too. -->
    <!-- @vue-expect-error no name -->
    <VqTextField label="Email" />
    <!-- @vue-expect-error no name -->
    <VqCheckbox label="Agree" />
    <!-- @vue-expect-error no name -->
    <VqSwitch label="Active" />
    <!-- @vue-expect-error no name -->
    <VqRadioGroup label="Plan" />
    <!-- @vue-expect-error no name -->
    <VqSelect label="Role" />
    <!-- @vue-expect-error no name -->
    <VqCombobox label="Tags" />
    <!-- @vue-expect-error no name -->
    <VqDatePicker label="Birthday" />
    <!-- @vue-expect-error no name -->
    <VqTimePicker label="Starts at" />

    <!-- Rules are functions or the names of Vuetify's rules plugin, and validate-on has the
         form's modes, not all of Vuetify's. -->
    <VqSelect name="role" :rules="[(v: unknown) => !!v || 'Pick one']" validate-on="blur" />
    <VqSelect name="role" :rules="['required', ['minLength', 3, 'Too short']]" />
    <!-- @vue-expect-error not a rule -->
    <VqSelect name="role" :rules="[1]" />
    <!-- @vue-expect-error not a mode of the form -->
    <VqCheckbox name="agree" validate-on="eager" />
    <!-- @vue-expect-error not a mode of the form -->
    <VqDatePicker name="birthday" validate-on="eager" />

    <!-- The wrapper's own props sit next to the input's, and slots keep their item type. -->
    <VqDatePicker name="birthday" date-only min="2024-01-01" />
    <VqTimePicker name="at" v-model="time" format="24hr" :picker-props="{ variant: 'dial' }" />
    <VqSelect name="users" v-model="ids" :items="users" item-value="id" multiple>
        <template #item="{ item, props }">
            <span v-bind="props">{{ item.name }}</span>
            <!-- @vue-expect-error not a key of User -->
            {{ item.nope }}
        </template>
    </VqSelect>

    <VqTextField ref="email" name="email" @click:append="useRefs" />
    <VqSelect ref="role" name="role" />
    <VqAutocomplete ref="city" name="city" action="cities" />
    <VqOtpInput ref="code" name="code" />

    <!-- An input without messages of its own takes the message props of the other fields. -->
    <VqOtpInput name="code" length="6" hint="Sent by SMS" persistent-hint readonly />
    <VqTextEditor name="content" height="50vh" hide-details="auto" disabled />
    <!-- @vue-expect-error hide-details is a boolean or "auto" -->
    <VqOtpInput name="code" hide-details="never" />

    <!-- useVqForm's form component types its slot by the form's values. -->
    <Login action="login" v-slot="{ values, errors }">
        {{ values.email.toUpperCase() }} {{ errors.email }}
        <!-- @vue-expect-error not a field of the form -->
        {{ values.nope }}
    </Login>

    <!-- Typed rows and items; selections bind to the app's own arrays. -->
    <UserTable action="users" show-select v-model="ids">
        <!-- eslint-disable-next-line vue/valid-v-slot -- Vuetify names column slots item.<key> -->
        <template #item.name="{ item }">
            {{ item.name }}
            <!-- @vue-expect-error not a key of User -->
            {{ item.nope }}
        </template>
    </UserTable>
    <UserList action="users" v-model:selected="ids">
        <template #default="{ items }">
            {{ items[0]?.name }}
            <!-- @vue-expect-error not a key of User -->
            {{ items[0]?.nope }}
        </template>
    </UserList>
    <VqDataTable action="users" @error="(e) => e" />
    <!-- Numbers can be attributes, and a sort item leave out its order, as in Vuetify. -->
    <VqDataTable action="users" page="2" items-per-page="25" :sort-by="[{ key: 'name' }]" />
    <VqList action="users" items-per-page="25" filter-debounce="300" />
    <!-- @vue-expect-error load errors are unknown until narrowed -->
    <VqList action="users" @error="(e) => e.message" />
</template>
