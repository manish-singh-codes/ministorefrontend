import { z } from 'zod';
import { Field } from '../../components/ui';

const required = z.string().trim().min(1, 'Required').max(100);
export const addressSchema = z.object({
  fullName: required, line1: required, line2: z.string().max(200).optional(), city: required, state: required,
  postalCode: required.max(20), country: z.string().trim().length(2, 'Use a 2-letter code, such as IN').toUpperCase(), phone: required.max(20),
});

const fields = [
  ['fullName', 'Full name', 'name'], ['line1', 'Address line 1', 'address-line1'], ['line2', 'Address line 2 (optional)', 'address-line2'],
  ['city', 'City', 'address-level2'], ['state', 'State', 'address-level1'], ['postalCode', 'PIN or postal code', 'postal-code'],
  ['country', 'Country code', 'country'], ['phone', 'Phone', 'tel'],
];

export const emptyAddress = { ...Object.fromEntries(fields.map(([name]) => [name, ''])), country: 'IN' };

export function AddressFields({ register, errors, prefix }) {
  return fields.map(([name, label, autoComplete]) => (
    <Field key={name} label={label} autoComplete={autoComplete} error={errors?.[name]} {...register(`${prefix}.${name}`)} />
  ));
}
