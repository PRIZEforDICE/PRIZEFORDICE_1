import { CheckCircle2, RefreshCw, Search, Shield, ShieldAlert, UserCheck } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { resolveAppAssetUrl, resolveOptimizedImageUrl } from '../../utils/assetUrl';
import { AdminConfirmDialog, PendingConfirmAction } from './AdminSaveControls';

type ManagedUserRole = 'Member' | 'Admin' | 'Super Admin';

interface ManagedUserRow {
  id: string;
  email: string;
  displayName: string;
  username: string;
  role: string;
  avatarUrl: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

const ROLE_OPTIONS: ManagedUserRole[] = ['Member', 'Admin', 'Super Admin'];

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
  });
}

function getRoleBadgeClass(role: string): string {
  if (role === 'Super Admin') {
    return 'bg-[#6D4AFF]/15 text-[#4930A8] dark:bg-[#6D4AFF]/30 dark:text-[#DFD5FF] border-[#6D4AFF]/35';
  }
  if (role === 'Admin') {
    return 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/30';
  }
  return 'bg-[#F4F2FA] dark:bg-[#211C33] text-[#66617A] dark:text-[#B4AFC8] border-[#E4DFF2] dark:border-[#322B4A]';
}

export function AdminUsersManager() {
  const { adminUser, accessToken } = useAdminAuth();
  const isSuperAdmin = adminUser?.role === 'Super Admin';

  const [users, setUsers] = useState<ManagedUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [requiresServiceRole, setRequiresServiceRole] = useState(false);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | ManagedUserRole>('all');
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  const loadUsers = useCallback(async () => {
    if (!accessToken || !isSuperAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/users', {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: 'no-store',
      });
      const json = (await res.json().catch(() => ({}))) as {
        users?: ManagedUserRow[];
        requiresServiceRole?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(json.message || json.error || 'ไม่สามารถโหลดรายชื่อผู้ใช้ได้');
        setUsers([]);
        return;
      }
      setRequiresServiceRole(Boolean(json.requiresServiceRole));
      setUsers(Array.isArray(json.users) ? json.users : []);
    } catch {
      setErrorMsg('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
    } finally {
      setLoading(false);
    }
  }, [accessToken, isSuperAdmin]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
      );
    });
  }, [users, query, roleFilter]);

  const roleCounts = useMemo(() => {
    let superAdmins = 0;
    let admins = 0;
    let members = 0;
    for (const u of users) {
      if (u.role === 'Super Admin') superAdmins += 1;
      else if (u.role === 'Admin') admins += 1;
      else members += 1;
    }
    return { superAdmins, admins, members };
  }, [users]);

  const updateRoleOnServer = async (user: ManagedUserRow, nextRole: ManagedUserRole) => {
    if (!accessToken) return;
    setSaving(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}/role`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ role: nextRole }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        user?: ManagedUserRow;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(json.message || json.error || 'ไม่สามารถอัปเดตสิทธิ์ผู้ใช้ได้');
        return;
      }
      setUsers((prev) =>
        prev.map((row) =>
          row.id === user.id
            ? {
                ...row,
                role: json.user?.role || nextRole,
                updatedAt: json.user?.updatedAt || new Date().toISOString(),
              }
            : row
        )
      );
      setNoticeMsg(`อัปเดตสิทธิ์ของ ${user.displayName || user.email} เป็น ${nextRole} เรียบร้อยแล้ว`);
    } catch {
      setErrorMsg('เกิดข้อผิดพลาดระหว่างอัปเดตสิทธิ์ผู้ใช้');
    } finally {
      setSaving(false);
      setPendingConfirm(null);
    }
  };

  if (!isSuperAdmin) {
    return (
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-6 sm:p-8 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-600 dark:text-amber-300 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <div className="space-y-1 max-w-md mx-auto">
          <h2 className="text-base font-bold text-[#22212A] dark:text-[#F4F3F8]">
            เฉพาะ Super Admin เท่านั้น
          </h2>
          <p className="text-xs text-[#777584] dark:text-[#A19DB2] leading-relaxed">
            บัญชีของคุณมีสิทธิ์ระดับ <strong>{adminUser?.role || 'Admin'}</strong> จึงสามารถจัดการเนื้อหา ตารางงาน ข่าวสาร และคลังภาพได้ตามปกติ ส่วนการแต่งตั้งหรือลดสิทธิ์ผู้ดูแลระบบจะจำกัดเฉพาะ Super Admin เพื่อความปลอดภัยค่ะ
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#22212A] dark:text-[#F4F3F8] flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#6D4AFF]" />
              <span>จัดการบัญชีผู้ใช้ & สิทธิ์ผู้ดูแล (RBAC · {users.length} บัญชี)</span>
            </h2>
            <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-0.5">
              ตรวจสอบรายชื่อผู้ใช้ใน Supabase และปรับบทบาทระหว่าง Member, Admin และ Super Admin
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadUsers()}
            className="h-9 px-3.5 rounded-xl border border-[#E6E3EF] dark:border-[#2A253D] text-xs font-medium text-[#4930A8] dark:text-[#DFD5FF] inline-flex items-center gap-1.5 hover:border-[#6D4AFF] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>รีเฟรช</span>
          </button>
        </div>

        {/* Role Summary Bar */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-[#FAF9FC] dark:bg-[#1A1628] border border-[#ECE8F6] dark:border-[#2B2542] px-3.5 py-2.5">
            <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">Super Admin</p>
            <p className="text-lg font-bold text-[#6D4AFF] dark:text-[#C5B6FF] tabular-nums">
              {roleCounts.superAdmins}
            </p>
          </div>
          <div className="rounded-xl bg-[#FAF9FC] dark:bg-[#1A1628] border border-[#ECE8F6] dark:border-[#2B2542] px-3.5 py-2.5">
            <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">Admin</p>
            <p className="text-lg font-bold text-sky-600 dark:text-sky-300 tabular-nums">
              {roleCounts.admins}
            </p>
          </div>
          <div className="rounded-xl bg-[#FAF9FC] dark:bg-[#1A1628] border border-[#ECE8F6] dark:border-[#2B2542] px-3.5 py-2.5">
            <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">Member</p>
            <p className="text-lg font-bold text-[#22212A] dark:text-[#F4F3F8] tabular-nums">
              {roleCounts.members}
            </p>
          </div>
        </div>

        {noticeMsg && (
          <div className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/35 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{noticeMsg}</span>
            </span>
            <button type="button" onClick={() => setNoticeMsg(null)} className="font-semibold hover:underline cursor-pointer">
              ปิด
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/35 px-4 py-2.5 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg(null)} className="font-semibold hover:underline cursor-pointer">
              ปิด
            </button>
          </div>
        )}

        {requiresServiceRole && (
          <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/35 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
            ต้องตั้งค่า <code>SUPABASE_SERVICE_ROLE_KEY</code> บนเซิร์ฟเวอร์เพื่ออ่านและปรับสิทธิ์ผู้ใช้ทั้งหมดในตาราง <code>profiles</code>
          </div>
        )}

        {/* Search & Role Filter */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8E89A3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาชื่อ, อีเมล หรือ User ID..."
              className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#FAF9FC] dark:bg-[#0F0E15] border border-[#E6E3EF] dark:border-[#282438] text-xs text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(['all', ...ROLE_OPTIONS] as const).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setRoleFilter(role)}
                className={`h-9 px-3 rounded-xl text-xs font-medium border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  roleFilter === role
                    ? 'bg-[#6D4AFF] border-[#6D4AFF] text-white'
                    : 'bg-[#FAF9FC] dark:bg-[#191527] border-[#E6E3EF] dark:border-[#2A2442] text-[#5C586C] dark:text-[#C5C0D8] hover:border-[#6D4AFF]/50'
                }`}
              >
                {role === 'all' ? 'ทั้งหมด' : role}
              </button>
            ))}
          </div>
        </div>

        {/* Users List */}
        {loading ? (
          <div className="py-10 text-center text-xs text-[#777584] dark:text-[#A19DB2]">
            กำลังโหลดรายชื่อบัญชีผู้ใช้...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#777584] dark:text-[#A19DB2]">
            ไม่พบบัญชีผู้ใช้ที่ตรงกับเงื่อนไข
          </div>
        ) : (
          <div className="divide-y divide-[#ECE9F4] dark:divide-[#262236] border border-[#ECE9F4] dark:border-[#262236] rounded-xl overflow-hidden">
            {filteredUsers.map((user) => {
              const isSelf = user.id === adminUser?.id;
              return (
                <div
                  key={user.id}
                  className="p-3.5 sm:p-4 bg-white dark:bg-[#14121C] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {user.avatarUrl ? (
                      <img
                        src={resolveOptimizedImageUrl(user.avatarUrl, 96)}
                        alt={user.displayName}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          const el = e.currentTarget;
                          const direct = resolveAppAssetUrl(user.avatarUrl || '');
                          if (el.dataset.fb !== '1' && direct && el.src !== direct) {
                            el.dataset.fb = '1';
                            el.src = direct;
                          }
                        }}
                        className="w-10 h-10 rounded-full object-cover border border-[#E6E3EF] dark:border-[#2A2442] shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-[#EFEAFF] dark:bg-[#241D3D] text-[#6D4AFF] dark:text-[#C5B6FF] flex items-center justify-center shrink-0">
                        <UserCheck className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs sm:text-sm font-semibold text-[#22212A] dark:text-[#F4F3F8] truncate">
                          {user.displayName || user.username || user.email || 'Unknown User'}
                        </p>
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${getRoleBadgeClass(
                            user.role
                          )}`}
                        >
                          {user.role}
                        </span>
                        {isSelf && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                            คุณ
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] truncate mt-0.5">
                        {user.email || 'ไม่มีอีเมล'} · สมัครเมื่อ {formatDate(user.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <label className="sr-only" htmlFor={`role-${user.id}`}>
                      เปลี่ยนสิทธิ์สำหรับ {user.displayName || user.email}
                    </label>
                    <select
                      id={`role-${user.id}`}
                      disabled={isSelf || saving}
                      value={ROLE_OPTIONS.includes(user.role as ManagedUserRole) ? user.role : 'Member'}
                      onChange={(e) => {
                        const nextRole = e.target.value as ManagedUserRole;
                        if (nextRole === user.role) return;
                        setPendingConfirm({
                          mode: 'add',
                          itemLabel: `เปลี่ยนสิทธิ์ "${user.displayName || user.email}" จาก ${user.role} เป็น ${nextRole}`,
                          applyDraft: () => {
                            void updateRoleOnServer(user, nextRole);
                          },
                          saveNow: () => updateRoleOnServer(user, nextRole),
                        });
                      }}
                      className="h-8 px-2.5 rounded-lg bg-[#FAF9FC] dark:bg-[#0F0E15] border border-[#E6E3EF] dark:border-[#282438] text-xs font-medium text-[#22212A] dark:text-[#F4F3F8] disabled:opacity-55 cursor-pointer disabled:cursor-not-allowed"
                    >
                      {ROLE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <AdminConfirmDialog
        pending={pendingConfirm}
        isSaving={saving}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}
