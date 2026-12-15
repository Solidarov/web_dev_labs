import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Link, Navigate, useLocation, type Location } from 'react-router';
import Button from '@/components/common/Button';
import ErrorMessage from '@/components/common/ErrorMessage';
import FormField from '@/components/common/FormField';
import { loginSchema, type LoginValues } from '@/schemas/auth.schema';
import * as authService from '@/services/authService';
import { useAuthStore } from '@/stores/authStore';
import { getErrorMessage } from '@/utils/errors';

export default function LoginPage() {
  const user = useAuthStore((state) => state.user);
  const login = useAuthStore((state) => state.login);
  const location = useLocation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });

  // Logged in already or just now: back to the page that sent the user here, or to the dashboard
  if (user) {
    const from = (location.state as { from?: Location } | null)?.from;
    return <Navigate to={from ? `${from.pathname}${from.search}` : '/dashboard'} replace />;
  }

  const onSubmit = async (values: LoginValues) => {
    try {
      const response = await authService.login(values);
      login(response);
      toast.success(`Вітаємо, ${response.user.name}!`);
    } catch (error) {
      setError('root', { message: getErrorMessage(error) });
    }
  };

  return (
    <div className="mx-auto max-w-sm">
      <title>Вхід · Booking</title>
      <h1 className="text-3xl font-bold">Вхід</h1>
      {/* noValidate: the Zod schema checks the fields and shows its own messages */}
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
        {errors.root?.message && <ErrorMessage message={errors.root.message} />}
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
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" isLoading={isSubmitting} className="w-full">
          Увійти
        </Button>
      </form>
      <p className="mt-4">
        Немає акаунта?{' '}
        <Link to="/register" className="text-primary-600 underline dark:text-primary-400">
          Зареєструватися
        </Link>
      </p>
    </div>
  );
}
