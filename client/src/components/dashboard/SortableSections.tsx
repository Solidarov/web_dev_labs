import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Link } from 'react-router';
import Card from '@/components/common/Card';
import { sortSections, useDashboardStore } from '@/stores/dashboardStore';

interface Section {
  to: string;
  label: string;
  description: string;
}

function SortableCard({ to, label, description }: Section) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: to, attributes: { roleDescription: 'картка, яку можна перемістити' } });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? 'relative z-10 shadow-lg' : undefined}
    >
      <div className="relative h-full">
        <Link to={to} className="block h-full rounded-lg hover:shadow-md focus-visible:shadow-md">
          <Card title={label} className="h-full bg-white pr-12">
            <p className="text-gray-600 dark:text-gray-400">{description}</p>
          </Card>
        </Link>
        {/* Only the handle starts a drag, so the card stays a plain link. touch-none lets
            a finger drag it instead of scrolling the page */}
        <button
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Перемістити «${label}»`}
          className="absolute top-3 right-3 cursor-grab touch-none rounded px-2 py-1 text-xl leading-none text-gray-500 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-primary-500 dark:text-gray-400 dark:hover:bg-gray-800"
        >
          <span aria-hidden="true">⠿</span>
        </button>
      </div>
    </li>
  );
}

// Dashboard section cards the user can reorder with a mouse, a finger or the keyboard
// (Space or Enter on the handle, arrows, Space again). The order is saved on this device
export default function SortableSections({ sections }: { sections: Section[] }) {
  const { order, setOrder } = useDashboardStore();
  const sorted = sortSections(sections, order);
  const paths = sorted.map((section) => section.to);
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Dropped outside the list: the card touches no other card, `over` is empty and nothing changes
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const moved = arrayMove(paths, paths.indexOf(`${active.id}`), paths.indexOf(`${over.id}`));
    // Sections this user can't see (an admin's, on a shared device) keep their saved place at the end
    setOrder([...moved, ...order.filter((to) => !paths.includes(to))]);
  };

  const name = (id: UniqueIdentifier) =>
    `«${sections.find((section) => section.to === id)?.label}»`;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Узято картку ${name(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over
        ? `${name(active.id)} над карткою ${name(over.id)}.`
        : `${name(active.id)} поза списком.`,
    onDragEnd: ({ active, over }) =>
      over ? `${name(active.id)} поставлено на місце ${name(over.id)}.` : 'Порядок не змінено.',
    onDragCancel: () => 'Переміщення скасовано, порядок не змінено.',
  };

  return (
    <DndContext
      sensors={sensors}
      onDragEnd={onDragEnd}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            'Щоб перемістити картку, натисніть пробіл, змініть місце стрілками і натисніть пробіл ще раз. Escape скасовує.',
        },
      }}
    >
      <SortableContext items={paths}>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {sorted.map((section) => (
            <SortableCard key={section.to} {...section} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
