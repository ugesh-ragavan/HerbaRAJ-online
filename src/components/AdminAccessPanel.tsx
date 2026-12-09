import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyRound,
  Shield,
  Users,
  Plus,
  Copy,
  Check,
  Trash2,
  Shuffle,
  Search,
  UserX,
  UserCheck,
  Crown,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Power,
} from 'lucide-react';
import {
  createActivationKeyCloud,
  deleteActivationKeyCloud,
  generateRandomKeyCode,
  isValidKeyFormat,
  normalizeActivationKey,
  seedDefaultActivationKeysIfMissing,
  subscribeAllActivationKeys,
  subscribeAllUserAccess,
  updateActivationKeyCloud,
  updateUserAccessAdminCloud,
  type ActivationKeyRecord,
  type UserAccessRecord,
  type UserRole,
} from '../services/activationService';
import { isAdminEmail } from '../services/siteAccess';

interface AccountAccessSettingsCardProps {
  userAccess: UserAccessRecord | null;
  isAdminUser: boolean;
  onApplyActivationKey: (keyCode: string) => Promise<{ role: UserRole; code: string }>;
}

export const AccountAccessSettingsCard: React.FC<AccountAccessSettingsCardProps> = ({
  userAccess,
  isAdminUser,
  onApplyActivationKey,
}) => {
  const [upgradeKey, setUpgradeKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleApplyKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    const code = normalizeActivationKey(upgradeKey);
    if (!isValidKeyFormat(code)) {
      setError('Enter a valid 6-character activation key.');
      return;
    }
    setBusy(true);
    try {
      const res = await onApplyActivationKey(code);
      setUpgradeKey('');
      setNotice(
        `Activation key ${res.code} applied — your role is now ${res.role === 'admin' ? 'Admin' : 'Coach'}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not apply activation key.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl bg-white border border-[#C9D8C7] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[#375534]" />
          <div>
            <h2 className="text-base font-bold text-[#0F2A1D]">Account Activation &amp; Access Role</h2>
            <p className="text-xs text-[#4A6650]">
              Shows your current HerbaRAJ license status and lets you enter an activation or upgrade key.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-800">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Active
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-xl px-3 py-1 text-xs font-bold border ${
              isAdminUser
                ? 'bg-[#0F2A1D] text-[#E3EED4] border-[#0F2A1D]'
                : 'bg-[#F2F6EE] text-[#0F2A1D] border-[#C9D8C7]'
            }`}
          >
            {isAdminUser ? <Crown className="w-3.5 h-3.5" /> : <Shield className="w-3.5 h-3.5" />}
            {isAdminUser ? 'Admin' : 'Coach'}
          </span>
        </div>
      </div>

      <div className="rounded-xl bg-[#F2F6EE] border border-[#C9D8C7] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div>
          <span className="text-[#4A6650]">Activation Key Used: </span>
          <span className="font-mono font-bold text-[#0F2A1D] tracking-wider">
            {userAccess?.activationKey || (isAdminUser ? 'BOOTSTRAP' : '—')}
          </span>
        </div>
        {userAccess?.activatedAtIso && (
          <div className="text-[#4A6650] tabular-nums">
            Activated {new Date(userAccess.activatedAtIso).toLocaleDateString()}
          </div>
        )}
      </div>

      {notice && (
        <div className="rounded-xl bg-[#E3EED4] border border-[#6B9071] px-3.5 py-2 text-xs font-semibold text-[#0F2A1D] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#375534] shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2 text-xs font-medium text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleApplyKey} className="flex flex-wrap items-end gap-2.5">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-semibold text-[#4A6650] mb-1">
            Enter 6-Character Activation / Upgrade Key
          </label>
          <input
            type="text"
            maxLength={6}
            spellCheck={false}
            value={upgradeKey}
            onChange={(e) => {
              setUpgradeKey(normalizeActivationKey(e.target.value));
              setError(null);
            }}
            placeholder="e.g. UG3010"
            className="w-full rounded-xl border border-[#C9D8C7] bg-white px-3.5 py-2 text-sm font-mono font-bold tracking-[0.2em] uppercase text-[#0F2A1D] focus:outline-none focus:border-[#375534]"
          />
        </div>
        <button
          type="submit"
          disabled={busy || upgradeKey.length !== 6}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#375534] px-4 py-2.5 text-xs font-bold text-[#F5F9EF] hover:bg-[#0F2A1D] disabled:opacity-50 cursor-pointer"
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
          Apply Key
        </button>
      </form>
    </section>
  );
};

interface AdminAccessManagerCardProps {
  currentAdminUid: string;
}

export const AdminAccessManagerCard: React.FC<AdminAccessManagerCardProps> = ({
  currentAdminUid,
}) => {
  const [tab, setTab] = useState<'keys' | 'users'>('keys');
  const [keys, setKeys] = useState<ActivationKeyRecord[]>([]);
  const [users, setUsers] = useState<UserAccessRecord[]>([]);
  const [loadingKeys, setLoadingKeys] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // Create key form state
  const [newCode, setNewCode] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('coach');
  const [newLabel, setNewLabel] = useState('');
  const [newMaxUses, setNewMaxUses] = useState('');
  const [creatingKey, setCreatingKey] = useState(false);

  // Key row interactions
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [busyKeyCode, setBusyKeyCode] = useState<string | null>(null);
  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(null);

  // User directory filters & row interactions
  const [userSearch, setUserSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'pending' | 'suspended'>('all');
  const [busyUserUid, setBusyUserUid] = useState<string | null>(null);

  const flashSuccess = (msg: string) => {
    setBannerError(null);
    setBannerSuccess(msg);
    window.setTimeout(() => setBannerSuccess(null), 3000);
  };

  useEffect(() => {
    void seedDefaultActivationKeysIfMissing(currentAdminUid);

    const unsubKeys = subscribeAllActivationKeys(
      (list) => {
        setKeys(list);
        setLoadingKeys(false);
      },
      () => {
        setLoadingKeys(false);
        setBannerError('Could not load activation keys from Firestore.');
      }
    );

    const unsubUsers = subscribeAllUserAccess(
      (list) => {
        setUsers(list);
        setLoadingUsers(false);
      },
      () => {
        setLoadingUsers(false);
        setBannerError('Could not load registered users from Firestore.');
      }
    );

    return () => {
      unsubKeys();
      unsubUsers();
    };
  }, [currentAdminUid]);

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerError(null);
    const code = normalizeActivationKey(newCode);
    if (!isValidKeyFormat(code)) {
      setBannerError('Key must be exactly 6 letters/numbers (e.g. PAID01).');
      return;
    }
    const parsedMax = newMaxUses.trim() ? Number(newMaxUses.trim()) : null;
    if (parsedMax !== null && (!Number.isFinite(parsedMax) || parsedMax < 1)) {
      setBannerError('Max uses must be a positive number or left blank for unlimited.');
      return;
    }

    setCreatingKey(true);
    try {
      await createActivationKeyCloud({
        code,
        role: newRole,
        label: newLabel.trim() || (newRole === 'admin' ? 'Admin Key' : 'Paid Coach Key'),
        maxUses: parsedMax,
        adminUid: currentAdminUid,
      });
      setNewCode('');
      setNewLabel('');
      setNewMaxUses('');
      flashSuccess(`Created ${newRole === 'admin' ? 'Admin' : 'Coach'} activation key ${code}.`);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to create activation key.');
    } finally {
      setCreatingKey(false);
    }
  };

  const handleToggleKeyActive = async (key: ActivationKeyRecord) => {
    setBusyKeyCode(key.code);
    setBannerError(null);
    try {
      await updateActivationKeyCloud(key.code, { active: !key.active });
      flashSuccess(
        `Key ${key.code} is now ${!key.active ? 'Active' : 'Disabled'}.`
      );
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Could not update key.');
    } finally {
      setBusyKeyCode(null);
    }
  };

  const handleDeleteKey = async (code: string) => {
    setBusyKeyCode(code);
    setBannerError(null);
    try {
      await deleteActivationKeyCloud(code);
      setConfirmDeleteCode(null);
      flashSuccess(`Deleted activation key ${code}.`);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Could not delete key.');
    } finally {
      setBusyKeyCode(null);
    }
  };

  const handleCopyKey = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleToggleUserSuspend = async (user: UserAccessRecord) => {
    setBusyUserUid(user.uid);
    setBannerError(null);
    const nextStatus = user.status === 'suspended' ? 'active' : 'suspended';
    try {
      await updateUserAccessAdminCloud(user.uid, { status: nextStatus });
      flashSuccess(
        nextStatus === 'suspended'
          ? `Suspended ${user.displayName} (${user.email}).`
          : `Reactivated ${user.displayName} (${user.email}).`
      );
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Could not update user status.');
    } finally {
      setBusyUserUid(null);
    }
  };

  const handleToggleUserRole = async (user: UserAccessRecord) => {
    setBusyUserUid(user.uid);
    setBannerError(null);
    const nextRole: UserRole = user.role === 'admin' ? 'coach' : 'admin';
    try {
      await updateUserAccessAdminCloud(user.uid, { role: nextRole });
      flashSuccess(
        `${user.displayName} is now ${nextRole === 'admin' ? 'an Admin' : 'a Coach'}.`
      );
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Could not update user role.');
    } finally {
      setBusyUserUid(null);
    }
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.activationKey || '').toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, statusFilter]);

  return (
    <section className="rounded-2xl bg-white border-2 border-[#375534]/35 p-5 space-y-4 shadow-xs">
      {/* Header + Sub-Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E3EED4]">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[#0F2A1D] text-[#E3EED4] flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#0F2A1D]">Admin Access Control</h2>
            <p className="text-xs text-[#4A6650]">
              Manage 6-character activation keys, coach permissions, roles, and suspensions in real time.
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-xl bg-[#F2F6EE] border border-[#C9D8C7] p-1">
          <button
            type="button"
            onClick={() => setTab('keys')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              tab === 'keys'
                ? 'bg-[#375534] text-[#F5F9EF] shadow-xs'
                : 'text-[#4A6650] hover:text-[#0F2A1D]'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            Activation Keys ({keys.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              tab === 'users'
                ? 'bg-[#375534] text-[#F5F9EF] shadow-xs'
                : 'text-[#4A6650] hover:text-[#0F2A1D]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Users ({users.length})
          </button>
        </div>
      </div>

      {bannerSuccess && (
        <div className="rounded-xl bg-[#E3EED4] border border-[#6B9071] px-3.5 py-2 text-xs font-semibold text-[#0F2A1D] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#375534] shrink-0" />
          <span>{bannerSuccess}</span>
        </div>
      )}

      {bannerError && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2 text-xs font-medium text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{bannerError}</span>
        </div>
      )}

      {/* TAB 1: ACTIVATION KEYS */}
      {tab === 'keys' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateKey}
            className="rounded-xl bg-[#F2F6EE] border border-[#C9D8C7] p-3.5 space-y-3"
          >
            <div className="text-xs font-extrabold text-[#0F2A1D]">Create New 6-Character Key</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#4A6650] mb-1">
                  6-Char Code *
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    required
                    maxLength={6}
                    spellCheck={false}
                    value={newCode}
                    onChange={(e) => setNewCode(normalizeActivationKey(e.target.value))}
                    placeholder="COACH1"
                    className="w-full min-w-0 rounded-xl border border-[#C9D8C7] bg-white px-3 py-2 text-xs font-mono font-bold tracking-[0.18em] uppercase text-[#0F2A1D] focus:outline-none focus:border-[#375534]"
                  />
                  <button
                    type="button"
                    onClick={() => setNewCode(generateRandomKeyCode())}
                    title="Generate random 6-character key"
                    className="shrink-0 rounded-xl border border-[#C9D8C7] bg-white px-2.5 py-2 text-[#375534] hover:bg-[#E3EED4] cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#4A6650] mb-1">
                  Role Granted
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="w-full rounded-xl border border-[#C9D8C7] bg-white px-3 py-2 text-xs font-semibold text-[#0F2A1D] focus:outline-none focus:border-[#375534]"
                >
                  <option value="coach">Coach (Standard Access)</option>
                  <option value="admin">Admin (Full Control)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#4A6650] mb-1">
                  Label / Cohort Note
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="e.g., Paid Batch 1"
                  className="w-full rounded-xl border border-[#C9D8C7] bg-white px-3 py-2 text-xs text-[#0F2A1D] focus:outline-none focus:border-[#375534]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#4A6650] mb-1">
                  Max Uses (blank = ∞)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  value={newMaxUses}
                  onChange={(e) => setNewMaxUses(e.target.value)}
                  placeholder="Unlimited"
                  className="w-full rounded-xl border border-[#C9D8C7] bg-white px-3 py-2 text-xs text-[#0F2A1D] tabular-nums focus:outline-none focus:border-[#375534]"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={creatingKey || newCode.length !== 6}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#375534] px-4 py-2 text-xs font-bold text-[#F5F9EF] hover:bg-[#0F2A1D] disabled:opacity-50 cursor-pointer"
              >
                {creatingKey ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                Create Activation Key
              </button>
            </div>
          </form>

          {loadingKeys ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-[#4A6650]">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading activation keys...
            </div>
          ) : keys.length === 0 ? (
            <div className="text-xs text-[#4A6650] text-center py-6">
              No activation keys found yet.
            </div>
          ) : (
            <div className="space-y-2">
              {keys.map((item) => {
                const isBusy = busyKeyCode === item.code;
                const exhausted = item.maxUses !== null && item.usedCount >= item.maxUses;
                return (
                  <div
                    key={item.code}
                    className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                      item.active && !exhausted
                        ? 'bg-white border-[#C9D8C7]'
                        : 'bg-[#F2F6EE]/60 border-[#C9D8C7]/70 opacity-80'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2A1D] text-[#E3EED4] px-2.5 py-1 text-xs font-mono font-extrabold tracking-[0.18em]">
                        {item.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyKey(item.code)}
                        title="Copy key"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#C9D8C7] bg-[#F2F6EE] px-2 py-1 text-[11px] font-semibold text-[#0F2A1D] hover:bg-[#E3EED4] cursor-pointer"
                      >
                        {copiedCode === item.code ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-700" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            Copy
                          </>
                        )}
                      </button>

                      <span
                        className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                          item.role === 'admin'
                            ? 'bg-amber-100 text-amber-900 border border-amber-300'
                            : 'bg-[#E3EED4] text-[#0F2A1D] border border-[#C9D8C7]'
                        }`}
                      >
                        {item.role === 'admin' ? 'Admin' : 'Coach'}
                      </span>

                      {item.label && (
                        <span className="text-xs font-medium text-[#0F2A1D] truncate max-w-[180px]">
                          {item.label}
                        </span>
                      )}

                      <span className="text-[11px] text-[#4A6650] tabular-nums">
                        {item.maxUses !== null
                          ? `${item.usedCount} / ${item.maxUses} uses`
                          : `Used ${item.usedCount}× · Reusable`}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleKeyActive(item)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                          item.active
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                            : 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100'
                        }`}
                      >
                        {isBusy ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Power className="w-3 h-3" />
                        )}
                        {item.active ? 'Active' : 'Disabled'}
                      </button>

                      {confirmDeleteCode === item.code ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDeleteKey(item.code)}
                            className="rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-red-700 cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCode(null)}
                            className="rounded-lg border border-[#C9D8C7] bg-white px-2 py-1.5 text-[11px] font-semibold text-[#4A6650] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteCode(item.code)}
                          title="Delete key"
                          className="p-1.5 rounded-lg border border-[#C9D8C7] text-[#4A6650] hover:text-red-700 hover:border-red-200 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: REGISTERED USERS */}
      {tab === 'users' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-[#4A6650] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search by name, email, or key..."
                className="w-full rounded-xl border border-[#C9D8C7] bg-[#F2F6EE]/60 pl-8 pr-3 py-2 text-xs text-[#0F2A1D] focus:outline-none focus:border-[#375534]"
              />
            </div>

            <div className="inline-flex rounded-xl bg-[#F2F6EE] border border-[#C9D8C7] p-0.5">
              {(['all', 'active', 'pending', 'suspended'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold capitalize transition-colors cursor-pointer ${
                    statusFilter === st
                      ? 'bg-[#375534] text-[#F5F9EF]'
                      : 'text-[#4A6650] hover:text-[#0F2A1D]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {loadingUsers ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-[#4A6650]">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading registered users...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="text-xs text-[#4A6650] text-center py-6">
              No users match the current filter.
            </div>
          ) : (
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {filteredUsers.map((u) => {
                const isSelf = u.uid === currentAdminUid;
                const isProtectedBootstrap = isAdminEmail(u.email);
                const locked = isSelf || isProtectedBootstrap;
                const isBusy = busyUserUid === u.uid;

                return (
                  <div
                    key={u.uid}
                    className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3 ${
                      u.status === 'suspended'
                        ? 'bg-red-50/60 border-red-200'
                        : 'bg-white border-[#C9D8C7]'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-extrabold text-[#0F2A1D] truncate max-w-[180px]">
                          {u.displayName || 'Coach'}
                        </span>
                        {isSelf && (
                          <span className="rounded bg-[#E3EED4] px-1.5 py-0.5 text-[10px] font-bold text-[#375534]">
                            You
                          </span>
                        )}
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                            u.role === 'admin'
                              ? 'bg-[#0F2A1D] text-[#E3EED4]'
                              : 'bg-[#F2F6EE] text-[#4A6650] border border-[#C9D8C7]'
                          }`}
                        >
                          {u.role === 'admin' ? 'Admin' : 'Coach'}
                        </span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                            u.status === 'active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : u.status === 'suspended'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {u.status === 'active'
                            ? 'Active'
                            : u.status === 'suspended'
                            ? 'Suspended'
                            : 'Pending Key'}
                        </span>
                      </div>

                      <div className="text-[11px] text-[#4A6650] flex flex-wrap items-center gap-2">
                        <span className="truncate max-w-[220px]">{u.email}</span>
                        <span>·</span>
                        <span className="font-mono font-semibold text-[#0F2A1D]">
                          Key: {u.activationKey || 'None'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {locked ? (
                        <span className="text-[10px] font-semibold text-[#4A6650] px-2">
                          {isProtectedBootstrap ? 'Primary Admin' : 'Current Session'}
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleUserRole(u)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#C9D8C7] bg-[#F2F6EE] px-2.5 py-1.5 text-[11px] font-bold text-[#0F2A1D] hover:bg-[#E3EED4] disabled:opacity-50 cursor-pointer"
                            title={
                              u.role === 'admin' ? 'Demote to Coach' : 'Promote to Admin'
                            }
                          >
                            {isBusy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Crown className="w-3 h-3 text-[#375534]" />
                            )}
                            {u.role === 'admin' ? 'Make Coach' : 'Make Admin'}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleUserSuspend(u)}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                              u.status === 'suspended'
                                ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                                : 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100'
                            }`}
                          >
                            {u.status === 'suspended' ? (
                              <>
                                <UserCheck className="w-3 h-3" />
                                Reactivate
                              </>
                            ) : (
                              <>
                                <UserX className="w-3 h-3" />
                                Suspend
                              </>
                            )}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
