import { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, ImageIcon, Newspaper, Plus } from 'lucide-react';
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
  confirmAction,
  notifyError,
  notifySuccess,
} from '../../components/admin';

const emptyForm = { title: '', subtitle: '', content: '', image: null };
const formatDate = (value) => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

const AdminNews = () => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      // The public feed mixes in birthday items; the admin list only manages real posts.
      const { data } = await api.get('/news', { params: { limit: 100 } });
      setPosts((Array.isArray(data) ? data : []).filter((item) => item.type !== 'birthday'));
    } catch (error) {
      notifyError(error, 'News posts could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return term ? posts.filter((p) => `${p.title} ${p.subtitle || ''}`.toLowerCase().includes(term)) : posts;
  }, [posts, search]);

  const openDialog = (post = null) => {
    setEditing(post);
    setForm(post ? { title: post.title, subtitle: post.subtitle || '', content: post.content || '', image: null } : emptyForm);
    setDialogOpen(true);
  };
  const closeDialog = useCallback(() => setDialogOpen(false), []);

  const handleSave = async () => {
    setSaving(true);
    const body = new FormData();
    body.append('title', form.title.trim());
    body.append('subtitle', form.subtitle.trim());
    body.append('content', form.content);
    if (form.image) body.append('image', form.image);

    try {
      const config = { headers: { 'Content-Type': 'multipart/form-data' } };
      if (editing) await api.put(`/news/${editing.id}`, body, config);
      else await api.post('/news', body, config);
      notifySuccess(editing ? 'Post updated' : 'Post published');
      setDialogOpen(false);
      await load();
    } catch (error) {
      notifyError(error, 'The post could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (post) => {
    const ok = await confirmAction({
      title: `Delete “${post.title}”?`,
      text: 'The post is removed from the public news page. This cannot be undone.',
      confirmText: 'Delete post',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/news/${post.id}`);
      notifySuccess('Post deleted');
      setPosts((list) => list.filter((p) => p.id !== post.id));
    } catch (error) {
      notifyError(error, 'The post could not be deleted.');
    }
  };

  const columns = [
    {
      key: 'post',
      header: 'Post',
      render: (p) => (
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-doc bg-tint text-faint">
            {p.image_url
              ? <img src={getFileUrl(p.image_url)} alt="" loading="lazy" className="size-full object-cover" />
              : <ImageIcon className="size-5" strokeWidth={1.75} aria-hidden="true" />}
          </span>
          <div className="min-w-0">
            <p className="max-w-md truncate font-semibold">{p.title}</p>
            {p.subtitle && <p className="max-w-md truncate text-muted">{p.subtitle}</p>}
          </div>
        </div>
      ),
    },
    {
      key: 'author',
      header: 'Author',
      hideBelow: 'lg',
      render: (p) => (p.author_first
        ? `${p.author_first} ${p.author_last || ''}`.trim()
        : <span className="text-muted">Administration</span>),
    },
    {
      key: 'date',
      header: 'Published',
      hideBelow: 'md',
      render: (p) => <span className="whitespace-nowrap text-muted">{formatDate(p.created_at)}</span>,
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      render: (p) => (
        <RowActions name={p.title} onEdit={() => openDialog(p)} onDelete={() => handleDelete(p)}>
          <Button variant="ghost" size="icon" href={`/news/${p.id}`} target="_blank" rel="noopener" aria-label={`View ${p.title} on the site`} className="size-9 text-muted">
            <ExternalLink className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </Button>
        </RowActions>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="News"
        count={loading ? null : posts.length}
        description="Announcements shown on the public news page. Birthdays are added automatically."
        actions={<Button leadingIcon={Plus} onClick={() => openDialog()}>New post</Button>}
      />

      <AdminSection flush>
        <TableToolbar
          search={search}
          onSearch={setSearch}
          placeholder="Search posts"
          label="Search posts"
          summary={!loading && search ? `${visible.length} of ${posts.length} shown` : null}
        />
        <DataTable
          caption="News posts"
          columns={columns}
          rows={visible}
          loading={loading}
          empty={search
            ? { icon: Newspaper, title: 'No posts match', description: 'Try a different search.' }
            : { icon: Newspaper, title: 'No posts yet', description: 'Publish the first announcement for the community.', action: <Button leadingIcon={Plus} onClick={() => openDialog()}>New post</Button> }}
        />
      </AdminSection>

      <AdminDialog
        open={dialogOpen}
        onClose={closeDialog}
        size="lg"
        title={editing ? 'Edit post' : 'New post'}
        onSubmit={handleSave}
        submitting={saving}
        submitLabel={editing ? 'Save changes' : 'Publish post'}
      >
        <Field label="Title" required>
          <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required maxLength={255} />
        </Field>
        <Field label="Subtitle" optional>
          <Input value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} maxLength={255} />
        </Field>
        <Field label="Cover image" optional hint={editing?.image_url ? 'Leave empty to keep the current image.' : undefined}>
          <FileDrop accept="image/*" file={form.image} onSelect={(file) => setForm({ ...form, image: file })} prompt="JPG, PNG or WebP" />
        </Field>
        <Field label="Story" hint="Basic HTML such as <p>, <b> and <br> is supported." required>
          <Textarea rows={10} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} required />
        </Field>
      </AdminDialog>
    </div>
  );
};

export default AdminNews;
