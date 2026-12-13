import { cn } from '../ui';

/** On/off switch (role="switch"). Always pair with a visible or aria label. */
export default function Toggle({ checked, onChange, label, disabled = false, className }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 disabled:opacity-50',
        checked ? 'border-primary bg-primary' : 'border-line-strong bg-tint',
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'inline-block size-4.5 rounded-full bg-paper shadow-[0_1px_2px_rgb(14_26_51/0.25)] transition-transform duration-150',
          checked ? 'translate-x-5.5' : 'translate-x-0.5'
        )}
      />
    </button>
  );
}
