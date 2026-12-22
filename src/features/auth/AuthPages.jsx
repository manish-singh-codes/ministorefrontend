import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { http, applyServerErrors, message } from '../../api/client';
import { useAuth, useGuestCart, setSession } from '../../lib/store';
import { Field } from '../../components/ui';
import { AddressFields, addressSchema, emptyAddress } from '../checkout/address';

const email = z.string().email('Enter a valid email');
const password = z.string().min(8, 'Use at least 8 characters').max(72);

function AuthForm({ mode }) {
  const isRegister = mode === 'register';
  const navigate = useNavigate();
  const { state } = useLocation();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(z.object(isRegister
      ? { name: z.string().trim().min(1, 'Required'), email, password }
      : { email, password: z.string().min(1, 'Required') })),
  });

  async function submit(values) {
    try {
      const session = await http.post(`/auth/${mode}`, values);
      const { items, clear } = useGuestCart.getState();
      if (session.user.role === 'customer' && items.length) {
        // Merge before setting the session so the first cart fetch includes the guest items
        try {
          await http.post('/cart/merge', { items }, { headers: { Authorization: `Bearer ${session.accessToken}` } });
          clear();
        } catch (error) {
          toast.error(`Your guest cart was not merged. ${message(error)}`);
        }
      }
      setSession(session);
      navigate(state?.from || '/', { replace: true });
    } catch (error) {
      applyServerErrors(error, setError);
    }
  }

  return (
    <form className="narrow" onSubmit={handleSubmit(submit)} noValidate>
      <h1>{isRegister ? 'Create account' : 'Log in'}</h1>
      {isRegister && <Field label="Name" autoComplete="name" error={errors.name} {...register('name')} />}
      <Field label="Email" type="email" autoComplete="email" error={errors.email} {...register('email')} />
      <Field label="Password" type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} error={errors.password} {...register('password')} />
      {errors.root && <p className="error" role="alert">{errors.root.message}</p>}
      <button disabled={isSubmitting}>{isRegister ? 'Create account' : 'Log in'}</button>
      <p>
        <Link to={isRegister ? '/login' : '/register'} state={state}>
          {isRegister ? 'I already have an account' : 'Create a new account'}
        </Link>
      </p>
    </form>
  );
}

export const Login = () => <AuthForm key="login" mode="login" />;
export const Register = () => <AuthForm key="register" mode="register" />;

function DetailsForm() {
  const user = useAuth((s) => s.user);
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(z.object({ name: z.string().trim().min(1, 'Required'), address: addressSchema })),
    defaultValues: { name: user.name, address: { ...emptyAddress, ...user.address } },
  });
  async function submit(values) {
    try {
      useAuth.setState({ user: await http.patch('/profile', values) });
      toast.success('Profile saved');
    } catch (error) {
      applyServerErrors(error, setError);
    }
  }
  return (
    <form onSubmit={handleSubmit(submit)}>
      <h2>Name and address</h2>
      <Field label="Name" error={errors.name} {...register('name')} />
      <AddressFields register={register} errors={errors.address} prefix="address" />
      {errors.root && <p className="error" role="alert">{errors.root.message}</p>}
      <button disabled={isSubmitting}>Save profile</button>
    </form>
  );
}

function PasswordForm() {
  const { register, handleSubmit, setError, reset, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(z.object({ currentPassword: z.string().min(1, 'Required'), newPassword: password })),
  });
  async function submit(values) {
    try {
      setSession(await http.put('/profile/password', values));
      reset({ currentPassword: '', newPassword: '' });
      toast.success('Password changed');
    } catch (error) {
      applyServerErrors(error, setError);
    }
  }
  return (
    <form onSubmit={handleSubmit(submit)}>
      <h2>Change password</h2>
      <Field label="Current password" type="password" autoComplete="current-password" error={errors.currentPassword} {...register('currentPassword')} />
      <Field label="New password" type="password" autoComplete="new-password" error={errors.newPassword} {...register('newPassword')} />
      {errors.root && <p className="error" role="alert">{errors.root.message}</p>}
      <button disabled={isSubmitting}>Change password</button>
    </form>
  );
}

export const Profile = () => (
  <>
    <h1>Profile</h1>
    <div className="split"><DetailsForm /><PasswordForm /></div>
  </>
);
