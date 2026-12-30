"use client";

// React Hook Form wired to Kinetic UI's Field parts. See docs/ARCHITECTURE.md (UI).
import { Field, FieldDescription, FieldError, FieldLabel } from "@kineticui/ui";
import { Slot } from "radix-ui";
import { type ComponentProps, createContext, useContext, useId } from "react";
import {
  Controller,
  type ControllerProps,
  type FieldPath,
  type FieldValues,
  FormProvider,
  useFormContext,
  useFormState,
} from "react-hook-form";

const Form = FormProvider;

const FormFieldContext = createContext<{ name: string } | null>(null);
const FormItemContext = createContext<{ id: string }>({ id: "" });

/** One form value: react-hook-form's Controller, with its name shared with the parts below. */
function FormField<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>(props: ControllerProps<TFieldValues, TName>) {
  return (
    <FormFieldContext.Provider value={{ name: props.name }}>
      <Controller {...props} />
    </FormFieldContext.Provider>
  );
}

function useFormField() {
  const field = useContext(FormFieldContext);
  const { id } = useContext(FormItemContext);
  const { getFieldState } = useFormContext();
  const formState = useFormState({ name: field?.name });
  if (!field) throw new Error("useFormField belongs inside <FormField>");
  const state = getFieldState(field.name, formState);
  return {
    id,
    name: field.name,
    formItemId: `${id}-form-item`,
    formDescriptionId: `${id}-form-item-description`,
    formMessageId: `${id}-form-item-message`,
    ...state,
  };
}

/** The field: Kinetic's Field, marked invalid while it has an error. */
function FormItem(props: ComponentProps<typeof Field>) {
  const id = useId();
  return (
    <FormItemContext.Provider value={{ id }}>
      <FormItemField {...props} />
    </FormItemContext.Provider>
  );
}

function FormItemField(props: ComponentProps<typeof Field>) {
  const field = useContext(FormFieldContext);
  const { getFieldState } = useFormContext();
  const formState = useFormState({ name: field?.name });
  const invalid = field ? Boolean(getFieldState(field.name, formState).error) : false;
  return <Field data-invalid={invalid || undefined} {...props} />;
}

function FormLabel(props: ComponentProps<typeof FieldLabel>) {
  const { formItemId } = useFormField();
  return <FieldLabel htmlFor={formItemId} {...props} />;
}

/** The control itself (Input, Select…), wired to the label, the help text and the error. */
function FormControl(props: ComponentProps<typeof Slot.Root>) {
  const { error, formItemId, formDescriptionId, formMessageId } = useFormField();
  return (
    <Slot.Root
      id={formItemId}
      aria-describedby={error ? `${formDescriptionId} ${formMessageId}` : formDescriptionId}
      aria-invalid={Boolean(error)}
      {...props}
    />
  );
}

function FormDescription(props: ComponentProps<typeof FieldDescription>) {
  const { formDescriptionId } = useFormField();
  return <FieldDescription id={formDescriptionId} {...props} />;
}

/** The field's error, or its children when there's none (or nothing at all). */
function FormMessage({ children, ...props }: ComponentProps<typeof FieldError>) {
  const { error, formMessageId } = useFormField();
  const body = error ? String(error.message ?? "") : children;
  if (!body) return null;
  return (
    <FieldError id={formMessageId} {...props}>
      {body}
    </FieldError>
  );
}

export {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  useFormField,
};
