'use client';

import { useState, useEffect, useCallback } from 'react';
import api from '@/lib/api';
import type { Role, Permission } from '@/types';
import Breadcrumb from '@/components/ui/Breadcrumb';

const RESOURCES = [
  'users', 'roles', 'permissions', 'customers', 'billing',
  'payments', 'packages', 'reports', 'activity_logs', 'settings',
  'partners', 'finance', 'backup',
];
const ACTIONS = ['view', 'create', 'update', 'delete', 'export', 'approve'];

const RESOURCE_LABELS: Record<string, string> = {
  users: 'User Management', roles: 'Role Management', permissions: 'Permission Management',
  customers: 'Customers', billing: 'Billing & Invoices', payments: 'Payments',
  packages: 'Packages', reports: 'Reports & Analytics', activity_logs: 'Activity Logs',
  settings: 'ISP Settings', partners: 'Partner Management',
  finance: 'Financial Management', backup: 'Backup & Recovery',
};

export default function PermissionsPage() {
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [permRes, roleRes] = await Promise.all([
        api.get('/iam/permissions'),
        api.get('/iam/roles'),
      ]);
      setPermissions(permRes.data);
      setRoles(roleRes.data);
    } catch {
      //
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const getPermId = (resource: string, action: string) =>
    permissions.find((p) => p.resource === resource && p.action === action)?.id;

  const roleHasPerm = (role: Role, resource: string, action: string) => {
    const pid = getPermId(resource, action);
    if (!pid) return false;
    return role.permissions.some((p) => p.id === pid);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <i className="fa-solid fa-spinner fa-spin text-brandRed text-3xl" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Breadcrumb items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Admin' }, { label: 'Permissions' }]} />
      <div>
        <h1 className="text-xl font-black text-gray-900 dark:text-white">Permission Matrix</h1>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
          {permissions.length} permissions across {roles.length} roles — read only. Edit permissions via Role Management.
        </p>
      </div>

      {/* Per-resource tables */}
      {RESOURCES.map((resource) => (
        <div key={resource} className="glass-card overflow-hidden">
          <div className="px-4 py-3 bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
            <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100">
              {RESOURCE_LABELS[resource]}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-700">
                  <th className="px-4 py-2 text-left font-bold text-gray-500 w-36">Role</th>
                  {ACTIONS.map((action) => (
                    <th key={action} className="px-3 py-2 text-center font-bold text-gray-500 capitalize">{action}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
                {roles.map((role) => (
                  <tr key={role.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                    <td className="px-4 py-2">
                      <span className="font-semibold text-gray-700 dark:text-gray-300">{role.display_name}</span>
                      {role.is_system && (
                        <span className="ml-1 px-1 py-0.5 rounded bg-brandRed/10 text-brandRed text-[10px] font-black uppercase">sys</span>
                      )}
                    </td>
                    {ACTIONS.map((action) => {
                      const has = roleHasPerm(role, resource, action);
                      const permExists = !!getPermId(resource, action);
                      return (
                        <td key={action} className="px-3 py-2 text-center">
                          {permExists ? (
                            has
                              ? <i className="fa-solid fa-circle-check text-green-500" />
                              : <i className="fa-solid fa-circle-xmark text-gray-200 dark:text-gray-600" />
                          ) : <span className="text-gray-200 dark:text-gray-700">—</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}
