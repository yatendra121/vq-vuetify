import { useFormFilterStore } from '../../../store/reactivity/formFiler'
import { useFormValues } from 'vee-validate'
import { defineComponent, onBeforeUnmount, PropType, watch } from 'vue'

export const VqTableFilterHandler = defineComponent({
    props: {
        id: {
            type: String as PropType<string>,
            required: true
        }
    },
    setup(props, { slots }) {
        const formValues = useFormValues()
        const formFilterStore = useFormFilterStore()

        // Registered in setup, not on mount: a list or table placed after the filter
        // sends its first request before the filter would mount, and must see these values.
        formFilterStore.addForm(props.id, formValues.value)

        watch(formValues, (newVal) => {
            formFilterStore.updateValues(props.id, newVal)
        }, { deep: true })

        onBeforeUnmount(() => formFilterStore.removeForm(props.id))

        return () => <>{slots.default?.()}</>
    }
})

export type VqTableFilterHandler = typeof VqTableFilterHandler
