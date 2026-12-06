import { reactive } from 'vue'

export const config = reactive({
    /** The app's own origin by default, so the script loads from `/static/tinymce/...`. */
    baseUrl: '/'
})

export const setConfig = (obj: { baseUrl: string }) => {
    if (obj.baseUrl) config.baseUrl = obj.baseUrl
}
