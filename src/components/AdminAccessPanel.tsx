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
  AlertTriangle,
  Eye,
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
import { DEFAULT_404_MESSAGE, isAdminEmail } from '../services/siteAccess';
import { SiteNotFoundScreen } from './SiteAccessControl';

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
    <section className="rounded-2xl bg-white border border-soft-border p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-rich-moss" />
          <div>
            <h2 className="text-base font-bold text-deep-forest">Account Activation &amp; Access Role</h2>
            <p className="text-xs text-muted-text">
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
                ? 'bg-deep-forest text-botanical-cream border-deep-forest'
                : 'bg-inner-page text-deep-forest border-soft-border'
            }`}
          >
            {isAdminUser ? <Crown className="w-3.5 h-3.5" /> : <Shield className="w-3.5 h-3.5" />}
            {isAdminUser ? 'Admin' : 'Coach'}
          </span>
        </div>
      </div>

      <div className="rounded-xl bg-inner-page border border-soft-border px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div>
          <span className="text-muted-text">Activation Key Used: </span>
          <span className="font-mono font-bold text-deep-forest tracking-wider">
            {userAccess?.activationKey || (isAdminUser ? 'BOOTSTRAP' : '—')}
          </span>
        </div>
        {userAccess?.activatedAtIso && (
          <div className="text-muted-text tabular-nums">
            Activated {new Date(userAccess.activatedAtIso).toLocaleDateString()}
          </div>
        )}
      </div>

      {notice && (
        <div className="rounded-xl bg-botanical-cream border border-sage-pine px-3.5 py-2 text-xs font-semibold text-deep-forest flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-rich-moss shrink-0" />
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
          <label className="block text-xs font-semibold text-muted-text mb-1">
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
            className="w-full rounded-xl border border-soft-border bg-white px-3.5 py-2 text-sm font-mono font-bold tracking-[0.2em] uppercase text-deep-forest focus:outline-none focus:border-rich-moss"
          />
        </div>
        <button
          type="submit"
          disabled={busy || upgradeKey.length !== 6}
          className="inline-flex items-center gap-1.5 rounded-xl bg-rich-moss px-4 py-2.5 text-xs font-bold text-light-text hover:bg-deep-forest disabled:opacity-50 cursor-pointer"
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
  focusUsersNonce?: number;
  siteLive: boolean;
  site404Message: string;
  siteToggleBusy?: boolean;
  onSetSiteLive: (nextLive: boolean) => Promise<void>;
  onSaveSite404Message: (message: string) => Promise<void>;
}

export const AdminAccessManagerCard: React.FC<AdminAccessManagerCardProps> = ({
  currentAdminUid,
  focusUsersNonce = 0,
  siteLive,
  site404Message,
  siteToggleBusy = false,
  onSetSiteLive,
  onSaveSite404Message,
}) => {
  const [tab, setTab] = useState<'users' | 'keys' | 'lock404'>('users');
  const [keys, setKeys] = useState<ActivationKeyRecord[]>([]);
  const [users, setUsers] = useState<UserAccessRecord[]>([]);
  const [loadingKeys, setLoadingKeys] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // 404 Mode controls state
  const [draft404Message, setDraft404Message] = useState(site404Message || DEFAULT_404_MESSAGE);
  const [saving404Message, setSaving404Message] = useState(false);
  const [previewing404, setPreviewing404] = useState(false);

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
    window.setTimeout(() => setBannerSuccess(null), 3500);
  };

  useEffect(() => {
    setDraft404Message(site404Message || DEFAULT_404_MESSAGE);
  }, [site404Message]);

  useEffect(() => {
    if (focusUsersNonce > 0) {
      setTab('users');
      window.requestAnimationFrame(() => {
        document.getElementById('admin-access-control')?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      });
    }
  }, [focusUsersNonce]);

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

  const handleSetUserStatus = async (
    user: UserAccessRecord,
    nextStatus: 'active' | 'suspended'
  ) => {
    setBusyUserUid(user.uid);
    setBannerError(null);
    try {
      await updateUserAccessAdminCloud(user, { status: nextStatus });
      flashSuccess(
        nextStatus === 'suspended'
          ? `Disabled access for ${user.displayName} (${user.email}).`
          : `Enabled access for ${user.displayName} (${user.email}).`
      );
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Could not update user access.');
    } finally {
      setBusyUserUid(null);
    }
  };

  const handleToggleUserRole = async (user: UserAccessRecord) => {
    setBusyUserUid(user.uid);
    setBannerError(null);
    const nextRole: UserRole = user.role === 'admin' ? 'coach' : 'admin';
    try {
      await updateUserAccessAdminCloud(user, { role: nextRole });
      flashSuccess(
        `${user.displayName} is now ${nextRole === 'admin' ? 'an Admin' : 'a Coach'}.`
      );
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Could not update user role.');
    } finally {
      setBusyUserUid(null);
    }
  };

  const userCounts = useMemo(() => {
    let active = 0;
    let suspended = 0;
    let pending = 0;
    for (const u of users) {
      if (u.status === 'active') active += 1;
      else if (u.status === 'suspended') suspended += 1;
      else pending += 1;
    }
    return { total: users.length, active, suspended, pending };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.businessName || '').toLowerCase().includes(q) ||
        (u.activationKey || '').toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, statusFilter]);

  return (
    <section
      id="admin-access-control"
      className="rounded-2xl bg-white border-2 border-rich-moss/35 p-5 space-y-4 shadow-xs"
    >
      {/* Header + Sub-Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-botanical-cream">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-deep-forest text-botanical-cream flex items-center justify-center shrink-0">
            <Shield className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-deep-forest">Admin Access Control</h2>
            <p className="text-xs text-muted-text">
              View all HerbaRAJ users, enable or disable access instantly, manage roles, and control activation keys.
            </p>
          </div>
        </div>

        <div className="inline-flex flex-wrap rounded-xl bg-inner-page border border-soft-border p-1 gap-0.5">
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'users'
                ? 'bg-rich-moss text-light-text shadow-xs'
                : 'text-muted-text hover:text-deep-forest'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            All Users ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('keys')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'keys'
                ? 'bg-rich-moss text-light-text shadow-xs'
                : 'text-muted-text hover:text-deep-forest'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            Activation Keys ({keys.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('lock404')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'lock404'
                ? !siteLive
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'bg-deep-forest text-light-text shadow-xs'
                : !siteLive
                ? 'text-red-700 bg-red-50 hover:bg-red-100'
                : 'text-muted-text hover:text-deep-forest'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            404 Mode
          </button>
        </div>
      </div>

      {bannerSuccess && (
        <div className="rounded-xl bg-botanical-cream border border-sage-pine px-3.5 py-2 text-xs font-semibold text-deep-forest flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-rich-moss shrink-0" />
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
            className="rounded-xl bg-inner-page border border-soft-border p-3.5 space-y-3"
          >
            <div className="text-xs font-extrabold text-deep-forest">Create New 6-Character Key</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-muted-text mb-1">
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
                    className="w-full min-w-0 rounded-xl border border-soft-border bg-white px-3 py-2 text-xs font-mono font-bold tracking-[0.18em] uppercase text-deep-forest focus:outline-none focus:border-rich-moss"
                  />
                  <button
                    type="button"
                    onClick={() => setNewCode(generateRandomKeyCode())}
                    title="Generate random 6-character key"
                    className="shrink-0 rounded-xl border border-soft-border bg-white px-2.5 py-2 text-rich-moss hover:bg-botanical-cream cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-muted-text mb-1">
                  Role Granted
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="w-full rounded-xl border border-soft-border bg-white px-3 py-2 text-xs font-semibold text-deep-forest focus:outline-none focus:border-rich-moss"
                >
                  <option value="coach">Coach (Standard Access)</option>
                  <option value="admin">Admin (Full Control)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-muted-text mb-1">
                  Label / Cohort Note
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="e.g., Paid Batch 1"
                  className="w-full rounded-xl border border-soft-border bg-white px-3 py-2 text-xs text-deep-forest focus:outline-none focus:border-rich-moss"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-muted-text mb-1">
                  Max Uses (blank = ∞)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  value={newMaxUses}
                  onChange={(e) => setNewMaxUses(e.target.value)}
                  placeholder="Unlimited"
                  className="w-full rounded-xl border border-soft-border bg-white px-3 py-2 text-xs text-deep-forest tabular-nums focus:outline-none focus:border-rich-moss"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={creatingKey || newCode.length !== 6}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rich-moss px-4 py-2 text-xs font-bold text-light-text hover:bg-deep-forest disabled:opacity-50 cursor-pointer"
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
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted-text">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading activation keys...
            </div>
          ) : keys.length === 0 ? (
            <div className="text-xs text-muted-text text-center py-6">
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
                        ? 'bg-white border-soft-border'
                        : 'bg-inner-page/60 border-soft-border/70 opacity-80'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-deep-forest text-botanical-cream px-2.5 py-1 text-xs font-mono font-extrabold tracking-[0.18em]">
                        {item.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyKey(item.code)}
                        title="Copy key"
                        className="inline-flex items-center gap-1 rounded-lg border border-soft-border bg-inner-page px-2 py-1 text-[11px] font-semibold text-deep-forest hover:bg-botanical-cream cursor-pointer"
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
                            : 'bg-botanical-cream text-deep-forest border border-soft-border'
                        }`}
                      >
                        {item.role === 'admin' ? 'Admin' : 'Coach'}
                      </span>

                      {item.label && (
                        <span className="text-xs font-medium text-deep-forest truncate max-w-[180px]">
                          {item.label}
                        </span>
                      )}

                      <span className="text-[11px] text-muted-text tabular-nums">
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
                            className="rounded-lg border border-soft-border bg-white px-2 py-1.5 text-[11px] font-semibold text-muted-text cursor-pointer"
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
                          className="p-1.5 rounded-lg border border-soft-border text-muted-text hover:text-red-700 hover:border-red-200 hover:bg-red-50 cursor-pointer"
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

      {/* TAB 2: ALL REGISTERED & LEGACY USERS */}
      {tab === 'users' && (
        <div className="space-y-3">
          {/* Quick Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-xl bg-inner-page border border-soft-border px-3 py-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-text">
                Total Users
              </div>
              <div className="text-base font-extrabold text-deep-forest tabular-nums">
                {userCounts.total}
              </div>
            </div>
            <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 px-3 py-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                Enabled
              </div>
              <div className="text-base font-extrabold text-emerald-900 tabular-nums">
                {userCounts.active}
              </div>
            </div>
            <div className="rounded-xl bg-red-50/70 border border-red-200 px-3 py-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-red-700">
                Disabled
              </div>
              <div className="text-base font-extrabold text-red-800 tabular-nums">
                {userCounts.suspended}
              </div>
            </div>
            <div className="rounded-xl bg-amber-50/80 border border-amber-200 px-3 py-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                Pending
              </div>
              <div className="text-base font-extrabold text-amber-900 tabular-nums">
                {userCounts.pending}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-muted-text absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search by name, email, business, or key..."
                className="w-full rounded-xl border border-soft-border bg-inner-page/60 pl-8 pr-3 py-2 text-xs text-deep-forest focus:outline-none focus:border-rich-moss"
              />
            </div>

            <div className="inline-flex flex-wrap rounded-xl bg-inner-page border border-soft-border p-0.5">
              {(
                [
                  { id: 'all', label: `All (${userCounts.total})` },
                  { id: 'active', label: `Enabled (${userCounts.active})` },
                  { id: 'suspended', label: `Disabled (${userCounts.suspended})` },
                  { id: 'pending', label: `Pending (${userCounts.pending})` },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStatusFilter(item.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                    statusFilter === item.id
                      ? 'bg-rich-moss text-light-text'
                      : 'text-muted-text hover:text-deep-forest'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {loadingUsers ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted-text">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading all users...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="text-xs text-muted-text text-center py-6">
              No users match the current filter.
            </div>
          ) : (
            <div className="space-y-2 max-h-[440px] overflow-y-auto pr-1">
              {filteredUsers.map((u) => {
                const isSelf = u.uid === currentAdminUid;
                const isProtectedBootstrap = isAdminEmail(u.email);
                const locked = isSelf || isProtectedBootstrap;
                const isBusy = busyUserUid === u.uid;
                const isEnabled = u.status === 'active';
                const isDisabled = u.status === 'suspended';
                const isPending = u.status === 'pending';
                const dateLabel = u.activatedAtIso
                  ? `Active since ${new Date(u.activatedAtIso).toLocaleDateString()}`
                  : u.createdAtIso
                  ? `Joined ${new Date(u.createdAtIso).toLocaleDateString()}`
                  : null;

                return (
                  <div
                    key={u.uid}
                    className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                      isDisabled
                        ? 'bg-red-50/55 border-red-200'
                        : isPending
                        ? 'bg-amber-50/40 border-amber-200'
                        : 'bg-white border-soft-border'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-extrabold text-deep-forest truncate max-w-[190px]">
                          {u.displayName || 'Coach'}
                        </span>
                        {u.businessName && (
                          <span className="text-[11px] font-medium text-muted-text truncate max-w-[150px]">
                            · {u.businessName}
                          </span>
                        )}
                        {isSelf && (
                          <span className="rounded bg-botanical-cream px-1.5 py-0.5 text-[10px] font-bold text-rich-moss">
                            You
                          </span>
                        )}
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                            u.role === 'admin'
                              ? 'bg-deep-forest text-botanical-cream'
                              : 'bg-inner-page text-muted-text border border-soft-border'
                          }`}
                        >
                          {u.role === 'admin' ? 'Admin' : 'Coach'}
                        </span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                            isEnabled
                              ? 'bg-emerald-100 text-emerald-800'
                              : isDisabled
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {isEnabled ? 'Enabled' : isDisabled ? 'Disabled' : 'Pending Key'}
                        </span>
                      </div>

                      <div className="text-[11px] text-muted-text flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="truncate max-w-[230px]">{u.email || 'No email'}</span>
                        <span>·</span>
                        <span className="font-mono font-semibold text-deep-forest">
                          Key: {u.activationKey || 'None'}
                        </span>
                        {dateLabel && (
                          <>
                            <span>·</span>
                            <span className="tabular-nums">{dateLabel}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {locked ? (
                        <span className="text-[10px] font-semibold text-muted-text px-2">
                          {isProtectedBootstrap ? 'Primary Admin' : 'Current Session'}
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleUserRole(u)}
                            className="inline-flex items-center gap-1 rounded-lg border border-soft-border bg-inner-page px-2.5 py-1.5 text-[11px] font-bold text-deep-forest hover:bg-botanical-cream disabled:opacity-50 cursor-pointer"
                            title={
                              u.role === 'admin' ? 'Demote to Coach' : 'Promote to Admin'
                            }
                          >
                            {isBusy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Crown className="w-3 h-3 text-rich-moss" />
                            )}
                            {u.role === 'admin' ? 'Make Coach' : 'Make Admin'}
                          </button>

                          {/* Clear Enable / Disable Access controls for every user state */}
                          {isPending ? (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleSetUserStatus(u, 'active')}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 border border-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                                title="Approve and enable HerbaRAJ access immediately"
                              >
                                <UserCheck className="w-3 h-3" />
                                Enable Access
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleSetUserStatus(u, 'suspended')}
                                className="inline-flex items-center gap-1 rounded-lg bg-red-50 border border-red-200 px-2.5 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                                title="Block this user from accessing HerbaRAJ"
                              >
                                <UserX className="w-3 h-3" />
                                Disable
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              role="switch"
                              aria-checked={isEnabled}
                              disabled={isBusy}
                              onClick={() =>
                                void handleSetUserStatus(u, isEnabled ? 'suspended' : 'active')
                              }
                              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                                isEnabled
                                  ? 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100'
                                  : 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                              }`}
                              title={
                                isEnabled
                                  ? 'Revoke this user’s access immediately'
                                  : 'Restore this user’s access immediately'
                              }
                            >
                              {isBusy ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : isEnabled ? (
                                <UserX className="w-3 h-3" />
                              ) : (
                                <UserCheck className="w-3 h-3" />
                              )}
                              {isEnabled ? 'Disable Access' : 'Enable Access'}
                            </button>
                          )}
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

      {/* TAB 3: DEVELOPMENT 404 LOCK & CUSTOM 404 MESSAGE */}
      {tab === 'lock404' && (
        <div className="space-y-4">
          {/* Card 1: Development 404 Lock */}
          <div
            className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
              siteLive
                ? 'bg-emerald-50/65 border-emerald-200'
                : 'bg-red-50/75 border-red-200'
            }`}
          >
            <div className="space-y-1.5 max-w-xl">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white ${
                    siteLive ? 'bg-emerald-600' : 'bg-red-600'
                  }`}
                >
                  {siteLive ? 'Normal Mode' : '404 Mode Active'}
                </span>
                <h3 className="text-sm font-extrabold text-deep-forest">
                  Development 404 Lock
                </h3>
              </div>
              <p className="text-xs text-muted-text leading-relaxed">
                {siteLive
                  ? 'Turn this on anytime you are doing development or updates. Regular users will instantly see a 404 screen while Admins keep full access.'
                  : '404 Lock is currently enabled. Regular users immediately see the 404 screen and are blocked from workspaces while Admins keep full access.'}
              </p>
            </div>

            <button
              type="button"
              disabled={siteToggleBusy}
              onClick={() => {
                setBannerError(null);
                void onSetSiteLive(!siteLive)
                  .then(() => {
                    flashSuccess(
                      siteLive
                        ? '404 Mode enabled — regular users now see the 404 screen while Admins keep full access.'
                        : 'Normal Mode restored — all activated users can access HerbaRAJ again.'
                    );
                  })
                  .catch((err) => {
                    setBannerError(
                      err instanceof Error ? err.message : 'Could not update 404 Mode status.'
                    );
                  });
              }}
              className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition-colors cursor-pointer disabled:opacity-55 shrink-0 whitespace-nowrap ${
                siteLive
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {siteToggleBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : siteLive ? (
                <AlertTriangle className="w-4 h-4" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              {siteLive ? 'Enable 404 for Users' : 'Restore Normal Mode'}
            </button>
          </div>

          {/* Card 2: 404 Screen Message */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setBannerError(null);
              setSaving404Message(true);
              void onSaveSite404Message(draft404Message)
                .then(() => {
                  flashSuccess('404 screen message saved and synced in real time.');
                })
                .catch((err) => {
                  setBannerError(
                    err instanceof Error ? err.message : 'Could not save 404 screen message.'
                  );
                })
                .finally(() => {
                  setSaving404Message(false);
                });
            }}
            className="rounded-2xl bg-inner-page/65 border border-soft-border p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="herba-404-message-input"
                className="text-xs font-extrabold text-deep-forest"
              >
                404 Screen Message
              </label>
              <span className="text-[11px] text-muted-text tabular-nums">
                {draft404Message.length}/300
              </span>
            </div>

            <input
              id="herba-404-message-input"
              type="text"
              maxLength={300}
              value={draft404Message}
              onChange={(e) => setDraft404Message(e.target.value)}
              placeholder={DEFAULT_404_MESSAGE}
              className="w-full rounded-xl border border-soft-border bg-white px-4 py-2.5 text-sm text-deep-forest focus:outline-none focus:border-rich-moss"
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={saving404Message}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-soft-border bg-white px-4 py-2 text-xs font-bold text-deep-forest hover:bg-botanical-cream/70 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {saving404Message && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Save Message
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewing404(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-soft-border bg-white px-4 py-2 text-xs font-bold text-deep-forest hover:bg-botanical-cream/70 transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-rich-moss" />
                  Preview 404 Screen
                </button>
              </div>
              <span className="text-xs text-muted-text">
                Updates all signed-in users instantly in real time.
              </span>
            </div>
          </form>
        </div>
      )}

      {/* Full-Screen Admin Preview of 404 Screen */}
      {previewing404 && (
        <SiteNotFoundScreen
          isSignedIn
          isPreview
          message={draft404Message}
          onClosePreview={() => setPreviewing404(false)}
          onOpenAdminSignIn={() => setPreviewing404(false)}
          onSignOutAndSwitch={() => setPreviewing404(false)}
        />
      )}
    </section>
  );
};
