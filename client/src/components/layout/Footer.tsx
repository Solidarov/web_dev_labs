import { APP_NAME } from '@/constants/app';

export default function Footer() {
  return (
    <footer className="bg-gray-100 px-4 py-6 text-center text-sm text-gray-600 dark:bg-gray-900 dark:text-gray-400">
      <p>
        © {new Date().getFullYear()} {APP_NAME}. Контакти:{' '}
        <a href="mailto:pavlo@example.com" className="underline">
          pavlo@example.com
        </a>
        ,{' '}
        <a href="https://github.com/Solidarov/web_dev_labs" className="underline">
          GitHub
        </a>
      </p>
    </footer>
  );
}
