import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Button, cn } from '../ui';

const widths = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };

/**
 * Modal dialog for admin create/edit forms.
 * - Pass `onSubmit` to render the body as a <form>; the footer's submit button submits it.
 * - Esc and the backdrop close it; focus moves to the first field and returns to the opener.
 * - Page scroll is locked while open.
 */
export default function AdminDialog({
  open,
  onClose,
  title,
  description,
  children,
  onSubmit,
  submitLabel = 'Save changes',
  submitting = false,
  submitVariant = 'primary',
  footer,
  size = 'md',
}) {
  const titleId = useId();
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  useEffect(() => {
    if (!open) return undefined;
    const opener = document.activeElement;
    const panel = panelRef.current;
    const first = panel?.querySelector('input:not([type=hidden]), select, textarea, [data-autofocus]');
    (first || panel)?.focus();

    const onKey = (event) => {
      if (event.key === 'Escape') onCloseRef.current?.();
      if (event.key !== 'Tab' || !panel) return;
      // Keep Tab inside the dialog.
      const focusable = [...panel.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')];
      if (focusable.length === 0) return;
      const firstEl = focusable[0];
      const lastEl = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === firstEl) { event.preventDefault(); lastEl.focus(); }
      else if (!event.shiftKey && document.activeElement === lastEl) { event.preventDefault(); firstEl.focus(); }
    };

    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  const Body = onSubmit ? 'form' : 'div';
  const handleSubmit = onSubmit
    ? (event) => { event.preventDefault(); onSubmit(event); }
    : undefined;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-canton-900/60" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          'relative flex max-h-[92vh] w-full flex-col rounded-t-panel border border-line bg-paper shadow-overlay animate-swap focus:outline-none sm:rounded-panel',
          widths[size]
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="font-display text-title font-semibold text-ink">{title}</h2>
            {description && <p className="mt-0.5 text-caption text-muted">{description}</p>}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close" className="-mt-1.5 -mr-3 text-muted">
            <X className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </Button>
        </div>

        <Body onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5" data-lenis-prevent>{children}</div>
          {(onSubmit || footer) && (
            <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-line bg-wash px-6 py-4 sm:flex-row sm:justify-end">
              {footer ?? (
                <>
                  <Button variant="secondary" onClick={onClose} disabled={submitting}>Cancel</Button>
                  <Button type="submit" variant={submitVariant} loading={submitting}>{submitLabel}</Button>
                </>
              )}
            </div>
          )}
        </Body>
      </div>
    </div>,
    document.body
  );
}
