import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, HelpCircle, MessageSquareReply } from 'lucide-react';
import api from '../../services/api';
import { Button, Field, Textarea, cn } from '../../components/ui';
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

const filters = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Awaiting answer' },
  { value: 'answered', label: 'Answered' },
];

const formatDate = (value) => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

const StateTag = ({ faq }) => {
  const state = !faq.is_answered ? 'open' : faq.is_published ? 'live' : 'hidden';
  const styles = {
    open: 'border-accent/40 bg-accent-soft text-accent',
    live: 'border-primary bg-primary text-on-primary',
    hidden: 'border-line bg-paper text-muted',
  };
  const labels = { open: 'Awaiting answer', live: 'Published', hidden: 'Answered, hidden' };
  return (
    <span className={cn('inline-flex h-6 items-center rounded-doc border px-2 text-caption font-semibold whitespace-nowrap', styles[state])}>
      {labels[state]}
    </span>
  );
};

const AdminFAQ = () => {
  const [faqs, setFaqs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [answering, setAnswering] = useState(null);
  const [answer, setAnswer] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/faq');
      setFaqs(Array.isArray(data) ? data : []);
    } catch (error) {
      notifyError(error, 'Questions could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => ({
    all: faqs.length,
    open: faqs.filter((f) => !f.is_answered).length,
    answered: faqs.filter((f) => f.is_answered).length,
  }), [faqs]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return faqs
      .filter((f) => filter === 'all' || (filter === 'open' ? !f.is_answered : f.is_answered))
      .filter((f) => !term || `${f.question} ${f.answer || ''} ${f.submitted_by_email || ''}`.toLowerCase().includes(term));
  }, [faqs, filter, search]);

  const openAnswer = (faq) => {
    setAnswering(faq);
    setAnswer(faq.answer || '');
  };
  const closeAnswer = useCallback(() => setAnswering(null), []);

  const handleAnswer = async () => {
    if (!answer.trim()) return;
    setSaving(true);
    try {
      await api.post(`/faq/${answering.id}/answer`, { answer: answer.trim(), is_published: true });
      notifySuccess(answering.is_answered ? 'Answer updated' : 'Answer published');
      setAnswering(null);
      await load();
    } catch (error) {
      notifyError(error, 'The answer could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const togglePublished = async (faq) => {
    try {
      await api.put(`/faq/${faq.id}`, { is_published: !faq.is_published });
      setFaqs((list) => list.map((f) => (f.id === faq.id ? { ...f, is_published: !faq.is_published } : f)));
      notifySuccess(faq.is_published ? 'Hidden from the public FAQ' : 'Published to the public FAQ');
    } catch (error) {
      notifyError(error, 'The question could not be updated.');
    }
  };

  const handleDelete = async (faq) => {
    const ok = await confirmAction({
      title: 'Delete this question?',
      text: 'The question and any answer are removed for good.',
      confirmText: 'Delete question',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/faq/${faq.id}`);
      setFaqs((list) => list.filter((f) => f.id !== faq.id));
      notifySuccess('Question deleted');
    } catch (error) {
      notifyError(error, 'The question could not be deleted.');
    }
  };

  const columns = [
    {
      key: 'question',
      header: 'Question',
      render: (f) => (
        <div className="max-w-xl min-w-0 py-1">
          <p className="font-semibold text-pretty">{f.question}</p>
          {f.answer
            ? <p className="mt-1 line-clamp-2 text-muted">{f.answer}</p>
            : <p className="mt-1 text-muted">{f.submitted_by_email || 'Anonymous'}{f.category ? `, ${f.category}` : ''}</p>}
        </div>
      ),
    },
    { key: 'state', header: 'Status', hideBelow: 'md', render: (f) => <StateTag faq={f} /> },
    { key: 'asked', header: 'Asked', hideBelow: 'lg', render: (f) => <span className="whitespace-nowrap text-muted">{formatDate(f.created_at)}</span> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      render: (f) => (
        <RowActions name="question" onDelete={() => handleDelete(f)}>
          {f.is_answered && (
            <Button
              variant="ghost"
              size="sm"
              leadingIcon={f.is_published ? EyeOff : Eye}
              onClick={() => togglePublished(f)}
              aria-label={f.is_published ? 'Hide from the public FAQ' : 'Publish to the public FAQ'}
            >
              <span className="hidden xl:inline">{f.is_published ? 'Hide' : 'Publish'}</span>
            </Button>
          )}
          <Button variant={f.is_answered ? 'ghost' : 'primary'} size="sm" leadingIcon={MessageSquareReply} onClick={() => openAnswer(f)}>
            {f.is_answered ? <span className="hidden sm:inline">Edit answer</span> : 'Answer'}
          </Button>
        </RowActions>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="FAQ"
        count={loading ? null : faqs.length}
        description="Questions visitors send from the home page. Answer them to publish them in the public FAQ."
      />

      <AdminSection flush>
        <TableToolbar search={search} onSearch={setSearch} placeholder="Search questions" label="Search questions">
          <div role="tablist" aria-label="Filter questions" className="flex rounded-doc border border-line bg-wash p-0.5">
            {filters.map((f) => (
              <button
                key={f.value}
                type="button"
                role="tab"
                aria-selected={filter === f.value}
                onClick={() => setFilter(f.value)}
                className={cn(
                  'flex h-9 items-center gap-1.5 rounded-doc px-3 text-caption font-semibold whitespace-nowrap',
                  filter === f.value ? 'bg-paper text-ink shadow-[0_0_0_1px_var(--color-line)]' : 'text-muted hover:text-ink'
                )}
              >
                {f.label}
                {!loading && <span className="text-muted tabular-nums">{counts[f.value]}</span>}
              </button>
            ))}
          </div>
        </TableToolbar>
        <DataTable
          caption="Visitor questions"
          columns={columns}
          rows={visible}
          loading={loading}
          empty={{
            icon: HelpCircle,
            title: search || filter !== 'all' ? 'No questions match' : 'No questions yet',
            description: search || filter !== 'all'
              ? 'Try another filter or search.'
              : 'Questions visitors ask on the home page will appear here.',
          }}
        />
      </AdminSection>

      <AdminDialog
        open={Boolean(answering)}
        onClose={closeAnswer}
        size="lg"
        title={answering?.is_answered ? 'Edit answer' : 'Answer question'}
        description={answering?.submitted_by_email ? `Asked by ${answering.submitted_by_email}` : undefined}
        onSubmit={handleAnswer}
        submitting={saving}
        submitLabel={answering?.is_answered ? 'Save answer' : 'Publish answer'}
      >
        <blockquote className="rounded-doc border-l-2 border-primary bg-wash px-4 py-3 text-body text-ink">
          {answering?.question}
        </blockquote>
        <Field label="Answer" hint="Publishing makes the question and answer visible in the public FAQ." required>
          <Textarea rows={7} value={answer} onChange={(e) => setAnswer(e.target.value)} required />
        </Field>
      </AdminDialog>
    </div>
  );
};

export default AdminFAQ;
