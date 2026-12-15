import { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router';
import Button from '@/components/common/Button';
import { SECTIONS } from '@/constants/navigation';
import { useAuthStore } from '@/stores/authStore';

const LINKS = [{ to: '/dashboard', label: 'Панель', adminOnly: false }, ...SECTIONS];

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `block rounded px-3 py-2 hover:bg-gray-100 dark:hover:bg-gray-800 ${
    isActive
      ? 'bg-primary-50 font-semibold text-primary-700 dark:bg-gray-800 dark:text-primary-400'
      : ''
  }`;

// Under md a drawer opened by the "Меню" button; from md always visible
export default function Sidebar() {
  const [isOpen, setIsOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const role = useAuthStore((state) => state.user?.role);
  const close = () => setIsOpen(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsOpen(false);
      menuButton.current?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  return (
    <>
      <Button
        ref={menuButton}
        variant="secondary"
        size="sm"
        className="self-start md:hidden"
        aria-expanded={isOpen}
        aria-controls="sidebar"
        onClick={() => setIsOpen(!isOpen)}
      >
        Меню
      </Button>
      {/* Backdrop: a click outside the drawer closes it; gone from md even if the drawer stays open */}
      {isOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-10 bg-black/50 md:hidden"
          onClick={close}
        />
      )}
      <nav
        id="sidebar"
        aria-label="Розділи панелі"
        className={`${isOpen ? 'block' : 'hidden'} fixed inset-y-0 left-0 z-20 w-64 max-w-[80vw] overflow-y-auto bg-white p-4 shadow-lg md:static md:block md:w-48 md:shrink-0 md:bg-transparent md:p-0 md:shadow-none dark:bg-gray-900 md:dark:bg-transparent`}
      >
        <ul className="space-y-1">
          {LINKS.filter((link) => !link.adminOnly || role === 'admin').map(({ to, label }) => (
            <li key={to}>
              <NavLink to={to} className={linkClass} onClick={close}>
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
