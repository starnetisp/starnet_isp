'use client';

import { useState, useEffect, useCallback } from 'react';
import Swal from 'sweetalert2';
import { swalConfirm, swalSuccess, swalError, swalTheme } from '@/lib/swal';
import api from '@/lib/api';
import { useAppStore } from '@/store/store';
import { downloadCSV, downloadXLSX, downloadPDF } from '@/lib/utils';
import type { IAMUser, RoleSimple } from '@/types';
import Breadcrumb from '@/components/ui/Breadcrumb';

const ROLE_OPTIONS = [
  { value: 'super_admin', label: 'Super Admin' },
  { value: 'admin', label: 'Admin' },
  { value: 'manager', label: 'Manager' },
  { value: 'supervisor', label: 'Supervisor' },
  { value: 'bill_collector', label: 'Bill Collector' },
  { value: 'customer_support', label: 'Customer Support' },
  { value: 'accountant', label: 'Accountant' },
  { value: 'technician', label: 'Technician' },
  { value: 'staff', label: 'Staff' },
];

interface UserForm {
  username: string;
  password: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  role_ids: number[];
}

const emptyForm = (): UserForm => ({
  username: '', password: '', name: '', email: '', phone: '',
  role: 'staff', role_ids: [],
});

const USERS_PAGE_SIZE = 20;

export default function UsersPage() {
  const [fetchError, setFetchError] = useState('');
  const { language } = useAppStore();
  const [users, setUsers] = useState<IAMUser[]>([]);
  const [roles, setRoles] = useState<RoleSimple[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editUser, setEditUser] = useState<IAMUser | null>(null);
  const [form, setForm] = useState<UserForm>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setFetchError('');
    try {
      const params: Record<string, string | number> = {
        limit: USERS_PAGE_SIZE,
        skip: (page - 1) * USERS_PAGE_SIZE,
      };
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      const { data } = await api.get('/iam/users', { params });
      setUsers(data.items);
      setTotal(data.total);
    } catch (err: any) {
      setFetchError(err.response?.data?.detail || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page]);

  const fetchRoles = useCallback(async () => {
    try {
      const { data } = await api.get('/iam/roles');
      setRoles(data);
    } catch {
      // non-critical — roles are optional for form
    }
  }, []);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);
  useEffect(() => { fetchRoles(); }, [fetchRoles]);
  useEffect(() => { setPage(1); }, [search, statusFilter]);

  const openCreate = () => {
    setEditUser(null);
    setForm(emptyForm());
    setShowPw(false);
    setModalOpen(true);
  };

  const openEdit = (u: IAMUser) => {
    setEditUser(u);
    setForm({
      username: u.username,
      password: '',
      name: u.name,
      email: u.email ?? '',
      phone: u.phone ?? '',
      role: u.role,
      role_ids: u.iam_roles.map((r) => r.id),
    });
    setShowPw(false);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editUser) {
        const payload: Record<string, unknown> = {
          name: form.name,
          email: form.email || null,
          phone: form.phone || null,
          role: form.role,
          role_ids: form.role_ids,
        };
        await api.put(`/iam/users/${editUser.id}`, payload);
      } else {
        await api.post('/iam/users', {
          username: form.username,
          password: form.password,
          name: form.name,
          email: form.email || null,
          phone: form.phone || null,
          role: form.role,
          role_ids: form.role_ids,
        });
      }
      setModalOpen(false);
      fetchUsers();
    } catch (err: any) {
      swalError(err.response?.data?.detail || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (u: IAMUser) => {
    const result = await swalConfirm({
      title: 'Delete User?',
      text: `Remove "${u.name}" from the system?`,
      confirmText: 'Delete',
    });
    if (!result.isConfirmed) return;
    try {
      await api.delete(`/iam/users/${u.id}`);
      fetchUsers();
    } catch (err: any) {
      swalError(err.response?.data?.detail || 'Delete failed');
    }
  };

  const handleAction = async (u: IAMUser, action: 'activate' | 'deactivate' | 'suspend') => {
    const labels = { activate: 'Activate', deactivate: 'Deactivate', suspend: 'Suspend' };
    const result = await swalConfirm({
      title: `${labels[action]} User?`,
      text: `${labels[action]} "${u.name}"?`,
      icon: 'question',
      confirmText: labels[action],
    });
    if (!result.isConfirmed) return;
    try {
      await api.post(`/iam/users/${u.id}/${action}`, {});
      fetchUsers();
    } catch (err: any) {
      swalError(err.response?.data?.detail || 'Action failed');
    }
  };

  const handleResetPassword = async (u: IAMUser) => {
    const { value: newPw } = await Swal.fire({
      ...swalTheme(),
      title: `Reset Password`,
      text: `New password for "${u.name}":`,
      input: 'password',
      inputPlaceholder: 'New password...',
      showCancelButton: true,
      cancelButtonColor: '#6B7280',
      confirmButtonText: 'Reset',
      inputValidator: (v) => (!v || v.length < 4 ? 'Min 4 characters' : null),
    });
    if (!newPw) return;
    try {
      await api.post(`/iam/users/${u.id}/reset-password`, { new_password: newPw });
      swalSuccess('Password reset!');
    } catch (err: any) {
      swalError(err.response?.data?.detail || 'Reset failed');
    }
  };

  const statusBadge = (u: IAMUser) => {
    if (u.is_suspended) return <span className="badge-orange">Suspended</span>;
    if (!u.is_active) return <span className="badge-gray">Inactive</span>;
    return <span className="badge-green">Active</span>;
  };

  return (
    <div className="space-y-4 fade-in">
      <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Admin', href: '/dashboard/admin/users' }, { label: 'Users' }]} />
      {fetchError && (
        <div className="flex items-center gap-2.5 p-3.5 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-red-600 dark:text-red-400 text-xs font-semibold">
          <i className="fa-solid fa-circle-exclamation shrink-0" />
          <span>{fetchError}</span>
          <button onClick={fetchUsers} className="ml-auto text-red-500 hover:text-red-700 font-bold underline">Retry</button>
        </div>
      )}
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-gray-900 dark:text-white">User Management</h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{total} users total</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => {
            const headers = ['Name', 'Username', 'Email', 'Phone', 'Role', 'Status'];
            const rows = users.map(u => [u.name, u.username, u.email ?? '', u.phone ?? '', u.role, u.is_suspended ? 'Suspended' : u.is_active ? 'Active' : 'Inactive']);
            downloadCSV(`users-${new Date().toISOString().slice(0, 10)}.csv`, [headers, ...rows]);
          }} className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors">
            <i className="fa-solid fa-file-csv" /> CSV
          </button>
          <button onClick={() => {
            const headers = ['Name', 'Username', 'Email', 'Phone', 'Role', 'Status'];
            const rows = users.map(u => [u.name, u.username, u.email ?? '', u.phone ?? '', u.role, u.is_suspended ? 'Suspended' : u.is_active ? 'Active' : 'Inactive']);
            downloadXLSX(`users-${new Date().toISOString().slice(0, 10)}`, headers, rows, 'Users');
          }} className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors">
            <i className="fa-solid fa-file-excel" /> Excel
          </button>
          <button onClick={() => {
            const headers = ['Name', 'Username', 'Email', 'Phone', 'Role', 'Status'];
            const rows = users.map(u => [u.name, u.username, u.email ?? '', u.phone ?? '', u.role, u.is_suspended ? 'Suspended' : u.is_active ? 'Active' : 'Inactive']);
            downloadPDF(`users-${new Date().toISOString().slice(0, 10)}`, headers, rows, 'Users');
          }} className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors">
            <i className="fa-solid fa-file-pdf" /> PDF
          </button>
          <button onClick={openCreate} className="btn-primary px-4 py-2 text-sm flex items-center gap-2">
            <i className="fa-solid fa-user-plus" /> Add User
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 min-w-0">
          <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <input
            className="form-input icon-input"
            placeholder="Search by name, username, email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="relative sm:w-44">
          <i className="fa-solid fa-filter absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
          <select
            className="form-input icon-input appearance-none cursor-pointer"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="suspended">Suspended</option>
          </select>
          <i className="fa-solid fa-chevron-down absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
        </div>
      </div>

      {/* Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 dark:border-gray-700 text-left">
                <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-gray-500">User</th>
                <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-gray-500">Role</th>
                <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-gray-500">IAM Roles</th>
                <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-gray-500">Status</th>
                <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-gray-500">Last Login</th>
                <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                  <i className="fa-solid fa-spinner fa-spin mr-2" />Loading...
                </td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">No users found</td></tr>
              ) : users.map((u) => (
                <tr key={u.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-brandRed flex items-center justify-center text-white text-xs font-black shrink-0">
                        {u.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900 dark:text-white">{u.name}</p>
                        <p className="text-xs text-gray-400">@{u.username}</p>
                        {u.email && <p className="text-xs text-gray-400">{u.email}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded-lg bg-gray-100 dark:bg-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-300 capitalize">
                      {u.role.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {u.iam_roles.map((r) => (
                        <span key={r.id} className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 text-[10px] font-semibold">
                          {r.display_name}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">{statusBadge(u)}</td>
                  <td className="px-4 py-3 text-xs text-gray-500">
                    {u.last_login ? new Date(u.last_login).toLocaleString() : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEdit(u)} className="btn-icon-gray" title="Edit">
                        <i className="fa-solid fa-pen-to-square text-xs" />
                      </button>
                      <button onClick={() => handleResetPassword(u)} className="btn-icon-amber" title="Reset Password">
                        <i className="fa-solid fa-key text-xs" />
                      </button>
                      {u.is_suspended ? (
                        <button onClick={() => handleAction(u, 'activate')} className="btn-icon-emerald" title="Activate">
                          <i className="fa-solid fa-circle-check text-xs" />
                        </button>
                      ) : u.is_active ? (
                        <>
                          <button onClick={() => handleAction(u, 'suspend')} className="btn-icon-amber" title="Suspend">
                            <i className="fa-solid fa-ban text-xs" />
                          </button>
                          <button onClick={() => handleAction(u, 'deactivate')} className="btn-icon-gray" title="Deactivate">
                            <i className="fa-solid fa-user-slash text-xs" />
                          </button>
                        </>
                      ) : (
                        <button onClick={() => handleAction(u, 'activate')} className="btn-icon-emerald" title="Activate">
                          <i className="fa-solid fa-user-check text-xs" />
                        </button>
                      )}
                      <button onClick={() => handleDelete(u)} className="btn-icon-red" title="Delete">
                        <i className="fa-solid fa-trash text-xs" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {total > USERS_PAGE_SIZE && (() => {
          const totalPages = Math.ceil(total / USERS_PAGE_SIZE);
          return (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 dark:border-gray-700">
              <span className="text-xs text-gray-500">Page {page} of {totalPages} · {total} total</span>
              <div className="flex items-center gap-1">
                <button onClick={() => setPage(1)} disabled={page === 1} className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">«</button>
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">‹</button>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
                  const pg = start + i;
                  return <button key={pg} onClick={() => setPage(pg)} className={`px-2.5 py-1 rounded text-xs font-bold transition-colors ${pg === page ? 'bg-brandRed text-white' : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700'}`}>{pg}</button>;
                })}
                <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">›</button>
                <button onClick={() => setPage(totalPages)} disabled={page === totalPages} className="px-2 py-1 rounded text-xs font-semibold text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40">»</button>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="glass-card w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 fade-in">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-black text-gray-900 dark:text-white">
                {editUser ? 'Edit User' : 'Add User'}
              </h2>
              <button onClick={() => setModalOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <i className="fa-solid fa-xmark text-xl" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              {!editUser && (
                <div>
                  <label className="form-label">Username *</label>
                  <input className="form-input" required value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    placeholder="username" autoComplete="off" />
                </div>
              )}
              <div>
                <label className="form-label">Full Name *</label>
                <input className="form-input" required value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Full name" />
              </div>
              {!editUser && (
                <div>
                  <label className="form-label">Password *</label>
                  <div className="relative">
                    <input className="form-input pr-10" type={showPw ? 'text' : 'password'} required
                      minLength={6}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      placeholder="Min 6 characters" autoComplete="new-password" />
                    <button type="button" onClick={() => setShowPw(!showPw)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                      <i className={`fa-solid ${showPw ? 'fa-eye-slash' : 'fa-eye'} text-sm`} />
                    </button>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="form-label">Email</label>
                  <input className="form-input" type="email" value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="email@example.com" />
                </div>
                <div>
                  <label className="form-label">Phone</label>
                  <input className="form-input" value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="01XXXXXXXXX" />
                </div>
              </div>
              <div>
                <label className="form-label">System Role</label>
                <select className="form-input" value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}>
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="form-label">IAM Roles</label>
                <div className="flex flex-wrap gap-2 p-3 border border-gray-200 dark:border-gray-600 rounded-xl bg-gray-50 dark:bg-gray-700/30">
                  {roles.map((r) => (
                    <label key={r.id} className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox"
                        checked={form.role_ids.includes(r.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setForm({ ...form, role_ids: [...form.role_ids, r.id] });
                          } else {
                            setForm({ ...form, role_ids: form.role_ids.filter((id) => id !== r.id) });
                          }
                        }}
                        className="accent-brandRed" />
                      <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">{r.display_name}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setModalOpen(false)}
                  className="flex-1 btn-secondary py-2.5 text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="flex-1 btn-primary py-2.5 text-sm">
                  {saving ? <i className="fa-solid fa-spinner fa-spin" /> : editUser ? 'Save Changes' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
