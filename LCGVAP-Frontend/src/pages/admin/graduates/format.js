export const fullNameOf = (g) => `${g?.first_name || ''} ${g?.last_name || ''}`.trim() || 'Graduate';
export const formatDate = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
    : 'Not recorded';
};
