// The components the plugin registers globally. Components only: the types build reads
// this file to type them in templates. The deprecated VqDatatableItemAction alias is left
// out on purpose (see index.ts).

// Form
export { VqForm } from "./form/VqForm";
export { VqSubmitBtn } from "./form/VqSubmitBtn";

// Fields
export { VqTextField } from "./fields/VqTextField";
export { VqTextarea } from "./fields/VqTextarea";
export { VqCheckbox } from "./fields/VqCheckbox";
export { VqSwitch } from "./fields/VqSwitch";
export { VqRadioGroup } from "./fields/VqRadioGroup";
export { VqSelect } from "./fields/VqSelect";
export { VqCombobox } from "./fields/VqCombobox";
export { VqAutocomplete } from "./fields/VqAutocomplete";
export { VqNumberInput } from "./fields/VqNumberInput";
export { VqSlider } from "./fields/VqSlider";
export { VqRangeSlider } from "./fields/VqRangeSlider";
export { VqFileInput } from "./fields/VqFileInput";
export { VqFileUpload } from "./fields/VqFileUpload";
export { VqOtpInput } from "./fields/VqOtpInput";
export { VqDatePicker } from "./fields/VqDatePicker";
export { VqTimePicker } from "./fields/VqTimePicker";
export { VqColorPicker } from "./fields/VqColorPicker";

// Lists and tables
export { VqDataTable } from "./list/VqDataTable";
export { VqDataTableItemAction } from "./list/VqDataTableItemAction";
export { VqSerialNo } from "./list/VqSerialNo";
export { VqList } from "./list/VqList";
export { VqListLoadMoreBtn } from "./list/VqListLoadMoreBtn";
export { VqTableFilter } from "./list/VqTableFilter";

// Feedback
export { VqMessageQueue } from "./feedback/VqMessageQueue";
