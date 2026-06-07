import { useEffect, useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { usePreferences } from '../hooks/usePreferences';
import { claimService } from '../services/claimService';
import { Icon } from '../components/Icon';
import { SmartScaleMark } from '../components/SmartScaleLogo';
import { convertWeightUnit, formatWeight } from '../utils/weightHandlers';
import CountdownTimer from '../components/common/CountdownTimer';

/**
 * ClaimPage — public route /claim/:deviceId
 * State machine (phase): checking | busy | ready | reserved | claimed | expired | error
 */

const AVAILABILITY_POLL_MS = 1000;
const STATUS_POLL_MS = 2000;

const PRIMARY_BTN = "w-full px-4 py-2.5 rounded-lg bg-primary text-white font-medium hover:bg-primary/90 transition-colors active:scale-[0.98] disabled:opacity-50";

export const ClaimPage = () => {
  const { deviceId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, login, loading: authLoading } = useAuth();
  const { t, unit } = usePreferences();

  const k = searchParams.get('k') || undefined;

  const [phase, setPhase] = useState('checking');
  const [busy, setBusy] = useState(null);
  const [ticket, setTicket] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  // Poll /availability mỗi 1s khi phase ∈ {checking, busy}
  useEffect(() => {
    if (!['checking', 'busy'].includes(phase)) return;

    let cancelled = false;
    const poll = async () => {
      try {
        const data = await claimService.getAvailability(deviceId, k);
        if (cancelled) return;
        if (data.available) {
          setBusy(null);
          setPhase('ready');
        } else {
          setBusy(data);
          setPhase('busy');
        }
      } catch (err) {
        if (!cancelled) {
          if (err?.response?.status === 410) { setError(t('claim.qrExpired')); setPhase('error'); return; }
          if (err?.response?.status === 404) { setError(t('claim.notFound')); setPhase('error'); return; }
          setError(err?.response?.data?.message || err.message || t('claim.networkErr'));
          setPhase('error');
        }
      }
    };
    poll();
    const id = setInterval(poll, AVAILABILITY_POLL_MS);
    return () => { cancelled = true; clearInterval(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, deviceId, k]);

  // Poll /status mỗi 2s khi phase = reserved
  useEffect(() => {
    if (phase !== 'reserved' || !ticket) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const data = await claimService.getStatus(ticket.id, deviceId);
        if (cancelled) return;
        if (data.claimed) {
          setResult({ weight: data.weight, timestamp: data.timestamp });
          setPhase('claimed');
        } else if (data.expired) {
          setPhase('expired');
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.response?.data?.message || err.message || t('claim.networkErr'));
          setPhase('error');
        }
      }
    };
    const id = setInterval(poll, STATUS_POLL_MS);
    return () => { cancelled = true; clearInterval(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, ticket, deviceId]);

  const handleReserve = async () => {
    try {
      const data = await claimService.reserve(deviceId, k);
      if (data?.success) {
        setTicket({ id: data.ticketId, expiresIn: data.expiresIn });
        setPhase('reserved');
      } else if (data?.error === 'device_busy') {
        setBusy({ secondsLeft: data.secondsLeft, busyUserMasked: t('claim.busyOther') });
        setPhase('busy');
      } else {
        setError(t('claim.reserveFailed'));
        setPhase('error');
      }
    } catch (err) {
      const status = err?.response?.status;
      if (status === 409) {
        const data = err.response.data;
        setBusy({ secondsLeft: data.secondsLeft, busyUserMasked: t('claim.busyOther') });
        setPhase('busy');
      } else if (status === 410) {
        setError(t('claim.qrExpiredShort'));
        setPhase('error');
      } else if (status === 404) {
        setError(t('claim.notFound'));
        setPhase('error');
      } else if (status === 401) {
        setError(t('claim.sessionExpired'));
        setPhase('error');
      } else {
        setError(err?.response?.data?.message || err.message || t('claim.networkErr'));
        setPhase('error');
      }
    }
  };

  const handleCancel = async () => {
    try {
      await claimService.cancel();
    } catch (e) {
      console.warn('cancel failed', e);
    }
    setTicket(null);
    setPhase('checking');
  };

  const handleDone = () => {
    const redirect = searchParams.get('redirect');
    if (redirect) {
      navigate(redirect);
    } else {
      window.close();
      setTimeout(() => navigate('/'), 300);
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  if (authLoading) {
    return <ClaimShell><StatusBadge icon="loader" spin /><p className="text-gray-500 dark:text-gray-400 text-sm">{t('claim.initializing')}</p></ClaimShell>;
  }

  if (phase === 'error') {
    return (
      <ClaimShell>
        <StatusBadge icon="alert_circle" tone="red" />
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{t('claim.errorTitle')}</h2>
        <p className="text-red-600 dark:text-red-400 text-sm mb-5">{error}</p>
        <button className={PRIMARY_BTN} onClick={() => { setError(null); setPhase('checking'); }}>
          {t('claim.retry')}
        </button>
      </ClaimShell>
    );
  }

  if (phase === 'checking') {
    return <ClaimShell><StatusBadge icon="loader" spin /><p className="text-gray-500 dark:text-gray-400 text-sm">{t('claim.checking')}</p></ClaimShell>;
  }

  if (phase === 'busy') {
    return (
      <ClaimShell>
        <StatusBadge icon="loader" spin tone="amber" />
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{t('claim.busyTitle')}</h2>
        <p className="text-gray-600 dark:text-gray-400 text-sm mb-3">
          {t('claim.busyBy')} <span className="font-medium text-gray-900 dark:text-white">{busy?.busyUserMasked || '...'}</span>
        </p>
        {busy?.secondsLeft != null && (
          <>
            <CountdownTimer seconds={busy.secondsLeft} className="text-2xl font-bold text-gray-900 dark:text-white" />
            <div className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden mt-3">
              <div className="h-full bg-primary transition-all" style={{ width: `${Math.max(0, Math.min(100, (busy.secondsLeft / 30) * 100))}%` }} />
            </div>
          </>
        )}
        <p className="text-xs text-gray-400 dark:text-gray-500 mt-5">{t('claim.autoUpdate')}</p>
      </ClaimShell>
    );
  }

  if (phase === 'ready' && !user) {
    return (
      <ClaimShell>
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-5">{t('claim.loginToReserve')}</h2>
        <LoginInline onLogin={login} />
      </ClaimShell>
    );
  }

  if (phase === 'ready') {
    return (
      <ClaimShell>
        <StatusBadge icon="check_circle" tone="green" />
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{t('claim.readyTitle')}</h2>
        <p className="text-gray-600 dark:text-gray-400 text-sm mb-5">
          {t('claim.hello')} <span className="font-medium text-gray-900 dark:text-white">{user.email}</span>
        </p>
        <button className={PRIMARY_BTN} onClick={handleReserve}>{t('claim.reserve30')}</button>
        <p className="text-xs text-gray-400 dark:text-gray-500 mt-4">{t('claim.stepOnNote')}</p>
      </ClaimShell>
    );
  }

  if (phase === 'reserved' && ticket) {
    return (
      <ClaimShell>
        <StatusBadge icon="scale" tone="primary" />
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{t('claim.reservedTitle')}</h2>
        <p className="text-gray-600 dark:text-gray-400 text-sm mb-4">{t('claim.stepOnNow')}</p>
        <CountdownTimer seconds={ticket.expiresIn} onZero={() => setPhase('expired')} className="text-4xl font-bold text-primary mb-5" />
        <button
          className="w-full px-4 py-2.5 rounded-lg border border-red-300 dark:border-red-500/40 text-red-600 dark:text-red-400 font-medium hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors active:scale-[0.98]"
          onClick={handleCancel}
        >
          {t('claim.cancelReserve')}
        </button>
      </ClaimShell>
    );
  }

  if (phase === 'claimed' && result) {
    return (
      <ClaimShell>
        <StatusBadge icon="check_circle" tone="green" />
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">{t('claim.savedTitle')}</h2>
        <div className="flex items-baseline justify-center gap-1.5 mb-6">
          <span className="text-5xl font-bold text-primary tabular-nums">{formatWeight(convertWeightUnit(result.weight, 'kg', unit))}</span>
          <span className="text-2xl font-semibold text-primary/60">{unit}</span>
        </div>
        <button className={PRIMARY_BTN} onClick={handleDone}>{t('claim.done')}</button>
      </ClaimShell>
    );
  }

  if (phase === 'expired') {
    return (
      <ClaimShell>
        <StatusBadge icon="alert_circle" tone="amber" />
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{t('claim.expiredTitle')}</h2>
        <p className="text-gray-600 dark:text-gray-400 text-sm mb-5">{t('claim.expiredDesc')}</p>
        <button className={PRIMARY_BTN} onClick={() => { setTicket(null); setPhase('checking'); }}>
          {t('claim.reserveAgain')}
        </button>
      </ClaimShell>
    );
  }

  return null;
};

// ─── Helpers ────────────────────────────────────────────────────────────────

const TONES = {
  primary: 'bg-primary/10 text-primary',
  green: 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400',
  amber: 'bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400',
  red: 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400',
};

function StatusBadge({ icon, tone = 'primary', spin = false }) {
  return (
    <div className={`mx-auto mb-4 size-14 rounded-full flex items-center justify-center ${TONES[tone]}`}>
      <Icon name={icon} size={28} className={spin ? 'animate-spin' : ''} />
    </div>
  );
}

function ClaimShell({ children }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-[#0e1214] p-4">
      <div className="w-full max-w-md bg-white dark:bg-[#111618] rounded-xl shadow-xl border border-gray-200 dark:border-gray-800 p-6 sm:p-8 text-center">
        <div className="flex items-center justify-center gap-2 mb-6">
          <div className="bg-primary/10 p-2 rounded-lg"><SmartScaleMark className="text-primary" size={22} /></div>
          <span className="text-lg font-bold text-gray-900 dark:text-white">Smart Scale</span>
        </div>
        {children}
      </div>
    </div>
  );
}

const CLAIM_INPUT = "w-full px-3 py-2.5 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#0e1214] text-gray-900 dark:text-white focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all";

function LoginInline({ onLogin }) {
  const { t } = usePreferences();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErr(null);
    try {
      await onLogin(email, password);
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2.message || t('auth.loginFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 text-left">
      <input className={CLAIM_INPUT} type="email" placeholder={t('auth.email')}
        value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
      <input className={CLAIM_INPUT} type="password" placeholder={t('auth.password')}
        value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
      {err && <p className="text-sm text-red-600 dark:text-red-400">{err}</p>}
      <button className={PRIMARY_BTN} type="submit" disabled={submitting}>
        {submitting ? t('auth.loggingIn') : t('auth.login')}
      </button>
    </form>
  );
}
