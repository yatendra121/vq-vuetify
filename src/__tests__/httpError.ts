import { AxiosError, AxiosHeaders } from "axios";

/**
 * A failed response as axios rejects with it. `readErrorResponse` reads only real axios
 * errors, so a test's request mock rejects with this.
 */
export const httpError = (status: number, data?: unknown) => {
    const config = { headers: new AxiosHeaders() };
    return new AxiosError(
        `Request failed with status code ${status}`,
        status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
        config,
        undefined,
        { status, statusText: "", data, headers: {}, config }
    );
};
