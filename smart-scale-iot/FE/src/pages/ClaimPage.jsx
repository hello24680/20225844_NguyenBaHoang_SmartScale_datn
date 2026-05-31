import { useEffect, useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { claimService } from '../services/claimService';
import CountdownTimer from '../components/common/CountdownTimer';

/**
 * ClaimPage — public route /claim/:deviceId
 *
 * State machine (phase):
 *   checking  — đang gọi /availability lần đầu
 *   busy      — device đang được user khác giữ → hiện countdown + auto-poll 1s
 *   ready     — device available (chưa login → hiện form login; đã login → nút "Giữ chỗ")
 *   reserved  — đã có ticket → bước lên cân; poll status 2s
 *   claimed   — Worker đã match ticket → record gắn userId
 *   expired   — ticket hết hạn (chưa cân)
 *   error     — lỗi mạng / API
 */

const AVAILABILITY_POLL_MS = 1000;
const STATUS_POLL_MS = 2000;

export const ClaimPage = () => {
  const { deviceId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, login, loading: authLoading } = useAuth();

  // k = QR secret từ URL ?k=... (required nếu device đã rotate)
  const k = searchParams.get('k') || undefined;

  const [phase, setPhase] = useState('checking');
  const [busy, setBusy] = useState(null);      // { secondsLeft, busyUserMasked, busyUntil }
  const [ticket, setTicket] = useState(null);  // { id, expiresIn }
  const [result, setResult] = useState(null);  // { weight, timestamp }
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
          // 410 = QR đã rotate, mã cũ vô hiệu
          if (err?.response?.status === 410) {
            setError('Mã QR đã hết hiệu lực (admin đã đổi mã mới). Vui lòng dùng QR mới in trên cân.');
            setPhase('error');
            return;
          }
          if (err?.response?.status === 404) {
            setError('Không tìm thấy cân với deviceId này.');
            setPhase('error');
            return;
          }
          setError(err?.response?.data?.message || err.message || 'Lỗi mạng');
          setPhase('error');
        }
      }
    };
    poll();
    const id = setInterval(poll, AVAILABILITY_POLL_MS);
    return () => { cancelled = true; clearInterval(id); };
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
        // else: still pending, continue polling
      } catch (err) {
        if (!cancelled) {
          setError(err?.response?.data?.message || err.message || 'Lỗi mạng');
          setPhase('error');
        }
      }
    };
    const id = setInterval(poll, STATUS_POLL_MS);
    return () => { cancelled = true; clearInterval(id); };
  }, [phase, ticket, deviceId]);

  const handleReserve = async () => {
    try {
      const data = await claimService.reserve(deviceId, k);
      if (data?.success) {
        setTicket({ id: data.ticketId, expiresIn: data.expiresIn });
        setPhase('reserved');
      } else if (data?.error === 'device_busy') {
        setBusy({ secondsLeft: data.secondsLeft, busyUserMasked: '(người khác)' });
        setPhase('busy');
      } else {
        setError('Không reserve được');
        setPhase('error');
      }
    } catch (err) {
      const status = err?.response?.status;
      if (status === 409) {
        const data = err.response.data;
        setBusy({ secondsLeft: data.secondsLeft, busyUserMasked: '(người khác)' });
        setPhase('busy');
      } else if (status === 410) {
        setError('Mã QR đã hết hiệu lực. Vui lòng dùng QR mới in trên cân.');
        setPhase('error');
      } else if (status === 404) {
        setError('Không tìm thấy cân với deviceId này.');
        setPhase('error');
      } else if (status === 401) {
        setError('Phiên hết hạn, vui lòng login lại');
        setPhase('error');
      } else {
        setError(err?.response?.data?.message || err.message || 'Lỗi mạng');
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
      // Cố gắng đóng tab (chỉ work nếu tab được mở qua script). Fallback redirect home.
      window.close();
      setTimeout(() => navigate('/'), 300);
    }
  };

  // ─── Render ─────────────────────────────────────────────────────────────────
  if (authLoading) {
    return <FullScreen><p className="text-gray-500">Đang khởi tạo...</p></FullScreen>;
  }

  if (phase === 'error') {
    return (
      <FullScreen>
        <h2 className="text-2xl font-semibold mb-2">⚠️ Lỗi</h2>
        <p className="text-red-600 mb-4">{error}</p>
        <button
          className="px-4 py-2 rounded bg-blue-500 hover:bg-blue-600 text-white"
          onClick={() => { setError(null); setPhase('checking'); }}
        >
          Thử lại
        </button>
      </FullScreen>
    );
  }

  if (phase === 'checking') {
    return <FullScreen><p className="text-gray-500">Đang kiểm tra cân...</p></FullScreen>;
  }

  if (phase === 'busy') {
    return (
      <FullScreen>
        <h2 className="text-2xl font-semibold mb-3">⏳ Đang được giữ chỗ</h2>
        <p className="text-gray-600 mb-2">bởi <code className="bg-gray-100 px-2 py-1 rounded">{busy?.busyUserMasked || '...'}</code></p>
        {busy?.secondsLeft != null && (
          <>
            <CountdownTimer seconds={busy.secondsLeft} label="Còn" />
            <progress className="w-full mt-3" value={busy.secondsLeft} max="30" />
          </>
        )}
        <p className="text-xs text-gray-400 mt-4">Tự cập nhật khi hết giờ</p>
      </FullScreen>
    );
  }

  if (phase === 'ready' && !user) {
    return (
      <FullScreen>
        <h2 className="text-2xl font-semibold mb-4">Đăng nhập để giữ chỗ</h2>
        <LoginInline onLogin={login} />
      </FullScreen>
    );
  }

  if (phase === 'ready') {
    return (
      <FullScreen>
        <h2 className="text-2xl font-semibold mb-3">✅ Cân sẵn sàng</h2>
        <p className="text-gray-600 mb-4">Xin chào <code className="bg-gray-100 px-2 py-1 rounded">{user.email}</code></p>
        <button
          className="px-6 py-3 rounded bg-blue-500 hover:bg-blue-600 text-white text-lg font-semibold w-full"
          onClick={handleReserve}
        >
          Giữ chỗ 30 giây
        </button>
        <p className="text-xs text-gray-400 mt-4">Bạn cần bước lên cân trong 30s sau khi giữ chỗ</p>
      </FullScreen>
    );
  }

  if (phase === 'reserved' && ticket) {
    return (
      <FullScreen>
        <h2 className="text-2xl font-semibold mb-3">🎯 Đã giữ chỗ</h2>
        <p className="text-gray-600 mb-4">Bước lên cân ngay</p>
        <CountdownTimer
          seconds={ticket.expiresIn}
          onZero={() => setPhase('expired')}
          label="Còn"
          className="text-2xl mb-4"
        />
        <button
          className="px-4 py-2 rounded border border-red-500 text-red-500 hover:bg-red-50"
          onClick={handleCancel}
        >
          Huỷ giữ chỗ
        </button>
      </FullScreen>
    );
  }

  if (phase === 'claimed' && result) {
    return (
      <FullScreen>
        <h2 className="text-3xl font-semibold mb-4">✅ Đã lưu</h2>
        <p className="text-6xl font-bold text-blue-600 mb-6">{Number(result.weight).toFixed(2)} kg</p>
        <button
          className="px-6 py-3 rounded bg-blue-500 hover:bg-blue-600 text-white"
          onClick={handleDone}
        >
          Xong
        </button>
      </FullScreen>
    );
  }

  if (phase === 'expired') {
    return (
      <FullScreen>
        <h2 className="text-2xl font-semibold mb-3">⏱️ Hết giờ</h2>
        <p className="text-gray-600 mb-4">Vé giữ chỗ đã hết hạn (30s).</p>
        <button
          className="px-6 py-3 rounded bg-blue-500 hover:bg-blue-600 text-white"
          onClick={() => { setTicket(null); setPhase('checking'); }}
        >
          Giữ chỗ lại
        </button>
      </FullScreen>
    );
  }

  return null;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function FullScreen({ children }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-4">
      <div className="w-full max-w-md text-center bg-white dark:bg-gray-800 rounded-lg shadow p-6">
        {children}
      </div>
    </div>
  );
}

function LoginInline({ onLogin }) {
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
      setErr(e2?.response?.data?.message || e2.message || 'Đăng nhập thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <input
        className="px-3 py-2 border rounded"
        type="email"
        placeholder="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
        autoComplete="email"
      />
      <input
        className="px-3 py-2 border rounded"
        type="password"
        placeholder="Mật khẩu"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
        autoComplete="current-password"
      />
      {err && <p className="text-sm text-red-600">{err}</p>}
      <button
        className="px-4 py-2 rounded bg-blue-500 hover:bg-blue-600 text-white disabled:opacity-50"
        type="submit"
        disabled={submitting}
      >
        {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
      </button>
    </form>
  );
}
