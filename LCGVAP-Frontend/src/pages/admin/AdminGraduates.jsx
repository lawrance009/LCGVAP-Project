import { useCallback, useEffect, useState } from 'react';
import { Plus, Star } from 'lucide-react';
import api from '../../services/api';
import getFileUrl from '../../utils/getFileUrl';
import { Avatar, Button, Field, FileDrop, Input, Select, Textarea } from '../../components/ui';
import {
  AdminDialog,
  AdminPageHeader,
  AdminSection,
  DataTable,
  RowActions,
  Toggle,
  confirmAction,
  notifyError,
  notifySuccess,
} from '../../components/admin';
import useObjectUrl from '../../components/admin/useObjectUrl';

const thisYear = new Date().getFullYear();
const emptyForm = {
  name: '',
  department: '',
  university: '',
  bio: '',
  photo_url: '',
  degree_type: 'Bachelor',
  graduation_year: thisYear,
  featured_story: '',
  is_featured: true,
  user_id: '',
};

const AdminGraduates = () => {
  const [graduates, setGraduates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [photoFile, setPhotoFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const chosenPhotoUrl = useObjectUrl(photoFile);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/graduates-showcase');
      setGraduates(Array.isArray(data) ? data : []);
    } catch (error) {
      notifyError(error, 'Featured alumni could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const set = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));

  const openDialog = (graduate = null) => {
    setEditing(graduate);
    setForm(graduate ? { ...emptyForm, ...graduate, user_id: graduate.user_id ?? '' } : emptyForm);
    setPhotoFile(null);
    setDialogOpen(true);
  };
  const closeDialog = useCallback(() => setDialogOpen(false), []);

  const handleSave = async () => {
    setSaving(true);
    try {
      let photoUrl = form.photo_url || '';
      if (photoFile) {
        const body = new FormData();
        body.append('file', photoFile);
        const { data } = await api.post('/upload/graduate-photo', body);
        photoUrl = data.url;
      }
      const payload = {
        ...form,
        photo_url: photoUrl,
        graduation_year: Number(form.graduation_year) || null,
        user_id: form.user_id || null,
      };
      if (editing) await api.put(`/graduates-showcase/${editing.id}`, payload);
      else await api.post('/graduates-showcase', payload);
      notifySuccess(editing ? 'Profile updated' : 'Graduate added');
      setDialogOpen(false);
      await load();
    } catch (error) {
      notifyError(error, 'The profile could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const toggleFeatured = async (graduate) => {
    const next = !graduate.is_featured;
    setGraduates((list) => list.map((g) => (g.id === graduate.id ? { ...g, is_featured: next } : g)));
    try {
      await api.put(`/graduates-showcase/${graduate.id}`, { is_featured: next });
      notifySuccess(next ? `${graduate.name} is on the home page` : `${graduate.name} is off the home page`);
    } catch (error) {
      setGraduates((list) => list.map((g) => (g.id === graduate.id ? { ...g, is_featured: !next } : g)));
      notifyError(error, 'The profile could not be updated.');
    }
  };

  const handleDelete = async (graduate) => {
    const ok = await confirmAction({
      title: `Delete ${graduate.name}'s profile?`,
      text: 'The showcase profile is removed. Their verified record in the register is not affected.',
      confirmText: 'Delete profile',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/graduates-showcase/${graduate.id}`);
      setGraduates((list) => list.filter((g) => g.id !== graduate.id));
      notifySuccess('Profile deleted');
    } catch (error) {
      notifyError(error, 'The profile could not be deleted.');
    }
  };

  const columns = [
    {
      key: 'graduate',
      header: 'Graduate',
      render: (g) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar src={g.photo_url ? getFileUrl(g.photo_url) : null} name={g.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-semibold">{g.name}</p>
            <p className="max-w-64 truncate text-muted">{g.department}</p>
          </div>
        </div>
      ),
    },
    { key: 'university', header: 'University', hideBelow: 'lg', render: (g) => <span className="block max-w-60 truncate">{g.university}</span> },
    { key: 'degree', header: 'Degree', hideBelow: 'md', render: (g) => <span className="whitespace-nowrap">{g.degree_type}{g.graduation_year ? `, ${g.graduation_year}` : ''}</span> },
    {
      key: 'featured',
      header: 'On home page',
      hideBelow: 'sm',
      render: (g) => <Toggle checked={Boolean(g.is_featured)} onChange={() => toggleFeatured(g)} label={`Show ${g.name} on the home page`} />,
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      render: (g) => <RowActions name={g.name} onEdit={() => openDialog(g)} onDelete={() => handleDelete(g)} />,
    },
  ];

  const photoPreview = chosenPhotoUrl || (form.photo_url ? getFileUrl(form.photo_url) : null);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Featured alumni"
        count={loading ? null : graduates.length}
        description="Graduate stories highlighted on the home page. Switch a profile off to hide it without deleting it."
        actions={<Button leadingIcon={Plus} onClick={() => openDialog()}>Add graduate</Button>}
      />

      <AdminSection flush>
        <DataTable
          caption="Featured alumni"
          columns={columns}
          rows={graduates}
          loading={loading}
          empty={{
            icon: Star,
            title: 'No featured alumni yet',
            description: 'Add a graduate story to show on the home page.',
            action: <Button leadingIcon={Plus} onClick={() => openDialog()}>Add graduate</Button>,
          }}
        />
      </AdminSection>

      <AdminDialog
        open={dialogOpen}
        onClose={closeDialog}
        size="lg"
        title={editing ? `Edit ${editing.name}` : 'Add graduate'}
        onSubmit={handleSave}
        submitting={saving}
        submitLabel={editing ? 'Save changes' : 'Add graduate'}
      >
        <div className="flex items-start gap-5">
          <Avatar src={photoPreview} name={form.name || '?'} size="lg" />
          <Field label="Photo" optional className="flex-1" hint={form.photo_url && !photoFile ? 'Leave empty to keep the current photo.' : undefined}>
            <FileDrop accept="image/*" file={photoFile} onSelect={setPhotoFile} prompt="Square portrait works best" />
          </Field>
        </div>
        <Field label="Full name" required>
          <Input value={form.name} onChange={set('name')} required />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="University" required>
            <Input value={form.university} onChange={set('university')} required />
          </Field>
          <Field label="Department" required>
            <Input value={form.department} onChange={set('department')} required />
          </Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Degree" required>
            <Select value={form.degree_type} onChange={set('degree_type')}>
              <option>Bachelor</option>
              <option>Master</option>
              <option>PhD</option>
            </Select>
          </Field>
          <Field label="Graduation year" optional>
            <Input type="number" min={1980} max={thisYear + 1} value={form.graduation_year ?? ''} onChange={set('graduation_year')} />
          </Field>
        </div>
        <Field label="Short biography" optional>
          <Textarea rows={3} value={form.bio || ''} onChange={set('bio')} />
        </Field>
        <Field label="Featured story" optional hint="A few sentences on what they have done since graduating.">
          <Textarea rows={4} value={form.featured_story || ''} onChange={set('featured_story')} />
        </Field>
        <label className="flex items-center gap-3 border-t border-line pt-5 text-body text-ink">
          <Toggle checked={Boolean(form.is_featured)} onChange={(value) => setForm((f) => ({ ...f, is_featured: value }))} label="Show on the home page" />
          Show on the home page
        </label>
      </AdminDialog>
    </div>
  );
};

export default AdminGraduates;
