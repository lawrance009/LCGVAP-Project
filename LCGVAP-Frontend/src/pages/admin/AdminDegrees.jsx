import { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, CircleX, Clock3, FileCheck2, FileText, RefreshCw } from 'lucide-react';
import api from '../../services/api';
import getFileUrl from '../../utils/getFileUrl';
import { Avatar, Button, StatusTag } from '../../components/ui';
import {
  AdminPageHeader,
  AdminSection,
  DataTable,
  Tabs,
  confirmAction,
  notifyError,
  notifySuccess,
  openProtectedFile,
  promptReason,
} from '../../components/admin';

const fullNameOf = (d) => `${d.first_name || ''} ${d.last_name || ''}`.trim() || 'Graduate';
const degreeLabel = (type) => (type ? type.charAt(0) + type.slice(1).toLowerCase() : 'Degree');
const formatDate = (value) => (value
  ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  : 'Not recorded');

const emptyStates = {
  pending: { icon: FileCheck2, title: 'Nothing is waiting for review', description: 'Degrees graduates submit will appear here until you verify or reject them.' },
  verified: { icon: BadgeCheck, title: 'No verified degrees yet', description: 'Degrees you verify, including those verified with a graduate account, are listed here.' },
  rejected: { icon: CircleX, title: 'No rejected degrees', description: 'Degrees you reject are kept here with the reason you gave.' },
};

const AdminDegrees = () => {
  const [status, setStatus] = useState('pending');
  const [degrees, setDegrees] = useState([]);
  const [counts, setCounts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async (which) => {
    setLoading(true);
    try {
      const { data } = await api.get('/degrees', { params: { status: which } });
      setDegrees(Array.isArray(data?.degrees) ? data.degrees : []);
      setCounts(data?.counts || null);
    } catch (error) {
      notifyError(error, 'Degrees could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(status); }, [load, status]);

  const afterDecision = (id, from, to) => {
    setDegrees((list) => list.filter((d) => d.id !== id));
    setCounts((c) => (c ? { ...c, [from]: Math.max(0, c[from] - 1), [to]: c[to] + 1 } : c));
  };

  const handleVerify = async (degree) => {
    const name = fullNameOf(degree);
    const ok = await confirmAction({
      title: `Verify ${name}'s ${degreeLabel(degree.degree_type).toLowerCase()} degree?`,
      text: 'The degree is marked verified and a badge is added to their public record.',
      confirmText: 'Verify degree',
    });
    if (!ok) return;

    setBusyId(degree.id);
    try {
      await api.put(`/degrees/${degree.id}/verify`, {});
      afterDecision(degree.id, 'pending', 'verified');
      notifySuccess(`${name}'s degree is verified`);
    } catch (error) {
      notifyError(error, 'The degree could not be verified.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (degree) => {
    const name = fullNameOf(degree);
    const reason = await promptReason({
      title: `Reject ${name}'s ${degreeLabel(degree.degree_type).toLowerCase()} degree?`,
      text: 'For example: the document is unreadable, or the name does not match.',
      label: 'Reason for rejection',
      confirmText: 'Reject degree',
    });
    if (!reason) return;

    setBusyId(degree.id);
    try {
      await api.put(`/degrees/${degree.id}/reject`, { reason });
      afterDecision(degree.id, 'pending', 'rejected');
      notifySuccess(`${name}'s degree was rejected`);
    } catch (error) {
      notifyError(error, 'The degree could not be rejected.');
    } finally {
      setBusyId(null);
    }
  };

  const documentButton = (d) => (
    <Button
      variant="ghost"
      size="sm"
      leadingIcon={FileText}
      disabled={!d.degree_file}
      onClick={() => openProtectedFile(d.degree_file, 'The degree document could not be opened.')}
      aria-label={`Open document for ${fullNameOf(d)}`}
    >
      <span className="hidden sm:inline">Document</span>
    </Button>
  );

  const columns = [
    {
      key: 'graduate',
      header: 'Graduate',
      render: (d) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar src={d.profile_photo ? getFileUrl(d.profile_photo) : null} name={fullNameOf(d)} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-semibold">{fullNameOf(d)}</p>
            <p className="truncate text-muted">{d.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'degree',
      header: 'Degree',
      render: (d) => (
        <div className="min-w-0">
          <p className="font-semibold">{degreeLabel(d.degree_type)}{d.graduation_year ? `, ${d.graduation_year}` : ''}</p>
          <p className="max-w-56 truncate text-muted">{d.field_of_study || d.department_name || 'Field not recorded'}</p>
        </div>
      ),
    },
    {
      key: 'university',
      header: 'University',
      hideBelow: 'lg',
      render: (d) => <span className="block max-w-60 truncate">{d.university_name || 'Not recorded'}</span>,
    },
    status === 'pending'
      ? { key: 'date', header: 'Submitted', hideBelow: 'xl', render: (d) => <span className="whitespace-nowrap text-muted">{formatDate(d.created_at)}</span> }
      : status === 'verified'
        ? {
          key: 'date',
          header: 'Verified',
          hideBelow: 'md',
          render: (d) => (
            <div className="min-w-0">
              <p className="whitespace-nowrap">{formatDate(d.verified_at)}</p>
              <p className="truncate text-muted">{d.reviewed_by_name ? `by ${d.reviewed_by_name}` : 'With account approval'}</p>
            </div>
          ),
        }
        : {
          key: 'reason',
          header: 'Reason',
          hideBelow: 'md',
          render: (d) => <p className="line-clamp-2 max-w-72 text-muted">{d.rejection_reason}</p>,
        },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      render: (d) => (status === 'pending' ? (
        <div className="flex justify-end gap-2">
          {documentButton(d)}
          <Button variant="danger-outline" size="sm" disabled={busyId === d.id} onClick={() => handleReject(d)}>Reject</Button>
          <Button size="sm" leadingIcon={BadgeCheck} loading={busyId === d.id} onClick={() => handleVerify(d)}>Verify</Button>
        </div>
      ) : (
        <div className="flex items-center justify-end gap-3">
          <StatusTag status={status === 'verified' ? 'verified' : 'rejected'} className="hidden sm:inline-flex" />
          {documentButton(d)}
        </div>
      )),
    },
  ];

  const tabs = [
    { value: 'pending', label: 'Awaiting review', icon: Clock3, count: counts?.pending },
    { value: 'verified', label: 'Verified', icon: BadgeCheck, count: counts?.verified },
    { value: 'rejected', label: 'Rejected', icon: CircleX, count: counts?.rejected },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Degree review"
        description="Every degree on the register. Review new submissions, and look back at what was verified or rejected."
        actions={<Button variant="secondary" leadingIcon={RefreshCw} onClick={() => load(status)} disabled={loading}>Refresh</Button>}
      />

      <Tabs tabs={tabs} value={status} onChange={setStatus} label="Degree status" />

      <AdminSection flush>
        <DataTable
          caption={`${tabs.find((t) => t.value === status).label} degrees`}
          columns={columns}
          rows={degrees}
          loading={loading}
          empty={emptyStates[status]}
        />
      </AdminSection>
    </div>
  );
};

export default AdminDegrees;
