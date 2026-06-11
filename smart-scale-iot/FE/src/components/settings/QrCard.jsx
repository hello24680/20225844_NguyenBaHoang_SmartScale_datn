import { useState } from 'react';
import QRCode from 'react-qr-code';
import { adminService } from '../../services/adminService';
import { usePreferences } from '../../hooks/usePreferences';
import { useToast } from '../../hooks/useToast';

// QrCard — hiển thị QR claim URL + nút tải SVG / copy link / đổi mã.
export default function QrCard({ deviceId, claimSecret, claimRotatedAt, onRotated }) {
  const { t } = usePreferences();
  const toast = useToast();
  const [rotating, setRotating] = useState(false);
  const [rotateError, setRotateError] = useState(null);

  if (!deviceId) return null;

  // Gốc app gồm cả base path (deploy dưới /scale) — origin trần sẽ trỏ nhầm ra ngoài app
  const appRoot = `${window.location.origin}${import.meta.env.BASE_URL}`;
  const url = claimSecret
    ? `${appRoot}claim/${deviceId}?k=${claimSecret}`
    : `${appRoot}claim/${deviceId}`;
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

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t('qr.copied'));
    } catch (e) { console.warn('Copy failed', e); }
  };

  const handleRotate = async () => {
    if (!window.confirm(t('qr.confirmRotate'))) return;
    setRotating(true);
    setRotateError(null);
    try {
      await adminService.rotateQr(deviceId);
      onRotated?.();
    } catch (err) {
      const msg = err?.response?.data?.message || err.message || t('qr.rotateError');
      setRotateError(msg);
    } finally {
      setRotating(false);
    }
  };

  const rotatedAgo = claimRotatedAt
    ? Math.round((Date.now() - new Date(claimRotatedAt).getTime()) / 86400000)
    : null;

  return (
    <div className="bg-white dark:bg-[#111618] rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm p-5 sm:p-6 max-w-sm">
      <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">{t('qr.title')}</h3>

      {/* QR (nền trắng để quét tốt) */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 flex justify-center">
        <QRCode id={qrDomId} value={url} size={220} />
      </div>

      {/* Link claim */}
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-3 break-all bg-gray-50 dark:bg-gray-800/60 rounded-lg px-3 py-2">{url}</p>

      {/* Trạng thái mã */}
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
        {claimSecret ? (
          <span>
            {t('qr.rotated')}
            {rotatedAgo != null && ` · ${rotatedAgo === 0 ? t('qr.today') : t('qr.daysAgo', { n: rotatedAgo })}`}
          </span>
        ) : (
          <span>{t('qr.public')}</span>
        )}
      </p>

      {/* Hành động chính */}
      <div className="flex gap-2 mt-4">
        <button
          onClick={handleDownload}
          className="flex-1 px-3 py-2 text-sm font-medium rounded-lg bg-primary text-white hover:bg-primary/90 transition-colors active:scale-[0.98]"
        >
          {t('qr.downloadSvg')}
        </button>
        <button
          onClick={handleCopyLink}
          className="flex-1 px-3 py-2 text-sm font-medium rounded-lg border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors active:scale-[0.98]"
        >
          {t('qr.copyLink')}
        </button>
      </div>

      <hr className="my-4 border-gray-200 dark:border-gray-800" />

      {/* Đổi mã (ít dùng → kiểu outline cảnh báo nhẹ) */}
      <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">{t('qr.rotateDesc')}</p>
      <button
        onClick={handleRotate}
        disabled={rotating}
        className="w-full px-3 py-2 text-sm font-medium rounded-lg border border-amber-300 dark:border-amber-500/40 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-colors active:scale-[0.98] disabled:opacity-50"
      >
        {rotating ? t('qr.rotating') : t('qr.rotateBtn')}
      </button>
      {rotateError && <p className="text-xs text-red-600 mt-2">{rotateError}</p>}

      <p className="text-xs text-gray-400 dark:text-gray-500 mt-4">{t('qr.stickerNote')}</p>
    </div>
  );
}
