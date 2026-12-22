const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
export const money = (cents) => currency.format(cents / 100);
export const toCents = (value) => Math.round(Number(value) * 100);
export const date = (value) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(value));
