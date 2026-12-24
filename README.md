# @qnx/vuetify

[![npm version](https://img.shields.io/npm/v/@qnx/vuetify.svg?color=42b883)](https://www.npmjs.com/package/@qnx/vuetify)
[![license](https://img.shields.io/npm/l/@qnx/vuetify.svg)](https://github.com/yatendra121/vq-vuetify/blob/main/LICENSE)

Vuetify 4 components that talk to your API: forms, server-side tables, and paginated lists, with validation, requests, and errors handled for you.

- **Fields**, such as `VqTextField` and `VqSelect`, bind to a form by `name` and show its validation errors.
- **`VqForm`** validates, sends the values, and shows the server's errors on the matching fields.
- **`VqDataTable` and `VqList`** fetch their pages from your API. A `VqTableFilter` with the same `id` filters them.
- **Still Vuetify.** Every component takes the props, events, and slots of the Vuetify component it wraps, and follows your theme and global defaults.

[Documentation](https://qnx-vuetify-docs.vercel.app/) · [Playground](https://qnx-vuetify-sample.vercel.app/) · [Changelog](https://github.com/yatendra121/vq-vuetify/blob/main/CHANGELOG.md)

## Installation

The 1.0 beta is published under the `next` tag. Without the tag you get the latest stable release, 0.9.

```bash
npm install @qnx/vuetify@next @qnx/composables@next vuetify vee-validate axios pinia
```

It needs Vue `^3.5.2`, Vuetify `^4.4`, vee-validate `^4.13`, Pinia 3 or 4, and Node.js `^20.19` or `>=22.12`. The examples also use `yup` for validation schemas, but any schema that vee-validate accepts works.

Add the plugin after Vuetify:

```ts
// main.ts
import { createApp } from "vue";
import { createVuetify } from "vuetify";
import VqVuetify from "@qnx/vuetify";
import "vuetify/styles";
import App from "./App.vue";
import "./plugins/axios";

createApp(App).use(createVuetify()).use(VqVuetify).mount("#app");
```

It registers every `Vq*` component, and installs Pinia if the app has none.

## Configuration

Requests go through the axios instance you give to `setAxiosInstance`. Set the URL of your API there, and what happens when a session has expired:

```ts
// plugins/axios.ts
import axios from "axios";
import { setAxiosInstance } from "@qnx/composables";
import router from "../router";

const api = axios.create({ baseURL: "https://api.example.com/" });

api.interceptors.response.use(undefined, (error) => {
  if (axios.isAxiosError(error) && error.response?.status === 401) void router.push("/login");
  return Promise.reject(error);
});

setAxiosInstance(api);
```

`action="users"` now requests `https://api.example.com/users`. The components treat a `401` like any other failed request, so redirecting is up to this interceptor.

### Bundle size

The plugin registers every component, so your app bundles all of them. To bundle only what you use, leave the plugin out, import components where you use them, and install Pinia yourself with `app.use(createPinia())`.

## Examples

### A form

```vue
<script setup>
import { VqForm, VqTextField, VqSelect, VqSubmitBtn } from "@qnx/vuetify";
import { object, string } from "yup";

const schema = object({
  email: string().required("Email is required").email("Invalid email"),
  role: string().required("Select a role"),
});

const onSuccess = (response) => console.log(response.getMessage());
</script>

<template>
  <VqForm action="users" :validation-schema="schema" @success="onSuccess">
    <VqTextField name="email" label="Email" />
    <VqSelect name="role" label="Role" :items="['Admin', 'Editor', 'Viewer']" />
    <VqSubmitBtn>Create</VqSubmitBtn>
  </VqForm>
</template>
```

This sends `POST users` once both fields are valid. When the server answers with a `422`, its messages show on the fields:

```json
{
  "message": "The given data was invalid.",
  "errors": { "email": ["This email is already registered."] }
}
```

To edit a record, add `method="PUT"` and `:initial-values="user"`.

### A table with a filter

```vue
<script setup>
import { VqDataTable, VqDataTableItemAction, VqTableFilter, VqTextField } from "@qnx/vuetify";

const headers = [
  { title: "Name", key: "name" },
  { title: "Status", key: "status" },
  { title: "", key: "actions", sortable: false },
];
</script>

<template>
  <VqTableFilter id="users">
    <VqTextField name="search" label="Search" />
  </VqTableFilter>

  <VqDataTable id="users" action="users" :headers="headers" :filter-debounce="300">
    <template #item.status="{ item }">
      <v-chip :color="item.status === 'active' ? 'success' : 'error'" :text="item.status" />
    </template>
    <template #item.actions="{ item }">
      <VqDataTableItemAction action="users" :item-id="item.id" />
    </template>
  </VqDataTable>
</template>
```

The table requests `GET users?search=…&page=1&itemsPerPage=10`, and expects `{ "data": [...], "total": 37 }`. The row action asks for confirmation, sends `DELETE users/{id}`, and reloads the table.

### A list

```vue
<script setup>
import { VqList } from "@qnx/vuetify";
</script>

<template>
  <VqList action="posts" infinite :infinite-props="{ height: 400 }">
    <template #default="{ items }">
      <v-list-item v-for="post in items" :key="post.id" :title="post.title" />
    </template>
  </VqList>
</template>
```

Without `infinite`, a Load more button fetches the next page.

### Messages

Mount one `<VqMessageQueue />` near the root of your app. Row actions show their result there, and so can you:

```vue
<script setup>
import { VqForm, VqTextField, VqSubmitBtn, useMessageInstance } from "@qnx/vuetify";

const message = useMessageInstance();
</script>

<template>
  <VqForm
    action="notes"
    @success="message.success('Saved')"
    @request-error="message.error('Could not save. Please try again.')"
  >
    <VqTextField name="body" label="Note" />
    <VqSubmitBtn />
  </VqForm>
</template>
```

## Components

They add forms and API requests to Vuetify's components. For an input outside a form, or rows that your app already has, use Vuetify's own.

| Group | Exports |
| ----- | ------- |
| [Form](https://qnx-vuetify-docs.vercel.app/components/form.html) | `VqForm`, `VqSubmitBtn` |
| Fields | `VqTextField`, `VqTextarea`, `VqNumberInput`, `VqSelect`, `VqCombobox`, `VqAutocomplete`, `VqCheckbox`, `VqSwitch`, `VqRadioGroup`, `VqSlider`, `VqRangeSlider`, `VqDatePicker`, `VqTimePicker`, `VqColorPicker`, `VqOtpInput`, `VqFileInput`, `VqFileUpload` |
| [Data](https://qnx-vuetify-docs.vercel.app/components/data.html) | `VqDataTable`, `VqDataTableItemAction`, `VqSerialNo`, `VqList`, `VqListLoadMoreBtn`, `VqTableFilter` |
| Feedback | `VqMessageQueue` |
| [Rich text](https://qnx-vuetify-docs.vercel.app/components/integration/vq-text-editor.html) | `VqTextEditor`, from `@qnx/vuetify/integrations`. It needs `@tinymce/tinymce-vue`. |
| [Functions](https://qnx-vuetify-docs.vercel.app/composables/) | `useVqForm`, `useVqDataTable`, `useVqList`, `useVqListControls`, `useMessageInstance`, `setVqLocale`, `resetVqLocale` |

The [documentation](https://qnx-vuetify-docs.vercel.app/components/) lists the props, events, and slots of each one, and the [requests and responses](https://qnx-vuetify-docs.vercel.app/guide/server-contract.html) your API should support.

## Theming

The library has no styles of its own. Change its look as you change Vuetify's: with props such as `variant` and `density`, with the theme, and with global defaults, which take the `Vq*` names too:

```ts
import { createVuetify } from "vuetify";

export default createVuetify({
  defaults: {
    VTextField: { variant: "outlined" }, // every text field, VqTextField too
    VqDataTable: { itemsPerPage: 25, hover: true },
    VqSubmitBtn: { color: "secondary" },
  },
});
```

## Translations

The library's own texts, such as Submit and Retry, are in English. Change them with the plugin's `locale` option, or later with [`setVqLocale`](https://qnx-vuetify-docs.vercel.app/composables/set-vq-locale.html):

```ts
app.use(VqVuetify, { locale: { submit: "Enviar", retry: "Reintentar" } });
```

## TypeScript

Props, events, and slots are typed, including those of the wrapped Vuetify component. `useVqDataTable` and `useVqList` return the component typed for your row:

```vue
<script setup lang="ts">
import { useVqDataTable } from "@qnx/vuetify";

interface User {
  id: number;
  name: string;
}

const UserTable = useVqDataTable<User>();
</script>

<template>
  <UserTable action="users" :headers="[{ title: 'Name', key: 'name' }]">
    <!-- item is a User -->
    <template #item.name="{ item }">{{ item.name.toUpperCase() }}</template>
  </UserTable>
</template>
```

## Contributing

Issues and pull requests are welcome. For a large change, open an issue first.

```bash
pnpm install
pnpm test:unit
pnpm lint
pnpm format
pnpm type-check
```

## License

[MIT](https://github.com/yatendra121/vq-vuetify/blob/main/LICENSE) © 2023-present [Yatendra Kushwaha](https://github.com/yatendra121)
