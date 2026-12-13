import { useCallback, useEffect, useMemo, useState } from 'react';
import { Crown, Plus } from 'lucide-react';
import api from '../../services/api';
import getFileUrl from '../../utils/getFileUrl';
import { Avatar, Button, Field, FileDrop, Input, Textarea, cn } from '../../components/ui';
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

const emptyForm = {
  name: '',
  position: '',
  bio: '',
  start_date: '',
  end_date: '',
  is_current: true,
  order_index: 0,
  image: null,
};

const dateOnly = (value) => (value ? String(value).split('T')[0] : '');
const yearOf = (value) => (value ? new Date(value).getFullYear() : null);

const TermTag = ({ current }) => (
  <span
    className={cn(
      'inline-flex h-6 items-center rounded-doc border px-2 text-caption font-semibold whitespace-nowrap',
      current ? 'border-primary bg-primary text-on-primary' : 'border-line bg-paper text-muted'
    )}
  >
    {current ? 'Serving' : 'Former'}
  </span>
);

const AdminLeadership = () => {
  const [leaders, setLeaders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/leaders');
      setLeaders([...(data?.current || []), ...(data?.past || [])]);
    } catch (error) {
      notifyError(error, 'Leaders could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const sorted = useMemo(
    () => [...leaders].sort((a, b) =>
      Number(b.is_current) - Number(a.is_current)
      || Number(a.order_index || 0) - Number(b.order_index || 0)
      || new Date(b.start_date) - new Date(a.start_date)),
    [leaders]
  );

  const set = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));

  const openDialog = (leader = null) => {
    setEditing(leader);
    setForm(leader
      ? {
        name: leader.name,
        position: leader.position,
        bio: leader.bio || '',
        start_date: dateOnly(leader.start_date),
        end_date: dateOnly(leader.end_date),
        is_current: Boolean(leader.is_current),
        order_index: leader.order_index ?? 0,
        image: null,
      }
      : emptyForm);
    setDialogOpen(true);
  };
  const closeDialog = useCallback(() => setDialogOpen(false), []);

  const handleSave = async () => {
    setSaving(true);
    const body = new FormData();
    body.append('name', form.name.trim());
    body.append('position', form.position.trim());
    body.append('bio', form.bio);
    body.append('start_date', form.start_date);
    body.append('end_date', form.is_current ? '' : form.end_date);
    body.append('is_current', form.is_current);
    body.append('order_index', form.order_index);
    if (form.image) body.append('image', form.image);

    try {
      const config = { headers: { 'Content-Type': 'multipart/form-data' } };
      if (editing) await api.put(`/leaders/${editing.id}`, body, config);
      else await api.post('/leaders', body, config);
      notifySuccess(editing ? 'Leader updated' : 'Leader added');
      setDialogOpen(false);
      await load();
    } catch (error) {
      notifyError(error, 'The leader could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (leader) => {
    const ok = await confirmAction({
      title: `Remove ${leader.name}?`,
      text: 'They are removed from the public leadership page. This cannot be undone.',
      confirmText: 'Remove leader',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/leaders/${leader.id}`);
      notifySuccess('Leader removed');
      setLeaders((list) => list.filter((l) => l.id !== leader.id));
    } catch (error) {
      notifyError(error, 'The leader could not be removed.');
    }
  };

  const columns = [
    {
      key: 'leader',
      header: 'Leader',
      render: (l) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar src={l.image_url ? getFileUrl(l.image_url) : null} name={l.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-semibold">{l.name}</p>
            <p className="truncate text-muted">{l.position}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'term',
      header: 'Term',
      hideBelow: 'sm',
      render: (l) => <span className="whitespace-nowrap">{yearOf(l.start_date) || 'Not set'} to {l.end_date ? yearOf(l.end_date) : 'present'}</span>,
    },
    { key: 'status', header: 'Status', hideBelow: 'md', render: (l) => <TermTag current={l.is_current} /> },
    { key: 'order', header: 'Order', hideBelow: 'lg', align: 'right', render: (l) => l.order_index ?? 0 },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      render: (l) => <RowActions name={l.name} onEdit={() => openDialog(l)} onDelete={() => handleDelete(l)} deleteLabel="Remove" />,
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Leadership"
        count={loading ? null : leaders.length}
        description="The executive shown on the public leadership page. Current leaders appear first, in display order."
        actions={<Button leadingIcon={Plus} onClick={() => openDialog()}>Add leader</Button>}
      />

      <AdminSection flush>
        <DataTable
          caption="Leaders"
          columns={columns}
          rows={sorted}
          loading={loading}
          empty={{
            icon: Crown,
            title: 'No leaders yet',
            description: 'Add the current executive so visitors can see who leads the community.',
            action: <Button leadingIcon={Plus} onClick={() => openDialog()}>Add leader</Button>,
          }}
        />
      </AdminSection>

      <AdminDialog
        open={dialogOpen}
        onClose={closeDialog}
        size="lg"
        title={editing ? `Edit ${editing.name}` : 'Add leader'}
        onSubmit={handleSave}
        submitting={saving}
        submitLabel={editing ? 'Save changes' : 'Add leader'}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Full name" required>
            <Input value={form.name} onChange={set('name')} required autoComplete="off" />
          </Field>
          <Field label="Position" required>
            <Input value={form.position} onChange={set('position')} required />
          </Field>
        </div>

        <label className="flex items-center gap-3 text-body text-ink">
          <input
            type="checkbox"
            checked={form.is_current}
            onChange={(e) => setForm((f) => ({ ...f, is_current: e.target.checked }))}
            className="size-5 rounded-doc accent-primary"
          />
          Currently serving
        </label>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Term started" required>
            <Input type="date" value={form.start_date} onChange={set('start_date')} required />
          </Field>
          {!form.is_current && (
            <Field label="Term ended" optional>
              <Input type="date" value={form.end_date} min={form.start_date || undefined} onChange={set('end_date')} />
            </Field>
          )}
        </div>

        <Field label="Short biography" optional>
          <Textarea rows={4} value={form.bio} onChange={set('bio')} />
        </Field>

        <div className="grid gap-5 sm:grid-cols-[1fr_160px]">
          <Field label="Photo" optional hint={editing?.image_url ? 'Leave empty to keep the current photo.' : undefined}>
            <FileDrop accept="image/*" file={form.image} onSelect={(file) => setForm((f) => ({ ...f, image: file }))} prompt="Square portrait works best" />
          </Field>
          <Field label="Display order" hint="Lower shows first.">
            <Input type="number" min={0} value={form.order_index} onChange={set('order_index')} />
          </Field>
        </div>
      </AdminDialog>
    </div>
  );
};

export default AdminLeadership;
