import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, ChevronUp, ChevronDown } from 'lucide-react';
import { Button } from '../ui/button';
function SortableItem({ id, children, index, total, move }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });
  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 3 : undefined,
      }}
      className={`sortable-item ${isDragging ? 'dragging' : ''}`}
    >
      <button
        className="drag-handle"
        {...attributes}
        {...listeners}
        aria-label={`Drag item ${index + 1}`}
      >
        <GripVertical size={15} />
      </button>
      {children}
      <div className="reorder-buttons">
        <Button
          variant="ghost"
          size="icon"
          disabled={index === 0}
          aria-label={`Move item ${index + 1} up`}
          onClick={() => move(index, index - 1)}
        >
          <ChevronUp size={13} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          disabled={index === total - 1}
          aria-label={`Move item ${index + 1} down`}
          onClick={() => move(index, index + 1)}
        >
          <ChevronDown size={13} />
        </Button>
      </div>
    </div>
  );
}
export function SortableList({ items, onChange, children }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const move = (from, to) => onChange(arrayMove(items, from, to));
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={({ active, over }) => {
        if (over && active.id !== over.id)
          move(
            items.findIndex((s) => s.id === active.id),
            items.findIndex((s) => s.id === over.id),
          );
      }}
    >
      <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <div className="sortable-list">
          {items.map((item, i) => (
            <SortableItem key={item.id} id={item.id} index={i} total={items.length} move={move}>
              {children(item, i)}
            </SortableItem>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
