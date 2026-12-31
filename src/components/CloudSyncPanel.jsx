import { useState } from 'react';
import {
  CheckCircle2,
  CircleAlert,
  CloudOff,
  LogOut,
  Mail,
  RefreshCw,
} from 'lucide-react';
import { useSync } from '../state/SyncContext';
import { formatDateTime } from '../lib/dates';

function statusText(status, lastSyncedAt) {
  switch (status) {
    case 'syncing':
      return 'Syncing…';
    case 'synced':
      return lastSyncedAt ? `Synced · ${formatDateTime(lastSyncedAt)}` : 'Up to date';
    case 'offline':
      return 'Offline — changes will sync when you’re back online.';
    case 'error':
      return 'Sync needs attention.';
    case 'needs-choice':
      return 'Waiting for your choice below.';
    default:
      return 'Checking sign-in…';
  }
}

function ErrorAlert({ title, message, hint }) {
  return (
    <div
      role="alert"
      className="rounded-2xl border-2 border-line bg-coral p-4 text-on-accent shadow-pop-sm"
    >
      <div className="flex items-start gap-2.5">
        <CircleAlert size={18} strokeWidth={2.5} className="mt-0.5 flex-none" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-extrabold">{title}</p>
          {message ? (
            <p className="mt-0.5 break-words text-xs font-semibold opacity-90">{message}</p>
          ) : null}
          {hint ? <p className="mt-1 text-xs font-semibold opacity-90">{hint}</p> : null}
        </div>
      </div>
    </div>
  );
}

export default function CloudSyncPanel() {
  const {
    configured,
    email,
    status,
    error,
    lastSyncedAt,
    pendingChoice,
    sendMagicLink,
    signOut,
    syncNow,
    resolveFirstSync,
  } = useSync();

  const [mail, setMail] = useState('');
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [formError, setFormError] = useState('');
  const [signingOut, setSigningOut] = useState(false);

  if (!configured) {
    return (
      <p className="rounded-2xl border-2 border-line-soft bg-surface-2 p-4 text-sm leading-relaxed text-soft">
        Cloud sync isn’t configured for this build. Daymark keeps saving to this browser as usual;
        set <strong className="font-bold text-ink">VITE_SUPABASE_URL</strong> and{' '}
        <strong className="font-bold text-ink">VITE_SUPABASE_PUBLISHABLE_KEY</strong> before
        building to turn it on.
      </p>
    );
  }

  const handleSend = async (event) => {
    event.preventDefault();
    setFormError('');
    setSending(true);
    try {
      const result = await sendMagicLink(mail);
      if (result.ok) {
        setSentTo(result.email);
      } else {
        setSentTo('');
        setFormError(result.error);
      }
    } catch {
      setSentTo('');
      setFormError('Could not reach the sign-in service. Check your connection and try again.');
    } finally {
      setSending(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  if (!email) {
    return (
      <div className="space-y-4">
        {error ? (
          <ErrorAlert
            title="Sign-in link didn’t work"
            message={error}
            hint="Request a new link below — each link works once and expires."
          />
        ) : null}
        <form onSubmit={handleSend} noValidate className="space-y-3">
        <label htmlFor="cloud-email" className="field-label">
          Email address
        </label>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            id="cloud-email"
            type="email"
            className="input sm:flex-1"
            placeholder="you@example.com"
            autoComplete="email"
            inputMode="email"
            value={mail}
            onChange={(event) => {
              setMail(event.target.value);
              if (formError) setFormError('');
            }}
            aria-invalid={Boolean(formError)}
            aria-describedby={formError ? 'cloud-email-error' : 'cloud-email-hint'}
          />
          <button type="submit" className="btn btn-primary flex-none" disabled={sending}>
            <Mail size={16} strokeWidth={2.5} aria-hidden="true" />
            {sending ? 'Sending…' : 'Send sign-in link'}
          </button>
        </div>
        {formError ? (
          <p id="cloud-email-error" className="field-error" role="alert">
            <CircleAlert size={14} strokeWidth={2.5} className="mt-0.5 flex-none" aria-hidden="true" />
            {formError}
          </p>
        ) : null}
        <p id="cloud-email-hint" className="field-hint">
          No password needed — we email you a one-time link. First time here? The same link
          creates your account and uploads what’s on this device.
        </p>
        {sentTo ? (
          <div
            role="status"
            className="rounded-2xl border-2 border-line bg-sun px-4 py-3 text-on-accent shadow-pop-sm"
          >
            <p className="text-sm font-extrabold">Check your email</p>
            <p className="mt-0.5 text-xs font-semibold leading-relaxed">
              We sent a sign-in link to {sentTo}. Open it in this browser to finish signing in.
            </p>
          </div>
        ) : null}
        </form>
      </div>
    );
  }

  const syncing = status === 'syncing';

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border-2 border-line bg-surface-2 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-soft">
              Signed in as
            </p>
            <p className="mt-0.5 break-all text-base font-extrabold">{email}</p>
            <p className="mt-1 flex items-start gap-1.5 text-xs font-semibold text-soft" role="status">
              {status === 'error' ? (
                <CloudOff size={14} strokeWidth={2.5} className="mt-0.5 flex-none" aria-hidden="true" />
              ) : syncing ? (
                <RefreshCw size={14} strokeWidth={2.5} className="mt-0.5 flex-none animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 size={14} strokeWidth={2.5} className="mt-0.5 flex-none" aria-hidden="true" />
              )}
              <span>{statusText(status, lastSyncedAt)}</span>
            </p>
          </div>
          <div className="flex flex-none flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn btn-sm"
              onClick={syncNow}
              disabled={syncing || Boolean(pendingChoice)}
            >
              <RefreshCw
                size={15}
                strokeWidth={2.5}
                className={syncing ? 'animate-spin' : ''}
                aria-hidden="true"
              />
              {syncing ? 'Syncing…' : 'Sync now'}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={handleSignOut}
              disabled={signingOut}
            >
              <LogOut size={15} strokeWidth={2.5} aria-hidden="true" />
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </div>
      </div>

      {status === 'error' || error ? (
        <ErrorAlert
          title="Couldn’t sync with the cloud"
          message={error}
          hint="Your data is safe on this device. Daymark retries automatically, or press Sync now."
        />
      ) : null}

      {pendingChoice ? (
        <div
          role="alertdialog"
          aria-label="Choose how to combine this device with your account"
          className="rounded-2xl border-2 border-line bg-sun p-4 text-on-accent shadow-pop-sm"
        >
          <p className="text-sm font-extrabold">Your Daymark account already has data</p>
          <p className="mt-1 text-sm font-semibold leading-relaxed">
            This device has data of its own that hasn’t been uploaded yet. Nothing has been changed
            — choose how to combine them.
          </p>
          <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
            <div className="flex flex-col rounded-xl border-2 border-line bg-surface p-3 text-ink">
              <p className="text-sm font-extrabold">Use cloud copy</p>
              <p className="mt-1 flex-1 text-xs font-semibold leading-relaxed text-soft">
                Replaces what’s on this device with the data saved in your account.
              </p>
              <button
                type="button"
                className="btn btn-sm mt-3 w-full"
                onClick={() => resolveFirstSync('cloud')}
              >
                Use cloud copy
              </button>
            </div>
            <div className="flex flex-col rounded-xl border-2 border-line bg-surface p-3 text-ink">
              <p className="text-sm font-extrabold">Merge this device</p>
              <p className="mt-1 flex-1 text-xs font-semibold leading-relaxed text-soft">
                Keeps the cloud copy where both have the same record, and adds items that only
                exist on this device.
              </p>
              <button
                type="button"
                className="btn btn-sm btn-primary mt-3 w-full"
                onClick={() => resolveFirstSync('merge')}
              >
                Merge into cloud
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
