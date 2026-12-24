import { useCallback, useEffect, useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import { Archive, ChevronRight, GraduationCap, RefreshCw } from 'lucide-react';
import api from '../../services/api';
import getFileUrl from '../../utils/getFileUrl';
import { Avatar, Button, Select } from '../../components/ui';
import {
  AdminPageHeader,
  AdminSection,
  DataTable,
  TableToolbar,
  Tabs,
  confirmAction,
  notifyError,
  notifySuccess,
  openProtectedFile,
} from '../../components/admin';
import GraduateDrawer from './graduates/GraduateDrawer';
import { formatDate, fullNameOf } from './graduates/format';
import { departmentsFor, normalize } from './graduates/departmentScope';

const emptyFilters = { search: '', university_id: '', department_name: '', degree_type: '' };
const capitalise = (value) => (value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : '');

const AdminVerifiedGraduates = () => {
  const [view, setView] = useState('active');
  const [records, setRecords] = useState({ active: [], archived: [] });
  const [universities, setUniversities] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState(emptyFilters);
  const [selected, setSelected] = useState(null);
  const [drawerMode, setDrawerMode] = useState('view');
  const [busy, setBusy] = useState(false);

  const loadRecords = useCallback(async () => {
    try {
      const [active, archived] = await Promise.all([api.get('/users/graduates'), api.get('/users/graduates/archive')]);
      setRecords({
        active: Array.isArray(active.data) ? active.data : [],
        archived: Array.isArray(archived.data) ? archived.data : [],
      });
    } catch (error) {
      notifyError(error, 'Graduate records could not be loaded.');
    }
  }, []);

  useEffect(() => {
    (async () => {
      const lookups = Promise.all([api.get('/universities'), api.get('/departments')])
        .then(([u, d]) => {
          setUniversities(Array.isArray(u.data) ? u.data : []);
          setDepartments(Array.isArray(d.data) ? d.data : []);
        })
        .catch(() => { /* Filters and edit lists stay empty; the records still load. */ });
      await Promise.all([loadRecords(), lookups]);
      setLoading(false);
    })();
  }, [loadRecords]);

  const refresh = async () => {
    setLoading(true);
    await loadRecords();
    setLoading(false);
  };

  const rows = records[view];
  const departmentOptions = useMemo(() => departmentsFor(departments, filters.university_id), [departments, filters.university_id]);

  const visible = useMemo(() => {
    const term = normalize(filters.search);
    return rows.filter((g) => {
      if (term && ![fullNameOf(g), g.email, g.passport_number, g.university_name, g.department_name, g.graduation_year]
        .some((v) => normalize(v).includes(term))) return false;
      if (filters.university_id && String(g.university_id || '') !== filters.university_id) return false;
      if (filters.department_name && normalize(g.department_name) !== normalize(filters.department_name)) return false;
      if (filters.degree_type && normalize(g.degree_type) !== normalize(filters.degree_type)) return false;
      return true;
    });
  }, [rows, filters]);

  const filtering = Object.values(filters).some(Boolean);
  const setFilter = (key) => (event) => {
    const { value } = event.target;
    setFilters((f) => ({ ...f, [key]: value, ...(key === 'university_id' ? { department_name: '' } : {}) }));
  };

  const openRecord = (graduate, mode = 'view') => {
    setDrawerMode(mode);
    setSelected(graduate);
  };
  const closeRecord = useCallback(() => setSelected(null), []);

  const run = async (work, success, failure) => {
    setBusy(true);
    try {
      await work();
      await loadRecords();
      setSelected(null);
      notifySuccess(success);
    } catch (error) {
      notifyError(error, failure);
    } finally {
      setBusy(false);
    }
  };

  const handleSave = (payload) => run(
    () => api.put(`/users/graduates/${selected.id}`, payload),
    'Record updated',
    'The record could not be updated.'
  );

  const handleArchive = async (graduate) => {
    const name = fullNameOf(graduate);
    const result = await Swal.fire({
      title: `Archive ${name}?`,
      text: 'The record is hidden from the public directory. You can restore it from the archive at any time.',
      input: 'textarea',
      inputLabel: 'Reason (optional)',
      inputAttributes: { 'aria-label': 'Reason for archiving' },
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Archive graduate',
      cancelButtonText: 'Cancel',
      reverseButtons: true,
      customClass: { confirmButton: 'is-danger' },
    });
    if (!result.isConfirmed) return;
    run(
      () => api.delete(`/users/graduates/${graduate.id}`, { data: { reason: result.value?.trim() || null } }),
      `${name} was archived`,
      'The record could not be archived.'
    );
  };

  const handleRestore = async (graduate) => {
    const name = fullNameOf(graduate);
    const ok = await confirmAction({
      title: `Restore ${name}?`,
      text: 'The record returns to the active list and the public directory.',
      confirmText: 'Restore graduate',
    });
    if (!ok) return;
    run(() => api.put(`/users/graduates/${graduate.id}/restore`), `${name} was restored`, 'The record could not be restored.');
  };

  const handleDeleteForever = async (graduate) => {
    const name = fullNameOf(graduate);
    const result = await Swal.fire({
      title: `Delete ${name} permanently?`,
      text: 'The record and its graduate data are erased. This cannot be undone. Type DELETE to confirm.',
      input: 'text',
      inputAttributes: { 'aria-label': 'Type DELETE to confirm', autocomplete: 'off' },
      icon: 'error',
      showCancelButton: true,
      confirmButtonText: 'Delete permanently',
      cancelButtonText: 'Cancel',
      reverseButtons: true,
      focusCancel: true,
      customClass: { confirmButton: 'is-danger' },
      inputValidator: (value) => (value === 'DELETE' ? undefined : 'Type DELETE in capitals to confirm.'),
    });
    if (!result.isConfirmed) return;
    run(() => api.delete(`/users/graduates/${graduate.id}/permanent`), `${name} was permanently deleted`, 'The record could not be deleted.');
  };

  const columns = [
    {
      key: 'graduate',
      header: 'Graduate',
      render: (g) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar src={g.profile_photo ? getFileUrl(g.profile_photo) : null} name={fullNameOf(g)} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-semibold">{fullNameOf(g)}</p>
            <p className="truncate text-muted">{g.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'study',
      header: 'Study',
      hideBelow: 'md',
      render: (g) => (
        <div className="min-w-0">
          <p className="max-w-64 truncate">{g.university_name || <span className="text-faint">University not set</span>}</p>
          <p className="max-w-64 truncate text-muted">{g.department_name || 'Department not set'}</p>
        </div>
      ),
    },
    {
      key: 'degree',
      header: 'Degree',
      hideBelow: 'lg',
      render: (g) => <span className="whitespace-nowrap">{capitalise(g.degree_type) || 'Not set'}{g.graduation_year ? `, ${g.graduation_year}` : ''}</span>,
    },
    {
      key: 'date',
      header: view === 'archived' ? 'Archived' : 'Verified',
      hideBelow: 'xl',
      render: (g) => <span className="whitespace-nowrap text-muted">{formatDate(view === 'archived' ? g.archived_at : g.verified_at)}</span>,
    },
    {
      key: 'open',
      header: <span className="sr-only">Open</span>,
      align: 'right',
      render: (g) => (
        <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); openRecord(g); }} aria-label={`Open ${fullNameOf(g)}`}>
          <span className="hidden sm:inline">Open</span>
          <ChevronRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
        </Button>
      ),
    },
  ];

  const tabs = [
    { value: 'active', label: 'Verified', count: records.active.length },
    { value: 'archived', label: 'Archive', count: records.archived.length },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Graduates"
        description="Verified graduates appear in the public directory. Archived records are hidden until you restore them."
        actions={<Button variant="secondary" leadingIcon={RefreshCw} onClick={refresh} disabled={loading}>Refresh</Button>}
      />

      <Tabs
        tabs={tabs.map((t) => ({ ...t, count: loading ? undefined : t.count, icon: t.value === 'archived' ? Archive : undefined }))}
        value={view}
        onChange={(next) => { setView(next); setSelected(null); }}
        label="Record list"
      />

      <AdminSection flush>
        <TableToolbar
          search={filters.search}
          onSearch={(value) => setFilters((f) => ({ ...f, search: value }))}
          placeholder="Name, email or passport"
          label="Search graduates"
          summary={!loading && filtering ? `${visible.length} of ${rows.length} shown` : null}
        >
          <Select value={filters.university_id} onChange={setFilter('university_id')} aria-label="Filter by university" className="h-10 lg:max-w-56">
            <option value="">Every university</option>
            {universities.map((u) => <option key={u.id} value={String(u.id)}>{u.name}</option>)}
          </Select>
          <Select value={filters.department_name} onChange={setFilter('department_name')} aria-label="Filter by department" className="h-10 lg:max-w-56">
            <option value="">Every department</option>
            {departmentOptions.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
          </Select>
          <Select value={filters.degree_type} onChange={setFilter('degree_type')} aria-label="Filter by degree" className="h-10 lg:max-w-40">
            <option value="">Every degree</option>
            <option>Bachelor</option>
            <option>Master</option>
            <option>PhD</option>
          </Select>
          {filtering && (
            <Button variant="ghost" size="sm" onClick={() => setFilters(emptyFilters)} className="shrink-0">Clear filters</Button>
          )}
        </TableToolbar>

        <DataTable
          caption={view === 'archived' ? 'Archived graduates' : 'Verified graduates'}
          columns={columns}
          rows={visible}
          loading={loading}
          onRowClick={(g) => openRecord(g)}
          empty={filtering
            ? { icon: GraduationCap, title: 'No graduates match', description: 'Try another search, or clear the filters.', action: <Button variant="secondary" onClick={() => setFilters(emptyFilters)}>Clear filters</Button> }
            : view === 'archived'
              ? { icon: Archive, title: 'The archive is empty', description: 'Archived graduate records will be kept here.' }
              : { icon: GraduationCap, title: 'No verified graduates yet', description: 'Graduates you verify from the dashboard will appear here.' }}
        />
      </AdminSection>

      <GraduateDrawer
        graduate={selected}
        initialMode={drawerMode}
        universities={universities}
        departments={departments}
        busy={busy}
        onClose={closeRecord}
        onSave={handleSave}
        onArchive={handleArchive}
        onRestore={handleRestore}
        onDeleteForever={handleDeleteForever}
        onOpenCertificate={(file) => openProtectedFile(file, 'The certificate could not be opened.')}
      />
    </div>
  );
};

export default AdminVerifiedGraduates;
