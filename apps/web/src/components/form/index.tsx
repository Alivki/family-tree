import { createFormHook } from '@tanstack/react-form';
import { fieldContext, formContext } from './context';
import { TextField } from './text-field';
import { SwitchField } from './switch-field';
import { SelectField } from './select-field';
import { SubmitButton } from './submit-button';

export const { useAppForm, withForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: {
    TextField,
    SwitchField,
    SelectField,
  },
  formComponents: {
    SubmitButton,
  },
});

export { fieldContext, formContext, useFieldContext, useFormContext } from './context';
