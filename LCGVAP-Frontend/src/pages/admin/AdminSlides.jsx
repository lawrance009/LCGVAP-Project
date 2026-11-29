import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, Image as ImageIcon, Pencil, Plus, Trash2 } from 'lucide-react';
import api from '../../services/api';
import getFileUrl from '../../utils/getFileUrl';
import { Button, EmptyState, Field, FileDrop, Input, Skeleton, cn } from '../../components/ui';
import {
  AdminDialog,
  AdminPageHeader,
  confirmAction,
  notifyError,
  notifySuccess,
} from '../../components/admin';

const emptyForm = { title: '', subtitle: '', slide_order: 0, is_active: true };

const AdminSlides = () => {
  const [slides, setSlides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [imageFile, setImageFile] = useState(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/slides');
      setSlides(Array.isArray(data) ? data : []);
    } catch (error) {
      notifyError(error, 'Slides could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const ordered = useMemo(
    () => [...slides].sort((a, b) => Number(a.slide_order || 0) - Number(b.slide_order || 0)),
    [slides]
  );
  const activeCount = slides.filter((s) => s.is_active).length;

  const openDialog = (slide = null) => {
    setEditing(slide);
    setForm(slide
      ? { title: slide.title || '', subtitle: slide.subtitle || '', slide_order: slide.slide_order || 0, is_active: Boolean(slide.is_active) }
      : { ...emptyForm, slide_order: slides.length });
    setImageFile(null);
    setFormError('');
    setDialogOpen(true);
  };
  const closeDialog = useCallback(() => setDialogOpen(false), []);

  const handleSave = async () => {
    if (!editing && !imageFile) {
      setFormError('Choose a photo for the slide.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/slides/${editing.id}`, form);
        notifySuccess('Slide updated');
      } else {
        const body = new FormData();
        body.append('image', imageFile);
        body.append('title', form.title);
        body.append('subtitle', form.subtitle);
        body.append('slide_order', form.slide_order);
        await api.post('/slides', body, { headers: { 'Content-Type': 'multipart/form-data' } });
        notifySuccess('Slide added');
      }
      setDialogOpen(false);
      await load();
    } catch (error) {
      notifyError(error, 'The slide could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (slide) => {
    try {
      await api.put(`/slides/${slide.id}`, { ...slide, is_active: !slide.is_active });
      setSlides((list) => list.map((s) => (s.id === slide.id ? { ...s, is_active: !slide.is_active } : s)));
      notifySuccess(slide.is_active ? 'Slide hidden from the home page' : 'Slide shown on the home page');
    } catch (error) {
      notifyError(error, 'The slide could not be updated.');
    }
  };

  const handleDelete = async (slide) => {
    const ok = await confirmAction({
      title: 'Delete this slide?',
      text: 'The photo is removed from the home page carousel. This cannot be undone.',
      confirmText: 'Delete slide',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/slides/${slide.id}`);
      setSlides((list) => list.filter((s) => s.id !== slide.id));
      notifySuccess('Slide deleted');
    } catch (error) {
      notifyError(error, 'The slide could not be deleted.');
    }
  };

  const set = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Hero slides"
        count={loading ? null : slides.length}
        description={loading
          ? 'Photos that rotate in the home page hero.'
          : `Photos that rotate in the home page hero. ${activeCount} of ${slides.length} ${slides.length === 1 ? 'is' : 'are'} showing.`}
        actions={<Button leadingIcon={Plus} onClick={() => openDialog()}>Add slide</Button>}
      />

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
          {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="aspect-[16/11] rounded-panel" />)}
        </div>
      ) : ordered.length === 0 ? (
        <div className="rounded-panel border border-line bg-paper">
          <EmptyState
            icon={ImageIcon}
            title="No slides yet"
            description="Add a photo to give the home page hero its picture."
            action={<Button leadingIcon={Plus} onClick={() => openDialog()}>Add slide</Button>}
          />
        </div>
      ) : (
        <ol className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {ordered.map((slide, index) => (
            <li key={slide.id} className="overflow-hidden rounded-panel border border-line bg-paper">
              <div className="relative aspect-video bg-tint">
                {slide.image_url && (
                  <img
                    src={getFileUrl(slide.image_url)}
                    alt=""
                    loading="lazy"
                    className={cn('size-full object-cover transition-opacity duration-200', !slide.is_active && 'opacity-40 grayscale')}
                  />
                )}
                <span className="absolute top-3 left-3 flex h-7 min-w-7 items-center justify-center rounded-doc bg-paper px-2 text-caption font-semibold text-ink tabular-nums">
                  {index + 1}
                </span>
                <span
                  className={cn(
                    'absolute top-3 right-3 inline-flex h-7 items-center rounded-doc px-2.5 text-caption font-semibold',
                    slide.is_active ? 'bg-primary text-on-primary' : 'bg-paper text-muted'
                  )}
                >
                  {slide.is_active ? 'Showing' : 'Hidden'}
                </span>
              </div>
              <div className="p-4">
                <p className="truncate font-semibold text-ink">{slide.title || <span className="text-muted">No caption</span>}</p>
                <p className="mt-0.5 line-clamp-2 min-h-10 text-caption text-muted">{slide.subtitle || 'No subtitle'}</p>
                <div className="mt-3 flex items-center gap-1 border-t border-line pt-3">
                  <Button variant="ghost" size="sm" leadingIcon={slide.is_active ? EyeOff : Eye} onClick={() => toggleActive(slide)}>
                    {slide.is_active ? 'Hide' : 'Show'}
                  </Button>
                  <Button variant="ghost" size="sm" leadingIcon={Pencil} onClick={() => openDialog(slide)}>Edit</Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    leadingIcon={Trash2}
                    onClick={() => handleDelete(slide)}
                    className="ml-auto text-danger hover:bg-danger-soft"
                    aria-label={`Delete slide ${index + 1}`}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}

      <AdminDialog
        open={dialogOpen}
        onClose={closeDialog}
        title={editing ? 'Edit slide' : 'Add slide'}
        description={editing ? 'To change the photo, delete this slide and add a new one.' : undefined}
        onSubmit={handleSave}
        submitting={saving}
        submitLabel={editing ? 'Save changes' : 'Add slide'}
      >
        {formError && (
          <p role="alert" className="rounded-doc border border-danger/30 bg-danger-soft p-3 text-caption text-danger">{formError}</p>
        )}
        {editing ? (
          editing.image_url && <img src={getFileUrl(editing.image_url)} alt="" className="aspect-video w-full rounded-panel object-cover" />
        ) : (
          <Field label="Photo" hint="Landscape, at least 1600 pixels wide." required>
            <FileDrop accept="image/*" file={imageFile} onSelect={(file) => { setImageFile(file); setFormError(''); }} prompt="JPG, PNG or WebP" />
          </Field>
        )}
        <Field label="Caption" optional>
          <Input value={form.title} onChange={set('title')} maxLength={200} />
        </Field>
        <Field label="Subtitle" optional>
          <Input value={form.subtitle} onChange={set('subtitle')} maxLength={300} />
        </Field>
        <Field label="Position" hint="Slides show in ascending order, starting at 0.">
          <Input type="number" min={0} value={form.slide_order} onChange={set('slide_order')} className="max-w-32" />
        </Field>
      </AdminDialog>
    </div>
  );
};

export default AdminSlides;
