## 1.0.0-beta.3 (2026-12-25)

Breaking

- `collectVqHeaders` is removed. `VqDataTable`'s `serial-no` adds the same `#` column: `:headers="collectVqHeaders(headers)"` is `serial-no :headers="headers"`. An `item` slot stays as it is, with its `<VqSerialNo />`. `serial-no` works in the earlier betas too, so an app can switch before it updates
- `error-response-handler` of `VqForm` and `useVqForm` is removed. An app that still sets it gets no error, but its handler no longer runs. To update an app:
    - Use `@error` for what the server answers and `@request-error` for any other failure, such as a network error. `@error` works like this from 1.0.0-beta.2, so an app can switch before it updates
    - The form shows the field errors itself, so leave out the handler's `setErrors`
    - The handler's axios error is the second argument: `@error="(response, error) => ..."`, with the HTTP status in `error.response?.status`
    - For field errors in a format of your own, read `error.response?.data` and call `setErrors()` on the form's template ref
- `setConfig({ baseUrl })` and the `baseUrl` option of `app.use(VqIntegrations, { baseUrl })` are removed. Set the URL of the TinyMCE script instead: `tinymce-script-src` on the editor, or for every editor in Vuetify's defaults, `VqTextEditor: { tinymceScriptSrc: "/app/static/tinymce/tinymce.min.js" }`. That is the whole URL for `baseUrl: "/app"`. Both work from 1.0.0-beta.2, so an app can switch before it updates. TypeScript reports a `baseUrl` that is still passed to `app.use()`. In plain JavaScript there is no error, but the editors load the script from `/static/tinymce/tinymce.min.js`

Changes in behaviour

- `VqDataTable`, `VqList` and `VqAutocomplete` show a failed load in Vuetify's `VEmptyState`. The message is the same. The Retry button is larger, has VEmptyState's colour, and takes the app's `VBtn` defaults. To style them in one component, set them inside its own defaults: `VqDataTable: { VEmptyState: { color: "primary", VBtn: { variant: "outlined" } } }`. For `VqAutocomplete`, whose message is in its menu, set them inside `VMenu`: `VqAutocomplete: { VMenu: { VEmptyState: { VBtn: { variant: "outlined" } } } }`
- `VqMessageQueue` shows and hides a message with Vuetify's own snackbar transition instead of `scale-transition`. It is shorter, and only fades where the user's system asks for less motion. `<VqMessageQueue transition="scale-transition" />` keeps the old one

Fixes

- `VqAutocomplete` doesn't fetch its options again when its `params` change but send the same query, such as `{ city: null }` becoming `{ city: '' }`. `VqDataTable` and `VqList` already did this
- The numbers of `VqDataTable`'s `serial-no`, and of `VqSerialNo`, change together with the rows. Before, they changed as soon as another page was asked for, so on a slow connection the old rows had the new page's numbers until it arrived

## 1.0.0-beta.2 (2026-12-22)

Breaking

- Vuetify 4.4 or later is required (`^4.4.0`, was `^4.3.0`), the first version with `VTimeInput`
- `VqTimePicker` is Vuetify's `VTimeInput` bound to the form. A time can be typed as well as picked, and is shown in the format of Vuetify's locale, `02:30 PM` in English, instead of the stored `14:30`. It still stores `HH:mm`. To update an app:
    - Move `format`, `min`, `max`, `use-seconds` and the `allowed-*` props from `picker-props` to the field. In `picker-props` they reach only the menu, not a typed time. `:picker-props="{ format: '24hr' }"` becomes `format="24hr"`
    - On desktop the menu has boxes for the hour and minute instead of the clock. `:picker-props="{ variant: 'dial' }"` brings the clock back
    - Space no longer opens the menu, ArrowDown still does. Enter opens it as well as submitting the form, as in `VqDatePicker`
    - The input is a text box, not a `combobox`: a test that finds it with `getByRole("combobox")` needs `"textbox"`
    - Its `v-model` is typed `string | null` instead of `string`, as a cleared time is `null`
    - An initial value that isn't a time, such as `9:30 AM`, shows an empty field. It stays in the form's values until the user enters a time
- `VqList` sends its page size as `itemsPerPage`, as `VqDataTable` does, instead of `page_size`, so one endpoint can serve both. An endpoint that reads only `page_size` falls back to its own page size, and the list may end too early. Read `itemsPerPage` there, or have the list send both with `:params="{ page_size: 10 }"`
- `VqForm` / `useVqForm`: `success-response-handler` is removed, use `@success`. An app that still sets it gets no error, but its handler no longer runs. `@success` passes an `ApiResponse` instead of the body, so `body.data` is `response.getData()`, and `body.total` is `response.getField('total')`. Instead of the handler's second argument, use the form's template ref: `reset()` for `resetForm()`, and `setErrors()`
- `VqList`: `hide-no-data` is removed. An empty `<template #no-data />` in the list does the same
- Names that differed between similar components are now the same. A template that still uses an old one gives no error, so search the app for them:
    - `VqList`: `page-size` is `items-per-page`, as on `VqDataTable`. Left as it was, the list loads 10 items at a time. In Vuetify's defaults, `VqList: { pageSize: 25 }` is `VqList: { itemsPerPage: 25 }`
    - `useVqForm`: the option `formId` is `id`, and `resetForm()` is `reset()`, as on `VqForm`. To keep a name of your own: `const { reset: resetForm } = useVqForm()`
    - `VqDataTableItemAction`: `id` is `list-id`, the `id` of the table or list to reload. A button inside the table or list it reloads needs neither, so remove it there. An `id` is now the button's own HTML id, so left on a button outside the table, the table isn't reloaded
- `VqSerialNo` numbers its row itself, across pages, and has no `index`: `<VqSerialNo :index="index + 1" />` is `<VqSerialNo />`. An `index` that is still there changes nothing, so rows that started again at 1 on every page now go on at 11. It works in `VqDataTable`'s `item` slot only; anywhere else, write `<td>{{ index + 1 }}</td>`
- `VqTextEditor`: `base-url` and `files-path` are one prop, `tinymce-script-src`, the name TinyMCE's own Vue component has. `base-url="/tinymce" files-path="tinymce.min.js"` is `tinymce-script-src="/tinymce/tinymce.min.js"`. An editor that still has the old ones gives no error, but loads the script from the default URL. To set it for every editor, use Vuetify's defaults: `VqTextEditor: { tinymceScriptSrc: "/tinymce/tinymce.min.js" }`
- The names deprecated in 1.0.0-beta.0 are removed. The replacements work in the earlier betas too, so an app can switch before it updates:
    - `VqDatatableItemAction`: `VqDataTableItemAction`
    - `useFormFilterRepository('users_filter')`: `useVqListControls('users')`
    - `updateItemKeyValue('users', id, key, value)`: `useVqListControls('users').updateItem(id, key, value)`
    - `updateItemValue('users', id, row)`: `useVqListControls('users').updateItem(id, row)`
    - `deleteItemValue('users', id)`: `useVqListControls('users').removeItem(id)`

Deprecated, and still working

- `error-response-handler` of `VqForm` and `useVqForm`: use `@error` and `@request-error`. `@error` now also gets the axios error, so it can do what needed the handler:
    - The form shows the field errors itself, so leave out the handler's `setErrors`
    - For the HTTP status, use the second argument: `@error="(response, error) => ..."` with `error.response?.status`. `@error` runs for a 401, 403, 404 or 409 with an `errorCode` too, so if an axios interceptor already reports those, check for 400 and 422
    - For field errors in a format of your own, read `error.response?.data` and call `setErrors()` on the form's template ref
- `setConfig({ baseUrl })` and the `baseUrl` option of `app.use(VqIntegrations, { baseUrl })`: set `tinymceScriptSrc` in Vuetify's defaults. It is the whole URL, so `baseUrl: "/app"` is `"/app/static/tinymce/tinymce.min.js"`

Changes in behaviour

- Clearing a `VqDatePicker` or `VqTimePicker` stores `null`, like the other fields, instead of `undefined`. JSON leaves `undefined` out, so an update kept the old date on the server. An optional date in a yup schema needs `.nullable()`, as a clearable text field's does: `string().nullable()`
- The `locale` option of `app.use(VqVuetify, { locale })` applies to that app only. Before, it set the strings of every app in the process, so server-rendered requests in different languages could mix. `setVqLocale` still applies to every app and wins over the option, and `resetVqLocale()` goes back to it
- A click on `VqDataTableItemAction`'s button no longer reaches its table row, so it doesn't fire the table's `@click:row` as well. When its dialog closes, focus always goes back to the button. Before, it stayed on a field the user had moved to while the dialog was open
- `VqDataTable` and `VqList` don't request again when a filter or `params` change leaves the query as it was, such as `null` becoming `""`, or a `VqTableFilter` without values leaving the page
- With `@qnx/composables` 1.0.0-beta.4 or later, `VqForm` / `useVqForm` with `form-data` sends a cleared field (`null` or `""`) as an empty string, so the server can clear it too. Before, it was left out and the server kept the old value. A server that rejects an empty optional field, such as `price=`, has to accept it. A field without a value (`undefined`) is still left out
- A `VqTableFilter` with values that appears once its table or list has loaded, such as in a lazy tab, waits for `filter-debounce` like any filter change
- `VqSubmitBtn`, `VqListLoadMoreBtn` and `VqDataTableItemAction` take the `color` of Vuetify's `defaults: { VBtn }`. Before, they were `primary` whatever the app set there, which they still are without it. To keep one `primary`, set it on the component: `VqSubmitBtn: { color: 'primary' }`
- The `variant` and `size` of the Retry button of a failed load can be set with `VBtn` inside the component's own defaults, `VqDataTable: { VBtn: { variant: 'tonal' } }`. Before, only the `error` slot could change them

Fixes

- `useVqListControls(id)`, `VqDataTableItemAction` and a `VqTableFilter` work on every mounted table and list with that `id`, such as a table for wide screens and a list for narrow ones. Before, the two shared one set of rows, and only one of them reloaded
- `VqDataTable` goes to page 1 when its `page` is set together with a filter, `params` or `items-per-page` change. Before, the order of the attributes decided, so it could show another page and still emit `update:page` with `1`
- A `VqSubmitBtn` stays in its loading state when the `id` of its `VqForm` changes during the request
- An `action` that already has a query, such as `users?role=admin`, works on `VqDataTable`, `VqList`, `VqAutocomplete` and `VqDataTableItemAction`. Before, a table requested `users?role=admin?page=1`, and a row action put the id after the query
- `VqDataTable`'s `v-model:page` follows the table when it goes back to page 1 for a filter, `search`, `params`, `items-per-page` or `reset()`. Before, the parent kept the old page, so asking for that page again did nothing
- `VqList` no longer skips a row after `useVqListControls(id).removeItem()`. When the row is gone from the server too, the next ones move up a place, so loading more now reads the last loaded page again first, for the row that moved into it
- `useVqListControls(id).reload()`, and the reload of a `VqDataTableItemAction`, during `filter-debounce` goes to page 1 and clears the selection, as the waiting filter change would have. Before, a table showed the new filter's rows on its old page and kept the selection
- `VqForm` / `useVqForm` log a failed submit when nothing listens for `error` and it isn't fully shown on the fields: an error body without field errors, such as a 403 with an `errorCode`, or an error for a name no field has, such as `tags.0`. Before, the submit seemed to do nothing
- Types: `VqSelect`, `VqCombobox`, `VqCheckbox`, `VqSwitch`, `VqRadioGroup` and `VqDatePicker` report a missing `name` and an unsupported `validate-on` in templates, as the other fields do, and `VqDatePicker` accepts its own `date-only`
- `VqMessageQueue` follows `closable` and `close-text`, set on it or in Vuetify's `defaults`, and the app's `defaults: { VSnackbarQueue }`. Before, its button was always shown with the library's text, and its `location` and `transition` won over those defaults
- A `default` slot on `VqTimePicker` shows next to its menu, as in `VDateInput`. Before, it replaced the menu, so the picker didn't open
- `VqDataTableItemAction`'s Confirm button has the `color` set on the component, such as `color="error"`, and its `icon` takes every kind of icon Vuetify does, a component included. Before, Confirm stayed `primary`, and an icon that isn't a string gave a warning
- `VqTableFilter` takes `validate-on`, as `VqForm` does. Before, it had no effect
- With `validate-on="blur"` and `rules`, a date typed into `VqDatePicker`, and the last entry typed into a `multiple` `VqCombobox`, are validated when the field loses focus. Before, the value from before the typing was, so a required field said it was required with the date in it
- With `validate-on="blur"`, `VqColorPicker` and `VqDatePicker` aren't validated while the user is in their menu. Before, a required color said it was required as soon as the picker was clicked, and a required date once the arrow keys moved into the calendar
- `VqForm` / `useVqForm` with `method="GET"` sends its values as the query. Before, they were in the body, which browsers drop
- `VqAutocomplete` says "Loading items..." while its options load, and so does a server-rendered `VqDataTable`, instead of "No data available"
- `useVqListControls(id)` and `VqDataTableItemAction` warn in the console when there is no mounted table or list with that `id`. Before, `reload()` and `reset()` did nothing, and `updateItem()` and `removeItem()` logged that the row was missing
- Types: hovering a prop or event in an editor shows its description. Before, those of events and of every prop with a default, such as `method`, `serial-no` or `items-per-page`, were missing from the package
- Types: rules typed as `VqFieldRule` fit the `rules` of every field. Before, only `VqOtpInput` and `VqTextEditor` accepted them. `VqFieldRule` is now the type Vuetify's inputs take, so a rule that returns either a value or a promise is a type error on those two as well: make it `async`
- Types: `useTemplateRef('form')` and `InstanceType<typeof VqForm>` have the component's own methods: `submit()`, `reload()`, `loadMore()`, `reset()`, ... Before, only `ref<VqForm>()` had them
- Types: with `useVqDataTable<User>()` and `useVqList<User>()`, functions given to `item-value`, `row-props`, `cell-props`, `item-title` and the like get a `User`. Before, they got `any`
- Types: in TSX, `v-slots` on `VqForm` and `useVqForm`'s form, and on `useVqDataTable<User>()`, types its slot props. Before, they were `any`
- `VqOtpInput` and `VqTextEditor` take the message props of the other fields: `hint`, `persistent-hint`, `messages` and `max-errors`, and their types know `hide-details`, `error-messages`, `disabled` and `readonly`. Before, a hint ended up as an attribute in the HTML
- `page`, `items-per-page`, `filter-debounce` and `VqTextEditor`'s `height` can be written as attributes, `items-per-page="25"`, as on Vuetify's components. Before, that gave a type error and a warning
- `VqDataTable`'s `sort-by` takes a sort item without an `order`, as `VDataTableServer` does, and requests it ascending. Before, the header showed the column as sorted but the request left it out
- `VqDatePicker` works with a date library set in Vuetify's `date: { adapter }`, such as Dayjs or Luxon. Before, it threw an error once it had a value
- A `type="reset"` button in `VqForm` / `useVqForm` shows no error on the fields it resets. Before, a field with `validate-on="input"`, or one that showed an error, could say it was required with its starting value in it. Its `v-model` no longer becomes `null` in between either
- `class` and `style` on `VqTextEditor` go on its outer element, as on the other fields. Before, they had no effect, as they were on the textarea that TinyMCE hides
- `VqTextEditor` takes TinyMCE's `license_key` in `init`, as TinyMCE's evaluation notice says to. Before, only `license-key` on the editor worked, as TinyMCE's Vue component drops the one in `init`
- With vee-validate rules as the form's `validation-schema`, such as `{ email: 'required' }`, a message names the field by its `label`: "Email is required". Before, it had the source of a function in place of the name
- `defaults: { VqListLoadMoreBtn: { text } }` sets the button's text, as it does for `VqSubmitBtn`
- Screen readers say the `label` of a `VqSlider` when its thumb gets the focus. Before, the thumb had no name, as Vuetify connects the label of a slider to nothing. An `aria-label` on the field still wins

Works with more of Vuetify

- A template ref to a field, other than `VqTextEditor`, has everything one to its Vuetify input has: `focus()`, `blur()`, `select()`, a select's `menu`, ... Before, it had only the field's props. `validate()`, `reset()` and `resetValidation()` act on the form: the first checks the field's `rules` or schema, and `reset()` puts the starting value back instead of emptying the field. The types know them too, with `ref<VqTextField>()` or `useTemplateRef()`
- Named `rules`, for an app with Vuetify's `createRulesPlugin`: `:rules="['required', ['minLength', 8]]"`. As in Vuetify, a string is then always a name, so a rule that is a message itself, such as `[taken ? 'Name is taken' : true]`, needs to be a function: `[() => !taken || 'Name is taken']`
- Locale strings can be keys of Vuetify's messages: `app.use(VqVuetify, { locale: { submit: '$vuetify.vq.submit' } })`. They change with Vuetify's `locale.current`, so an app with several languages doesn't need to call `setVqLocale` for each
- A Vq component in Vuetify's `aliases` takes every prop from the defaults of its alias. Before, only its own props, such as `name`, not those of the Vuetify component, such as `variant`

Performance

- Typing in a field of `VqForm` / `useVqForm` no longer renders the form's whole slot again, and with it every field that has inline `rules`, `items` or a slot. The slot renders again only for the slot props it uses: `values`, `errors`, `meta` or `loading`

Internal

- Less code and smaller type files behind the same exports. A table or list keeps its own rows instead of storing them in Pinia, so they no longer show in the Pinia devtools

## 1.0.0-beta.1 (2026-12-21)

New components

- `VqSelect`, `VqCombobox`, `VqSwitch`, `VqRadioGroup`, `VqNumberInput`, `VqSlider` and `VqRangeSlider`: Vuetify's `VSelect`, `VCombobox`, `VSwitch`, `VRadioGroup`, `VNumberInput`, `VSlider` and `VRangeSlider` bound to the form field `name`, like the other fields. They take every prop, event and slot of the Vuetify input, and `rules`, `validate-on` and `v-model` as the other fields do. `VqSwitch` submits `false` (or its `false-value`) when left off, like `VqCheckbox`; `VqSlider` starts at `min` and `VqRangeSlider` at `[min, max]` when the form has no value for them

Breaking

- Vuetify 4.3 or later is required (`^4.3.0`, was `^4.1.0`). In earlier versions `VqRadioGroup` doesn't validate on blur
- vee-validate 4.13 or later is required (`^4.13.0`, was `^4.12.0`). In 4.12, resetting a form that has `initial-values` drops the starting value of a field they leave out, such as the `false` of an unchecked `VqCheckbox`

Added

- `VqAutocomplete` takes `server-search`, for an `action` that returns only some of the options: the typed text is sent as `search`, after `filter-debounce` (300 ms by default). Selected options keep their titles when later answers leave them out; give a saved value's option with `items`. It also takes `params`, extra query values for `action`
- `VqDataTableItemAction` emits `success`, with the response, and `error`, with what the request threw
- `VqTableFilter`'s template ref has `reset()`, which puts its fields back to their starting values. With its `valid-only` prop, a value that fails validation is not sent: the table or list keeps the last valid ones

Fixes

- `VqTimePicker`'s input is a `combobox` that names its menu, as `VSelect`'s is, so screen readers may announce whether the picker is open. A test that finds it with `getByRole("textbox")` needs `"combobox"`
- `VqAutocomplete` shows a message and a retry button in its menu when loading the options fails, as `VqDataTable` and `VqList` do. Before, it said "No data available"
- `useVqListControls(id).updateItem()` / `removeItem()` and the deprecated helpers find a row by the `item-value` of its table or list, else by `id` as before. With `item-value="uuid"` they found no row
- A row deleted from a table or list also leaves its selection when `item-value` is a path, a function, or set in `createVuetify({ defaults })`
- `VqDataTableItemAction`'s dialog follows a `maxWidth` or `width` set in `defaults: { VDialog }`. It was always 400px, unless `dialog-props` said otherwise
- Importing a component no longer bundles every Vuetify component the library uses. The package is now published as one file per module, so an app's bundler can drop the rest: with Vite 8, an app importing only `VqTextField` goes from 209 KB to 40 KB of gzipped JavaScript, its dependencies included. Apps that use the plugin still get every component; see "Bundle size" in the README
- `createVuetify({ defaults })` now sets the components' own props too, such as `VqDataTable: { itemsPerPage: 25 }`, `VqList: { pageSize: 25 }`, `VqForm: { validateOn: "blur" }` (`useVqForm`'s form included), `VqDatePicker: { dateOnly: false }`, `VqDataTableItemAction: { dialogProps }` and every prop of `VqTextEditor`. They were ignored before, except `filterDebounce` and `loadingColor`, so check your `defaults` for values that had no effect until now. As with Vuetify's components, `defaults.global` applies to them too, and a prop set on the component wins

## 1.0.0-beta.0 (2026-12-06)

The first 1.0 beta, published under the `next` tag: `npm install @qnx/vuetify@next`. It also contains the 0.10.0 changes listed further down, as 0.10.0 was not published on its own.

Upgrade notes

`@qnx/vuetify` now works with `@qnx/composables` 1.0 (`next`, `^1.0.0-beta.2`), which brings `@qnx/client` 1.0. It is the required peer dependency, and Node 20.19 or later (or 22.12 or later) is needed, as it is for `@qnx/composables`. App code that calls `@qnx/composables` directly has to follow its upgrade notes; the ones apps setting up `@qnx/vuetify` usually meet:

- `setHandleUnauthenticated` is removed: what a 401 does is the app's to decide. Add a response interceptor to the axios instance, as the README's Configuration shows
- Import from `@qnx/composables`: the `@qnx/composables/axios` entry is removed
- `setAxiosInstance(instance)` takes an axios instance (`setAxiosInstance(axios.create({ baseURL }))`) and returns nothing. `AxiosPlugin`, `provideAxiosInstance`, `axiosInstanceKey` and `getAxiosInstance` are removed, so every component sends through that one instance
- In tests, a mocked request that fails must reject with a real `AxiosError`: `readErrorResponse`, which the components use to read a failure, ignores anything else, so a plain `{ response: { status, data } }` reads as a network error

Changes in behaviour:

- `VqDataTable` and `VqList` leave empty filter values (`null`, `undefined`, `""`, an invalid Date) out of the query string instead of sending `search=`, as `objectToQueryString` now does. `0`, `false` and Dates are still sent
- `VqForm` / `useVqForm` emit `error`, with the field errors shown, for an error body with an `errorCode` at any status (403, 404, 409, 500...), not only for a 400 or 422. Before, those emitted `submitted-request-error` (now `request-error`). A 5xx without an `errorCode` still does
- `VqForm` / `useVqForm` read a 401 like any other status: `error` with an `errorCode` body, else `request-error`. Before, a 401 emitted nothing and only ran the `setHandleUnauthenticated` handler
- `VqDataTable`'s `sortBy` defaults to `[]`, so no `sortBy` is sent unless you set one. Before, every table sent `sortBy[0][name]=asc`, even without a `name` column. Pass `:sort-by="[{ key: 'name', order: 'asc' }]"` to keep the old sort
- `VqDatePicker` is built on Vuetify's `VDateInput` and `VqColorPicker` on `VColorInput`, instead of a read-only text field with a hand-made menu. They take those components' props directly: `field-props` and `type` are removed (put text field props on the component itself; a dialog is not offered by Vuetify's inputs). `VqDatePicker` shows dates in the format of Vuetify's locale (`display-format` changes it), accepts typed dates, and still stores `YYYY-MM-DD`. `VqColorPicker` shows Vuetify's OK/Cancel actions by default (`hide-actions` removes them)
- `VqTimePicker` takes VTextField props itself, with `picker-props` and `menu-props` for the picker and its menu, as `VDateInput` does. `field-props` and `type` are removed. It no longer forces a 24-hour clock or its own title: Vuetify's defaults apply, so set `:picker-props="{ format: '24hr' }"` to keep the 24-hour clock. The stored value is still `HH:mm`
- Fields pass only `error-messages`, which Vuetify derives the error state from, instead of also setting `error` and `messages`
- `VqList` shows a "Load more" button below the list by default, so a list pages without a `#load-more` slot. Set `:load-more-btn="false"` to load pages yourself, such as on scroll; a `load-more` slot still replaces it. Attrs go to the inner `VList` as before. A `VqListLoadMoreBtn` placed in the list, as 0.9 lists did in their `default` slot, takes its place, so an upgraded list shows one button
- `VqList`'s `load-more` slot renders below the list, where the built-in button goes, instead of inside the `VList` after the `default` slot. `loadMore()` returns a Promise of `"ok"`, `"empty"` or `"error"`, resolved once the page is in, and a call while a page is loading waits for it instead of returning at once
- `VqFileInput` stores its file at `name`, like every other field: `name="avatar"` is validated by a schema on `avatar` and submitted as `avatar`. Before, it was stored under the literal key `avatar[file]` unless `raw-name` was set. The `raw-name` prop is removed. To keep sending `avatar[file]`, set `name="avatar[file]"`
- `VqDataTableItemAction` deletes by default: `method` defaults to `DELETE` (was `PUT`) and its tooltip to "Delete" (was "Change Status"), matching its delete icon and confirmation text. The locale key `changeStatusTooltip` is renamed to `deleteTooltip`. For a status change, set `method="PUT"`, `tooltip`, `description` and `icon`
- `VqDataTableItemAction`'s `action` and `item-id` are required. Before, they defaulted to `user/change-status` and `0`, so a missing `item-id` sent a request for row `0`
- `VqDataTableItemAction` shows the new locale string `requestErrorMessage` ("Something went wrong. Please try again.") when a request fails without an error body, such as a network error. `submitErrorMessage` is now only for an error body without a message
- `VqTextEditor` loads TinyMCE from `/static/tinymce/tinymce.min.js` on the app's own origin by default, instead of from `http://localhost:3000/`. Its default plugins and toolbar no longer list ones TinyMCE 7 removed (`template`, `print`) or that need a paid plan (`permanentpen`, `formatpainter`, `pageembed`, `a11ycheck`, comments, `checklist`)
- The published `exports` no longer have a `require` entry: the package is ES modules only, and that entry pointed CommonJS tools at ES module code
- The published `exports` list only `@qnx/vuetify`, `@qnx/vuetify/integrations` and `@qnx/vuetify/package.json`. The `./*` entry, which also exposed every built file, is removed: a deep import such as `@qnx/vuetify/dist/index.js`, or of a build chunk whose name changes with each release, no longer resolves. Import from the package itself
- Peer dependency ranges are set: `vue` `^3.5.2`, `vee-validate` `^4.12`, `axios` `^1.2.3` (the version `@qnx/composables` 1.0 needs), and `@tinymce/tinymce-vue` `^6.2` for `VqTextEditor`. Vue 3.5.0 and 3.5.1 run the components, but their types reject `VqForm`'s event handlers and `VqDataTable`'s slots in TSX. tinymce-vue before 6.2 has no `readonly`, so the editor stayed editable in a read-only form
- `VqDataTableItemAction`'s button is `density="comfortable"` (36px instead of 48px), so it fits a compact table row without making it taller. Set `density="default"`, or `defaults: { VqDataTableItemAction: { density: 'default' } }`, to keep the larger button
- `VqTimePicker` shows a clock icon before the field (`$clock`), as `VqDatePicker` and `VqColorPicker` show theirs. `prepend-icon=""` removes it
- `VqOtpInput` keeps a message row below its boxes, like the other fields, so an error appears without moving the content below it. `hide-details` removes the row
- `VqOtpInput` no longer sets `base-color="primary"`, so its boxes look like Vuetify's `VOtpInput` and the other fields. Set `defaults: { VqOtpInput: { baseColor: 'primary' } }` to keep it
- `VqForm` / `useVqForm` events are renamed to short names: `submitted-success` → `success`, `submitted-error` → `error`, `submitted-client-error` → `invalid`, `submitted-request-error` → `request-error`. The payloads are the same. The misspelled `submited-*` events, deprecated since 0.9, are removed too
- `VqMessageQueue` uses Vuetify's `VSnackbarQueue`. A message leaves the message store when it is shown, and the snackbar is fixed to the window instead of positioned in its parent. The `Close` / `Next (n)` action stays
- `VqFileUpload` shows its error state like the other fields, with the input in error colours
- The locale keys `loadMore`, `cancel` and `close` default to Vuetify's own translations (`$vuetify.infiniteScroll.loadMore`, `$vuetify.confirmEdit.cancel`, `$vuetify.close`), so they follow `createVuetify({ locale })`. The load-more button reads "Load more" (was "Load More"); `setVqLocale({ loadMore: 'Load More' })` keeps the old text. The unused `selectTime` key is removed
- `VqMessageQueue` passes its attrs and slots to `VSnackbarQueue`, so it takes that component's props (`location`, `timeout`, `color`...). Its action button no longer forces a white text colour: it uses the snackbar's own action styling
- `VqTextEditor` follows the current Vuetify theme: `is-dark` defaults to the theme's `dark` instead of `false`, and the editor reloads with TinyMCE's dark or light skin when the theme changes. Its label and error are rendered by Vuetify's `VLabel` and `VMessages`
- The default confirmation text of `VqDataTableItemAction` reads "Are you sure you want to delete this record?"
- A field's `rules` are run by the form: a failing rule blocks the submit and emits `invalid`, as a schema does. Before, the error showed but the form was still sent. With a `validation-schema` on the form, field rules are ignored, with a console warning, as in vee-validate
- `VqCheckbox` submits `false`, or its `false-value`, when left unchecked. Before, an unchecked checkbox was left out of the request. A checkbox group (`value` or `multiple`) has no default
- `error-messages` given to a field are shown after its validation error. Before, they replaced it
- `VqDataTable` and `VqList` send their first request once mounted, with the values of a `VqTableFilter` placed after them and on the table's `page`. Before, a table sent one request without the filter values and a second one from page 1
- `VqDataTable` goes back to page 1 when `items-per-page` changes, with one request. Before, it requested the old page with the new size, then the last page that exists
- `VqDataTable` and `VqList` show the error when a page fails to load: `requestErrorMessage` with a Retry button (the new locale string `retry`), in place of the table's "No data available" and the list's load-more button. The `error` slot replaces it, with `{ error, retry, props }`. A table drops the rows it showed before, as they belong to another page or filter. Before, the table read "No data available" or kept the old rows, and the list kept its load-more button. `VqList`'s `infinite` mode shows the same instead of a bare "Load more" button
- `VqDataTable`'s selection (`v-model` with `show-select`) and `VqList`'s (`v-model:selected`) are cleared when a filter, `search`, `params` or `action` changes the rows. Paging and sorting keep it. Set `keep-selection` to keep it always, as before
- A row deleted with `VqDataTableItemAction` (method `DELETE`) or removed with `useVqListControls(id).removeItem()` / `deleteItemValue` leaves the selection of its table or list. Before, its id stayed selected after the table reloaded, so a bulk action sent it again. Rows match on `item-value` (default `id`), also for `return-object` selections
- `VqList` shows "No data available" (Vuetify's `noDataText`) when nothing is loaded. `hide-no-data` removes it, and the `no-data` slot replaces it
- `VqSubmitBtn` and `VqAutocomplete` have component names matching their exports (`VqSubmitBtn`, `VqAutocomplete`), as Vue Devtools and warnings show them
- `yup` is no longer an optional peer dependency: the library never imports it. Any schema vee-validate accepts, yup's included, still works as `validation-schema`
- A failed request is logged to the console only when nothing listens for the event that reports it: `request-error` on `VqForm` / `useVqForm`, and `error` on `VqDataTable`, `VqList` and `VqAutocomplete`. Before, it was logged even when the app handled the event. A 400 or 422 without an error body, which emits `request-error`, is now logged too when nothing listens
- `VqMessageQueue`'s action reads `Next (2)`, with a space, instead of `Next(2)`
- `updateItemKeyValue`, `updateItemValue`, `deleteItemValue` and `useVqListControls(id).updateItem()` / `removeItem()` log which row id and list they couldn't find, instead of "Item id not exist"
- `v-model` on `VqTextEditor` is typed as the editor's HTML `string`, so a `ref('')` binds to it in a TypeScript template

Features

- `id` is optional on `VqForm`, `useVqForm` (`formId`), `VqDataTable` and `VqList`: one is generated when not set. It is only needed to link components: a `VqTableFilter`, `useVqListControls`, or a `VqSubmitBtn` outside its form
- `VqDataTableItemAction` reloads the table or list it is in, so `id` is optional there too
- `app.use(VqVuetify)` installs Pinia when the app has none, and takes options: `app.use(VqVuetify, { locale: { submit: 'Save' } })`
- The integrations plugin takes the TinyMCE base URL: `app.use(VqIntegrations, { baseUrl: '/tinymce' })`
- `VqDataTable`'s `serial-no` prop adds a first `#` column numbered across pages, without `collectVqHeaders`, an `item` slot or `VqSerialNo`
- `useVqListControls<Row>(id)` also returns `updateItem(itemId, row)`, `updateItem(itemId, key, value)` and `removeItem(itemId)`, so one composable reloads a list and changes its rows
- `VqDatatableItemAction` is renamed to `VqDataTableItemAction`, spelled like `VqDataTable`, and the plugin registers it globally. Its `createVuetify({ defaults })` key is `VqDataTableItemAction`
- `VqDataTableItemAction`'s `dialog-props` go to its confirmation `VDialog`, which was always 400px wide: `:dialog-props="{ maxWidth: 600 }"`
- `VqForm` and `useVqForm`'s form component render Vuetify's `VForm` instead of a plain `<form>`, and take `disabled` and `readonly`: `disabled` disables every field and the form's `VqSubmitBtn` (also one outside it, linked with `form`) and blocks submitting; `readonly` makes every field read-only. A `type="reset"` button restores the initial values. The form has VForm's `v-form` class
- `VqForm` and `useVqForm`'s form component give their default slot `{ values, errors, meta, loading }`, and a template ref to them has `submit()`, `validate()`, `reset()`, `resetValidation()`, `setValues`, `setFieldValue`, `setErrors`, `values`, `errors`, `meta` and `loading`, as Vuetify's `VForm` exposes `validate()` and `reset()`. The types are exported as `VqFormSlotProps` and `VqFormExposed`
- A template ref to `VqDataTable` has `reload()`, and one to `VqList` has `reload()` and `loadMore()`, so a table or list in the same template is reloaded without an `id`
- `useMessageInstance()` also returns `info()`
- `VqDataTable` and `VqList` take `search`, sent as `search=`, and `params`, extra query values. A change to either refetches from the first page, `search` after `filter-debounce`, so a search field or a fixed filter needs no `VqTableFilter`
- `filter-debounce` can be set app-wide: `defaults: { VqDataTable: { filterDebounce: 300 }, VqList: { filterDebounce: 300 } }`
- Fields and `VqForm` take `validate-on`: `submit` (default), `input` or `blur`. A field's own value wins over the form's. Once a field shows an error, it still re-validates as its value changes
- `v-model` on a field follows the form's value both ways, and `setFieldValue`, `setValues` and a reset update it
- `VqList`'s `infinite` prop loads pages as the end of the list scrolls into view, with Vuetify's `VInfiniteScroll`, instead of with the button. `infinite-props` go to it, its `loading`, `empty` and `error` slots can be given to `VqList`, a failed page shows a retry button, and the scroll starts over when the list reloads from the first page
- `VqDataTable`'s `loading-color` prop sets the colour of its loading bar, which was always `primary`. It can be set app-wide with `defaults: { VqDataTable: { loadingColor } }`
- Every Vq component reads its styling from `createVuetify({ defaults })` under its own name, like Vuetify's components: `defaults: { VqSubmitBtn: { color: 'secondary', size: 'large' }, VqTextField: { variant: 'outlined' }, VqDataTable: { density: 'compact' } }`. Any prop of the Vuetify component it renders can be set there, `class` and `style` too, and nested defaults (`VqSubmitBtn: { VBtn: { … } }`) apply inside it. A prop on the component still wins, and `defaults.VBtn`, `defaults.VTextField` and so on still apply
- `VqDataTable`, `VqList` and `VqAutocomplete` read a page as `@qnx/response` 1.0 sends it, `{ data: Row[], total }`. The nested `{ data: { data: Row[], total } }` still works

Types

- A field's `v-model` has the type of the Vuetify input it renders, as on that input: `VqTextField`'s is a string, `VqCheckbox`'s is `VCheckbox`'s, `VqFileInput`'s is `File | File[]`. Before, it was `any`, so binding a number to a text field or a string to a file input type-checked. `VqAutocomplete`'s stays untyped, as `VAutocomplete`'s is
- `VqForm` / `useVqForm`'s `invalid` event gives vee-validate's `InvalidSubmissionContext` (`values`, `errors`, `results`), and `request-error` always gives an `Error`: the `AxiosError` when the request was sent, else an `Error` whose `cause` is what was thrown. Both were `any`
- The form component of `useVqForm<T>()` types its default slot by `T`: `values.email`, `errors.email`. `VqFormSlotProps<T>` and `VqFormExposed<T>` take the values type, and their `setValues`, `setFieldValue`, `setErrors`, `validate` and `reset` are vee-validate's typed ones
- `VqFormOption`'s `validationSchema` has vee-validate's type, and `valuesSchema` is `Record<string, string>`; both were `any`. `VqForm`'s `initial-values` is an object
- `VqList`'s `selected` and `VqDataTable`'s `model-value` take any mutable array, so `v-model:selected` and `v-model` bind to a `number[]` or `User[]`. `VqList`'s `selected` was typed `undefined` by `VList`'s generic props
- The published types import only from the peer dependencies' public entries. `VqTimePicker`'s `picker-props` and `menu-props`, `VqDataTableItemAction`'s `dialog-props`, `VqList`'s `infinite-scroll-props` and the `VqDatatableItemAction` alias spelled out Vuetify's prop types in full, importing Vuetify internals (`vuetify/lib/...`) and `vue-router`, which an app may not have. `index.d.ts` is 72 KB instead of 182 KB, and the build fails if a declaration imports anything else
- The published types no longer declare a global `JSX.ElementChildrenAttribute` or add `JSXComponent` to `vue`, which changed JSX checking in the apps that installed the package. The global component types are unchanged
- `VqTableFilter` no longer deep-watches its values: the store holds the form's reactive values object, so the list already sees every edit
- `src/__tests__/types/templateTypes.vue` checks the template types an app gets with `vue-tsc` (`strictTemplates` is on): each `@vue-expect-error` must hit, so a type that widens to `any` fails the type check

Deprecated

- `VqDatatableItemAction`: use `VqDataTableItemAction`. The old name stays a named export, not registered globally, so an app's own global component of that name keeps working
- `useFormFilterRepository(id + "_filter")`: use `useVqListControls(id)`
- `updateItemKeyValue`, `updateItemValue` and `deleteItemValue`: use `useVqListControls(id).updateItem` / `.removeItem`

Fixes

- `VqForm` / `useVqForm` emit `success` with an `ApiResponse` whose getters work when the body is not a JSON object, such as `null`. Before, `getMessage()` on it threw, as `@qnx/client` 1.0's `ApiResponse` only replaces a missing body
- `VqDataTableItemAction` treats a success whose body is `null` as a success. Before, it showed the request-failed message and didn't reload the table, although the request had succeeded
- `VqForm` / `useVqForm` emit `request-error`, not `error`, for a 400 or 422 whose body is not a JSON object, such as a text one, which has no field errors to show; `VqDataTableItemAction` shows the request-failed message for it
- `@qnx/client` is no longer a dev dependency: `@qnx/composables` brings it and re-exports what the components use
- `VqList` pages a response without a `total`: a page shorter than `page-size` is the last one. Before, it stopped after the first page
- `VqDataTable` sends `search` to the server. Before, a `search` change only made the table request the same page again, without it
- Changes to a table's page, sort and filters made in the same tick send one request
- `VqList` sends one first request in `infinite` mode, and a `loadMore()` before the first page is in waits for it instead of sending another
- `VqList` with `infinite` and a height (`:infinite-props="{ height: 400 }"`) loads a page as the end of the list scrolls into view. Before, the list shrank to that height and scrolled itself, so its end stayed in view and every page loaded as soon as the list was on screen
- `VqDataTable` and `VqList` accept every `VDataTableServer` / `VList` prop in TSX, such as `show-select` and `density`. Before, their types left some out
- `VqDataTable` and `VqList` refetch when `method` changes
- Leaving a field marks it touched, so `meta.touched` is set. Before, it stayed `false`
- `v-model` on a field and the form's value no longer drift apart: the form starts from the `v-model` value, and `setFieldValue` updates the input. Before, the input kept showing the `v-model` value
- `VqAutocomplete` drops the options fetched from the previous `action` when `action` changes. Before, they stayed selectable if the new request failed or until it answered
- `VqTimePicker`'s clear icon (`clearable`) clears the stored time. Before, clicking it left the time unchanged
- `VqDataTableItemAction` shows the server's error message from an error body, such as a 401, 403 or 409, instead of always the generic one
- A `VqTableFilter`'s `initial-values` are used from the first request. Before, `VqDataTable` ignored them until a filter changed, and `VqList` did too when the filter came after it
- `VqDataTableItemAction` reloads the table through the Pinia store of its own app, also when the request returns after another app became active (SSR, several apps on one page)
- `VqForm` keeps what the user typed when its parent re-renders with an inline `:initial-values="{ ... }"`, a new but equal object. Before, every parent render reset the form to it. Values with other content still reset it. A `useVqForm` `initialValues` getter that runs again with equal values keeps it too, and a `reactive()` one changed in place still resets
- `VqDataTable` and `VqList` follow a changed `id`: their rows, `useVqListControls(id)`, `VqTableFilter` and `VqDataTableItemAction` use the new one. Before, they kept the first `id`, and the old one's store entries stayed behind. A `VqTableFilter` whose `id` changes filters the list it now names
- `VqDataTable` and `VqList` send no request asked for in the tick they unmount, such as a `reload()` before leaving the page. Before, it was sent after the unmount, where nothing aborted it. A `reload()` waiting for the first load stops waiting when the list unmounts before mounting
- A `VqDataTable` or `VqList` that replaces one with the same `id` in a transition keeps its rows in the store, so `useVqListControls(id)` reaches them. Before, the old one removed them as it left
- `VqDataTableItemAction`'s default delete icon showed nothing with Vuetify's default icon set (the mdi font), as it was an SVG path read as a CSS class. It is drawn as an SVG with any icon set
- `VqOtpInput` and `VqTextEditor` follow `disabled` and `readonly` on `VqForm` (or a `VForm`), as the other fields do. `VqOtpInput` ignores a paste while read-only
- `VqTimePicker`'s menu no longer opens in a disabled or read-only form, or with the field's own `disabled` / `readonly`, where it could still change the value
- `VqOtpInput` and `VqTextEditor` show their errors like the other fields: in Vuetify's message row at full strength, with `VqTextEditor`'s label in the error colour. Before, the message was faint, and placed differently for each
- `VqCheckbox` and `VqOtpInput` start empty (`false`, `""`) at a new `name` too, as they do on mount
- `VqList` no longer shows the previous rows when the first page for a new filter, `search`, `params` or `action` fails: it shows the error alone, as `VqDataTable` does. A failed later page still keeps the rows already loaded
- `useVqListControls(id)` matches row ids loosely, as the selection does: `updateItem("7", ...)` and `removeItem("7")` find the row with id `7`. Before, they logged "Item id not exist"
- `VqDataTableItemAction` encodes `item-id` in the URL, so an id such as `a/b` is one path segment
- `VqDataTable` reads a `null` `page`, `items-per-page` or `sort-by` as the default instead of throwing, `VqList` a `null` `page-size`, and `VqAutocomplete` a `null` `items`
- `VqDatePicker` shows nothing for a day that doesn't exist, such as `2024-02-30`, instead of rolling it over to March 1st. Years before 100 stay as given, and years before 1000 are stored with four digits (`0999-01-05`)
- `VqTextEditor` clears its content when the form resets. Before, TinyMCE kept the old text
- `VqOtpInput` shows a number, such as `1234` from the server, in its boxes. Before, they were empty
- `setVqLocale({ key: undefined })` puts that string back to its default, instead of leaving `VqSubmitBtn` without text
- `useVqForm()` called outside a component, such as in a module or a store, gives each form its own id. Before, every such form got `vq-form-`, so they shared their busy state and each other's `VqSubmitBtn`, as `useId` returns `""` there

Accessibility

- Fields set `aria-invalid="true"` on their input while they show an error, from validation or `error-messages`. An `aria-invalid` you pass wins
- `VqOtpInput` links its error message to the code input with `aria-describedby`, as the other fields do, so screen readers read it with the input
- `VqTextEditor` names its editing area with its `label` (TinyMCE's `iframe_aria_text`), instead of TinyMCE's generic "Rich Text Area". An `iframe_aria_text` in `init` wins
- `VqTimePicker`'s input tells screen readers it opens a picker (`aria-haspopup="dialog"`) and whether it is open (`aria-expanded`)
- `VqDataTableItemAction`'s confirmation is an `alertdialog` named by its title and described by its text, and its button has `aria-haspopup="dialog"`. Closing it gives focus back to the button, unless the user moved focus elsewhere. Before, focus fell to the page body
- `VqDataTable` is `aria-busy` while a page loads
- `VqListLoadMoreBtn` shows its loading state without being disabled, so keyboard focus stays on it while the next page loads. Before, focus was lost each time it was pressed. Clicks while loading still send no second request
- `VqMessageQueue` keeps a message up for Vuetify's default 5 seconds, instead of 2.5, which was too short to read. The timer still pauses on hover and focus. Set `defaults: { VqMessageQueue: { timeout: 2500 } }` or the `timeout` prop to keep the old one

Performance

- `VqDataTable`, `VqList` and `VqAutocomplete` show a loaded page and end their loading state in one update. Before, they rendered once more in between, with every row: a table now renders twice per load, as Vuetify's own `VDataTableServer` does, instead of three times
- A `VqList` whose slots don't read `loading` no longer renders again, with every loaded item, when a page starts loading. Loading 5 more pages in a list without slots renders a third as many list items as before
- Bundlers drop the stores and fields an app doesn't import. The package is one bundled file, so `sideEffects: false` can't remove unused modules from it, and the Pinia stores and `defineVqField` fields were kept in every app: importing only `setVqLocale` bundled 5.5 KB, now 1 KB, and `VqTextField` alone 5.4 KB, now 3.1 KB (unminified)

Internal

- The source is reorganised by responsibility: `components/{form,fields,list,feedback}`, `composables/`, `stores/`, `utils/` and `integrations/tinymce/`. Duplicated logic is shared: one submit pipeline for `VqForm` and `useVqForm`, one fetch helper (abort and error reporting) for `VqDataTable`, `VqList` and `VqAutocomplete`, and one plugin helper for both entries. The public API, exported types and global component types are unchanged
- `src/__tests__/integration.spec.tsx` runs the components against the real `@qnx/composables` and `@qnx/client` 1.x, with nothing mocked: requests go through an app's own axios instance (base URL, interceptor), whose adapter plays the server. It covers what the other specs mock away: JSON and multipart bodies, reading 422 and other `@qnx/response` error bodies, 5xx and network failures, the list query string, aborting superseded and unmounted requests, and both page body shapes
- `pnpm test:coverage` measures coverage (`@vitest/coverage-v8`), and fails below 100% of lines, branches and functions

### Prepared as 0.10.0

Not published on its own; these changes ship in 1.0.0-beta.0.

Upgrade notes

Each component's same-name type (`VqDataTable`, `VqForm`, `VqSubmitBtn`, ...) is now the instance a template ref holds, as `VqTextField` already was and as `VTextField` is in Vuetify, so `ref<VqDataTable>()` types the ref. Before, most were constructor types, some of them wrong: `VqForm` was typed as vee-validate's `Form`, which it doesn't render. Nothing changes at runtime. Code that used one of these types as the component itself needs `typeof`:

```ts
const table = ref<VqDataTable>(); // a template ref
const Table: typeof VqDataTable = VqDataTable; // the component
```

`VqDatePicker` now stores the picked date as a `YYYY-MM-DD` string by default (`date-only` defaults to `true`). The `Date` it stored before reached the server as the previous day anywhere east of Greenwich, since JSON writes it in UTC. Code or schemas that expect a `Date` (for example `z.date()`) can set `:date-only="false"` to keep the old value.

Fixes

- `VqDatePicker` shows a date sent at UTC midnight (Laravel's `2024-01-15T00:00:00.000000Z`) on that day, instead of the day before west of Greenwich

## 0.9.1 (2026-12-01)

Fixes

- `VqForm` and `useVqForm` emit `submitted-request-error` when a 400 or 422 response has no error body; before, the submit failed with no event. A 401 still goes only to the handler set with `setHandleUnauthenticated`
- `VqDatatableItemAction` reloads the table named by its current `id`, not the `id` it was mounted with
- A table or list no longer sends an extra request when `reload()` or `reset()` runs while a debounced filter change is pending
- `VqMessageQueue` removes the message that was dismissed or timed out, by its `id`, instead of always the first one

## 0.9.0 (2026-11-09)

Upgrade notes

Nothing changes at runtime for existing code, but the stricter types can report new errors in apps that type-check:

- Vuetify's prop types now apply to the Vq wrappers, so a loosely typed value (for example a `string` passed as a `sortBy` order) needs narrowing
- `useVqForm().wrapper` requires `action`
- `VqForm`'s `valuesSchema` must map field names to path strings

Features

- `VqForm` / `useVqForm`: the events are now also emitted as `submittedSuccess`, `submittedError`, `submittedClientError` and `submittedRequestError`. The misspelled `submited*` names are still emitted and are deprecated
- `useVqListControls(id)`: `reload()` / `reset()` for a table or list by its `id`, without the `_filter` suffix `useFormFilterRepository` needs
- Editor IntelliSense: hover docs for every Vq prop, component and helper; `useVqDataTable<T>()` / `useVqList<T>()` type every slot by row; `useVqForm().wrapper` has typed props and events; typed `error` events; `method` suggests HTTP methods
- Typed `collectVqHeaders` headers, `VqDatatableItemAction` button props, `VqTextEditor` `init`, picker `fieldProps`, and `updateItemKeyValue<Row>` / `updateItemValue<Row>`
- New exported types: `HttpMethod`, `VqDataTableComponent`, `VqListComponent`, `VqListSlotProps`, `VqFormWrapper`, `VqFormOption`, `UseVqFormReturn`, `VqTextEditorInit`

## 0.8.10 (2026-11-04)

Bug Fixes

- `VqDataTable` / `VqList`: `reload()` and `reset()` now work. The table ignored them entirely, and both were silently dropped when no `VqTableFilter` was mounted, so `VqDatatableItemAction` never refreshed its table
- `VqTableFilter`: pressing Enter no longer natively submits the form and reloads the page
- `deleteItemValue` / `updateItemValue`: an unknown id no longer deletes the last row or throws
- `VqForm`: `submitedClientError` is now emitted; it was documented but never fired
- `VqForm`: 500s and network failures no longer end in an unhandled rejection with no event; they emit the new `submitedRequestError`
- `VqForm`: pressing Enter during a request no longer submits twice
- `VqForm`: an error thrown by `successResponseHandler` is no longer reported as a failed request
- `VqForm`: `valuesSchema` no longer sets a field to the schema object when a path is missing, reverses wildcard arrays, or throws on a missing array
- `useVqForm`: `initialValues` are now applied, plain objects and omitted values no longer trigger a Vue warning, the form renders its `id`, and `submited*` events are declared
- `VqDatePicker`: date-only values no longer show the previous day west of Greenwich, `multiple` now reaches the picker, invalid values show as empty, and formatting no longer depends on the browser locale
- `VqOtpInput`: validation messages are now displayed, and values from `initialValues` are no longer wiped
- `VqAutocomplete`: later changes to `items` and `action` now apply
- `VqSubmitBtn`: shows loading for the form named by the `form` prop, forwards named slots, and no longer warns outside a form
- `VqDataTable`: later changes to `page`, `itemsPerPage`, `sortBy`, and `action` now apply
- `VqList` / `VqDataTable`: filter values of `0` and `false` are no longer sent blank, and `Date` values, the default for a `VqDatePicker` filter, are sent as ISO strings instead of being dropped
- `VqDataTable`: changing `action` now returns to the first page, as `VqList` does
- `VqList`: the documented `load-more` slot now renders, other `VList` slots are forwarded, and `VList` can render `items` when no slot is given
- `VqList`: `loadMore` no longer aborts an in-flight page or requests past the end; `pageSize` and `action` changes now apply
- `VqTextEditor`: `label` and `placeholder` now work, `baseUrl` no longer needs a trailing slash, attrs reach the editor, and no empty error paragraph is rendered
- `VqColorPicker`: object values no longer show as `[object Object]`
- `VqFileInput`: errors reported on `name` or `name.file`, including Laravel-style `name.file` server errors, are now displayed instead of blocking submit with no message
- `VqDatatableItemAction`: double-clicking confirm no longer repeats the request, and empty success messages are not shown
- Pickers: the `type` prop now applies after mount, and Space or ArrowDown now opens them; they could only be opened by mouse before
- `VqListLoadMoreBtn`: no longer logs a Vue warning when given attrs on a finished list
- Pickers: `id` and `placeholder` now reach the text field instead of being lost, and attrs no longer trigger the "Extraneous non-props attributes" Vue warning
- `VqDatatableItemAction`: attrs no longer trigger the same Vue warning

Features

- Export `VqDatatableItemAction` (named export only, so the plugin can't replace an app's own global component), `VqMessageQueue`, and `useMessageInstance`
- `VqDatePicker`: add `dateOnly` to store `YYYY-MM-DD` strings; the default stays a `Date`
- `VqFileInput`: add `rawName` to store the value at `name`, so a schema on `name` can pass; the default key stays `name[file]`
- `VqDataTable` / `VqList`: add `filterDebounce`
- `VqList`: add `method`
- `VqAutocomplete`: emit `error` when fetching options fails
- `VqDatePicker` / `VqTimePicker` / `VqColorPicker`: add `fieldProps` for the text field
- `VqDatePicker`: close after picking a single date
- `VqDatatableItemAction`: add `tooltip`, an accessible label, numeric `itemId`, and attrs forwarding
- `VqTextEditor`: add `init` for extra TinyMCE options
- `useVqForm`: also return `values`, `errors`, `meta`, `setFieldValue`, `setValues`, `setErrors`, and `validate`
- Fields: re-validate on change once they show an error, so the message clears when corrected
- Locale: add `selectTime`, `close`, and `next`
- Types: slot types for `useVqList` now include `loadMore`, `finished`, and `loading`; the never-emitted `changed` event is removed

Chores

- Fix `pnpm lint` with an ESLint flat config (the old `.eslintrc.cjs` is ignored by ESLint 10)
- Fix `pnpm build` on pnpm 11 by allowing the `@parcel/watcher` build script
- `build:types` no longer depends on the checkout folder being named `vq-vuetify`
- Move `vue` from `dependencies` to `devDependencies` (it stays a peer) so consumers can't end up with two copies
- Drop `@mdi/js` (peer and dev) and `@rushstack/eslint-patch`, which nothing uses any more
- Share the duplicated field, form-submit, and list-filter logic; remove dead code (`VqTest`, `collectValidationListeners`, `useFormRepository`, unused type and style files)
- Fix the `.gitignore` entry that ran `temp-types` and `pnpm-lock.yaml` together
- Add regression tests for all of the above

## 0.8.6 (2026-11-03)

Bug Fixes

- Make the `VqList`/`VqDataTable` dataset and snackbar message state SSR-safe by moving them from module scope into Pinia
- `VqList`/`VqDataTable`: stop swallowing fetch failures; real errors are logged and emitted through a new `error` event, while aborted requests stay silent
- `VqForm`: set the busy state synchronously so a stale timer can't re-enable the submit button mid-request and allow a double submit

Chores

- Bump `vite` to `^8.0.16` to patch a security advisory
- Refresh locked dependencies within their existing ranges to clear high-severity audit findings; tested against `vuetify` 4.3.1

## 0.8.5 (2026-06-07)

Bug Fixes

- `VqDataTable`: bind `itemsPerPage` and `sortBy` to `VDataTableServer` so the documented props actually control the table
- `VqFileUpload`: import `VFileUpload` from `vuetify/components` (promoted out of labs in Vuetify 4.1) instead of `vuetify/labs/VFileUpload`

Tests

- Add Vitest coverage across all components, composables and stores (21 spec files, 92 tests), including a jsdom polyfill setup for Vuetify overlay/loading components

Chores

- Bump `vuetify` dev and peer dependency to `^4.1.0` (required for the stable `VFileUpload`)
- Stop re-exporting `VqDatatableItemAction` from the components barrel

## 0.8.1 (2026-05-27)

Bug Fixes

- Fix `resetRequired` watch calling wrong store action (`setReloadValue` → `setResetValue`), causing the flag to never clear
- Fix duplicate `useFormFilterStore()` call in `VqList`
- Fix `VqTableFilterHandler` storing a stale snapshot of form values; now watches and syncs live changes to store
- Fix `VqDatatableItemAction` and `VqAutocomplete` not cancelling in-flight requests on unmount
- Fix false error message shown in `VqDatatableItemAction` when request is cancelled on unmount
- Fix `totalItems` becoming `NaN` after item deletion in list composable
- Fix `setReloadValue`/`setResetValue` crashing when called before `addForm`
- Replace `toRefs(store)` with `storeToRefs` in `MessageQueue`
- Add `updateValues` action to `formFiler` store for live form value sync
- Abort in-flight requests in `VqDataTable` and `VqList` on unmount

Chores

- Update dependencies (`@qnx/composables`, `@types/node`, `sass`, `vite`, `vite-plugin-dts`, `vitest`, `vue-tsc`)
- Add `@qnx/client` dev dependency to satisfy `@qnx/composables` 0.8.0 type declarations
- Improve tsconfig: broaden include to all source files, add `noFallthroughCasesInSwitch`, remove unused `allowJs`/`experimentalDecorators`/`emitDecoratorMetadata`

## 0.8.0 (2026-04-10)

Features

- Add `@qnx/composable` for axios functionality

Bug Fixes

- Correct engines field to exclude unstable Node versions
- Add `yup` and `@tinymce/tinymce-vue` as optional peer dependency
- Update deps

Documentation

- Updated documentation

## 0.7.20 (2026-04-04)

- fix: update vuetify labs component
- fix: update vite 8

## 0.7.12 (2026-01-13)

- fix: update deps

## 0.7.10 (2025-06-25)

- fix: update Pinia 3.x changes
- fix: update deps

## 0.7.8 (2025-04-24)

Bug Fixes

- fix: update deps

## 0.7.7 (2024-01-22)

Bug Fixes

- fix: bundle size issue

## 0.7.5 (2024-01-22)

Features

- VqFileUpload: new component added

## 0.7.2 (2024-01-19)

Bug Fixes

- Feat: updated deps

## 0.7.0 (2024-12-05)

Bug Fixes

- Fix: build issue with vue 3.5
- Feat: updated deps

## 0.6.32 (2024-11-02)

Bug Fixes

- Docs: added docs url

## 0.6.30 (2024-10-26)

Bug Fixes

- workspace: handled external deps and deps version

## 0.6.26 (2024-10-16)

Bug Fixes

- workspace: update dependencies

## 0.6.20 (2024-10-01)

Bug Fixes

- workspace: fix dependencies conflict
- workspace: update dependencies

## 0.6.14 (2024-04-12)

Features

- Docs: added examples url

## 0.6.12 (2024-04-09)

Features

- VqColorPicker: integrated with textfield
- VqDatePicker: integrated with textfield

Bug Fixes

- VqOtpInput: fix highlighted color

## 0.6.10 (2024-04-08)

Features

- VqTimePicker: added component

Bug Fixes

- Reduced codes duplication

## 0.6.6 (2024-03-10)

Features

- docs: added more details of components

## 0.6.5 (2024-02-20)

Features

- VqColorPicker: added component

Bug Fixes

- VqDatePicker: model value issue
- VqOtpInput validate model value

## 0.6.3 (2024-02-08)

Bug Fixes

- Updated dependencies
- Improved typescript support

## 0.6.2 (2023-12-17)

Bug Fixes

- VqForm: Fixed reactive initial value
- VqForm: Removed external submit button functionalilty

## 0.6.0 (2023-11-15)

Bug Fixes

- Support Vuetify 3.4.0 Changes: Libs components path

## 0.5.97 (2023-11-13)

Bug Fixes

- VqSubmitButton: Fixed form submit button issue if it defined from outside of form component
