/**
 * Type test, checked by `vue-tsc --noEmit` (pnpm type-check), never run: what an app gets from
 * the components in TSX and `h()`. Parameters and slot props here have no types of their own,
 * so one the components don't type is an error, and `typed()` rejects one they type as `any`.
 */
import { h } from "vue";
import {
    VqDataTable,
    VqDataTableItemAction,
    VqForm,
    VqList,
    VqMessageQueue,
    VqSelect,
    VqSubmitBtn,
    VqTextField,
    useVqDataTable,
    useVqForm,
    useVqList
} from "../..";

interface User {
    id: number;
    name: string;
}
const UserTable = useVqDataTable<User>();
const UserList = useVqList<User>();
const { wrapper: Login } = useVqForm<{ email: string }>();
const users: User[] = [];

type IsAny<T> = 0 extends 1 & T ? true : false;
const typed = <T,>(value: T, ..._isAny: IsAny<T> extends true ? [never] : []) => value;

export const forms = () => [
    <VqForm
        action="users"
        onSuccess={(response) => typed(response).getMessage()}
        onError={(response, error) => [typed(response), typed(error).response?.status]}
        v-slots={{ default: ({ values, errors, loading }) => [values.name, errors.name, loading] }}
    />,
    <Login action="login" v-slots={{ default: ({ values }) => typed(values.email) }} />,
    // @ts-expect-error not a field of the form
    <Login action="login" v-slots={{ default: ({ values }) => values.nope }} />,
    // @ts-expect-error no action
    <VqForm />,
    <VqTextField name="email" variant="outlined" onUpdate:modelValue={(value) => typed(value)} />,
    // @ts-expect-error no name
    <VqTextField label="Email" />,
    // @ts-expect-error not one of VTextField's variants
    <VqTextField name="email" variant="nope" />,
    <VqSelect
        name="user"
        items={users}
        itemTitle="name"
        v-slots={{ item: ({ item }) => typed(item).name }}
    />,
    <VqSubmitBtn color="primary">Save</VqSubmitBtn>
];

export const lists = () => [
    <VqDataTable action="users" density="compact" onUpdate:page={(page) => typed(page)} />,
    // @ts-expect-error a sort order is asc or desc
    <VqDataTable action="users" sortBy={[{ key: "name", order: "up" }]} />,
    <UserTable
        action="users"
        itemValue={(user) => typed(user).id}
        rowProps={({ item }) => ({ class: typed(item).name })}
        v-slots={{
            item: ({ item, index }) => [typed(item).name, typed(index)],
            "item.name": ({ item }) => typed(item).name,
            error: ({ retry }) => <button onClick={typed(retry)}>Retry</button>
        }}
    />,
    // @ts-expect-error not a key of User
    <UserTable action="users" v-slots={{ item: ({ item }) => item.nope }} />,
    <UserList
        action="users"
        itemTitle={(user) => typed(user).name}
        v-slots={{
            title: ({ item }) => typed(item).name,
            empty: () => "That's all",
            "load-more": ({ items, finished }) => [typed(items).length, typed(finished)]
        }}
    />,
    <UserList
        action="users"
        v-slots={{ default: ({ items }) => items.map((user) => typed(user).name) }}
    />,
    <VqDataTableItemAction action="users" itemId={1} color="error" icon="mdi-delete" />,
    // @ts-expect-error no itemId
    <VqDataTableItemAction action="users" />,
    <VqMessageQueue location="top" timeout={3000} />
];

export const nodes = () => [
    h(VqForm, { action: "users", onSuccess: (response) => typed(response).getMessage() }),
    h(VqTextField, { name: "email", label: "Email" }),
    h(VqDataTable, { action: "users", showSelect: true }),
    h(VqList, { action: "users", lines: "two" }),
    h(UserTable, { action: "users" })
];
