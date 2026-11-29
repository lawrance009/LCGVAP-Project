import { useEffect, useRef, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import Swal from 'sweetalert2';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Button, Field, Input } from '../ui';

const empty = { current_password: '', new_password: '', confirm: '' };

/**
 * Modal for an administrator to change their own password.
 * Esc or the close button dismisses it; focus returns to the opener.
 */
export default function ChangePasswordDialog({ open, onClose }) {
  const { logout } = useAuth();
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const firstFieldRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const opener = document.activeElement;
    firstFieldRef.current?.focus();
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) { setForm(empty); setError(''); }
  }, [open]);

  if (!open) return null;

  const update = (event) => {
    setForm((prev) => ({ ...prev, [event.target.name]: event.target.value }));
    if (error) setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (form.new_password.length < 12) return setError('The new password must be at least 12 characters.');
    if (form.new_password !== form.confirm) return setError('The new passwords do not match.');

    setSaving(true);
    try {
      await api.put('/auth/admin/change-password', {
        current_password: form.current_password,
        new_password: form.new_password,
      });
      onClose();
      await Swal.fire({
        title: 'Password changed',
        text: 'Sign in again with your new password.',
        icon: 'success',
        confirmButtonText: 'Sign in again',
      });
      logout();
    } catch (err) {
      setError(err.response?.data?.error || 'The password could not be changed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-canton-900/60" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="change-password-title"
        className="relative w-full max-w-md rounded-panel border border-line bg-paper shadow-overlay animate-swap"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div>
            <h2 id="change-password-title" className="font-display text-title font-semibold text-ink">
              Change password
            </h2>
            <p className="mt-1 text-caption text-muted">You will sign in again afterwards.</p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close" className="-mt-2 -mr-3 text-muted">
            <X className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </Button>
        </div>

        <form onSubmit={submit} className="space-y-5 px-6 py-6">
          {error && (
            <p role="alert" className="flex gap-2 rounded-doc border border-danger/30 bg-danger-soft p-3 text-caption text-danger">
              <AlertCircle className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              {error}
            </p>
          )}
          <Field label="Current password" required>
            <Input ref={firstFieldRef} name="current_password" type="password" autoComplete="current-password" required value={form.current_password} onChange={update} />
          </Field>
          <Field label="New password" hint="At least 12 characters." required>
            <Input name="new_password" type="password" autoComplete="new-password" required value={form.new_password} onChange={update} />
          </Field>
          <Field label="Confirm new password" required>
            <Input name="confirm" type="password" autoComplete="new-password" required value={form.confirm} onChange={update} />
          </Field>
          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving}>Change password</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
