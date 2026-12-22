<div align="center">

# @qnx/vuetify

**Declarative Vuetify form, table, and list components that talk to your API for you.**

[![npm version](https://img.shields.io/npm/v/@qnx/vuetify.svg?color=42b883)](https://www.npmjs.com/package/@qnx/vuetify)
[![npm downloads](https://img.shields.io/npm/dm/@qnx/vuetify.svg)](https://www.npmjs.com/package/@qnx/vuetify)
[![license](https://img.shields.io/npm/l/@qnx/vuetify.svg)](https://github.com/yatendra121/vq-vuetify/blob/main/LICENSE.md)
[![Vue 3](https://img.shields.io/badge/Vue-3-42b883.svg)](https://vuejs.org/)
[![Vuetify 4](https://img.shields.io/badge/Vuetify-4-1867c0.svg)](https://vuetifyjs.com/)

📖 [Documentation](https://qnx-vuetify-docs.vercel.app/) · 🤖 MCP Server: `npx @qnx/vuetify-mcp`
<!-- · 🎮 [Live Examples](https://qnx-vuetify-sample.vercel.app/) -->

</div>

---

## 🚀 Overview

`@qnx/vuetify` is a Vue 3 component library built on top of [Vuetify](https://vuetifyjs.com/) that removes the repetitive plumbing behind data-driven UIs. Forms, server-side tables, and infinite lists handle their own **validation**, **HTTP requests**, **error display**, **pagination**, and **request cancellation** — so your templates stay declarative.

**Built for** Vue 3 teams using Vuetify who are tired of rewriting the same `axios` + loading-state + error-mapping boilerplate on every page.

**Use it for:**

- 📝 Forms with schema validation and automatic server-error mapping
- 📊 Server-side data tables with paging, sorting, and filtering
- 📜 Infinite-scroll lists wired to a paginated endpoint
- 🔗 Filter forms linked to a table or list by a shared `id`

## ✨ Features

- **Zero fetch boilerplate** — set an `action`, the request lifecycle is managed for you
- **Automatic error mapping** — server validation errors map straight to form fields
- **Race-condition safe** — in-flight requests are cancelled on change and unmount
- **Server-side tables & lists** — paging, sorting, and filtering built in
- **TypeScript-first** — generics flow your item types into slots
- **Localizable** — override every built-in UI string with one call
- **Tree-shakeable** — `sideEffects: false`, import only what you use

## 🧱 Tech Stack

| Layer            | Technology                                  |
| ---------------- | ------------------------------------------- |
| Framework        | [Vue 3](https://vuejs.org/)                 |
| UI               | [Vuetify 4](https://vuetifyjs.com/)         |
| Validation       | [vee-validate 4](https://vee-validate.logaretm.com/) + [Yup](https://github.com/jquense/yup) *(optional)* |
| State            | [Pinia 3](https://pinia.vuejs.org/)         |
| HTTP             | [axios](https://axios-http.com/) via [`@qnx/composables`](https://www.npmjs.com/package/@qnx/composables) |
| Language         | [TypeScript](https://www.typescriptlang.org/) |
| Rich text *(opt)*| [TinyMCE](https://www.tiny.cloud/)          |

## ⚡ Quick Start

> Get a validated, API-connected form on screen in under 5 minutes.

### Prerequisites

| Requirement | Version                          |
| ----------- | -------------------------------- |
| Node.js     | `^20.19` · `>=22.12`             |
| Vue         | `^3.5.2`                         |
| Vuetify     | `^4.3`                           |
| vee-validate | `^4.13`                         |

### 1. Install

The 1.0 beta is published under the `next` tag: install `@qnx/vuetify@next` to try it. Without a tag you get the latest stable release (0.9).

```bash
# npm
npm install @qnx/vuetify

# pnpm
pnpm add @qnx/vuetify

# yarn / bun
yarn add @qnx/vuetify
bun add @qnx/vuetify
```

Install the peer dependencies:

```bash
npm install vuetify@^4.3.0 pinia vee-validate axios @qnx/composables@next @qnx/client@next
```

`@qnx/composables` and `@qnx/client` 1.0 are published under the `next` tag until their stable release. `@qnx/client` holds the typed response classes the form events give (`ApiResponse`, `isApiErrorResponse`…). `@qnx/composables` depends on it and re-exports them, but with pnpm you can only import from `@qnx/client` when it's in your own `package.json`. See [API responses](#api-responses).

### 2. Register

```ts
// main.ts
import { createApp } from 'vue'
import { createVuetify } from 'vuetify'
import VqVuetify from '@qnx/vuetify'
import App from './App.vue'

createApp(App)
  .use(createVuetify())
  .use(VqVuetify)        // registers all Vq* components, and Pinia if the app has none
  .mount('#app')
```

Options: `app.use(VqVuetify, { locale: { submit: 'Save' } })` overrides built-in strings (see [Localization](#localization)).

> Prefer explicit imports? Skip `.use(VqVuetify)` and import components directly:
> `import { VqForm, VqTextField } from '@qnx/vuetify'`.

### 3. Use

```vue
<script setup>
import { object, string } from 'yup'

const schema = object({
  email: string().required().email(),
  password: string().required()
})
</script>

<template>
  <VqForm action="auth/login" :validation-schema="schema">
    <VqTextField name="email" label="Email" />
    <VqTextField name="password" label="Password" type="password" />
    <VqSubmitBtn />
  </VqForm>
</template>
```

That's it — validation, submission, loading state, and server-error display are handled. Next, point requests at your API in [Configuration](#-configuration).

## 📂 Project Structure

```text
src/
├─ components/       # Vue components, one folder per feature
│  ├─ form/          # VqForm, VqSubmitBtn, useVqForm
│  ├─ fields/        # VqTextField, VqAutocomplete, pickers… (+ defineVqField helper)
│  ├─ list/          # VqDataTable, VqList, VqTableFilter, VqSerialNo, row actions
│  └─ feedback/      # VqMessageQueue
├─ composables/      # Vue-aware logic shared by components (fetching, filters, submit)
├─ stores/           # Pinia stores (forms, lists, filters, messages)
├─ utils/            # pure helpers (query strings, dates, list pages, values schema)
├─ integrations/     # optional third-party components (TinyMCE → VqTextEditor)
├─ config/           # locale / i18n strings
├─ types/            # shared TypeScript types
├─ plugin.ts         # shared Vue plugin helper
├─ integrations.ts   # opt-in entry for optional components
└─ index.ts          # public entry + Vue plugin
```

## 🔧 Configuration

### Point requests at your API

Components send requests through the axios instance set with `setAxiosInstance` from `@qnx/composables` (axios itself until one is set). Create it once at startup with your base URL, and say what a 401 does:

```ts
import axios from 'axios'
import { setAxiosInstance } from '@qnx/composables'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL, // e.g. https://api.example.com
  headers: { Accept: 'application/json' }
})
setAxiosInstance(api)

// A 401 is the app's to handle: send the user to the login page here.
api.interceptors.response.use(undefined, (error) => {
  if (axios.isAxiosError(error) && error.response?.status === 401) void router.push('/login')
  return Promise.reject(error)
})
```

Now a component `action="users"` resolves to `GET {baseURL}/users`. The components read a 401 like any other failed request, so the interceptor is where it redirects. There is one instance for the whole app, server-side rendering included, so put per-request data such as a user's token in an interceptor rather than in a separate instance.

### Server responses

The components read the bodies [`@qnx/response`](https://www.npmjs.com/package/@qnx/response) sends:

- `VqDataTable` and `VqList` read a page as `{ data: Row[], total }`. The shape earlier versions documented, `{ data: { data: Row[], total } }`, still works. `VqAutocomplete` reads its items the same way, without a total.
- `VqForm` shows the field errors (`errors: { email: ['Taken'] }`) of a 400 or 422, or of an error body with an `errorCode` at any status, and emits `error` with it.
- `VqDataTableItemAction` shows the success body's `message`.

### Required plugins

`@qnx/vuetify` needs **Vuetify** installed on the app (see [Quick Start](#2-register)). It keeps form, list and message state in **Pinia**: the plugin installs Pinia when the app has none, and uses the app's own otherwise.

### Rich text editor *(optional)*

`VqTextEditor` ships from the optional `/integrations` entry and requires `@tinymce/tinymce-vue` 6.2 or later (`npm install @tinymce/tinymce-vue`). It loads TinyMCE from `{baseUrl}/{filesPath}`: by default `/static/tinymce/tinymce.min.js` on your app's own origin. Serve it from somewhere else by setting the base URL once:

```ts
import VqIntegrations from '@qnx/vuetify/integrations'

app.use(VqIntegrations, { baseUrl: '/tinymce' }) // registers VqTextEditor
```

Or without the plugin: `import { VqTextEditor, setConfig } from '@qnx/vuetify/integrations'` and `setConfig({ baseUrl: '/tinymce' })`.

The editor switches to TinyMCE's dark skin when the current Vuetify theme is dark; pass `is-dark` to force one or the other. Its label and error use Vuetify's `VLabel` and `VMessages`.

### Bundle size

The plugin registers every component, so an app that uses it bundles all of them, with the Vuetify components they render. To bundle only what you use, leave the plugin out, import components where you use them, and install Pinia yourself:

```ts
import { createPinia } from 'pinia'
app.use(createVuetify()).use(createPinia())
```

```vue
<script setup>
import { VqForm, VqTextField, VqSubmitBtn } from '@qnx/vuetify'
</script>
```

Set locale strings with `setVqLocale({...})` then, instead of the plugin's `locale` option.

## 📸 Demo

| Resource          | Link                                                |
| ----------------- | --------------------------------------------------- |
| 📖 Documentation  | https://qnx-vuetify-docs.vercel.app/                |
| 🎮 Live Examples  | https://qnx-vuetify-sample.vercel.app/ *(soon)*     |

## 🧪 Usage Examples

### Form with validation

```vue
<script setup>
import { object, string } from 'yup'

const schema = object({
  name: string().required(),
  email: string().required().email()
})
const onSuccess = (res) => console.log(res)
</script>

<template>
  <VqForm
    action="user/create"
    method="POST"
    :validation-schema="schema"
    @success="onSuccess"
  >
    <VqTextField name="name" label="Name" />
    <VqTextField name="email" label="Email" />
    <VqSubmitBtn />
  </VqForm>
</template>
```

### Server-side data table

Pagination, sorting, filtering, request cancellation, and loading state — all internal. `serial-no` adds a `#` column numbered across pages:

```vue
<script setup lang="ts">
const headers = [
  { title: 'Name', key: 'name' },
  { title: 'Email', key: 'email' }
]
</script>

<template>
  <VqDataTable action="users" :headers="headers" serial-no />
</template>
```

A search field or a fixed filter needs no `VqTableFilter`: `search` is sent as `search=`, and `params` adds query values. Both refetch from the first page when they change, `search` after `filter-debounce`:

```vue
<v-text-field v-model="search" label="Search" />
<VqDataTable action="users" :headers="headers" :search="search" :params="{ status }" :filter-debounce="300" show-select v-model="selected" />
```

For typed rows in slots, use `useVqDataTable<User>()`. With an `item` slot (a whole custom row), add the column with `collectVqHeaders(headers)` and render `<VqSerialNo :index="..." />` in the row.

### Infinite-scroll list

A "Load more" button below the list fetches the next page and hides once everything is loaded:

```vue
<template>
  <VqList action="posts" :page-size="10" v-slot="{ items }">
    <v-list-item v-for="post in items" :key="post.id" :title="post.title" />
  </VqList>
</template>
```

To load on scroll instead, set `infinite`. The list is wrapped in Vuetify's `VInfiniteScroll`, which asks for the next page as the end of the list comes into view (in the window, or in the list's own box when it has a `height`). `infinite-props` go to it, and VqList's `#loading`, `#empty` and `#error` slots replace its own; after a failed page a "Load more" button retries:

```vue
<VqList action="posts" infinite :infinite-props="{ height: 400 }" v-slot="{ items }">
  <v-list-item v-for="post in items" :key="post.id" :title="post.title" />
</VqList>
```

A `#load-more` slot replaces the button below the list. To page some other way, turn the button off and call `loadMore` from the slot props; it resolves to `"ok"`, `"empty"` or `"error"` once the page is in, so it also fits a `VInfiniteScroll` of your own: `@load="({ done }) => loadMore().then(done)"`.

### Filter + table pattern

An `id` is only needed to link components. A `VqTableFilter` and `VqDataTable` (or `VqList`) share an `id`; changing a filter reloads the data automatically. Each change sends a request and cancels the previous one — set `filter-debounce` (ms) on the table or list to wait for typing to pause:

```vue
<template>
  <VqTableFilter id="users">
    <VqTextField name="search" label="Search" />
  </VqTableFilter>

  <VqDataTable id="users" action="users" :headers="headers" :filter-debounce="300" />
</template>
```

A filter's `initial-values` apply from the first request, wherever the filter sits on the page.

### Reloading and changing rows

A template ref's `reload()` does this for a table or list in the same template. `useVqListControls(id)` controls the table or list with that `id` from anywhere. `reload()` keeps a table on its current page; `reset()` returns to the first page (lists restart from the first page for both). `updateItem` and `removeItem` change loaded rows, matched by the table or list's `item-value` or else their `id` key, without refetching. Pass the row type to have keys suggested and values checked:

```ts
import { useVqListControls } from '@qnx/vuetify'

const users = useVqListControls<User>('users')

users.reload()
users.updateItem(user.id, 'status', 'active') // one key
users.updateItem(user.id, updatedUser)        // the whole row
users.removeItem(user.id)
```

A `VqDataTableItemAction` inside a table or list reloads that one after its request succeeds; no `id` needed.

`useFormFilterRepository('users_filter')`, `updateItemKeyValue`, `updateItemValue` and `deleteItemValue` still work but are deprecated in favour of `useVqListControls`.

### Snackbar messages

Mount `VqMessageQueue` once near your app root to show messages from `useMessageInstance()` and from `VqDataTableItemAction`:

```vue
<script setup>
import { useMessageInstance } from '@qnx/vuetify'

const message = useMessageInstance()
message.success('Saved')
</script>

<template>
  <VqMessageQueue />
</template>
```

It renders Vuetify's `VSnackbarQueue`, so it takes the same props and slots: `<VqMessageQueue location="bottom end" :timeout="5000" />`.

### API responses

`VqForm`'s `success` and `error` events give the response body wrapped in `ApiResponse` from [`@qnx/client`](https://www.npmjs.com/package/@qnx/client): `getData()`, `getMessage()`, `getError()`, `getErrorCode()` (an `ApiErrorCode` such as `"validation_failed"`, `"conflict"` or `"forbidden"`), `getErrors()` (`Record<string, string[]>`, `{}` when none) and `getField(name)` for extra fields.

```vue
<script setup lang="ts">
import type { ApiResponse } from '@qnx/client'
import { useMessageInstance } from '@qnx/vuetify'

interface User { id: number; name: string }
const message = useMessageInstance()

const onSaved = (response: ApiResponse) => {
  const user = response.getData() as User
  message.success(response.getMessage() ?? `Saved ${user.name}`)
}

// Field errors from a 400/422 are already shown on the fields.
const onRejected = (response: ApiResponse) => {
  if (response.getErrorCode() === 'conflict') message.warning('Someone else changed this user.')
  else message.error(response.getMessage() ?? 'Please fix the errors below.')
}

// No error body: a network error or a 5xx page.
const onRequestError = (error: Error) => message.error(error.message)
</script>

<template>
  <VqForm action="users" @success="onSaved" @error="onRejected" @request-error="onRequestError">
    <VqTextField name="name" label="Name" />
    <VqSubmitBtn />
  </VqForm>
</template>
```

`success-response-handler` gets the raw body instead; wrap it in `ApiSuccessResponse<T>` for typed data: `new ApiSuccessResponse<User>(body as { data: User }).getData()`. In an `error-response-handler`, `isApiErrorResponse(error.response?.data)` checks for an error body and `new ApiErrorResponse(body)` reads it.

**Loading a record to edit** with `useAxios` from `@qnx/composables`. The form resets to `initial-values` when they arrive:

```vue
<script setup lang="ts">
import { useAxios } from '@qnx/composables'
import type { ApiSuccessResponseValue } from '@qnx/client'

interface User { id: number; name: string; email: string }
const props = defineProps<{ id: number }>()

// Loads now, and again when props.id changes. Never throws.
const { data, isLoading, error } = useAxios<ApiSuccessResponseValue<User>>(() => `users/${props.id}`)
</script>

<template>
  <v-progress-linear v-if="isLoading" indeterminate />
  <v-alert v-else-if="error" type="error" text="Couldn't load the user." />
  <VqForm v-else :action="`users/${props.id}`" method="PUT" :initial-values="data?.data">
    <VqTextField name="name" label="Name" />
    <VqTextField name="email" label="Email" />
    <VqSubmitBtn />
  </VqForm>
</template>
```

**A request of your own next to a table**, with `useAsyncAxios` and `readErrorResponse`, then `useVqListControls` to update the row without refetching:

```ts
import { readErrorResponse, useAsyncAxios } from '@qnx/composables'
import { useMessageInstance, useVqListControls } from '@qnx/vuetify'

const users = useVqListControls<User>('users')
const message = useMessageInstance()

const archive = async (user: User) => {
  try {
    await useAsyncAxios(`users/${user.id}/archive`, { method: 'POST' })
    users.updateItem(user.id, 'status', 'archived')
  } catch (e) {
    // Returns { status, statusText, data } for a 400/422 or an errorCode body;
    // throws anything else (a network error, a 5xx page) again.
    const { status, data } = readErrorResponse(e)
    message.error(status === 409 ? 'Already archived.' : (data.message ?? "Couldn't archive."))
  }
}
```

`@qnx/composables` re-exports everything from `@qnx/client`, and also has `objectToQueryString` and `objectToFormData` for building a query or a multipart body yourself.

### Theming with Vuetify defaults

Vq components read their look from `createVuetify({ defaults })` under their own name, just like Vuetify's components, so you can restyle them once for the whole app. Any prop of the Vuetify component they render can be set there, `class` and `style` too, and a prop set on the component still wins:

```ts
createVuetify({
  defaults: {
    VqSubmitBtn: { color: 'secondary', variant: 'tonal', VIcon: { size: 'small' } }, // nested defaults, as in Vuetify
    VqListLoadMoreBtn: { variant: 'outlined' },
    VqDataTableItemAction: { color: 'error' },
    VqOtpInput: { baseColor: 'secondary' },
    VqMessageQueue: { location: 'bottom end', timeout: 5000 },
    VqDataTable: { loadingColor: 'secondary', density: 'compact' },
    VqTextField: { variant: 'outlined' },
    VBtn: { rounded: 'xl' } // still applies inside Vq components
  }
})
```

The components' own props can be set there too, for example 25 rows per page and validation on blur everywhere:

```ts
createVuetify({
  defaults: {
    VqDataTable: { itemsPerPage: 25, serialNo: true, filterDebounce: 300 },
    VqList: { pageSize: 25 },
    VqForm: { validateOn: 'blur' }, // the form of useVqForm too
    VqDatePicker: { dateOnly: false }
  }
})
```

Fields (`VqTextField`, `VqAutocomplete`, …) render the Vuetify field directly, so `defaults.VTextField`, `defaults.VAutocomplete` and so on apply to them too, while `defaults.VqTextField` applies to `VqTextField` only.

## 📘 API Reference

### Form Components

Use inside a `VqForm` / `useVqForm` wrapper — they bind to form state and display validation automatically.

| Component        | Description                                         |
| ---------------- | --------------------------------------------------- |
| `VqForm`         | Form wrapper — submission, validation, server calls |
| `VqTextField`    | Text input bound to form state                      |
| `VqTextarea`     | Textarea bound to form state                        |
| `VqAutocomplete` | Autocomplete/select, supports remote items          |
| `VqSelect`       | `VSelect` bound to form state                       |
| `VqCombobox`     | `VCombobox`: pick from a list or type a new value   |
| `VqCheckbox`     | Checkbox bound to form state                        |
| `VqSwitch`       | `VSwitch` bound to form state                       |
| `VqRadioGroup`   | `VRadioGroup` of `v-radio`s bound to form state     |
| `VqNumberInput`  | `VNumberInput`, stores a number                     |
| `VqSlider`       | `VSlider` bound to form state                       |
| `VqRangeSlider`  | `VRangeSlider`, stores a `[start, end]` pair        |
| `VqDatePicker`   | `VDateInput` bound to form state                    |
| `VqTimePicker`   | Text field with a `VTimePicker` menu                |
| `VqColorPicker`  | `VColorInput` bound to form state                   |
| `VqOtpInput`     | OTP input bound to form state                       |
| `VqFileInput`    | File input bound to form state                      |
| `VqFileUpload`   | Drag-and-drop `VFileUpload` bound to form state     |
| `VqSubmitBtn`    | Submit button reflecting form busy state            |
| `VqTextEditor`   | TinyMCE editor, from `@qnx/vuetify/integrations`    |

Every field takes `name` (its path in the form's values) and the props of the Vuetify input it wraps. On top of that:

- **`rules`** work as on Vuetify's inputs, `:rules="[v => !!v || 'Required']"`, and block the submit like a schema does. Use either `rules` or the form's `validation-schema`: with a schema, field rules are ignored (with a console warning), as in vee-validate.
- **`validate-on`**: `submit` (default), `input` or `blur`, on a field or on the `VqForm` for all of its fields. Once a field shows an error, it re-validates as its value changes, so the message clears when corrected. A reset or `setFieldValue` never shows errors.
- **`v-model`** follows the form's value both ways, without a ref to the form.
- **`error-messages`** you pass are shown after the validation error (Vuetify shows `max-errors` of them, 1 by default), for example a message from your own check.
- Leaving a field marks it touched (`meta.touched`).
- **`VqCheckbox`** and **`VqSwitch`** submit `false` (or their `false-value`) when left unchecked. A group (`value` or `multiple`) has no default, so its value is whatever the app sets.
- **`VqSlider`** starts at its `min` (0 by default) and **`VqRangeSlider`** at `[min, max]` (`[0, 100]` by default) when the form has no value for them, so an untouched slider is submitted as it shows.
- **`VqNumberInput`** stores a number, or `null` once cleared.

```vue
<VqForm action="users" validate-on="blur">
  <VqTextField name="name" label="Name" :rules="[v => !!v || 'Name is required']" />
  <VqTextField name="email" label="Email" v-model="email" :error-messages="emailTaken ? 'Taken' : []" />
  <VqCheckbox name="newsletter" label="Send me news" />
  <VqSubmitBtn />
</VqForm>
```

```vue
<VqForm action="products">
  <VqSelect name="category" label="Category" :items="['Books', 'Games']" />
  <VqRadioGroup name="size" label="Size" inline>
    <v-radio label="Small" value="s" />
    <v-radio label="Large" value="l" />
  </VqRadioGroup>
  <VqNumberInput name="stock" label="Stock" :min="0" />
  <VqRangeSlider name="price" label="Price" :min="0" :max="500" thumb-label />
  <VqSwitch name="active" label="Active" />
  <VqSubmitBtn />
</VqForm>
```

For options loaded from the server, use `VqAutocomplete` with `action`; `VqSelect` and `VqCombobox` take their `items` from the app.

`VqDatePicker` and `VqColorPicker` are Vuetify's `VDateInput` and `VColorInput` bound to the form, so they take those components' props: text field props (`label`, `variant`, ...), picker props (`min`, `max`, `allowed-dates`, `mode`, ...), `menu-props` and `picker-props`. `VqDatePicker` shows the date in the format of Vuetify's locale (set `display-format` to change it) and lets the user type one. `VqTimePicker` follows the same shape: attrs go to its read-only text field, `picker-props` (e.g. `{ format: '24hr' }`) to the `VTimePicker`, `menu-props` to the menu; Space or ArrowDown opens it, Enter still submits the form.

> **`VqDatePicker` values.** Picking a date stores a `YYYY-MM-DD` string, the same day in every time zone. Initial values can be `YYYY-MM-DD`, a date at UTC midnight such as Laravel's `2024-01-15T00:00:00.000000Z`, or a `Date`. Set `:date-only="false"` to store a `Date` at local midnight instead, which JSON serializes to the previous day anywhere east of Greenwich.

> **`VqFileInput` values.** The file is stored at `name` like any other field, so a schema on `avatar` validates it and it is submitted as `avatar` (use `form-data` to send files). To keep the 0.x key, set `name="avatar[file]"`.

> **Event names.** `success`, `error`, `invalid` and `request-error`. The 0.x names (`submitted-*`, `submited-*`) are no longer emitted.

<details>
<summary><b><code>VqForm</code> props &amp; events</b></summary>

**Props**

| Prop                     | Type       | Default     | Description                                      |
| ------------------------ | ---------- | ----------- | ------------------------------------------------ |
| `id`                     | `string`   | generated   | Form id, needed only for a `VqSubmitBtn` outside the form (`form="id"`) |
| `action`                 | `string`   | —           | API endpoint for submission *(required)*         |
| `method`                 | `string`   | `"POST"`    | HTTP method; `GET` sends the values as the query |
| `initialValues`          | `object`   | `undefined` | Initial values — form resets when this changes   |
| `validationSchema`       | `object`   | `undefined` | Yup validation schema. It can be swapped later, but vee-validate ignores one first set after the form is created; change the form's `key` to recreate it |
| `valuesSchema`           | `object`   | `undefined` | Maps nested response fields to flat form fields  |
| `validateOn`             | `string`   | `"submit"`  | When its fields validate: `submit`, `input` or `blur`. A field's own `validate-on` wins |
| `disabled`               | `boolean`  | `false`     | Disables every field and `VqSubmitBtn`, and blocks submitting |
| `readonly`               | `boolean`  | `false`     | Makes every field read-only                      |
| `formData`               | `boolean`  | `false`     | Submit as `multipart/form-data`                  |
| `successResponseHandler` | `function` | —           | Custom success handler                           |
| `errorResponseHandler`   | `function` | —           | Custom error handler                             |

**Events**

| Event                    | Payload       | Emitted when                       |
| ------------------------ | ------------- | ---------------------------------- |
| `success`       | `ApiResponse` | Server responds successfully       |
| `error`         | `ApiResponse` | Server returns an error body: a 400 or 422, or a body with an `errorCode` at another status (401, 403, 404, 409…) |
| `invalid`       | vee-validate invalid-submit context | Client-side validation fails; nothing is sent |
| `request-error` | `Error`       | Request fails without an error body (network failures, a 5xx without an `errorCode`). An `AxiosError` when the request was sent: check with `axios.isAxiosError` |

It renders Vuetify's `VForm`, so `disabled` and `readonly` reach every Vuetify input inside it, Vuetify's `submit` event is emitted, and a `type="reset"` button restores the initial values.

**Default slot** receives `{ values, errors, meta, loading }`, so the template can react to the form without a ref:

```vue
<VqForm action="users" v-slot="{ values, meta, loading }">
  <VqTextField name="name" :disabled="loading" />
  <VqSubmitBtn :disabled="!meta.dirty" :text="`Save ${values.name ?? ''}`" />
</VqForm>
```

**Template ref.** Like Vuetify's `VForm`, a ref exposes `submit()`, `validate()`, `reset()` (back to the initial values) and `resetValidation()` (clears the errors, keeps the values), plus `setValues`, `setFieldValue`, `setErrors` and the current `values`, `errors`, `meta` and `loading`. `useVqForm`'s form component has the same slot props and ref.

```ts
const form = ref<VqForm>()
await form.value?.validate()
form.value?.reset()
```

</details>

<details>
<summary><b>Other form components: <code>VqAutocomplete</code>, <code>VqOtpInput</code>, <code>VqFileUpload</code>, <code>VqSubmitBtn</code>, <code>VqTextEditor</code></b></summary>

Every field below takes `name` *(required)*, `rules`, `validate-on` and `v-model`, as described above, and emits `update:modelValue` when its value changes, from the input or from the form.

**`VqAutocomplete`** — Vuetify's `VAutocomplete` with options from your API.

| Prop     | Type     | Default | Description |
| -------- | -------- | ------- | ----------- |
| `action` | `string` | —       | URL the options are fetched from, on mount and when it changes. Reads `{ data: Item[] }` (or `{ data: { data: Item[] } }`) |
| `params` | `object` | — | Extra query values sent to `action`; a change fetches again |
| `serverSearch` | `boolean` | `false` | Sends the typed text to `action` as `search` |
| `filterDebounce` | `number` | `300` | Delay in ms before typed text is sent with `server-search` |
| `items`  | `array`  | `[]`    | Options when there is no `action` |

When `action` returns only some of the options, such as one page, set `server-search`: the typed text is sent as `search`, after `filter-debounce` (300 ms by default), and the menu shows what the server answers. A saved value may not be in that answer, so give its option with `items`, or use `return-object`; otherwise the field shows the bare value. `params` adds query values. When loading fails, the menu shows a message and a retry button.

Every other `VAutocomplete` prop and slot works (`item-title`, `item-value`, `multiple`, `chips`…). Emits `error` when fetching the options fails. Its `v-model` is untyped, as `VAutocomplete`'s own is: the value depends on `item-value`, `return-object` and `multiple`.

```vue
<VqForm action="users">
  <VqAutocomplete name="roleId" label="Role" action="roles" item-title="name" item-value="id" />
  <VqAutocomplete name="tags" label="Tags" :items="['vue', 'vuetify']" multiple chips />
  <VqAutocomplete name="ownerId" label="Owner" action="users" server-search
    :items="[project.owner]" item-title="name" item-value="id" />
</VqForm>
```

**`VqOtpInput`** — Vuetify's `VOtpInput`, with a message area for its validation error. The value is a `string` (a number from the server is shown as one) and starts as `""`.

```vue
<VqForm action="auth/verify">
  <VqOtpInput name="code" length="6" :rules="[(v) => v.length === 6 || 'Enter all 6 digits']" />
  <VqSubmitBtn text="Verify" />
</VqForm>
```

**`VqFileUpload`** — Vuetify's drag-and-drop `VFileUpload`. The value is a `File`, or `File[]` with `multiple`, stored at `name` like `VqFileInput`'s. Set `form-data` on the form to send it.

```vue
<VqForm action="documents" form-data>
  <VqFileUpload name="files" multiple accept="application/pdf" />
  <VqSubmitBtn text="Upload" />
</VqForm>
```

**`VqSubmitBtn`** — a `type="submit"` `VBtn` that shows a spinner while its form's request runs, and is disabled with the form. It is `primary` unless `defaults.VqSubmitBtn` says otherwise.

| Prop   | Type     | Default          | Description |
| ------ | -------- | ---------------- | ----------- |
| `form` | `string` | the enclosing form | `id` of the form to submit, for a button placed outside it |
| `text` | `string` | `locale.submit` ("Submit") | Button text, when there is no default slot |

```vue
<VqForm id="edit-user" action="users">
  <VqTextField name="name" label="Name" />
</VqForm>
<v-card-actions>
  <VqSubmitBtn form="edit-user" text="Save" />
</v-card-actions>
```

**`VqTextEditor`** — a TinyMCE editor, from `@qnx/vuetify/integrations` (see [Rich text editor](#rich-text-editor-optional)). Its value is the editor's HTML `string`.

| Prop          | Type      | Default                           | Description |
| ------------- | --------- | --------------------------------- | ----------- |
| `label`       | `string`  | `""`                              | Label above the editor |
| `placeholder` | `string`  | `""`                              | Shown while the editor is empty |
| `height`      | `number`  | `250`                             | Height in pixels |
| `isDark`      | `boolean` | the Vuetify theme's               | Use TinyMCE's dark skin |
| `baseUrl`     | `string`  | the one given to `setConfig`      | Base URL `filesPath` is resolved against |
| `filesPath`   | `string`  | `"static/tinymce/tinymce.min.js"` | Path of the TinyMCE script |
| `init`        | `VqTextEditorInit` | —                        | TinyMCE options merged over the defaults, e.g. `{ toolbar: 'undo redo \| bold italic', menubar: false }` |

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { VqTextEditor } from '@qnx/vuetify/integrations'

const body = ref('<p>Hello</p>')
</script>

<template>
  <VqForm action="posts">
    <VqTextEditor v-model="body" name="body" label="Body" :init="{ menubar: false }" />
    <VqSubmitBtn />
  </VqForm>
</template>
```

</details>

### Data Table Components

| Component               | Description                                              |
| ----------------------- | -------------------------------------------------------- |
| `VqDataTable`           | Server-side table on Vuetify's `VDataTableServer`        |
| `VqSerialNo`            | `<td>` with the row's serial number                      |
| `VqDataTableItemAction` | Row action button with a confirmation dialog             |

<details>
<summary><b><code>VqDataTable</code> &amp; <code>VqDataTableItemAction</code> props</b></summary>

`VqDataTableItemAction` is registered by the plugin. Its old name, `VqDatatableItemAction`, is still exported as a deprecated alias but not registered, so an app's own global component of that name keeps working.

**`VqDataTable`**

| Prop           | Type            | Default                           | Description                       |
| -------------- | --------------- | --------------------------------- | --------------------------------- |
| `id`           | `string`        | generated                         | Links a `VqTableFilter` or `useVqListControls` |
| `action`       | `string`        | —                                 | Fetch endpoint *(required)*       |
| `method`       | `string`        | `"GET"`                           | HTTP method                       |
| `page`         | `number`        | `1`                               | Initial page                      |
| `itemsPerPage` | `number`        | `10`                              | Rows per page                     |
| `sortBy`       | `SortByValue[]` | `[]`                              | Initial sort, e.g. `[{ key: "name", order: "asc" }]`. With none, no `sortBy` is sent |
| `search`       | `string`        | —                                 | Sent as `search`; a change refetches from page 1 |
| `params`       | `object`        | —                                 | Extra query values; a change refetches from page 1 |
| `filterDebounce` | `number`      | `0`                               | Delay (ms) before a filter or `search` change refetches. Also settable with `defaults: { VqDataTable: { filterDebounce } }` |
| `serialNo`     | `boolean`       | `false`                           | Adds a first `#` column numbered across pages (needs `headers`) |
| `modelValue`   | `array`         | —                                 | Selected rows' `item-value`s, for `v-model` with `show-select` |
| `keepSelection` | `boolean`      | `false`                           | Keeps the selection when a filter, `search`, `params` or `action` changes the rows |
| `loadingColor` | `string`        | `primary`                         | Colour of the progress bar while a page loads |

Changing `page`, `itemsPerPage`, `sortBy`, `action`, `method`, `search` or `params` after mount refetches; changes made together send one request. A new `itemsPerPage` goes back to page 1.

**Selection** (`show-select` with `v-model`) is kept across pages and sorting, so rows can be picked on several pages. When a filter, `search`, `params` or `action` changes the rows, it is cleared, as the selected rows may no longer be in them; set `keep-selection` to keep it. A row deleted with `VqDataTableItemAction` (method `DELETE`) or removed with `useVqListControls(id).removeItem()` leaves the selection either way.

**Load errors.** When a page fails to load, the table shows `requestErrorMessage` with a Retry button instead of "No data available", and emits `error`. The `error` slot replaces that, with `{ error, retry, props }`:

```vue
<VqDataTable action="users" :headers="headers">
  <template #error="{ retry }">
    <v-alert type="error" text="Couldn't load users">
      <template #append><v-btn text="Retry" @click="retry" /></template>
    </v-alert>
  </template>
</VqDataTable>
```

Every other `VDataTableServer` prop, slot and event works as usual, such as `show-select` with `v-model` for selection and `no-data-text`. Emits `error` when a fetch fails. A template ref has `reload()`, which fetches the current page again.

Requests send `page`, `itemsPerPage`, and `sortBy`. `VqList` sends `page` and `page_size` instead, so a shared endpoint has to accept both.

**`VqSerialNo`**

A `<td>` showing exactly the number it is given, for the `#` column `collectVqHeaders` adds. Use it in an `item` slot (a whole custom row); without one, `serial-no` on the table does all of this.

| Prop    | Type     | Default | Description |
| ------- | -------- | ------- | ----------- |
| `index` | `number` | —       | The number to show *(required)* |

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { collectVqHeaders } from '@qnx/vuetify'

const headers = collectVqHeaders([{ title: 'Name', key: 'name' }])
const page = ref(1)
const itemsPerPage = ref(10)
</script>

<template>
  <VqDataTable action="users" :headers="headers" v-model:page="page" v-model:items-per-page="itemsPerPage">
    <template #item="{ item, index }">
      <tr>
        <VqSerialNo :index="(page - 1) * itemsPerPage + index + 1" />
        <td>{{ item.name }}</td>
      </tr>
    </template>
  </VqDataTable>
</template>
```

**`VqDataTableItemAction`**

By default it deletes the row: `DELETE {action}/{itemId}` after confirmation. It emits `success` with the response, and `error` with what the request threw. It shows the message and reloads the table by itself. For another action, set `method`, `icon`, `tooltip` and `description`:

```vue
<VqDataTableItemAction action="users" :item-id="item.id" />
<VqDataTableItemAction action="users/toggle-status" :item-id="item.id" method="PUT"
  tooltip="Change status" description="Change this user's status?" :icon="mdiSwapHorizontal" />
```

| Prop          | Type     | Default                           | Description                               |
| ------------- | -------- | --------------------------------- | ----------------------------------------- |
| `id`          | `string` | the enclosing table/list          | Table or list to reload after the action  |
| `itemId`      | `string \| number` | —                      | Row ID, appended to `action` as a path *(required)* |
| `action`      | `string` | —                                 | API endpoint *(required)*                 |
| `method`      | `string` | `"DELETE"`                        | HTTP method                               |
| `title`       | `string` | `locale.confirmTitle`             | Dialog title                              |
| `description` | `string` | `locale.confirmDeleteDescription` | Dialog message                            |
| `icon`        | `string` | Delete icon                       | Icon name or SVG path                     |
| `tooltip`     | `string` | `locale.deleteTooltip` ("Delete") | Tooltip and accessible label              |
| `dialogProps` | `object` | `{ maxWidth: 400 }`               | Props for the confirmation `VDialog`. Its 400px gives way to a width in `defaults: { VDialog }` |

</details>

### List Components

| Component           | Description                                              |
| ------------------- | -------------------------------------------------------- |
| `VqList`            | Infinite-scroll list integrating with `VqTableFilter`    |
| `VqListLoadMoreBtn` | Loads the next page; `VqList` shows one by default       |
| `VqTableFilter`     | Filter form linked to a table/list by `id`               |

<details>
<summary><b><code>VqList</code> &amp; <code>VqTableFilter</code> props</b></summary>

**`VqList`**

| Prop       | Type     | Default | Description                          |
| ---------- | -------- | ------- | ------------------------------------ |
| `id`       | `string` | generated | Links a `VqTableFilter` or `useVqListControls` |
| `action`   | `string` | —       | Fetch endpoint *(required)*          |
| `method`   | `string` | `"GET"` | HTTP method                          |
| `pageSize` | `number` | `10`    | Items per page                       |
| `search`   | `string` | —       | Sent as `search`; a change starts over from page 1 |
| `params`   | `object` | —       | Extra query values; a change starts over from page 1 |
| `filterDebounce` | `number` | `0` | Delay (ms) before a filter or `search` change refetches. Also settable with `defaults: { VqList: { filterDebounce } }` |
| `hideNoData` | `boolean` | `false` | Hides the "No data available" row shown when nothing is loaded |
| `selected` | `any` | — | VList's selected values, for `v-model:selected` with `selectable` |
| `keepSelection` | `boolean` | `false` | Keeps the selection when a filter, `search`, `params` or `action` changes the items |
| `loadMoreBtn` | `boolean` | `true` | Shows a "Load more" button below the list |
| `infinite` | `boolean` | `false` | Loads pages on scroll with `VInfiniteScroll` instead of the button |
| `infiniteProps` | `object` | — | Props for that `VInfiniteScroll`, e.g. `{ height: 400 }` or `{ mode: "manual" }` |

A response without a `total` still pages: a page shorter than `page-size` is the last one.

**Slots:** `default` and `load-more` both receive `{ items, loading, finished, loadMore }`. `no-data` replaces the "No data available" row. When a page fails to load, the list shows `requestErrorMessage` and a Retry button where the load-more button goes (with `infinite`, at the end of the scroll); `error` replaces them, with `{ error, retry, props }` as on `VqDataTable`. The `default` and `load-more` slots also get `error`. The selection (`v-model:selected`) is cleared when a filter, `search`, `params` or `action` changes, unless `keep-selection` is set. `default` is the list's content; `load-more` replaces the button below the list. With `infinite`, `loading`, `empty` and `error` go to `VInfiniteScroll`. Other `VList` slots are forwarded. Without a `default` or `load-more` slot, `VList` renders `items` itself. Emits `error` when a fetch fails. A template ref has `reload()` (from the first page) and `loadMore()`.

**`VqTableFilter`**

| Prop | Type     | Default | Description                                    |
| ---- | -------- | ------- | ---------------------------------------------- |
| `id` | `string` | —       | Must match the paired table/list *(required)*  |
| `validOnly` | `boolean` | `false` | Sends only valid values: while a field has an error, the table or list keeps the last ones. The starting values are always sent |

It is a vee-validate form, so it also takes `initial-values` and `validation-schema`, and holds any `Vq*` field. Its default slot is the fields; there are no events of its own. A template ref's `reset()`, or a `type="reset"` button inside it, puts the fields back to their starting values. Values are sent as query parameters (`status=active`), merged with the table's `search` and `params`.

```vue
<VqTableFilter id="users" :initial-values="{ status: 'active' }">
  <VqTextField name="search" label="Search" />
  <VqAutocomplete name="status" label="Status" :items="['active', 'archived']" clearable />
</VqTableFilter>
<VqList id="users" action="users" :filter-debounce="300" v-slot="{ items }">
  <v-list-item v-for="user in items" :key="user.id" :title="user.name" />
</VqList>
```

**`VqListLoadMoreBtn`** — the button that loads the next page of the enclosing `VqList` and hides once everything is loaded. Place one yourself to put it elsewhere in the list (the list then leaves its own out). It takes every `VBtn` prop: `<VqListLoadMoreBtn variant="outlined" block />`.

</details>

### Composables

| Composable             | Returns                                                            |
| ---------------------- | ----------------------------------------------------------------- |
| `useVqForm(options)`   | A form `wrapper` plus `resetForm`, `values`, `errors`, `meta`, `setFieldValue`, `setValues`, `setErrors`, `validate` |
| `useVqDataTable<T>()`  | A typed `VqDataTable` with inference for item slots               |
| `useVqList<T>()`       | A typed `VqList` with inference for the default slot's `items`    |
| `collectVqHeaders(h)`  | Prepends a `#` serial-number column to a headers array            |
| `useVqListControls<T>(id)` | `reload()`, `reset()`, `updateItem()`, `removeItem()` for the table or list with that `id` |
| `useMessageInstance()` | `success()` / `info()` / `warning()` / `error()` snackbar helpers |

**`useVqForm<TValues>(options)`** takes vee-validate's `useForm` options plus two of its own (`VqFormOption`):

| Option             | Type                     | Description |
| ------------------ | ------------------------ | ----------- |
| `validationSchema` | schema                   | A yup/zod typed schema, or rules per field |
| `initialValues`    | object, ref or getter    | Starting values. A ref or getter resets the form when its content changes |
| `valuesSchema`     | `Record<string, string>` | Maps fields to paths in `initialValues`, e.g. `{ city: 'address.city' }` |
| `formId`           | `string`                 | Id for a `VqSubmitBtn` outside the form. Generated when not set |

The `wrapper` takes `VqForm`'s props (`action`, `method`, `form-data`…) and emits its events.

```vue
<script setup lang="ts">
import { useVqForm } from '@qnx/vuetify'
import { object, string } from 'yup'

const { wrapper: EditUser, values, setFieldValue } = useVqForm<{ name: string; email: string }>({
  validationSchema: object({ name: string().required(), email: string().email() }),
  initialValues: { name: '', email: '' }
})
</script>

<template>
  <EditUser action="users" method="PUT" @success="(r) => console.log(r.getMessage())">
    <VqTextField name="name" label="Name" />
    <VqTextField name="email" label="Email" />
    <v-btn @click="setFieldValue('email', `${values.name.toLowerCase()}@example.com`)">Suggest email</v-btn>
    <VqSubmitBtn />
  </EditUser>
</template>
```

**`useVqDataTable<T>()`** and **`useVqList<T>()`** return the same components with `T` as the row type, so slots are typed:

```vue
<script setup lang="ts">
import { useVqDataTable } from '@qnx/vuetify'

interface User { id: number; name: string; email: string }
const UserTable = useVqDataTable<User>()
const headers = [{ title: 'Name', key: 'name' }, { title: 'Email', key: 'email' }]
</script>

<template>
  <UserTable action="users" :headers="headers">
    <template #item.email="{ item }"><a :href="`mailto:${item.email}`">{{ item.email }}</a></template>
  </UserTable>
</template>
```

**`useMessageInstance()`** queues a message for `VqMessageQueue`: `message.success(text)`, `info`, `warning`, `error`. Call it in `setup` or a store action.

### Models

| Component | `v-model` | Value |
| --------- | --------- | ----- |
| Every field (`VqTextField`, `VqTextarea`, `VqSelect`, `VqCombobox`, `VqCheckbox`, `VqSwitch`, `VqRadioGroup`, `VqNumberInput`, sliders, `VqAutocomplete`, pickers, `VqOtpInput`, `VqFileInput`, `VqFileUpload`, `VqTextEditor`) | `v-model` | The form's value at `name`, both ways. Optional: the form already holds the value. Typed like the Vuetify input's own `v-model` |
| `VqDataTable` | `v-model` | The selected rows' `item-value`s, with `show-select` |
| `VqDataTable` | `v-model:page`, `v-model:items-per-page`, `v-model:sort-by` | The table's paging and sorting, as on `VDataTableServer` |
| `VqList` | `v-model:selected` | `VList`'s selected values, with `selectable` |

```vue
<script setup lang="ts">
import { ref } from 'vue'

const name = ref('')
const selectedIds = ref<number[]>([])
</script>

<template>
  <VqForm action="users">
    <VqTextField v-model="name" name="name" label="Name" />
  </VqForm>
  <VqDataTable action="users" :headers="headers" show-select v-model="selectedIds" />
</template>
```

### Types

Every type is exported from `@qnx/vuetify` (`import type { … }`), and `VqTextEditorInit` and `VqIntegrationsOptions` from `@qnx/vuetify/integrations`.

| Type | What it is |
| ---- | ---------- |
| `HttpMethod` | `"GET" \| "POST" \| "PUT" \| "PATCH" \| "DELETE"`, or any other string |
| `VqFieldRule` | A field rule: `(value) => true \| "message"`, or a promise of one |
| `VqValidateOn` | `"input" \| "blur" \| "submit"` |
| `VqFormSlotProps<T>` | `VqForm`'s default slot: `{ values, errors, meta, loading }` |
| `VqFormExposed<T>` | A `VqForm` template ref: `submit`, `validate`, `reset`, `resetValidation`, `setValues`, `setFieldValue`, `setErrors`, `values`, `errors`, `meta`, `loading` |
| `VqFormOption<T>`, `UseVqFormReturn<T>`, `VqFormWrapper<T>` | `useVqForm`'s options, its return value, and its form component |
| `VqDataTableComponent<T>`, `VqListComponent<T>` | What `useVqDataTable<T>()` and `useVqList<T>()` return |
| `VqListSlotProps<T>` | `VqList`'s `default` and `load-more` slots: `{ items, loading, finished, error, loadMore }` |
| `VqListLoadStatus` | What `loadMore()` resolves to: `"ok" \| "empty" \| "error"` |
| `VqLoadErrorSlotProps` | The `error` slot of `VqDataTable` and `VqList`: `{ error, retry, props }` |
| `VqLocale` | The built-in strings `setVqLocale` overrides |
| `VqPluginOptions` | The plugin's options: `{ locale?: Partial<VqLocale> }` |
| `VqTextEditorInit` | `VqTextEditor`'s `init`: TinyMCE options, the common ones typed |
| `VqIntegrationsOptions` | The integrations plugin's options: `{ baseUrl?: string }` |

```ts
import { ref } from 'vue'
import type { VqFieldRule, VqFormExposed } from '@qnx/vuetify'

const required: VqFieldRule = (value) => !!value || 'Required'
const form = ref<VqFormExposed>()
```

The response types (`ApiResponse`, `ApiErrorCode`…) come from `@qnx/client`; see below.

### Localization

Override any built-in string (`"Submit"`, dialog labels…) with the plugin's `locale` option or `setVqLocale`. It accepts a partial — omitted keys keep the English default. The option applies to that app only, so use it when rendering on a server, where every request has its own app; `setVqLocale` applies to all of them and wins over it, for changing the language later. `resetVqLocale()` takes back what `setVqLocale` set.

`loadMore`, `cancel` and `close` default to Vuetify's own translations (`$vuetify.infiniteScroll.loadMore`, `$vuetify.confirmEdit.cancel`, `$vuetify.close`), so they already follow the locale you set in `createVuetify({ locale })`. Set them here only to change the wording.

```ts
import { setVqLocale } from '@qnx/vuetify'

setVqLocale({
  submit: 'Enviar',
  loadMore: 'Cargar más',
  confirmTitle: 'Confirmación',
  confirmDeleteDescription: '¿Eliminar este registro?',
  confirm: 'Confirmar',
  deleteTooltip: 'Eliminar',
  cancel: 'Cancelar',
  submitErrorMessage: 'Revisa los valores introducidos.',
  requestErrorMessage: 'Algo salió mal. Inténtalo de nuevo.',
  retry: 'Reintentar',
  close: 'Cerrar',
  next: 'Siguiente'
})
```

## 🤖 MCP Server

AI assistants can query this library's docs through the `@qnx/vuetify-mcp` server.

| Tool                     | Description                                            |
| ------------------------ | ----------------------------------------------------- |
| `get_component_list`     | List all components grouped by category               |
| `get_component_docs`     | Full docs for a component: props, events, examples    |
| `get_composable_list`    | List all composables with descriptions                |
| `get_composable_docs`    | Full docs for a composable                            |
| `get_installation_guide` | Installation steps and peer dependencies              |
| `get_usage_guide`        | Practical usage examples                              |

**Supported clients:** Claude Desktop · Claude Code · Cursor · Windsurf · Cline · Continue.dev · Codex CLI · ChatGPT Desktop

```json
{
  "mcpServers": {
    "qnx-vuetify": {
      "command": "npx",
      "args": ["-y", "@qnx/vuetify-mcp"]
    }
  }
}
```

## 🤝 Contributing

Contributions are welcome! For major changes, open an issue first to discuss the direction.

```bash
git clone https://github.com/yatendra121/vq-vuetify.git
cd vq-vuetify
pnpm install
pnpm test:unit     # run the test suite
pnpm lint          # lint & autofix
pnpm build         # build the library
```

Please keep changes focused and update tests as appropriate.

## 📄 License

[MIT](https://github.com/yatendra121/vq-vuetify/blob/main/LICENSE.md) © 2023–PRESENT [Yatendra Kushwaha](https://github.com/yatendra121)
