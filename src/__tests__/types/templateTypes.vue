<!--
    Type test, checked by `vue-tsc --noEmit` (pnpm type-check), never rendered: what an app's
    templates get from the components. Each `@vue-expect-error` must hit an error, so a type
    that widens to `any` again fails the check.
-->
<script setup lang="ts">
import { ref } from "vue";
import {
    VqCheckbox,
    VqDataTable,
    VqFileInput,
    VqForm,
    VqList,
    VqNumberInput,
    VqRangeSlider,
    VqSelect,
    VqTextField,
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
const count = ref(0);
const files = ref<File | File[]>([]);
const ids = ref<number[]>([]);
</script>

<template>
    <!-- Form events carry typed payloads. -->
    <VqForm action="users" @success="(r) => r.getMessage()" @error="(r) => r.getErrors()" />
    <VqForm action="users" @invalid="(c) => c.errors" @request-error="(e) => e.message" />
    <!-- @vue-expect-error invalid gets vee-validate's context -->
    <VqForm action="users" @invalid="(c) => c.nope" />
    <!-- @vue-expect-error request-error gets an Error -->
    <VqForm action="users" @request-error="(e) => e.nope" />

    <!-- Fields keep the v-model type of the Vuetify input they render. -->
    <VqTextField name="email" v-model="text" />
    <VqFileInput name="avatar" v-model="files" />
    <VqTextEditor name="content" v-model="text" />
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
    <!-- @vue-expect-error load errors are unknown until narrowed -->
    <VqList action="users" @error="(e) => e.message" />
</template>
