import Swal from 'sweetalert2';

const dark = () =>
  typeof document !== 'undefined' &&
  document.documentElement.classList.contains('dark');

export const swalTheme = () => ({
  background: dark() ? '#1e293b' : '#ffffff',
  color:      dark() ? '#f1f5f9' : '#1e293b',
  confirmButtonColor: '#E31837',
  customClass: { popup: 'rounded-2xl shadow-2xl' },
});

export const swalSuccess = (title: string, text?: string) =>
  Swal.fire({ ...swalTheme(), icon: 'success', title, text, timer: 1800, showConfirmButton: false });

export const swalError = (title: string, text?: string) =>
  Swal.fire({ ...swalTheme(), icon: 'error', title, text });

export const swalWarn = (title: string, text?: string) =>
  Swal.fire({ ...swalTheme(), icon: 'warning', title, text });

export const swalConfirm = (opts: {
  title: string;
  text?: string;
  html?: string;
  confirmText?: string;
  cancelText?: string;
  icon?: 'warning' | 'question' | 'info';
  confirmButtonColor?: string;
}) =>
  Swal.fire({
    ...swalTheme(),
    title: opts.title,
    text: opts.text,
    html: opts.html,
    icon: opts.icon ?? 'warning',
    showCancelButton: true,
    confirmButtonColor: opts.confirmButtonColor ?? '#E31837',
    cancelButtonColor: '#6B7280',
    confirmButtonText: opts.confirmText ?? 'Confirm',
    cancelButtonText: opts.cancelText ?? 'Cancel',
  });
