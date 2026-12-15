import { zodResolver } from '@hookform/resolvers/zod';
import axios from 'axios';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Link, Navigate } from 'react-router';
import Button from '@/components/common/Button';
import ErrorMessage from '@/components/common/ErrorMessage';
import FormField from '@/components/common/FormField';
import { registerSchema, type RegisterValues } from '@/schemas/auth.schema';
import * as authService from '@/services/authService';
import { useAuthStore } from '@/stores/authStore';
import { getErrorMessage } from '@/utils/errors';

export default function RegisterPage() {
  const user = useAuthStore((state) => state.user);
  const login = useAuthStore((state) => state.login);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  });

  // The API returns tokens on register, so the new user is logged in at once
  if (user) return <Navigate to="/dashboard" replace />;

  const onSubmit = async (values: RegisterValues) => {
    try {
      const response = await authService.register(values);
      login(response);
      toast.success('Акаунт створено');
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 409) {
        setError('email', { message: 'Цей email уже зареєстровано' });
      } else {
        setError('root', { message: getErrorMessage(error) });
      }
    }
  };

  return (
    <div className="mx-auto max-w-sm">
      <title>Реєстрація · Booking</title>
      <h1 className="text-3xl font-bold">Реєстрація</h1>
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
        {errors.root?.message && <ErrorMessage message={errors.root.message} />}
        <FormField
          label="Ім’я"
          autoComplete="name"
          maxLength={100}
          error={errors.name?.message}
          {...register('name')}
        />
        <FormField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <FormField
          label="Пароль"
          type="password"
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <FormField
          label="Повторіть пароль"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Button type="submit" isLoading={isSubmitting} className="w-full">
          Зареєструватися
        </Button>
      </form>
      <p className="mt-4">
        Уже маєте акаунт?{' '}
        <Link to="/login" className="text-primary-600 underline dark:text-primary-400">
          Увійти
        </Link>
      </p>
    </div>
  );
}
