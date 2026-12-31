import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CircleAlert,
  Cloud,
  Database,
  Download,
  FileJson,
  HardDrive,
  Moon,
  Palette,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react';
import { ConfirmDialog, Modal } from '../components/Modal';
import CloudSyncPanel from '../components/CloudSyncPanel';
import PageHeader from '../components/PageHeader';
import Select from '../components/Select';
import { useApp } from '../state/AppContext';
import { backupFilename, createBackup, dataCounts, totalCount } from '../lib/backup';
import {
  CURRENCIES,
  LIMITS,
  getCurrency,
} from '../lib/constants';
import { formatDateTime } from '../lib/dates';
import { formatFileSize } from '../lib/format';
import { validateBackup } from '../lib/schema';

const COUNT_LABELS = [
  { key: 'goals', label: 'Goals' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'habits', label: 'Habits' },
  { key: 'transactions', label: 'Transactions' },
];

function SettingsSection({ icon: Icon, color, title, description, children, id }) {
  return (
    <section id={id} className="card overflow-hidden" aria-labelledby={`${id}-heading`}>
      <div className="flex items-start gap-3 border-b-2 border-line p-5 sm:px-6 sm:py-5">
        <span
          className="grid h-11 w-11 flex-none place-items-center rounded-2xl border-2 border-line text-on-accent shadow-pop-sm"
          style={{ background: color }}
        >
          <Icon size={21} strokeWidth={2.4} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 id={`${id}-heading`} className="text-xl font-extrabold tracking-[-0.025em]">
            {title}
          </h2>
          {description ? (
            <p className="mt-1 text-pretty text-sm leading-relaxed text-soft">{description}</p>
          ) : null}
        </div>
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

function CountTable({ label, counts, emphasize = false }) {
  return (
    <div
      className={`rounded-2xl border-2 p-3.5 ${
        emphasize ? 'border-line bg-sun text-on-accent' : 'border-line-soft bg-surface'
      }`}
    >
      <p className="text-xs font-extrabold uppercase tracking-[0.08em] opacity-75">{label}</p>
      <dl className="mt-2.5 space-y-1.5">
        {COUNT_LABELS.map(({ key, label: rowLabel }) => (
          <div key={key} className="flex items-center justify-between gap-3 text-sm">
            <dt className="font-semibold opacity-80">{rowLabel}</dt>
            <dd className="font-extrabold tabular-nums">{counts[key]}</dd>
          </div>
        ))}
        <div className="flex items-center justify-between gap-3 border-t-2 border-current pt-1.5 text-sm">
          <dt className="font-extrabold">Total</dt>
          <dd className="font-extrabold tabular-nums">{totalCount(counts)}</dd>
        </div>
      </dl>
    </div>
  );
}

function ImportPreviewModal({
  preview,
  currentCounts,
  onClose,
  onMerge,
  onReplace,
}) {
  const [confirmReplace, setConfirmReplace] = useState(false);

  useEffect(() => {
    setConfirmReplace(false);
  }, [preview]);

  if (!preview) return null;
  const incomingCounts = dataCounts(preview.data);

  return (
    <Modal
      open={Boolean(preview)}
      onClose={onClose}
      title="Backup looks good"
      description={`${preview.filename} · ${formatFileSize(preview.fileSize)} — validated and ready to import.`}
      size="lg"
      closeOnBackdrop={false}
    >
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <CountTable label="On this device now" counts={currentCounts} />
          <CountTable label="In this backup" counts={incomingCounts} emphasize />
        </div>

        <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs font-semibold text-soft">
          <div className="flex gap-1.5">
            <dt>Exported:</dt>
            <dd className="text-ink">
              {preview.meta.exportedAt ? formatDateTime(preview.meta.exportedAt) : 'Not recorded'}
            </dd>
          </div>
          {preview.data.settings?.name || preview.data.settings?.currency ? (
            <div className="flex gap-1.5">
              <dt>Saved preferences:</dt>
              <dd className="text-ink">
                {[
                  preview.data.settings.name ? `Name “${preview.data.settings.name}”` : null,
                  preview.data.settings.currency
                    ? `Currency ${preview.data.settings.currency}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </dd>
            </div>
          ) : null}
          {preview.meta.wrapped === false ? (
            <div className="flex gap-1.5">
              <dt>Format:</dt>
              <dd className="text-ink">Raw Daymark data (no export timestamp)</dd>
            </div>
          ) : null}
        </dl>

        <div className="rounded-2xl border-2 border-line bg-surface-2 p-4">
          <p className="text-sm font-extrabold">How should it be imported?</p>
          <ul className="mt-2.5 space-y-2 text-sm leading-relaxed text-soft">
            <li className="flex gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 flex-none rounded-full bg-ink" aria-hidden="true" />
              <span>
                <strong className="font-bold text-ink">Merge</strong> keeps everything already on
                this device, adds records with new ids and updates matching ids from the backup.
                Your name and currency preference stay as they are.
              </span>
            </li>
            <li className="flex gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 flex-none rounded-full bg-ink" aria-hidden="true" />
              <span>
                <strong className="font-bold text-ink">Replace everything</strong> swaps all goals,
                tasks, habits, transactions and preferences on this device for the backup.
              </span>
            </li>
          </ul>
        </div>

        {confirmReplace ? (
          <div
            role="alertdialog"
            aria-label="Confirm replacing all data"
            className="rounded-2xl border-2 border-line bg-coral p-4 text-on-accent"
          >
            <p className="text-sm font-extrabold">Replace everything on this device?</p>
            <p className="mt-1 text-sm font-semibold leading-relaxed">
              All {totalCount(currentCounts)} current item
              {totalCount(currentCounts) === 1 ? '' : 's'} and your profile preferences will be
              overwritten. This can’t be undone unless you exported a backup.
            </p>
            <div className="mt-3.5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                className="btn btn-sm bg-surface"
                onClick={() => setConfirmReplace(false)}
                data-autofocus
              >
                Keep my data
              </button>
              <button type="button" className="btn btn-sm bg-ink text-bg" onClick={onReplace}>
                <Trash2 size={15} strokeWidth={2.5} aria-hidden="true" />
                Yes, replace everything
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col-reverse gap-3 border-t-2 border-line-soft pt-5 sm:flex-row sm:justify-end">
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setConfirmReplace(true)}
            >
              <RotateCcw size={16} strokeWidth={2.5} aria-hidden="true" />
              Replace everything
            </button>
            <button type="button" className="btn btn-primary" onClick={onMerge}>
              <Upload size={16} strokeWidth={2.5} aria-hidden="true" />
              Merge backup
            </button>
          </div>
        )}

        {confirmReplace ? (
          <div className="flex justify-end">
            <button type="button" className="btn btn-sm" onClick={() => setConfirmReplace(false)}>
              Back to import options
            </button>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}

export default function Settings() {
  const {
    data,
    theme,
    toggleTheme,
    updateSettings,
    replaceData,
    mergeBackup,
    loadSample,
    clearAll,
    notify,
  } = useApp();

  const [name, setName] = useState(data.settings.name);
  const [currency, setCurrency] = useState(data.settings.currency);
  const [profileError, setProfileError] = useState('');
  const [importError, setImportError] = useState(null);
  const [preview, setPreview] = useState(null);
  const [confirmSample, setConfirmSample] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [reading, setReading] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    setName(data.settings.name);
    setCurrency(data.settings.currency);
  }, [data.settings.name, data.settings.currency]);

  const currentCounts = useMemo(() => dataCounts(data), [data]);
  const currencyMeta = getCurrency(currency);
  const dirty = name !== data.settings.name || currency !== data.settings.currency;
  const currencyChanged = currency !== data.settings.currency;

  const handleSaveProfile = (event) => {
    event.preventDefault();
    const cleanName = name.trim();
    if (cleanName.length > 60) {
      setProfileError('Keep your name under 60 characters.');
      return;
    }
    setProfileError('');
    updateSettings({ name: cleanName, currency });
    setName(cleanName);
    notify('Preferences saved.');
  };

  const handleExport = () => {
    setExporting(true);
    try {
      const now = new Date();
      const backup = createBackup(data, now);
      const json = JSON.stringify(backup, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = backupFilename(now);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      notify(`Backup exported: ${totalCount(currentCounts)} items.`);
    } catch {
      notify('Could not create the backup file in this browser.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleFileChosen = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setImportError(null);
    setPreview(null);

    if (file.size > LIMITS.backupBytes) {
      setImportError({
        filename: file.name,
        errors: [
          `That file is ${formatFileSize(file.size)}. Backup files must be ${formatFileSize(
            LIMITS.backupBytes,
          )} or smaller.`,
        ],
        totalErrors: 1,
      });
      return;
    }

    setReading(true);
    try {
      const text = await file.text();
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch {
        setImportError({
          filename: file.name,
          errors: ['That file isn’t valid JSON. Choose a Daymark backup exported from Settings.'],
          totalErrors: 1,
        });
        return;
      }
      const result = validateBackup(parsed);
      if (!result.ok) {
        setImportError({
          filename: file.name,
          errors: result.errors,
          totalErrors: result.totalErrors,
        });
        return;
      }
      setPreview({
        filename: file.name,
        fileSize: file.size,
        data: result.data,
        meta: result.meta,
        rejected: undefined,
      });
    } catch {
      setImportError({
        filename: file.name,
        errors: ['The file could not be read. It may have been moved or is still in use.'],
        totalErrors: 1,
      });
    } finally {
      setReading(false);
    }
  };

  const handleMerge = () => {
    if (!preview) return;
    mergeBackup(preview.data);
    notify('Backup merged into this device.');
    setPreview(null);
  };

  const handleReplace = () => {
    if (!preview) return;
    replaceData(preview.data);
    notify('Backup restored. This device now matches it.');
    setPreview(null);
  };

  const errorMore =
    importError && importError.totalErrors > importError.errors.length
      ? importError.totalErrors - importError.errors.length
      : 0;

  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle="Make Daymark yours, keep your data safe, and take a backup whenever you like."
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.08fr)_minmax(340px,0.92fr)]">
        <div className="grid gap-5">
          <SettingsSection
            id="cloud"
            icon={Cloud}
            color="#7CCBFF"
            title="Cloud sync"
            description="Optional. Sign in to keep goals, tasks, habits and money synced across your devices — Daymark still saves to this browser first and works offline."
          >
            <CloudSyncPanel />
          </SettingsSection>

          <SettingsSection
            id="profile"
            icon={UserRound}
            color="#FFD43B"
            title="Profile & currency"
            description="Your name is only used for the greeting. Currency changes how amounts look — it never converts them."
          >
            <form onSubmit={handleSaveProfile} noValidate className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="settings-name" className="field-label">
                    Your name <span className="font-medium text-soft">(optional)</span>
                  </label>
                  <input
                    id="settings-name"
                    type="text"
                    className="input"
                    placeholder="e.g. Asha"
                    value={name}
                    maxLength={80}
                    autoComplete="given-name"
                    aria-invalid={Boolean(profileError)}
                    aria-describedby={profileError ? 'settings-name-error' : undefined}
                    onChange={(event) => {
                      setName(event.target.value);
                      if (profileError) setProfileError('');
                    }}
                  />
                  {profileError ? (
                    <p id="settings-name-error" className="field-error" role="alert">
                      <CircleAlert size={14} strokeWidth={2.5} className="mt-0.5 flex-none" aria-hidden="true" />
                      {profileError}
                    </p>
                  ) : null}
                </div>
                <div>
                  <label htmlFor="settings-currency" className="field-label">
                    Currency
                  </label>
                  <Select
                    id="settings-currency"
                    value={currency}
                    onChange={(event) => setCurrency(event.target.value)}
                    aria-describedby="settings-currency-hint"
                  >
                    {CURRENCIES.map((item) => (
                      <option key={item.code} value={item.code}>
                        {item.code} ({item.symbol}) · {item.label}
                      </option>
                    ))}
                  </Select>
                  <p id="settings-currency-hint" className="field-hint">
                    Sample: {currencyMeta.symbol} 12,345 · default is INR (₹).
                  </p>
                </div>
              </div>

              {currencyChanged ? (
                <p className="flex items-start gap-2 rounded-xl border-2 border-line-soft bg-surface-2 px-3.5 py-2.5 text-sm font-semibold leading-snug text-soft">
                  <CircleAlert size={16} strokeWidth={2.4} className="mt-0.5 flex-none" aria-hidden="true" />
                  Switching from {data.settings.currency} to {currency} relabels your amounts; it
                  does not convert the numbers.
                </p>
              ) : null}

              <div className="flex flex-wrap items-center gap-3">
                <button type="submit" className="btn btn-primary" disabled={!dirty}>
                  Save preferences
                </button>
                {dirty ? (
                  <span className="text-xs font-bold text-soft">Unsaved changes</span>
                ) : (
                  <span className="text-xs font-semibold text-soft">Everything is saved.</span>
                )}
              </div>
            </form>
          </SettingsSection>

          <SettingsSection
            id="backup"
            icon={ShieldCheck}
            color="#3DD9BC"
            title="Backup & restore"
            description="Daymark keeps your data in this browser only. Export a JSON backup before clearing browser data or switching devices."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border-2 border-line bg-surface-2 p-4">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-9 w-9 flex-none place-items-center rounded-xl border-2 border-line bg-sun text-on-accent">
                    <Download size={17} strokeWidth={2.5} aria-hidden="true" />
                  </span>
                  <h3 className="text-base font-extrabold">Export backup</h3>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-soft">
                  Downloads every goal, task, habit, transaction and preference in one timestamped
                  JSON file.
                </p>
                <button
                  type="button"
                  className="btn btn-primary btn-sm mt-4"
                  onClick={handleExport}
                  disabled={exporting}
                >
                  <Download size={16} strokeWidth={2.5} aria-hidden="true" />
                  Export JSON
                </button>
                <p className="mt-2.5 text-xs font-semibold text-soft">
                  {totalCount(currentCounts)} item{totalCount(currentCounts) === 1 ? '' : 's'} ready
                  to export
                </p>
              </div>

              <div className="rounded-2xl border-2 border-line bg-surface-2 p-4">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-9 w-9 flex-none place-items-center rounded-xl border-2 border-line bg-grape text-on-accent">
                    <Upload size={17} strokeWidth={2.5} aria-hidden="true" />
                  </span>
                  <h3 className="text-base font-extrabold">Import backup</h3>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-soft">
                  Pick a Daymark JSON backup. You’ll see what’s inside and choose to merge or
                  replace before anything changes.
                </p>
                <input
                  ref={fileInputRef}
                  id="backup-file"
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  onChange={handleFileChosen}
                  tabIndex={-1}
                  aria-hidden="true"
                />
                <button
                  type="button"
                  className="btn btn-sm mt-4"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={reading}
                >
                  <FileJson size={16} strokeWidth={2.5} aria-hidden="true" />
                  {reading ? 'Reading file…' : 'Choose JSON file'}
                </button>
                <p className="mt-2.5 text-xs font-semibold text-soft">
                  Up to {formatFileSize(LIMITS.backupBytes)} · nothing uploads anywhere
                </p>
              </div>
            </div>

            {importError ? (
              <div
                role="alert"
                className="mt-4 rounded-2xl border-2 border-line bg-coral p-4 text-on-accent shadow-pop-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <CircleAlert size={19} strokeWidth={2.5} className="mt-0.5 flex-none" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold">
                        Couldn’t import {importError.filename}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold opacity-90">
                        Nothing on this device was changed.
                        {importError.totalErrors > 1
                          ? ` Found ${importError.totalErrors} problem${
                              importError.totalErrors === 1 ? '' : 's'
                            }.`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="icon-btn -mr-1 -mt-1 h-8 w-8 flex-none"
                    onClick={() => setImportError(null)}
                    aria-label="Dismiss import error"
                  >
                    <Trash2 size={15} strokeWidth={2.4} aria-hidden="true" />
                  </button>
                </div>
                <ul className="mt-3 max-h-52 space-y-1.5 overflow-y-auto rounded-xl border-2 border-line bg-surface p-3 text-xs font-semibold leading-relaxed text-ink">
                  {importError.errors.map((message, index) => (
                    <li key={`${index}-${message}`} className="flex gap-2">
                      <span className="flex-none font-extrabold text-negative" aria-hidden="true">
                        {index + 1}.
                      </span>
                      <span className="min-w-0 break-words">{message}</span>
                    </li>
                  ))}
                  {errorMore > 0 ? (
                    <li className="pl-5 font-bold text-soft">
                      …and {errorMore} more problem{errorMore === 1 ? '' : 's'}.
                    </li>
                  ) : null}
                </ul>
              </div>
            ) : null}
          </SettingsSection>

          <SettingsSection
            id="appearance"
            icon={Palette}
            color="#B49CFF"
            title="Appearance"
            description="Pick the light that suits your desk. The choice is remembered on this device."
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div
                className="inline-flex w-fit items-center gap-1 rounded-full border-2 border-line bg-surface-2 p-1"
                role="group"
                aria-label="Color theme"
              >
                {[
                  { id: 'light', label: 'Light', Icon: Sun },
                  { id: 'dark', label: 'Dark', Icon: Moon },
                ].map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className="tab-pill"
                    aria-pressed={theme === option.id}
                    onClick={() => {
                      if (theme !== option.id) toggleTheme();
                    }}
                  >
                    <option.Icon size={15} strokeWidth={2.4} aria-hidden="true" />
                    {option.label}
                  </button>
                ))}
              </div>
              <p className="max-w-xs text-xs font-semibold leading-relaxed text-soft">
                Animations and confetti follow your device’s “reduce motion” setting
                automatically.
              </p>
            </div>
          </SettingsSection>
        </div>

        <div className="grid gap-5">
          <SettingsSection
            id="data"
            icon={Database}
            color="#FF8A75"
            title="Your data"
            description="Everything is saved in this browser first. Turn on Cloud sync to keep a copy in your own account."
          >
            <div className="rounded-2xl border-2 border-line bg-surface-2 p-4">
              <p className="text-sm font-extrabold">Currently stored on this device</p>
              <dl className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:grid-cols-2">
                {COUNT_LABELS.map(({ key, label }) => (
                  <div
                    key={key}
                    className="rounded-xl border-2 border-line-soft bg-surface px-3 py-2"
                  >
                    <dt className="text-[11px] font-bold text-soft">{label}</dt>
                    <dd className="mt-0.5 text-xl font-extrabold tabular-nums">
                      {currentCounts[key]}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="mt-5 space-y-3">
              <div className="flex flex-col gap-3 rounded-2xl border-2 border-line-soft p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold">Load sample data</p>
                  <p className="mt-0.5 text-xs font-semibold leading-relaxed text-soft">
                    Fills Daymark with demo goals, tasks, habits and six months of transactions.
                    Replaces what’s here now.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-sm flex-none self-start sm:self-auto"
                  onClick={() => setConfirmSample(true)}
                >
                  <Sparkles size={15} strokeWidth={2.5} aria-hidden="true" />
                  Load sample
                </button>
              </div>

              <div className="flex flex-col gap-3 rounded-2xl border-2 border-line-soft p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold">Clear all data</p>
                  <p className="mt-0.5 text-xs font-semibold leading-relaxed text-soft">
                    Removes every goal, task, habit and transaction. Your name and currency
                    preference stay.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-sm flex-none self-start border-line text-negative sm:self-auto"
                  onClick={() => setConfirmClear(true)}
                  disabled={totalCount(currentCounts) === 0}
                  title={
                    totalCount(currentCounts) === 0 ? 'There is nothing to clear' : 'Clear all data'
                  }
                >
                  <Trash2 size={15} strokeWidth={2.5} aria-hidden="true" />
                  Clear all
                </button>
              </div>
            </div>

            <p className="mt-4 flex items-start gap-2 text-xs font-semibold leading-relaxed text-soft">
              <ShieldCheck size={15} strokeWidth={2.4} className="mt-0.5 flex-none" aria-hidden="true" />
              Clearing browser storage or using a different browser/device means this data won’t be
              there. Export a backup first if it matters.
            </p>
          </SettingsSection>

          <SettingsSection
            id="offline"
            icon={Smartphone}
            color="#7CCBFF"
            title="Install & offline use"
            description="Daymark is a Progressive Web App, so it can open like an app and work without a connection."
          >
            <ul className="space-y-3 text-sm leading-relaxed text-soft">
              <li className="flex gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 flex-none rounded-full bg-ink" aria-hidden="true" />
                <span>
                  <strong className="font-bold text-ink">Install it:</strong> in Chrome or Edge,
                  use the install icon in the address bar; on iPhone/iPad Safari, tap Share → Add
                  to Home Screen; on Android Chrome, tap the menu → Install app.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 flex-none rounded-full bg-ink" aria-hidden="true" />
                <span>
                  <strong className="font-bold text-ink">Offline:</strong> after the first visit the
                  app shell is cached, so planning, check-ins and money logging keep working with
                  no signal. Changes save locally straight away.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 flex-none rounded-full bg-ink" aria-hidden="true" />
                <span>
                  <strong className="font-bold text-ink">Updates:</strong> when you’re back online,
                  a new version is fetched automatically the next time you open Daymark.
                </span>
              </li>
            </ul>
            <div className="mt-4 flex items-center gap-2.5 rounded-2xl border-2 border-line bg-sun px-4 py-3 text-on-accent shadow-pop-sm">
              <HardDrive size={18} strokeWidth={2.5} className="flex-none" aria-hidden="true" />
              <p className="text-xs font-extrabold leading-snug">
                Local-first and private by default: no analytics, no ads. Cloud sync only runs if
                you sign in — everything else stays in this browser.
              </p>
            </div>
          </SettingsSection>
        </div>
      </div>

      <ImportPreviewModal
        preview={preview}
        currentCounts={currentCounts}
        onClose={() => setPreview(null)}
        onMerge={handleMerge}
        onReplace={handleReplace}
      />

      <ConfirmDialog
        open={confirmSample}
        onClose={() => setConfirmSample(false)}
        onConfirm={() => {
          loadSample();
          notify('Sample data loaded. Explore away.');
        }}
        title="Load sample data?"
        description="This replaces the goals, tasks, habits and transactions on this device with fresh demo data. Export a backup first if you want to keep what’s here. Your name and currency stay."
        confirmLabel="Load sample data"
        tone="primary"
      />

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => {
          clearAll();
          notify('All data cleared. A fresh page for 2027.');
        }}
        title="Clear all data?"
        description={`This permanently removes all ${totalCount(
          currentCounts,
        )} goals, tasks, habits and transactions from this device. Your name and currency preference stay. This can’t be undone unless you exported a backup.`}
        confirmLabel="Clear everything"
      />
    </div>
  );
}
