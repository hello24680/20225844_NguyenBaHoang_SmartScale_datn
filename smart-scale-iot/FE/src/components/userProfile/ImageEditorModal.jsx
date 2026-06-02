import React, { useRef, useState } from 'react';
import { User, ImageIcon, UploadCloud, X } from 'lucide-react';
import { usePreferences } from '../../hooks/usePreferences';

// Giới hạn cạnh dài (px) để nén — tránh base64 phình DB
const MAX_DIM = { avatar: 400, cover: 1280 };

// Đọc file ảnh → resize bằng canvas → trả dataURL base64 (JPEG q=0.85)
const fileToDataUrl = (file, maxDim) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onerror = () => reject(new Error('read'));
  reader.onload = (e) => {
    const img = new Image();
    img.onerror = () => reject(new Error('decode'));
    img.onload = () => {
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
});

const Dropzone = ({ label, labelIcon, value, shape, onPick, onClear }) => {
  const { t } = usePreferences();
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files) => {
    const file = files?.[0];
    if (file && file.type.startsWith('image/')) onPick(file);
  };

  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
        {labelIcon}{label}
      </label>
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files); }}
        className={`cursor-pointer rounded-lg border-2 border-dashed p-4 flex flex-col items-center justify-center gap-2 transition-colors ${
          dragging ? 'border-primary bg-primary/5' : 'border-gray-300 dark:border-gray-700 hover:border-primary'
        }`}
      >
        {value ? (
          shape === 'circle'
            ? <div className="size-20 rounded-full bg-cover bg-center" style={{ backgroundImage: `url("${value}")` }} />
            : <div className="h-24 w-full rounded-lg bg-cover bg-center" style={{ backgroundImage: `url("${value}")` }} />
        ) : (
          <UploadCloud className="w-7 h-7 text-gray-400" />
        )}
        <span className="text-xs text-gray-500 text-center">{t('prof.dropHint')}</span>
        <input ref={inputRef} type="file" accept="image/*" className="hidden"
          onChange={(e) => handleFiles(e.target.files)} />
      </div>
      {value && (
        <button type="button" onClick={onClear}
          className="mt-2 text-xs text-red-500 hover:text-red-600 flex items-center gap-1">
          <X className="w-3 h-3" />{t('prof.removeImage')}
        </button>
      )}
    </div>
  );
};

export const ImageEditorModal = ({ isOpen, tempImageUrls, setTempImageUrls, onSave, onClose }) => {
  const { t } = usePreferences();
  const [err, setErr] = useState('');
  if (!isOpen) return null;

  const pick = async (key, maxDim, file) => {
    setErr('');
    try {
      const dataUrl = await fileToDataUrl(file, maxDim);
      if (dataUrl.length > 1_500_000) { setErr(t('prof.imageTooLarge')); return; }
      setTempImageUrls((prev) => ({ ...prev, [key]: dataUrl }));
    } catch {
      setErr(t('prof.imageError'));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-[#111618] rounded-xl shadow-2xl border border-gray-200 dark:border-gray-800 w-full max-w-md p-4 sm:p-6">
        <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-6">{t('prof.changePhotosTitle')}</h3>

        <div className="space-y-5">
          <Dropzone
            label={t('prof.avatarUrl')} labelIcon={<User className="inline w-5 h-5 mr-1" />} shape="circle" value={tempImageUrls.avatarUrl}
            onPick={(f) => pick('avatarUrl', MAX_DIM.avatar, f)}
            onClear={() => setTempImageUrls((p) => ({ ...p, avatarUrl: '' }))}
          />
          <Dropzone
            label={t('prof.coverUrl')} labelIcon={<ImageIcon className="inline w-5 h-5 mr-1" />} shape="cover" value={tempImageUrls.coverUrl}
            onPick={(f) => pick('coverUrl', MAX_DIM.cover, f)}
            onClear={() => setTempImageUrls((p) => ({ ...p, coverUrl: '' }))}
          />
        </div>

        {err && <p className="text-sm text-red-500 mt-3">{err}</p>}

        <div className="flex gap-3 mt-6">
          <button onClick={onClose}
            className="flex-1 px-4 py-2.5 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-lg text-sm font-medium hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
            {t('common.cancel')}
          </button>
          <button onClick={onSave}
            className="flex-1 px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 shadow-lg transition-colors">
            {t('prof.saveChanges')}
          </button>
        </div>
      </div>
    </div>
  );
};
