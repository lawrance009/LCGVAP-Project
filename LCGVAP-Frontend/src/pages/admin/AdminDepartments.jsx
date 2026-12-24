import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Plus } from 'lucide-react';
import api from '../../services/api';
import { Button, Field, Input, Select } from '../../components/ui';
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

const emptyForm = { name: '', university_id: '' };

const AdminDepartments = () => {
  const [departments, setDepartments] = useState([]);
  const [universities, setUniversities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [universityFilter, setUniversityFilter] = useState('');

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const loadDepartments = useCallback(async () => {
    const { data } = await api.get('/departments');
    setDepartments(Array.isArray(data) ? data : []);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [unis] = await Promise.all([api.get('/universities'), loadDepartments()]);
        setUniversities(Array.isArray(unis.data) ? unis.data : []);
      } catch (error) {
        notifyError(error, 'Departments could not be loaded.');
      } finally {
        setLoading(false);
      }
    })();
  }, [loadDepartments]);

  const universityName = useCallback((id) => {
    if (!id) return 'All universities';
    return universities.find((u) => String(u.id) === String(id))?.name || 'Unknown university';
  }, [universities]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return departments
      .filter((d) => !universityFilter || (universityFilter === 'shared' ? !d.university_id : String(d.university_id) === universityFilter))
      .filter((d) => !term || d.name?.toLowerCase().includes(term))
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [departments, search, universityFilter]);

  const openDialog = (dept = null) => {
    setEditing(dept);
    setForm(dept ? { name: dept.name, university_id: dept.university_id ? String(dept.university_id) : '' } : emptyForm);
    setDialogOpen(true);
  };
  const closeDialog = useCallback(() => setDialogOpen(false), []);

  const handleSave = async () => {
    setSaving(true);
    const payload = { name: form.name.trim(), university_id: form.university_id || null };
    try {
      if (editing) {
        await api.put(`/departments/${editing.id}`, payload);
        notifySuccess('Department updated');
      } else {
        const { data } = await api.post('/departments', payload);
        notifySuccess(data?.already_exists ? data.message || 'That department already exists' : 'Department added');
      }
      setDialogOpen(false);
      await loadDepartments();
    } catch (error) {
      notifyError(error, 'The department could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (dept) => {
    const ok = await confirmAction({
      title: `Delete ${dept.name}?`,
      text: 'Graduates linked to this department keep their records, but the department can no longer be chosen.',
      confirmText: 'Delete department',
      danger: true,
    });
    if (!ok) return;
    try {
      const { data } = await api.delete(`/departments/${dept.id}`);
      notifySuccess(data?.message || 'Department deleted');
      await loadDepartments();
    } catch (error) {
      notifyError(error, 'The department could not be deleted.');
    }
  };

  const columns = [
    { key: 'name', header: 'Department', render: (d) => <span className="font-semibold">{d.name}</span> },
    {
      key: 'university',
      header: 'University',
      hideBelow: 'sm',
      render: (d) => <span className={d.university_id ? '' : 'text-muted'}>{universityName(d.university_id)}</span>,
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      render: (d) => <RowActions name={d.name} onEdit={() => openDialog(d)} onDelete={() => handleDelete(d)} />,
    },
  ];

  const filtered = search || universityFilter;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Departments"
        count={loading ? null : departments.length}
        description="Academic departments graduates choose when they register. A department can belong to one university or to all."
        actions={<Button leadingIcon={Plus} onClick={() => openDialog()}>Add department</Button>}
      />

      <AdminSection flush>
        <TableToolbar
          search={search}
          onSearch={setSearch}
          placeholder="Search departments"
          label="Search departments"
          summary={!loading && filtered ? `${visible.length} of ${departments.length} shown` : null}
        >
          <Select
            value={universityFilter}
            onChange={(e) => setUniversityFilter(e.target.value)}
            aria-label="Filter by university"
            className="h-10 sm:max-w-64"
          >
            <option value="">Every university</option>
            <option value="shared">Shared by all universities</option>
            {universities.map((u) => <option key={u.id} value={String(u.id)}>{u.name}</option>)}
          </Select>
        </TableToolbar>
        <DataTable
          caption="Departments"
          columns={columns}
          rows={visible}
          loading={loading}
          empty={filtered
            ? { icon: BookOpen, title: 'No departments match', description: 'Try another search or university.' }
            : { icon: BookOpen, title: 'No departments yet', description: 'Add the first department so graduates can choose it.', action: <Button leadingIcon={Plus} onClick={() => openDialog()}>Add department</Button> }}
        />
      </AdminSection>

      <AdminDialog
        open={dialogOpen}
        onClose={closeDialog}
        title={editing ? 'Edit department' : 'Add department'}
        onSubmit={handleSave}
        submitting={saving}
        submitLabel={editing ? 'Save changes' : 'Add department'}
      >
        <Field label="Department name" required>
          <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={200} />
        </Field>
        <Field label="University" hint="Choose “All universities” if every university offers it.">
          <Select value={form.university_id} onChange={(e) => setForm({ ...form, university_id: e.target.value })}>
            <option value="">All universities</option>
            {universities.map((u) => <option key={u.id} value={String(u.id)}>{u.name}</option>)}
          </Select>
        </Field>
      </AdminDialog>
    </div>
  );
};

export default AdminDepartments;
