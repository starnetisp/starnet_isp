import Swal from 'sweetalert2';

const dark = () =>
  typeof document !== 'undefined' &&
  document.documentElement.classList.contains('dark');

export const swalTheme = () => ({
  background: dark() ? '#151f32' : '#ffffff',
  color:      dark() ? '#f1f5f9' : '#1e293b',
  confirmButtonColor: '#E31837',
  customClass: { popup: 'swal-v2', confirmButton: 'swal-v2-btn', cancelButton: 'swal-v2-btn' },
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
    reverseButtons: true,
    focusCancel: true,
    cancelButtonText: opts.cancelText ?? 'Cancel',
  });
