import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Download,
  Edit3,
  Laptop,
  LogOut,
  Monitor,
  RefreshCw,
  Replace,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import {
  DeviceTypeOption,
  DevicesOverviewResponse,
  RegisteredDeviceRecord,
  useAuth,
} from '../context/AuthContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

const DEVICE_TYPE_OPTIONS: DeviceTypeOption[] = ['Desktop', 'Laptop', 'Other'];

export const RegisteredDevicesPanel: React.FC = () => {
  const {
    parent,
    childrenProfiles,
    activeChild,
    parentUnlocked,
    fetchRegisteredDevices,
    registerCurrentDevice,
    renameRegisteredDevice,
    signOutRegisteredDevice,
    removeRegisteredDevice,
    downloadDesktopShortcutFile,
  } = useAuth();

  const {
    canNativeInstall,
    isInstalled,
    installing,
    triggerInstallPrompt,
    platformHint,
    osLabel,
    suggestedDeviceType,
    defaultDeviceName,
  } = usePWAInstall();

  const [overview, setOverview] = useState<DevicesOverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deviceNameDraft, setDeviceNameDraft] = useState(defaultDeviceName);
  const [deviceTypeDraft, setDeviceTypeDraft] = useState<DeviceTypeOption>(suggestedDeviceType);
  const [selectedChildId, setSelectedChildId] = useState<string>(activeChild?.id || '');
  const [replaceTargetId, setReplaceTargetId] = useState<string>('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingNameDraft, setEditingNameDraft] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shortcutBusy, setShortcutBusy] = useState(false);
  const [shortcutNotice, setShortcutNotice] = useState<{ message: string; targetUrl: string } | null>(null);

  useEffect(() => {
    if (activeChild?.id && !selectedChildId) {
      setSelectedChildId(activeChild.id);
    }
  }, [activeChild?.id, selectedChildId]);

  const loadDevices = useCallback(async () => {
    if (!parentUnlocked) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchRegisteredDevices();
      setOverview(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load registered devices.');
    } finally {
      setLoading(false);
    }
  }, [parentUnlocked, fetchRegisteredDevices]);

  useEffect(() => {
    void loadDevices();
  }, [loadDevices, parent?.subscriptionPlan, parent?.deviceLimit]);

  const activeDevices = (overview?.devices || []).filter((d) => d.status !== 'revoked');
  const revokedDevices = (overview?.devices || []).filter((d) => d.status === 'revoked');
  const maxDevices = overview?.maxDevices ?? parent?.deviceLimit ?? 1;
  const activeCount = overview?.activeCount ?? activeDevices.length;
  const selectionRequired = Boolean(overview?.selectionRequired || activeCount > maxDevices);
  const currentInstallId = overview?.currentInstallDeviceId || null;
  const limitReached = !currentInstallId && !replaceTargetId && activeCount >= maxDevices;

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    const trimmed = deviceNameDraft.trim();
    if (trimmed.length < 2 || trimmed.length > 60) {
      setErrorMsg('Please enter a device name between 2 and 60 characters.');
      return;
    }
    const targetChildId = selectedChildId || activeChild?.id || childrenProfiles[0]?.id || '';
    if (!targetChildId) {
      setErrorMsg('Please select a child profile for this device.');
      return;
    }

    setBusy(true);
    try {
      const res = await registerCurrentDevice({
        deviceName: trimmed,
        deviceType: deviceTypeDraft,
        childId: targetChildId,
        replaceDeviceId: replaceTargetId || undefined,
      });
      setOverview(res);
      setReplaceTargetId('');
      setStatusMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not register this device.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRename = async (device: RegisteredDeviceRecord) => {
    const trimmed = editingNameDraft.trim();
    if (trimmed.length < 2 || trimmed.length > 60) {
      setErrorMsg('Device name must be 2–60 characters.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await renameRegisteredDevice(device.id, { deviceName: trimmed });
      setOverview(res);
      setEditingId(null);
      setStatusMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to rename device.');
    } finally {
      setBusy(false);
    }
  };

  const handleKeepDevice = async (device: RegisteredDeviceRecord) => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await renameRegisteredDevice(device.id, { keepDevice: true });
      setOverview(res);
      setStatusMsg(`${device.deviceName} selected to stay active.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update device status.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoteSignOut = async (device: RegisteredDeviceRecord) => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await signOutRegisteredDevice(device.id);
      setOverview(res);
      setStatusMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remotely sign out device.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveDevice = async (device: RegisteredDeviceRecord) => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await removeRegisteredDevice(device.id);
      setOverview(res);
      if (replaceTargetId === device.id) setReplaceTargetId('');
      setStatusMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove device.');
    } finally {
      setBusy(false);
    }
  };

  const handleInstallAppClick = async () => {
    setErrorMsg(null);
    const outcome = await triggerInstallPrompt();
    if (outcome === 'accepted') {
      setStatusMsg(
        'My PIKKO is being installed as an app! Look for the My PIKKO mascot icon on your desktop, dock, or start menu.'
      );
    } else if (outcome === 'dismissed') {
      setStatusMsg('Install prompt dismissed. You can install My PIKKO anytime from this section.');
    }
  };

  const handleDownloadShortcutClick = async () => {
    setErrorMsg(null);
    setShortcutNotice(null);
    setShortcutBusy(true);
    try {
      const result = await downloadDesktopShortcutFile();
      setShortcutNotice({
        message:
          'Your PIKKO shortcut is ready! Move it to your desktop. Your child can now click the PIKKO icon to start colouring.',
        targetUrl: result.targetUrl,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to download desktop shortcut.');
    } finally {
      setShortcutBusy(false);
    }
  };

  const renderDeviceIcon = (type: DeviceTypeOption) => {
    if (type === 'Laptop') return <Laptop className="w-4 h-4 text-purple-700" />;
    if (type === 'Other') return <Smartphone className="w-4 h-4 text-sky-700" />;
    return <Monitor className="w-4 h-4 text-indigo-700" />;
  };

  return (
    <div id="registered-devices-panel" className="bg-white rounded-3xl border-2 border-purple-200 p-6 space-y-6">
      {/* Header + Plan Device Limit Counter */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-950">
              <Monitor className="w-3.5 h-3.5" />
              <span>Registered Devices</span>
            </span>
            <span
              className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold tabular-nums ${
                selectionRequired
                  ? 'bg-amber-100 text-amber-950 border border-amber-300'
                  : activeCount >= maxDevices
                  ? 'bg-rose-100 text-rose-900 border border-rose-200'
                  : 'bg-emerald-100 text-emerald-900 border border-emerald-200'
              }`}
            >
              Registered Devices: {activeCount} of {maxDevices}
            </span>
          </div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            My PIKKO Desktop Shortcut &amp; Registered Devices
          </h2>
          <p className="text-xs text-slate-600 max-w-2xl">
            Make PIKKO easy to open! Install My PIKKO on your child&apos;s computer so they can start colouring with just one click.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadDevices()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-full cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {statusMsg && (
        <p className="text-xs font-semibold text-emerald-950 bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3">
          {statusMsg}
        </p>
      )}
      {errorMsg && (
        <p className="text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-200 rounded-2xl px-4 py-3">
          {errorMsg}
        </p>
      )}

      {/* Downgrade Selection-Required Notice */}
      {selectionRequired && (
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs text-amber-950">
            <p className="font-bold">
              Device Selection Required ({activeCount} registered of {maxDevices} allowed on your current plan)
            </p>
            <p>
              None of your registered devices were deleted when your plan changed. Please choose which{' '}
              {maxDevices === 1 ? 'device' : `${maxDevices} devices`} to keep and remove the extra{' '}
              {activeCount - maxDevices === 1 ? 'device' : `${activeCount - maxDevices} devices`} below before registering another computer.
            </p>
          </div>
        </div>
      )}

      {/* Two-Column Setup: Register This Device + Install My PIKKO Shortcut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Register This Device Form */}
        <form
          onSubmit={handleRegister}
          className="lg:col-span-7 rounded-2xl border-2 border-sky-200 bg-sky-50/40 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900">
                {replaceTargetId
                  ? 'Replace Selected Device Slot'
                  : currentInstallId
                  ? 'This Device Is Registered'
                  : 'Register This Device'}
              </h3>
              <p className="text-[11px] text-slate-600">
                Detected OS: <strong>{osLabel}</strong> · Bound strictly to {activeChild?.childName ? `${activeChild.childName}'s Activity` : "your child's activity"} with an HTTP-only device token.
              </p>
            </div>
            {currentInstallId && !replaceTargetId && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-900">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Linked to This Browser</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="device-name-input" className="block text-xs font-bold text-slate-800 mb-1">
                Device Name
              </label>
              <input
                id="device-name-input"
                type="text"
                maxLength={60}
                value={deviceNameDraft}
                onChange={(e) => setDeviceNameDraft(e.target.value)}
                placeholder="e.g. Home Desktop, Anuj's Laptop"
                className="w-full px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-purple-600"
              />
            </div>

            <div>
              <label htmlFor="device-type-select" className="block text-xs font-bold text-slate-800 mb-1">
                Device Type
              </label>
              <select
                id="device-type-select"
                value={deviceTypeDraft}
                onChange={(e) => setDeviceTypeDraft(e.target.value as DeviceTypeOption)}
                className="w-full px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-purple-600"
              >
                {DEVICE_TYPE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="device-child-select" className="block text-xs font-bold text-slate-800 mb-1">
                Child Account for One-Click Login
              </label>
              <select
                id="device-child-select"
                value={selectedChildId || activeChild?.id || ''}
                onChange={(e) => setSelectedChildId(e.target.value)}
                className="w-full px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-purple-600"
              >
                {childrenProfiles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.childName} (Age {c.ageGroup})
                  </option>
                ))}
              </select>
            </div>

            {activeDevices.length > 0 && !currentInstallId && !selectionRequired && (
              <div>
                <label htmlFor="device-replace-select" className="block text-xs font-bold text-slate-800 mb-1">
                  Slot Option
                </label>
                <select
                  id="device-replace-select"
                  value={replaceTargetId}
                  onChange={(e) => setReplaceTargetId(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-purple-600"
                >
                  <option value="">Use a new slot ({activeCount} of {maxDevices} used)</option>
                  {activeDevices.map((dev) => (
                    <option key={dev.id} value={dev.id}>
                      Replace &ldquo;{dev.deviceName}&rdquo;
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {(limitReached || selectionRequired) && (
            <p className="text-xs font-semibold text-rose-900 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
              {selectionRequired
                ? 'Remove excess devices below before registering a new device.'
                : 'You have used all the device slots available on your plan. Ask your parent to manage registered devices (Remove or Replace an existing slot below).'}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-slate-500">
              Free ($0): 1 registered device during Soft Launch · Multi-device family upgrades coming soon
            </p>
            <div className="flex items-center gap-2">
              {replaceTargetId && (
                <button
                  type="button"
                  onClick={() => setReplaceTargetId('')}
                  className="px-3.5 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-full cursor-pointer"
                >
                  Cancel Replace
                </button>
              )}
              <button
                type="submit"
                disabled={busy || selectionRequired || limitReached}
                className={`px-5 py-2.5 text-xs font-bold rounded-full ${
                  busy || selectionRequired || limitReached
                    ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                    : 'bg-purple-600 hover:bg-purple-700 text-white cursor-pointer'
                }`}
              >
                {busy
                  ? 'Saving Device...'
                  : replaceTargetId
                  ? 'Replace Device with This Computer'
                  : currentInstallId
                  ? 'Update This Device'
                  : 'Register This Device'}
              </button>
            </div>
          </div>
        </form>

        {/* Download Windows .url Shortcut + Install My PIKKO App Card */}
        <div className="lg:col-span-5 rounded-2xl border-2 border-amber-200 bg-amber-50/40 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <img
              src="/pwa-192x192.png"
              alt="My PIKKO Official Mascot Icon"
              className="w-16 h-16 rounded-2xl border-2 border-amber-300 bg-white shadow-xs shrink-0 object-contain"
            />
            <div className="space-y-1">
              <p className="text-[11px] font-bold text-purple-800 uppercase tracking-wide">
                Desktop App Shortcut
              </p>
              <h3 className="font-display text-lg font-bold text-slate-900">
                My PIKKO Desktop Shortcut
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Uses the official PIKKO mascot icon so your child opens their colouring space with one click—no login details inside the file.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={shortcutBusy}
              onClick={() => void handleDownloadShortcutClick()}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-xs sm:text-sm font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-60 rounded-full shadow-xs cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{shortcutBusy ? 'Preparing My PIKKO.url...' : 'Download Desktop Shortcut'}</span>
            </button>

            {shortcutNotice && (
              <div className="rounded-xl bg-emerald-50 border-2 border-emerald-300 p-3 text-xs text-emerald-950 space-y-1">
                <p className="font-bold flex items-start gap-1.5">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{shortcutNotice.message}</span>
                </p>
                <p className="text-[11px] text-emerald-900 break-all pl-5">
                  Opens: <span className="font-mono">{shortcutNotice.targetUrl}</span> · Zero passwords, emails, PINs, or tokens stored in file.
                </p>
              </div>
            )}

            {isInstalled ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-[11px] font-bold text-emerald-900 inline-flex items-center gap-2 w-full">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>My PIKKO is running as an installed app on this device!</span>
              </div>
            ) : canNativeInstall ? (
              <button
                type="button"
                disabled={installing}
                onClick={() => void handleInstallAppClick()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold text-indigo-950 bg-white border border-indigo-300 hover:bg-indigo-50 rounded-full cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{installing ? 'Opening Installer...' : 'Also Install Browser App (PWA)'}</span>
              </button>
            ) : (
              <div className="rounded-xl bg-white border border-amber-200 p-3 text-[11px] text-slate-700 space-y-1">
                <p className="font-bold text-slate-900">
                  Shortcut Tips ({osLabel}):
                </p>
                {platformHint === 'safari-mac' ? (
                  <p>
                    On Windows, double-click <strong>My PIKKO.url</strong>. On macOS Safari, use <strong>File → Add to Dock…</strong> to pin the <strong>My PIKKO</strong> icon.
                  </p>
                ) : platformHint === 'safari-ios' ? (
                  <p>
                    On Windows, double-click <strong>My PIKKO.url</strong>. On iPad/iPhone Safari, tap <strong>Share → Add to Home Screen</strong>.
                  </p>
                ) : (
                  <p>
                    On Windows, move <strong>My PIKKO.url</strong> to your Desktop and double-click it. On macOS/Linux Chrome or Edge, open <strong>Install app</strong> from your browser menu to pin <strong>My PIKKO</strong>.
                  </p>
                )}
              </div>
            )}
          </div>

          <p className="text-[11px] text-slate-500 leading-snug">
            <strong>Important:</strong> Register this computer on the left first so the secure HTTP-only cookie signs your child straight into their Activity page when opening the shortcut.
          </p>
        </div>
      </div>

      {/* My Registered Devices Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-slate-900">
            My Registered Devices ({activeDevices.length})
          </h3>
          {revokedDevices.length > 0 && (
            <span className="text-[11px] font-semibold text-slate-500">
              {revokedDevices.length} previously removed
            </span>
          )}
        </div>

        {loading && !overview ? (
          <p className="text-xs text-slate-500 py-4">Loading registered devices...</p>
        ) : activeDevices.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-600">
            No devices are registered yet. Use <strong>Register This Device</strong> above to enable one-click child access on this computer.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Device Name</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Child</th>
                  <th className="py-3 px-3">Registration Date</th>
                  <th className="py-3 px-3">Last Active Date</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeDevices.map((dev) => {
                  const isEditing = editingId === dev.id;
                  return (
                    <tr key={dev.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-bold text-slate-900">
                        {isEditing ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={editingNameDraft}
                              onChange={(e) => setEditingNameDraft(e.target.value)}
                              className="px-2.5 py-1 text-xs rounded-lg border border-purple-400 focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleSaveRename(dev)}
                              className="px-2.5 py-1 rounded-lg bg-purple-600 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <span>{dev.deviceName}</span>
                            {dev.isCurrentDevice && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-900">
                                This Browser
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-700">
                        <span className="inline-flex items-center gap-1.5">
                          {renderDeviceIcon(dev.deviceType)}
                          <span>{dev.deviceType}</span>
                        </span>
                      </td>
                      <td className="py-3 px-3 font-semibold text-purple-800">{dev.childName}</td>
                      <td className="py-3 px-3 text-slate-600 tabular-nums">
                        {new Date(dev.registeredAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-3 text-slate-600 tabular-nums">
                        {new Date(dev.lastUsedAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-3">
                        {dev.status === 'selection-required' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-950">
                            Selection Required
                          </span>
                        ) : dev.hasActiveShortcutSession ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-900">
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700">
                            Signed Out
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {dev.status === 'selection-required' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleKeepDevice(dev)}
                              className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-200 hover:bg-amber-300 text-amber-950 cursor-pointer"
                              title="Keep this device in your active slot"
                            >
                              Keep Active
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setEditingId(dev.id);
                              setEditingNameDraft(dev.deviceName);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 cursor-pointer"
                            title="Rename Device"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Rename</span>
                          </button>
                          {!dev.isCurrentDevice && !selectionRequired && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setReplaceTargetId(dev.id);
                                setDeviceNameDraft(dev.deviceName);
                                setDeviceTypeDraft(dev.deviceType);
                                setSelectedChildId(dev.childId);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-100 hover:bg-sky-200 text-sky-950 cursor-pointer"
                              title="Replace with this computer"
                            >
                              <Replace className="w-3 h-3" />
                              <span>Replace</span>
                            </button>
                          )}
                          {dev.hasActiveShortcutSession && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleRemoteSignOut(dev)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 cursor-pointer"
                              title="Remotely Sign Out Shortcut"
                            >
                              <LogOut className="w-3 h-3" />
                              <span>Sign Out</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRemoveDevice(dev)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 cursor-pointer"
                            title="Remove Device and Free Slot"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
