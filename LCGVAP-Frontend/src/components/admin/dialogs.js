import Swal from 'sweetalert2';

/**
 * Admin confirmations and notices on top of SweetAlert2, styled globally in
 * index.css. Buttons always carry an explicit verb ("Delete university"),
 * never "Yes" or "OK" (docs/redesign/sprints.md, Sprint 5).
 */

export const confirmAction = async ({ title, text, confirmText, danger = false }) => {
  const result = await Swal.fire({
    title,
    text,
    icon: danger ? 'warning' : 'question',
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: 'Cancel',
    reverseButtons: true,
    focusCancel: danger,
    customClass: danger ? { confirmButton: 'is-danger' } : undefined,
  });
  return result.isConfirmed;
};

/** Ask for a required reason (e.g. rejecting a submission). Resolves to the text or null. */
export const promptReason = async ({ title, text, label = 'Reason', confirmText, minLength = 5 }) => {
  const { value } = await Swal.fire({
    title,
    text,
    input: 'textarea',
    inputLabel: label,
    inputAttributes: { 'aria-label': label },
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: 'Cancel',
    reverseButtons: true,
    customClass: { confirmButton: 'is-danger' },
    inputValidator: (input) => {
      if (!input || input.trim().length < minLength) return `Write at least ${minLength} characters.`;
      return undefined;
    },
  });
  return value ? value.trim() : null;
};

const toast = Swal.mixin({
  toast: true,
  position: 'bottom-end',
  showConfirmButton: false,
  timer: 3200,
  timerProgressBar: false,
});

export const notifySuccess = (title) => toast.fire({ icon: 'success', title });

export const notifyError = (error, fallback = 'Something went wrong. Try again.') =>
  Swal.fire({
    icon: 'error',
    title: 'That did not work',
    text:
      error?.response?.data?.errors?.[0]?.message ||
      error?.response?.data?.error ||
      error?.response?.data?.message ||
      fallback,
    confirmButtonText: 'Close',
  });
