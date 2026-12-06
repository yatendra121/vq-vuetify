import { ApiResponse, type ApiResponseValue } from "@qnx/composables";

/** Internal — whether a response body is a JSON object, as every `@qnx/response` body is. */
export const isResponseBody = (body: unknown): body is ApiResponseValue =>
    typeof body === "object" && body !== null && !Array.isArray(body);

/**
 * Internal — wraps a response body in `ApiResponse`. Its constructor only replaces a
 * missing body with `{}`: a `null` body would make every getter throw. Anything but an
 * object, such as `null`, a 204's `""` or an HTML error page, reads as an empty body.
 */
export const toApiResponse = (body: unknown) =>
    new ApiResponse(isResponseBody(body) ? body : undefined);
