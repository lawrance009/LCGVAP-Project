import { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, ExternalLink, Plus } from 'lucide-react';
import api from '../../services/api';
import getFileUrl from '../../utils/getFileUrl';
import { Button, Field, FileDrop, Input, Textarea } from '../../components/ui';
import {
  AdminDialog,
  AdminPageHeader,
  AdminSection,
  DataTable,
  RowActions,
  TableToolbar,
  Toggle,
  confirmAction,
  notifyError,
  notifySuccess,
} from '../../components/admin';
import useObjectUrl from '../../components/admin/useObjectUrl';

const emptyForm = {
  name: '',
  acronym: '',
  country: 'Northern Cyprus',
  website_url: '',
  short_description: '',
  is_featured: false,
  display_order: 0,
};

const Logo = ({ src, name }) => (
  <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-doc border border-line bg-paper">
    {src
      ? <img src={src} alt="" loading="lazy" className="size-full object-contain p-1" />
      : <span className="font-display text-caption font-semibold text-primary">{name?.slice(0, 2).toUpperCase()}</span>}
  </span>
);

const AdminUniversities = () => {
  const [universities, setUniversities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [logoFile, setLogoFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const chosenLogoUrl = useObjectUrl(logoFile);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/universities');
      setUniversities(Array.isArray(data) ? data : []);
    } catch (error) {
      notifyError(error, 'Universities could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return universities
      .filter((u) => !term || `${u.name} ${u.acronym || ''} ${u.country || ''}`.toLowerCase().includes(term))
      .sort((a, b) => Number(a.display_order || 0) - Number(b.display_order || 0) || a.name.localeCompare(b.name));
  }, [universities, search]);

  const set = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));

  const openDialog = (uni = null) => {
    setEditing(uni);
    setForm(uni
      ? {
        name: uni.name || '',
        acronym: uni.acronym || '',
        country: uni.country || '',
        website_url: uni.website_url || '',
        short_description: uni.short_description || '',
        is_featured: Boolean(uni.is_featured),
        display_order: uni.display_order || 0,
      }
      : emptyForm);
    setLogoFile(null);
    setDialogOpen(true);
  };
  const closeDialog = useCallback(() => setDialogOpen(false), []);

  const uploadLogo = async (file) => {
    const body = new FormData();
    body.append('file', file);
    const { data } = await api.post('/upload/logo', body);
    return data.url;
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      let logoUrl = editing?.logo_url || '';
      if (logoFile) logoUrl = await uploadLogo(logoFile);
      const payload = { ...form, name: form.name.trim(), display_order: Number(form.display_order) || 0, logo_url: logoUrl || '' };

      if (editing) await api.put(`/universities/${editing.id}`, payload);
      else await api.post('/universities', payload);
      notifySuccess(editing ? 'University updated' : 'University added');
      setDialogOpen(false);
      await load();
    } catch (error) {
      notifyError(error, 'The university could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const toggleFeatured = async (uni) => {
    const next = !uni.is_featured;
    setUniversities((list) => list.map((u) => (u.id === uni.id ? { ...u, is_featured: next } : u)));
    try {
      await api.put(`/universities/${uni.id}`, { is_featured: next });
      notifySuccess(next ? `${uni.acronym || uni.name} is featured on the home page` : `${uni.acronym || uni.name} is no longer featured`);
    } catch (error) {
      setUniversities((list) => list.map((u) => (u.id === uni.id ? { ...u, is_featured: !next } : u)));
      notifyError(error, 'The university could not be updated.');
    }
  };

  const handleDelete = async (uni) => {
    const ok = await confirmAction({
      title: `Delete ${uni.name}?`,
      text: 'It is removed from registration and the home page. Departments that belong only to it may also be affected.',
      confirmText: 'Delete university',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/universities/${uni.id}`);
      setUniversities((list) => list.filter((u) => u.id !== uni.id));
      notifySuccess('University deleted');
    } catch (error) {
      notifyError(error, 'The university could not be deleted.');
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'University',
      render: (u) => (
        <div className="flex min-w-0 items-center gap-3">
          <Logo src={u.logo_url ? getFileUrl(u.logo_url) : null} name={u.acronym || u.name} />
          <div className="min-w-0">
            <p className="max-w-80 truncate font-semibold">{u.name}</p>
            <p className="truncate text-muted">{[u.acronym, u.country].filter(Boolean).join(', ') || 'No details'}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'website',
      header: 'Website',
      hideBelow: 'lg',
      render: (u) => (u.website_url
        ? (
          <a href={u.website_url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-56 items-center gap-1.5 font-semibold text-primary hover:underline underline-offset-4">
            <span className="truncate">{u.website_url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</span>
            <ExternalLink className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          </a>
        )
        : <span className="text-faint">None</span>),
    },
    {
      key: 'featured',
      header: 'On home page',
      hideBelow: 'sm',
      render: (u) => <Toggle checked={Boolean(u.is_featured)} onChange={() => toggleFeatured(u)} label={`Feature ${u.name} on the home page`} />,
    },
    { key: 'order', header: 'Order', hideBelow: 'md', align: 'right', render: (u) => u.display_order ?? 0 },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      render: (u) => <RowActions name={u.name} onEdit={() => openDialog(u)} onDelete={() => handleDelete(u)} />,
    },
  ];

  const logoPreview = chosenLogoUrl || (editing?.logo_url ? getFileUrl(editing.logo_url) : null);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Universities"
        count={loading ? null : universities.length}
        description="Institutions graduates can register from. Featured universities appear on the home page."
        actions={<Button leadingIcon={Plus} onClick={() => openDialog()}>Add university</Button>}
      />

      <AdminSection flush>
        <TableToolbar
          search={search}
          onSearch={setSearch}
          placeholder="Search universities"
          label="Search universities"
          summary={!loading ? `${universities.filter((u) => u.is_featured).length} featured` : null}
        />
        <DataTable
          caption="Universities"
          columns={columns}
          rows={visible}
          loading={loading}
          empty={search
            ? { icon: Building2, title: 'No universities match', description: 'Try a different name or acronym.' }
            : { icon: Building2, title: 'No universities yet', description: 'Add the institutions graduates studied at.', action: <Button leadingIcon={Plus} onClick={() => openDialog()}>Add university</Button> }}
        />
      </AdminSection>

      <AdminDialog
        open={dialogOpen}
        onClose={closeDialog}
        size="lg"
        title={editing ? `Edit ${editing.acronym || editing.name}` : 'Add university'}
        onSubmit={handleSave}
        submitting={saving}
        submitLabel={editing ? 'Save changes' : 'Add university'}
      >
        <Field label="Name" required>
          <Input value={form.name} onChange={set('name')} required maxLength={255} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Acronym" optional>
            <Input value={form.acronym} onChange={set('acronym')} maxLength={20} />
          </Field>
          <Field label="Country" optional>
            <Input value={form.country} onChange={set('country')} />
          </Field>
        </div>
        <Field label="Website" optional>
          <Input type="url" inputMode="url" placeholder="https://" value={form.website_url} onChange={set('website_url')} />
        </Field>
        <Field label="Short description" optional>
          <Textarea rows={3} value={form.short_description} onChange={set('short_description')} />
        </Field>
        <div className="grid items-start gap-5 sm:grid-cols-[auto_1fr]">
          {logoPreview && (
            <span className="flex size-20 items-center justify-center overflow-hidden rounded-panel border border-line bg-paper">
              <img src={logoPreview} alt="Logo preview" className="size-full object-contain p-2" />
            </span>
          )}
          <Field label="Logo" optional hint={editing?.logo_url ? 'Leave empty to keep the current logo.' : undefined}>
            <FileDrop accept="image/*" file={logoFile} onSelect={setLogoFile} prompt="PNG or SVG on a transparent background" />
          </Field>
        </div>
        <div className="flex flex-col gap-5 border-t border-line pt-5 sm:flex-row sm:items-end sm:justify-between">
          <label className="flex items-center gap-3 text-body text-ink">
            <Toggle checked={form.is_featured} onChange={(value) => setForm((f) => ({ ...f, is_featured: value }))} label="Feature on the home page" />
            Feature on the home page
          </label>
          <Field label="Display order" className="sm:w-36">
            <Input type="number" min={0} value={form.display_order} onChange={set('display_order')} />
          </Field>
        </div>
      </AdminDialog>
    </div>
  );
};

export default AdminUniversities;
