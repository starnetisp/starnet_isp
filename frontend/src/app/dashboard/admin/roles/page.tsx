'use client';

import { useState, useEffect, useCallback } from 'react';
import { swalConfirm, swalSuccess, swalError, swalWarn } from '@/lib/swal';
import api from '@/lib/api';
import type { Role, Permission } from '@/types';
import Breadcrumb from '@/components/ui/Breadcrumb';

interface RoleForm {
  name: string;
  display_name: string;
  description: string;
  permission_ids: number[];
}

const emptyForm = (): RoleForm => ({
  name: '', display_name: '', description: '', permission_ids: [],
});

const RESOURCES = [
  'users', 'roles', 'permissions', 'customers', 'billing',
  'payments', 'packages', 'reports', 'activity_logs',
  'settings', 'partners', 'finance', 'backup',
];
const ACTIONS = ['view', 'create', 'update', 'delete', 'export', 'approve'];

const RESOURCE_LABELS: Record<string, string> = {
  users: 'Users', roles: 'Roles', permissions: 'Permissions',
  customers: 'Customers', billing: 'Billing', payments: 'Payments',
  packages: 'Packages', reports: 'Reports', activity_logs: 'Activity Logs',
  settings: 'Settings', partners: 'Partners', finance: 'Finance', backup: 'Backup',
};

export default function RolesPage() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editRole, setEditRole] = useState<Role | null>(null);
  const [form, setForm] = useState<RoleForm>(emptyForm());
  const [saving, setSaving] = useState(false);

  const fetchRoles = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/iam/roles');
      setRoles(data);
    } catch (err: any) {
      swalError(err.response?.data?.detail || 'Failed to load roles');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchPermissions = useCallback(async () => {
    try {
      const { data } = await api.get('/iam/permissions');
      setPermissions(data);
    } catch (err: any) {
      swalError(err.response?.data?.detail || 'Failed to load permissions');
    }
  }, []);

  useEffect(() => { fetchRoles(); fetchPermissions(); }, [fetchRoles, fetchPermissions]);

  const openCreate = () => {
    setEditRole(null);
    setForm(emptyForm());
    setModalOpen(true);
  };

  const openEdit = (role: Role) => {
    setEditRole(role);
    setForm({
      name: role.name,
      display_name: role.display_name,
      description: role.description ?? '',
      permission_ids: role.permissions.map((p) => p.id),
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editRole) {
        await api.put(`/iam/roles/${editRole.id}`, {
          display_name: form.display_name,
          description: form.description || null,
          permission_ids: form.permission_ids,
        });
      } else {
        await api.post('/iam/roles', {
          name: form.name,
          display_name: form.display_name,
          description: form.description || null,
          permission_ids: form.permission_ids,
        });
      }
      setModalOpen(false);
      fetchRoles();
    } catch (err: any) {
      swalError(err.response?.data?.detail || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (role: Role) => {
    if (role.is_system) {
      swalWarn('Cannot Delete', 'System roles cannot be deleted');
      return;
    }
    const result = await swalConfirm({
      title: 'Delete Role?',
      text: `Remove role "${role.display_name}"?`,
      confirmText: 'Delete',
    });
    if (!result.isConfirmed) return;
    try {
      await api.delete(`/iam/roles/${role.id}`);
      fetchRoles();
    } catch (err: any) {
      swalError(err.response?.data?.detail || 'Delete failed');
    }
  };

  const handleClone = async (role: Role) => {
    try {
      await api.post(`/iam/roles/${role.id}/clone`);
      fetchRoles();
      swalSuccess('Role cloned!');
    } catch (err: any) {
      swalError(err.response?.data?.detail || 'Clone failed');
    }
  };

  const togglePermission = (permId: number) => {
    const ids = form.permission_ids;
    if (ids.includes(permId)) {
      setForm({ ...form, permission_ids: ids.filter((id) => id !== permId) });
    } else {
      setForm({ ...form, permission_ids: [...ids, permId] });
    }
  };

  const toggleResource = (resource: string) => {
    const resourcePerms = permissions.filter((p) => p.resource === resource).map((p) => p.id);
    const allSelected = resourcePerms.every((id) => form.permission_ids.includes(id));
    if (allSelected) {
      setForm({ ...form, permission_ids: form.permission_ids.filter((id) => !resourcePerms.includes(id)) });
    } else {
      const merged = Array.from(new Set([...form.permission_ids, ...resourcePerms]));
      setForm({ ...form, permission_ids: merged });
    }
  };

  const toggleAction = (action: string) => {
    const actionPerms = permissions.filter((p) => p.action === action).map((p) => p.id);
    const allSelected = actionPerms.every((id) => form.permission_ids.includes(id));
    if (allSelected) {
      setForm({ ...form, permission_ids: form.permission_ids.filter((id) => !actionPerms.includes(id)) });
    } else {
      const merged = Array.from(new Set([...form.permission_ids, ...actionPerms]));
      setForm({ ...form, permission_ids: merged });
    }
  };

  const getPermId = (resource: string, action: string) =>
    permissions.find((p) => p.resource === resource && p.action === action)?.id;

  return (
    <div className="space-y-4 fade-in">
      <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Admin' }, { label: 'Roles' }]} />
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black text-gray-900 dark:text-white">Role Management</h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{roles.length} roles</p>
        </div>
        <button onClick={openCreate} className="btn-primary px-4 py-2 text-sm flex items-center gap-2">
          <i className="fa-solid fa-plus" /> Add Role
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full text-center py-12 text-gray-400">
            <i className="fa-solid fa-spinner fa-spin text-2xl" />
          </div>
        ) : roles.map((role) => (
          <div key={role.id} className="glass-card p-4 space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-gray-900 dark:text-white">{role.display_name}</h3>
                  {role.is_system && (
                    <span className="px-1.5 py-0.5 rounded bg-brandRed/10 text-brandRed text-[9px] font-black uppercase">
                      System
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-mono text-gray-400 mt-0.5">{role.name}</p>
                {role.description && (
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{role.description}</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
              <span><i className="fa-solid fa-users mr-1" />{role.user_count} users</span>
              <span><i className="fa-solid fa-key mr-1" />{role.permissions.length} permissions</span>
            </div>
            <div className="flex gap-2">
              <button onClick={() => openEdit(role)}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-brandRed hover:text-white transition-all">
                <i className="fa-solid fa-pen-to-square" /> Edit
              </button>
              <button onClick={() => handleClone(role)}
                className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-blue-500 hover:text-white transition-all">
                <i className="fa-solid fa-copy" />
              </button>
              {!role.is_system && (
                <button onClick={() => handleDelete(role)}
                  className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-red-500 hover:text-white transition-all">
                  <i className="fa-solid fa-trash" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Role Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="glass-card w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 fade-in">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-black text-gray-900 dark:text-white">
                {editRole ? `Edit: ${editRole.display_name}` : 'Create Role'}
              </h2>
              <button onClick={() => setModalOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <i className="fa-solid fa-xmark text-xl" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {!editRole && (
                  <div>
                    <label className="form-label">Role Key *</label>
                    <input className="form-input font-mono text-sm" required value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value.toLowerCase().replace(/\s+/g, '_') })}
                      placeholder="role_name" />
                  </div>
                )}
                <div className={!editRole ? '' : 'col-span-2'}>
                  <label className="form-label">Display Name *</label>
                  <input className="form-input" required value={form.display_name}
                    onChange={(e) => setForm({ ...form, display_name: e.target.value })}
                    placeholder="Role Display Name" />
                </div>
                <div className="col-span-2">
                  <label className="form-label">Description</label>
                  <input className="form-input" value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Role description..." />
                </div>
              </div>

              {/* Permission Matrix */}
              <div>
                <label className="form-label mb-2">Permissions ({form.permission_ids.length}/{permissions.length})</label>
                <div className="overflow-x-auto border border-gray-200 dark:border-gray-600 rounded-xl">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-700/50">
                        <th className="px-3 py-2 text-left font-bold text-gray-600 dark:text-gray-300 w-32">Resource</th>
                        {ACTIONS.map((action) => (
                          <th key={action} className="px-2 py-2 text-center font-bold text-gray-600 dark:text-gray-300 capitalize">
                            <button type="button" onClick={() => toggleAction(action)}
                              className="hover:text-brandRed transition-colors">{action}</button>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {RESOURCES.map((resource) => {
                        const resourcePerms = permissions.filter((p) => p.resource === resource).map((p) => p.id);
                        const allSelected = resourcePerms.length > 0 && resourcePerms.every((id) => form.permission_ids.includes(id));
                        return (
                          <tr key={resource} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                            <td className="px-3 py-2">
                              <button type="button" onClick={() => toggleResource(resource)}
                                className={`font-semibold transition-colors hover:text-brandRed ${allSelected ? 'text-brandRed' : 'text-gray-700 dark:text-gray-300'}`}>
                                {RESOURCE_LABELS[resource]}
                              </button>
                            </td>
                            {ACTIONS.map((action) => {
                              const permId = getPermId(resource, action);
                              return (
                                <td key={action} className="px-2 py-2 text-center">
                                  {permId ? (
                                    <input
                                      type="checkbox"
                                      checked={form.permission_ids.includes(permId)}
                                      onChange={() => togglePermission(permId)}
                                      className="accent-brandRed w-4 h-4 cursor-pointer"
                                    />
                                  ) : <span className="text-gray-200 dark:text-gray-600">—</span>}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setModalOpen(false)}
                  className="flex-1 btn-secondary py-2.5 text-sm">Cancel</button>
                <button type="submit" disabled={saving} className="flex-1 btn-primary py-2.5 text-sm">
                  {saving ? <i className="fa-solid fa-spinner fa-spin" /> : editRole ? 'Save Changes' : 'Create Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
