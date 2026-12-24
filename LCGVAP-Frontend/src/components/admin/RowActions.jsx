import { Pencil, Trash2 } from 'lucide-react';
import { Button } from '../ui';

/**
 * Edit / Delete pair for a table row. Labels name the record for screen readers.
 * Extra buttons can be passed as children (rendered first).
 */
export default function RowActions({ name, onEdit, onDelete, children, deleteLabel = 'Delete' }) {
  return (
    <div className="flex justify-end gap-1">
      {children}
      {onEdit && (
        <Button variant="ghost" size="sm" leadingIcon={Pencil} onClick={onEdit} aria-label={`Edit ${name}`}>
          <span className="hidden sm:inline">Edit</span>
        </Button>
      )}
      {onDelete && (
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={Trash2}
          onClick={onDelete}
          aria-label={`${deleteLabel} ${name}`}
          className="text-danger hover:bg-danger-soft"
        >
          <span className="hidden sm:inline">{deleteLabel}</span>
        </Button>
      )}
    </div>
  );
}
