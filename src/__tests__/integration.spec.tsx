import { mount, flushPromises } from "@vue/test-utils";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { VAutocomplete } from "vuetify/components";
import { createPinia, setActivePinia, type Pinia } from "pinia";
import { ref } from "vue";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import axios, { AxiosError, CanceledError, type InternalAxiosRequestConfig } from "axios";
import { ApiResponse, setAxiosInstance } from "@qnx/composables";
import {
    VqAutocomplete,
    VqDataTable,
    VqDataTableItemAction,
    VqForm,
    VqList,
    VqMessageQueue,
    VqSubmitBtn,
    VqTableFilter,
    VqTextField
} from "..";

// Nothing is mocked here: requests go through the real @qnx/composables (useAsyncAxios,
// readErrorResponse, objectToQueryString, objectToFormData) and @qnx/client's ApiResponse, to
// an app's own axios instance, whose adapter plays the server. What an app sees end to end.

interface SentRequest {
    method: string;
    url: string;
    headers: Record<string, unknown>;
    data: unknown;
    signal?: AbortSignal;
}
type Reply = { status: number; data?: unknown } | "network-error";
type Handler = (request: SentRequest) => Reply | Promise<Reply>;

const server = {
    requests: [] as SentRequest[],
    handler: (() => ({ status: 200, data: {} })) as Handler
};
const urls = () => server.requests.map((r) => `${r.method} ${decodeURIComponent(r.url)}`);

const adapter = async (config: InternalAxiosRequestConfig) => {
    const request: SentRequest = {
        method: (config.method ?? "get").toUpperCase(),
        url: `${config.baseURL ?? ""}/${config.url ?? ""}`,
        headers: config.headers.toJSON(),
        data: typeof config.data === "string" ? JSON.parse(config.data) : config.data,
        signal: config.signal as AbortSignal | undefined
    };
    server.requests.push(request);
    const aborted = new Promise<never>((_, reject) =>
        request.signal?.addEventListener("abort", () =>
            reject(new CanceledError(undefined, undefined, config))
        )
    );
    const reply = await Promise.race([server.handler(request), aborted]);
    if (reply === "network-error") {
        throw new AxiosError("Network Error", AxiosError.ERR_NETWORK, config, {});
    }
    const response = {
        data: undefined,
        ...reply,
        statusText: "",
        headers: {},
        config,
        request: {}
    };
    if (reply.status >= 400) {
        throw new AxiosError(
            `Request failed with status code ${reply.status}`,
            reply.status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
            config,
            {},
            response
        );
    }
    return response;
};

// A reply the test releases by hand, to look at the state while the request runs.
const deferred = () => {
    let resolve!: (reply: Reply) => void;
    const promise = new Promise<Reply>((r) => (resolve = r));
    return { promise, resolve };
};

// vee-validate debounces schema validation by 5ms.
const settle = async (ms = 20) => {
    await flushPromises();
    await new Promise((r) => setTimeout(r, ms));
    await flushPromises();
};

const page = (rows: unknown[], total = rows.length) => ({
    status: 200,
    data: { data: rows, total }
});
const buttonText = (label: string) =>
    Array.from(document.body.querySelectorAll<HTMLElement>(".v-btn")).find(
        (b) => b.textContent?.trim() === label
    )!;

describe("integration with @qnx/composables and @qnx/client", () => {
    const vuetify = createVuetify();
    let pinia: Pinia;
    const plugins = () => ({ global: { plugins: [vuetify, pinia] }, attachTo: document.body });

    beforeAll(() => {
        // The app's instance: a base URL and an auth header from an interceptor.
        const api = axios.create({ baseURL: "/api", adapter });
        api.interceptors.request.use((config) => {
            config.headers.set("Authorization", "Bearer t0ken");
            return config;
        });
        setAxiosInstance(api);
    });

    afterAll(() => setAxiosInstance(axios));

    beforeEach(() => {
        pinia = createPinia();
        setActivePinia(pinia);
        server.requests = [];
        server.handler = () => ({ status: 200, data: {} });
    });

    afterEach(() => {
        document.body.innerHTML = "";
        vi.restoreAllMocks();
    });

    it("runs against the 1.x (next) releases", () => {
        const require = createRequire(import.meta.url);
        const composablesPkg = require.resolve("@qnx/composables/package.json");
        const clientPkg = createRequire(composablesPkg).resolve("@qnx/client/package.json");
        const version = (path: string) => JSON.parse(readFileSync(path, "utf8")).version;
        expect(version(composablesPkg)).toMatch(/^1\./);
        expect(version(clientPkg)).toMatch(/^1\./);
    });

    describe("VqForm", () => {
        const mountForm = (props: Record<string, unknown> = {}, initial = { email: "a@b.c" }) =>
            mount(VqForm, {
                props: { action: "users", initialValues: initial, ...props },
                slots: {
                    default: () => [<VqTextField name="email" label="Email" />, <VqSubmitBtn />]
                },
                ...plugins()
            });
        const submit = async (wrapper: ReturnType<typeof mountForm>) => {
            await wrapper.find("form").trigger("submit");
            await settle();
        };

        it("posts the values as JSON through the app's instance and emits an ApiResponse", async () => {
            server.handler = () => ({
                status: 201,
                data: { data: { id: 5 }, message: "User created." }
            });
            const wrapper = mountForm();
            await submit(wrapper);

            expect(server.requests).toHaveLength(1);
            const [sent] = server.requests;
            expect(sent).toMatchObject({
                method: "POST",
                url: "/api/users",
                data: { email: "a@b.c" }
            });
            expect(sent.headers.Authorization).toBe("Bearer t0ken");
            expect(sent.headers["Content-Type"]).toMatch(/application\/json/);

            const [response] = wrapper.emitted("success")![0] as [ApiResponse];
            expect(response).toBeInstanceOf(ApiResponse);
            expect(response.getMessage()).toBe("User created.");
            expect(response.getData()).toEqual({ id: 5 });
            expect(response.getErrorCode()).toBeUndefined();
        });

        it("sends the method it is given", async () => {
            const wrapper = mountForm({ action: "users/5", method: "PUT" });
            await submit(wrapper);
            expect(urls()).toEqual(["PUT /api/users/5"]);
        });

        it("sends multipart FormData with form-data, files included", async () => {
            const file = new File(["x"], "a.txt", { type: "text/plain" });
            const wrapper = mount(VqForm, {
                props: {
                    action: "uploads",
                    formData: true,
                    initialValues: { title: "Doc", file, tags: ["a", "b"] }
                },
                slots: { default: () => <VqTextField name="title" /> },
                ...plugins()
            });
            await submit(wrapper);

            const data = server.requests[0].data as FormData;
            expect(data).toBeInstanceOf(FormData);
            expect(data.get("title")).toBe("Doc");
            expect((data.get("file") as File).name).toBe("a.txt");
            expect([data.get("tags[0]"), data.get("tags[1]")]).toEqual(["a", "b"]);
            expect(wrapper.emitted("success")).toHaveLength(1);
        });

        it("shows a 422's field errors on the fields and emits error", async () => {
            server.handler = () => ({
                status: 422,
                data: {
                    message: "The given data was invalid.",
                    errorCode: "validation_failed",
                    errors: { email: ["Email is taken."] }
                }
            });
            const wrapper = mountForm();
            await submit(wrapper);

            expect(wrapper.text()).toContain("Email is taken.");
            expect(wrapper.find("input").attributes("aria-invalid")).toBe("true");
            const [response] = wrapper.emitted("error")![0] as [ApiResponse];
            expect(response.getErrorCode()).toBe("validation_failed");
            expect(response.getErrors()).toEqual({ email: ["Email is taken."] });
            expect(wrapper.emitted("requestError")).toBeUndefined();
        });

        it("reads a @qnx/response error at another status, such as a 409, as error", async () => {
            server.handler = () => ({
                status: 409,
                data: { error: "Already invited.", errorCode: "conflict" }
            });
            const wrapper = mountForm();
            await submit(wrapper);

            const [response] = wrapper.emitted("error")![0] as [ApiResponse];
            expect(response.getError()).toBe("Already invited.");
            expect(response.getErrorCode()).toBe("conflict");
        });

        it.each([
            ["a 500 page", () => ({ status: 500, data: "<html>Server Error</html>" })],
            ["a 401 without an error body", () => ({ status: 401, data: "" })],
            ["a 422 without a body", () => ({ status: 422, data: undefined })],
            ["a network error", () => "network-error" as const]
        ])("emits requestError with the AxiosError for %s", async (_, reply) => {
            vi.spyOn(console, "error").mockImplementation(() => {});
            server.handler = reply as Handler;
            const wrapper = mountForm();
            await submit(wrapper);

            const [error] = wrapper.emitted("requestError")![0] as [Error];
            expect(axios.isAxiosError(error)).toBe(true);
            expect(wrapper.emitted("error")).toBeUndefined();
            // The form can be sent again.
            expect(wrapper.find(".v-btn").attributes("disabled")).toBeUndefined();
        });

        it("is busy while the request runs, and sends no second one meanwhile", async () => {
            const reply = deferred();
            server.handler = () => reply.promise;
            const wrapper = mountForm();
            await submit(wrapper);
            await submit(wrapper);

            expect(server.requests).toHaveLength(1);
            expect(wrapper.find(".v-btn").classes()).toContain("v-btn--loading");

            reply.resolve({ status: 200, data: {} });
            await settle();
            expect(wrapper.find(".v-btn").classes()).not.toContain("v-btn--loading");
            expect(wrapper.emitted("success")).toHaveLength(1);
        });

        it("passes the AxiosError to `error` as well, for its status and body", async () => {
            server.handler = () => ({ status: 409, data: { errorCode: "conflict", by: "Ann" } });
            const wrapper = mountForm();
            await submit(wrapper);

            const [response, error] = wrapper.emitted("error")![0] as [ApiResponse, AxiosError];
            expect(response.getErrorCode()).toBe("conflict");
            expect(axios.isAxiosError(error)).toBe(true);
            expect(error.response).toMatchObject({ status: 409, data: { by: "Ann" } });
        });

        it("passes the AxiosError to error-response-handler", async () => {
            server.handler = () => ({ status: 422, data: { errorCode: "validation_failed" } });
            const handler = vi.fn();
            const wrapper = mountForm({ errorResponseHandler: handler });
            await submit(wrapper);

            const [error] = handler.mock.calls[0];
            expect(axios.isAxiosError(error)).toBe(true);
            expect(error.response.status).toBe(422);
            expect(wrapper.emitted("error")).toBeUndefined();
        });
    });

    describe("VqDataTable", () => {
        const headers = [{ title: "Name", key: "name", sortable: true }];
        const cells = (wrapper: { findAll: (s: string) => { text: () => string }[] }) =>
            wrapper.findAll("tbody td").map((td) => td.text());

        it("requests the first page and shows a @qnx/response page body", async () => {
            server.handler = () => page([{ id: 1, name: "Ann" }], 25);
            const wrapper = mount(VqDataTable, {
                props: { action: "users", headers, params: { status: 0, active: false } },
                ...plugins()
            });
            await settle();

            expect(urls()).toEqual(["GET /api/users?status=0&active=false&page=1&itemsPerPage=10"]);
            expect(server.requests[0].headers.Authorization).toBe("Bearer t0ken");
            expect(cells(wrapper)).toEqual(["Ann"]);
            expect(wrapper.text()).toContain("1-10 of 25");
        });

        it("reads the nested { data: { data, total } } shape too", async () => {
            server.handler = () => ({
                status: 200,
                data: { data: { data: [{ name: "Bob" }], total: "3" } }
            });
            const wrapper = mount(VqDataTable, {
                props: { action: "users", headers },
                ...plugins()
            });
            await settle();
            expect(cells(wrapper)).toEqual(["Bob"]);
            expect(wrapper.text()).toContain("of 3");
        });

        it("sends the sort a header click sets", async () => {
            server.handler = () => page([{ name: "Ann" }]);
            const wrapper = mount(VqDataTable, {
                props: { action: "users", headers },
                ...plugins()
            });
            await settle();
            await wrapper.find("thead th").trigger("click");
            await settle();

            expect(urls()[1]).toBe("GET /api/users?page=1&itemsPerPage=10&sortBy[0][name]=asc");
        });

        it("sends a VqTableFilter's values, from the first page", async () => {
            server.handler = () => page([{ name: "Ann" }], 40);
            const wrapper = mount(
                () => (
                    <div>
                        <VqTableFilter id="users">
                            <VqTextField name="search" />
                        </VqTableFilter>
                        <VqDataTable id="users" action="users" headers={headers} page={2} />
                    </div>
                ),
                plugins()
            );
            await settle();
            await wrapper.find("input").setValue("an");
            await settle();

            expect(urls()).toEqual([
                "GET /api/users?page=2&itemsPerPage=10",
                "GET /api/users?search=an&page=1&itemsPerPage=10"
            ]);
        });

        it("aborts the superseded request and keeps the latest rows", async () => {
            const first = deferred();
            server.handler = (r) =>
                r.url.includes("search=b") ? page([{ name: "B" }]) : first.promise;
            const search = ref("a");
            const wrapper = mount(
                () => <VqDataTable action="users" headers={headers} search={search.value} />,
                plugins()
            );
            await settle();
            search.value = "b";
            await settle();

            expect(server.requests[0].signal?.aborted).toBe(true);
            first.resolve(page([{ name: "A" }]) as Reply);
            await settle();
            expect(cells(wrapper)).toEqual(["B"]);
            expect(wrapper.text()).not.toContain("Something went wrong");
        });

        it("aborts its request when it unmounts", async () => {
            server.handler = () => deferred().promise;
            const wrapper = mount(VqDataTable, {
                props: { action: "users", headers },
                ...plugins()
            });
            await settle();
            wrapper.unmount();
            expect(server.requests[0].signal?.aborted).toBe(true);
        });

        it("shows the load error with a retry that loads again", async () => {
            vi.spyOn(console, "error").mockImplementation(() => {});
            server.handler = () => ({ status: 500, data: "<html>" });
            const wrapper = mount(VqDataTable, {
                props: { action: "users", headers },
                ...plugins()
            });
            await settle();

            const [error] = wrapper.emitted("error")![0] as [AxiosError];
            expect(error.response?.status).toBe(500);
            expect(wrapper.find('[role="alert"]').text()).toContain("Something went wrong");

            server.handler = () => page([{ name: "Ann" }]);
            await wrapper.find('[role="alert"] .v-btn').trigger("click");
            await settle();
            expect(cells(wrapper)).toEqual(["Ann"]);
            expect(wrapper.find('[role="alert"]').exists()).toBe(false);
        });
    });

    describe("VqDataTableItemAction", () => {
        const mountTable = () =>
            mount(
                () => (
                    <div>
                        <VqMessageQueue />
                        <VqDataTable
                            action="users"
                            headers={[{ title: "Actions", key: "actions" }]}
                            v-slots={{
                                "item.actions": ({ item }: { item: { id: string } }) => (
                                    <VqDataTableItemAction action="users" itemId={item.id} />
                                )
                            }}
                        />
                    </div>
                ),
                plugins()
            );
        const confirmDelete = async () => {
            document.body.querySelector<HTMLElement>("tbody .v-btn")!.click();
            await flushPromises();
            buttonText("Confirm").click();
            await settle();
        };

        it("sends DELETE for the encoded id, shows the message and reloads the table", async () => {
            server.handler = (r) =>
                r.method === "DELETE"
                    ? { status: 200, data: { message: "User deleted." } }
                    : page([{ id: "a/7" }]);
            mountTable();
            await settle();
            await confirmDelete();

            expect(server.requests.map((r) => `${r.method} ${r.url}`)).toEqual([
                "GET /api/users?page=1&itemsPerPage=10",
                "DELETE /api/users/a%2F7",
                "GET /api/users?page=1&itemsPerPage=10"
            ]);
            expect(document.body.textContent).toContain("User deleted.");
        });

        it.each([
            [
                "the error of a @qnx/response error body",
                409,
                { error: "In use.", errorCode: "conflict" },
                "In use."
            ],
            [
                "the generic message for a 500 page",
                500,
                "<html>",
                "Something went wrong. Please try again."
            ]
        ])("shows %s, without reloading", async (_, status, data, message) => {
            server.handler = (r) => (r.method === "DELETE" ? { status, data } : page([{ id: 7 }]));
            mountTable();
            await settle();
            await confirmDelete();

            expect(urls().filter((u) => u.startsWith("GET"))).toHaveLength(1);
            expect(document.body.textContent).toContain(message);
        });
    });

    it("VqList loads the next page with load-more", async () => {
        server.handler = (r) =>
            r.url.includes("page=1") ? page([{ id: 1 }, { id: 2 }], 3) : page([{ id: 3 }], 3);
        const wrapper = mount(VqList, {
            props: { action: "posts", itemsPerPage: 2 },
            slots: {
                default: ({ items }: { items: { id: number }[] }) => items.map((i) => <p>{i.id}</p>)
            },
            ...plugins()
        });
        await settle();
        await buttonText("Load more").click();
        await settle();

        expect(urls()).toEqual([
            "GET /api/posts?page=1&itemsPerPage=2",
            "GET /api/posts?page=2&itemsPerPage=2"
        ]);
        expect(wrapper.findAll("p").map((p) => p.text())).toEqual(["1", "2", "3"]);
        expect(buttonText("Load more")).toBeUndefined();
    });

    it("VqAutocomplete takes its items from action, and emits error when that fails", async () => {
        server.handler = () => ({ status: 200, data: { data: [{ title: "Red", value: 1 }] } });
        const wrapper = mount(VqForm, {
            props: { action: "x" },
            slots: { default: () => <VqAutocomplete name="color" action="colors" /> },
            ...plugins()
        });
        await settle();
        expect(urls()).toEqual(["GET /api/colors"]);
        expect(wrapper.findComponent(VAutocomplete).props("items")).toEqual([
            { title: "Red", value: 1 }
        ]);

        vi.spyOn(console, "error").mockImplementation(() => {});
        server.handler = () => "network-error";
        const failing = mount(VqAutocomplete, {
            props: { name: "c", action: "colors" },
            ...plugins()
        });
        await settle();
        expect(axios.isAxiosError(failing.emitted("error")![0][0])).toBe(true);
    });
});
