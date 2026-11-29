import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Archive, Eye, EyeOff, FileText, Pencil, RotateCcw, Trash2, X } from 'lucide-react';
import getFileUrl from '../../../utils/getFileUrl';
import { Avatar, Button, Field, Input, Select, StatusTag, Textarea } from '../../../components/ui';
import { departmentsFor } from './departmentScope';
import { formatDate, fullNameOf } from './format';

const MotionAside = motion.aside;
const MotionDiv = motion.div;
const EASE = [0.22, 1, 0.36, 1];
const degreeOptions = ['Bachelor', 'Master', 'PhD'];

const capitalise = (value) => (value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : '');

const formFrom = (g) => ({
  first_name: g.first_name || '',
  last_name: g.last_name || '',
  email: g.email || '',
  university_id: g.university_id ? String(g.university_id) : '',
  department_id: g.department_id ? String(g.department_id) : '',
  degree_type: capitalise(g.degree_type) || 'Bachelor',
  graduation_year: g.graduation_year || '',
  bio: g.bio || '',
});

function Detail({ label, children }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3 py-2.5">
      <dt className="text-caption text-muted">{label}</dt>
      <dd className="min-w-0 text-caption font-semibold break-words text-ink">{children || <span className="font-normal text-faint">Not recorded</span>}</dd>
    </div>
  );
}

function PrivateDetails({ graduate }) {
  const [shown, setShown] = useState(false);
  return (
    <section className="rounded-panel border border-line">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <h3 className="text-caption font-semibold text-ink">Identity documents</h3>
        <Button variant="ghost" size="sm" leadingIcon={shown ? EyeOff : Eye} onClick={() => setShown((v) => !v)} aria-pressed={shown}>
          {shown ? 'Hide' : 'Show'}
        </Button>
      </div>
      <dl className="divide-y divide-line px-4">
        <Detail label="Passport number">{shown ? graduate.passport_number : graduate.passport_number && '••••••••'}</Detail>
        <Detail label="Date of birth">{shown ? formatDate(graduate.date_of_birth) : graduate.date_of_birth && '•• ••• ••••'}</Detail>
      </dl>
    </section>
  );
}

function EditForm({ form, setForm, universities, departments }) {
  const departmentOptions = useMemo(() => departmentsFor(departments, form.university_id), [departments, form.university_id]);
  const set = (key) => (event) => {
    const { value } = event.target;
    setForm((f) => ({ ...f, [key]: value, ...(key === 'university_id' ? { department_id: '' } : {}) }));
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="First name" required><Input value={form.first_name} onChange={set('first_name')} required /></Field>
        <Field label="Last name" required><Input value={form.last_name} onChange={set('last_name')} required /></Field>
      </div>
      <Field label="Email address" required><Input type="email" value={form.email} onChange={set('email')} required /></Field>
      <Field label="University">
        <Select value={form.university_id} onChange={set('university_id')}>
          <option value="">Not set</option>
          {universities.map((u) => <option key={u.id} value={String(u.id)}>{u.name}</option>)}
        </Select>
      </Field>
      <Field label="Department">
        <Select value={form.department_id} onChange={set('department_id')}>
          <option value="">Not set</option>
          {departmentOptions.map((d) => <option key={d.id} value={String(d.id)}>{d.name}</option>)}
        </Select>
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Degree">
          <Select value={form.degree_type} onChange={set('degree_type')}>
            {degreeOptions.map((d) => <option key={d}>{d}</option>)}
          </Select>
        </Field>
        <Field label="Graduation year" optional>
          <Input type="number" min={1980} max={new Date().getFullYear() + 1} value={form.graduation_year} onChange={set('graduation_year')} />
        </Field>
      </div>
      <Field label="Biography" optional><Textarea rows={4} value={form.bio} onChange={set('bio')} /></Field>
    </div>
  );
}

/**
 * Side panel for one graduate record: details, edit form, and the record's
 * actions (archive / restore / delete permanently).
 */
export default function GraduateDrawer({
  graduate,
  initialMode = 'view',
  universities,
  departments,
  busy,
  onClose,
  onSave,
  onArchive,
  onRestore,
  onDeleteForever,
  onOpenCertificate,
}) {
  const reduceMotion = useReducedMotion();
  const panelRef = useRef(null);
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState(() => (graduate ? formFrom(graduate) : null));
  const [prevGraduate, setPrevGraduate] = useState(graduate);

  // Reset the panel when a different record (or mode) is opened.
  if (graduate !== prevGraduate) {
    setPrevGraduate(graduate);
    setMode(initialMode);
    setForm(graduate ? formFrom(graduate) : null);
  }

  useEffect(() => {
    if (!graduate) return undefined;
    const opener = document.activeElement;
    panelRef.current?.focus();
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, [graduate, onClose]);

  const archived = Boolean(graduate?.archived_at);

  const submit = (event) => {
    event.preventDefault();
    onSave({
      ...form,
      university_id: form.university_id || null,
      department_id: form.department_id || null,
      graduation_year: form.graduation_year || null,
    });
  };

  return createPortal(
    <AnimatePresence>
      {graduate && (
        <div className="fixed inset-0 z-[90]">
          <MotionDiv
            className="absolute inset-0 bg-canton-900/50"
            onClick={onClose}
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />
          <MotionAside
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="graduate-drawer-title"
            className="absolute inset-y-0 right-0 flex w-full max-w-xl flex-col bg-paper shadow-overlay focus:outline-none"
            initial={reduceMotion ? false : { x: '100%' }}
            animate={{ x: 0 }}
            exit={reduceMotion ? undefined : { x: '100%' }}
            transition={{ duration: 0.32, ease: EASE }}
          >
            <header className="flex shrink-0 items-start gap-4 border-b border-line px-6 py-5">
              <Avatar src={graduate.profile_photo ? getFileUrl(graduate.profile_photo) : null} name={fullNameOf(graduate)} size="md" />
              <div className="min-w-0 flex-1">
                <h2 id="graduate-drawer-title" className="truncate font-display text-title font-semibold text-ink">{fullNameOf(graduate)}</h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  {archived
                    ? <StatusTag status="neutral">Archived</StatusTag>
                    : <StatusTag status="verified" />}
                  <span className="text-caption text-muted">
                    {archived ? `Archived ${formatDate(graduate.archived_at)}` : `Verified ${formatDate(graduate.verified_at)}`}
                  </span>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close" className="-mt-1.5 -mr-3 text-muted">
                <X className="size-5" strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </header>

            {mode === 'edit' && form ? (
              <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
                <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6" data-lenis-prevent>
                  <EditForm form={form} setForm={setForm} universities={universities} departments={departments} />
                </div>
                <footer className="flex shrink-0 justify-end gap-2 border-t border-line bg-wash px-6 py-4">
                  <Button variant="secondary" onClick={() => setMode('view')} disabled={busy}>Cancel</Button>
                  <Button type="submit" loading={busy}>Save changes</Button>
                </footer>
              </form>
            ) : (
              <>
                <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-6" data-lenis-prevent>
                  {archived && (
                    <section className="rounded-panel border border-line bg-wash p-4">
                      <h3 className="text-caption font-semibold text-ink">Archived record</h3>
                      <p className="mt-1 text-caption text-muted">
                        Hidden from the public directory since {formatDate(graduate.archived_at)}
                        {graduate.archived_by_first ? ` by ${graduate.archived_by_first} ${graduate.archived_by_last || ''}`.trimEnd() : ''}.
                      </p>
                      {graduate.archive_reason && <p className="mt-2 text-caption text-ink">“{graduate.archive_reason}”</p>}
                    </section>
                  )}

                  <section>
                    <h3 className="text-caption font-semibold text-ink">Academic record</h3>
                    <dl className="mt-1 divide-y divide-line border-y border-line">
                      <Detail label="University">{graduate.university_name}</Detail>
                      <Detail label="Department">{graduate.department_name}</Detail>
                      <Detail label="Degree">{capitalise(graduate.degree_type)}</Detail>
                      <Detail label="Graduation year">{graduate.graduation_year}</Detail>
                      <Detail label="Email">{graduate.email}</Detail>
                      <Detail label="Registered">{formatDate(graduate.created_at)}</Detail>
                    </dl>
                  </section>

                  <PrivateDetails key={graduate.id} graduate={graduate} />

                  <section>
                    <h3 className="text-caption font-semibold text-ink">Degree certificate</h3>
                    <Button
                      variant="secondary"
                      leadingIcon={FileText}
                      className="mt-2 w-full justify-start"
                      disabled={!graduate.degree_file}
                      onClick={() => onOpenCertificate(graduate.degree_file)}
                    >
                      {graduate.degree_file ? 'Open certificate' : 'No certificate uploaded'}
                    </Button>
                  </section>

                  {graduate.bio && (
                    <section>
                      <h3 className="text-caption font-semibold text-ink">Biography</h3>
                      <p className="mt-2 text-caption whitespace-pre-wrap text-muted">{graduate.bio}</p>
                    </section>
                  )}
                </div>

                <footer className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line bg-wash px-6 py-4">
                  {archived ? (
                    <>
                      <Button variant="danger-outline" leadingIcon={Trash2} disabled={busy} onClick={() => onDeleteForever(graduate)}>
                        Delete permanently
                      </Button>
                      <Button leadingIcon={RotateCcw} loading={busy} onClick={() => onRestore(graduate)} className="ml-auto">
                        Restore graduate
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button variant="danger-outline" leadingIcon={Archive} disabled={busy} onClick={() => onArchive(graduate)}>
                        Archive
                      </Button>
                      <Button leadingIcon={Pencil} onClick={() => setMode('edit')} className="ml-auto">
                        Edit record
                      </Button>
                    </>
                  )}
                </footer>
              </>
            )}
          </MotionAside>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
