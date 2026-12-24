import { useCallback, useEffect, useState } from 'react';
import Swal from 'sweetalert2';
import { UserPlus, UsersRound } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Avatar, Button, Field, Input, cn } from '../../components/ui';
import {
  AdminDialog,
  AdminPageHeader,
  AdminSection,
  DataTable,
  RowActions,
  confirmAction,
  notifyError,
  notifySuccess,
} from '../../components/admin';
import { roleLabel } from '../../components/admin/adminNav';

const emptyForm = { first_name: '', last_name: '', email: '', password: '' };
const fullNameOf = (a) => `${a.first_name || ''} ${a.last_name || ''}`.trim();
const formatDate = (value) => (value
  ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  : 'Not recorded');

const RoleTag = ({ role }) => (
  <span
    className={cn(
      'inline-flex h-6 items-center rounded-doc border px-2 text-caption font-semibold whitespace-nowrap',
      role === 'master_admin' ? 'border-primary bg-primary text-on-primary' : 'border-line bg-paper text-ink'
    )}
  >
    {roleLabel(role)}
  </span>
);

const AdminManageAdmins = () => {
  const { user } = useAuth();
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/users/admins');
      setAdmins(Array.isArray(data) ? data : []);
    } catch (error) {
      notifyError(error, 'Administrators could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const set = (key) => (event) => {
    setForm((f) => ({ ...f, [key]: event.target.value }));
    if (formError) setFormError('');
  };

  const openDialog = () => {
    setForm(emptyForm);
    setFormError('');
    setDialogOpen(true);
  };
  const closeDialog = useCallback(() => setDialogOpen(false), []);

  const handleCreate = async () => {
    if (form.password.length < 12) {
      setFormError('The temporary password must be at least 12 characters.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/auth/admin/register', {
        ...form,
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim(),
      });
      setDialogOpen(false);
      await load();
      Swal.fire({
        icon: 'success',
        title: `${form.first_name.trim()} is now an administrator`,
        text: `A welcome email with a one-time sign-in link was sent to ${form.email.trim()}. Share the temporary password with them privately; they can change it after signing in.`,
        confirmButtonText: 'Done',
      });
    } catch (error) {
      setFormError(error.response?.data?.errors?.[0]?.message || error.response?.data?.error || 'The administrator could not be created.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (admin) => {
    const name = fullNameOf(admin);
    const ok = await confirmAction({
      title: `Remove ${name}?`,
      text: 'Their administrator account is deleted and they lose access immediately. This cannot be undone.',
      confirmText: 'Remove administrator',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/users/admins/${admin.id}`);
      setAdmins((list) => list.filter((a) => a.id !== admin.id));
      notifySuccess(`${name} was removed`);
    } catch (error) {
      notifyError(error, 'The administrator could not be removed.');
    }
  };

  // The signed-in master administrator is listed first; the API returns regular admins only.
  const rows = user ? [{ ...user, isSelf: true, created_at: user.created_at }, ...admins] : admins;

  const columns = [
    {
      key: 'name',
      header: 'Name',
      render: (a) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={fullNameOf(a)} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-semibold">
              {fullNameOf(a)}
              {a.isSelf && <span className="ml-2 font-normal text-muted">(you)</span>}
            </p>
            <p className="truncate text-muted">{a.email}</p>
          </div>
        </div>
      ),
    },
    { key: 'role', header: 'Role', hideBelow: 'sm', render: (a) => <RoleTag role={a.role} /> },
    { key: 'added', header: 'Added', hideBelow: 'md', render: (a) => <span className="text-muted">{a.isSelf ? 'Owner' : formatDate(a.created_at)}</span> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      render: (a) => (a.isSelf ? null : <RowActions name={fullNameOf(a)} onDelete={() => handleRemove(a)} deleteLabel="Remove" />),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Administrators"
        count={loading ? null : admins.length + 1}
        description="People who can sign in to this administration area. Only the master administrator can add or remove them."
        actions={<Button leadingIcon={UserPlus} onClick={openDialog}>Add administrator</Button>}
      />

      <AdminSection flush>
        <DataTable
          caption="Administrators"
          columns={columns}
          rows={rows}
          loading={loading}
          skeletonRows={2}
          rowKey={(a) => (a.isSelf ? 'self' : a.id)}
          empty={{ icon: UsersRound, title: 'No administrators', description: 'Add someone to help manage the register.' }}
        />
      </AdminSection>

      <AdminDialog
        open={dialogOpen}
        onClose={closeDialog}
        title="Add administrator"
        description="They receive a welcome email with a one-time sign-in link."
        onSubmit={handleCreate}
        submitting={saving}
        submitLabel="Add administrator"
      >
        {formError && (
          <p role="alert" className="rounded-doc border border-danger/30 bg-danger-soft p-3 text-caption text-danger">{formError}</p>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="First name" required>
            <Input value={form.first_name} onChange={set('first_name')} required autoComplete="off" />
          </Field>
          <Field label="Last name" required>
            <Input value={form.last_name} onChange={set('last_name')} required autoComplete="off" />
          </Field>
        </div>
        <Field label="Email address" required>
          <Input type="email" value={form.email} onChange={set('email')} required autoComplete="off" />
        </Field>
        <Field label="Temporary password" hint="At least 12 characters. They can change it after signing in." required>
          <Input type="password" value={form.password} onChange={set('password')} required minLength={12} autoComplete="new-password" />
        </Field>
      </AdminDialog>
    </div>
  );
};

export default AdminManageAdmins;
