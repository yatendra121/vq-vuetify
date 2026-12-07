import { camelize, getCurrentInstance, toHandlerKey } from "vue";

/**
 * Internal — for a failure a component reports with `event`: returns a function that logs
 * the error to the console only when the app isn't listening for that event. A failure the
 * app handles isn't logged a second time, and one nobody handles isn't lost. Call it in
 * setup; the listeners are read when the error comes, so ones added later count.
 */
export const useReportError = (event: string) => {
    const instance = getCurrentInstance();
    // `@request-error` and `@requestError` both compile to `onRequestError`; a render
    // function can also pass `onRequest-error`. `.once` adds `Once`.
    const keys = [camelize(event), event.replace(/\B([A-Z])/g, "-$1").toLowerCase()]
        .map(toHandlerKey)
        .flatMap((key) => [key, `${key}Once`]);
    return (error: unknown) => {
        const props = instance?.vnode.props;
        if (!keys.some((key) => props?.[key] != null)) console.error(error);
    };
};
