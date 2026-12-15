import { useEffect } from 'react';
import Button from '@/components/common/Button';

interface PaginationProps {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}

export default function Pagination({ page, totalPages, onChange }: PaginationProps) {
  const lastPage = Math.max(totalPages, 1);

  // A page past the end (`?page=99`, or the last item of the last page deleted) moves to the last one
  useEffect(() => {
    if (page > lastPage) onChange(lastPage);
  }, [page, lastPage, onChange]);

  if (lastPage === 1) return null;

  return (
    <nav aria-label="Сторінки" className="mt-6 flex items-center justify-center gap-4">
      <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Назад
      </Button>
      <span aria-current="page">
        Сторінка {Math.min(page, lastPage)} з {lastPage}
      </span>
      <Button
        variant="secondary"
        size="sm"
        disabled={page >= lastPage}
        onClick={() => onChange(page + 1)}
      >
        Далі
      </Button>
    </nav>
  );
}
