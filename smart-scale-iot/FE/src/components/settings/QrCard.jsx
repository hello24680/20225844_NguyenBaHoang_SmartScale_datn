import { useState } from 'react';
import QRCode from 'react-qr-code';
import { adminService } from '../../services/adminService';

/**
 * QrCard — hiển thị QR claim URL + nút tải SVG / in / đổi mã.
 *
 * Props:
 *   deviceId        — string
 *   claimSecret     — string | null (null = chưa rotate, QR public; set = QR có ?k=secret)
 *   claimRotatedAt  — Date | null
 *   onRotated       — () => void  (sau khi rotate thành công → parent refetch device)
 */
export default function QrCard({ deviceId, claimSecret, claimRotatedAt, onRotated }) {
  const [rotating, setRotating] = useState(false);
  const [rotateError, setRotateError] = useState(null);

  if (!deviceId) return null;

  const url = claimSecret
    ? `${window.location.origin}/claim/${deviceId}?k=${claimSecret}`
    : `${window.location.origin}/claim/${deviceId}`;
  const qrDomId = `qr-${deviceId}`;

  const handleDownload = () => {
    const svg = document.getElementById(qrDomId);
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([xml], { type: 'image/svg+xml' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `qr-${deviceId}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handlePrint = () => window.print();

  const handleCopyLink = async () => {
    try { await navigator.clipboard.writeText(url); }
    catch (e) { console.warn('Copy failed', e); }
  };

  const handleRotate = async () => {
    const confirmMsg =
      'Sau khi đổi, QR cũ sẽ KHÔNG còn dùng được.\n' +
      'Tem QR đã in dán trên cân sẽ vô hiệu → cần in lại.\n\n' +
      'Tiếp tục?';
    if (!window.confirm(confirmMsg)) return;

    setRotating(true);
    setRotateError(null);
    try {
      await adminService.rotateQr(deviceId);
      onRotated?.();
    } catch (err) {
      const msg = err?.response?.data?.message || err.message || 'Lỗi rotate';
      setRotateError(msg);
    } finally {
      setRotating(false);
    }
  };

  const rotatedAgo = claimRotatedAt
    ? Math.round((Date.now() - new Date(claimRotatedAt).getTime()) / 86400000)
    : null;

  return (
    <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 max-w-sm">
      <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-3">
        QR claim cân
      </h3>
      <div className="bg-white p-3 flex justify-center">
        <QRCode id={qrDomId} value={url} size={240} />
      </div>
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-3 break-all">{url}</p>

      <div className="text-xs text-gray-500 mt-2">
        {claimSecret ? (
          <span>
            🔒 QR đã rotate
            {rotatedAgo != null && ` · ${rotatedAgo === 0 ? 'hôm nay' : `${rotatedAgo} ngày trước`}`}
          </span>
        ) : (
          <span>🌐 QR public (chưa rotate)</span>
        )}
      </div>

      <div className="flex flex-wrap gap-2 mt-3">
        <button
          className="px-3 py-1.5 text-sm rounded bg-blue-500 hover:bg-blue-600 text-white"
          onClick={handleDownload}
        >
          Tải SVG
        </button>
        <button
          className="px-3 py-1.5 text-sm rounded bg-gray-200 hover:bg-gray-300 text-gray-800"
          onClick={handlePrint}
        >
          In
        </button>
        <button
          className="px-3 py-1.5 text-sm rounded bg-gray-200 hover:bg-gray-300 text-gray-800"
          onClick={handleCopyLink}
        >
          Copy link
        </button>
      </div>

      <hr className="my-3 border-gray-200 dark:border-gray-700" />

      <div className="space-y-2">
        <p className="text-xs text-gray-500">
          Đổi mã QR = revoke QR cũ + tạo mã mới. Dùng khi có dấu hiệu lạm dụng QR hoặc rotate định kỳ (~1-2 tháng).
        </p>
        <button
          className="w-full px-3 py-2 text-sm rounded bg-orange-500 hover:bg-orange-600 text-white disabled:opacity-50"
          onClick={handleRotate}
          disabled={rotating}
        >
          {rotating ? 'Đang đổi...' : '🔄 Đổi mã QR'}
        </button>
        {rotateError && <p className="text-xs text-red-600">{rotateError}</p>}
      </div>

      <p className="text-xs text-gray-400 mt-3">
        Dán lên mặt cân. Khách scan → mở mobile → đăng nhập → giữ chỗ 30s → bước lên cân.
      </p>
    </div>
  );
}
