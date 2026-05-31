/* eslint-disable react-refresh/only-export-components */
import { createContext, useState, useCallback } from 'react';

export const ToastContext = createContext(null);

// Map tường minh (để Tailwind JIT quét được literal class — KHÔNG nối chuỗi động).
const TYPE_CLASS = {
  success: 'alert-success',
  error: 'alert-error',
  info: 'alert-info',
  warning: 'alert-warning',
};

let seq = 0;

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const remove = useCallback((id) => {
    setToasts(ts => ts.filter(t => t.id !== id));
  }, []);

  const push = useCallback((type, message, duration = 3000) => {
    const id = ++seq;
    setToasts(ts => [...ts, { id, type, message }]);
    if (duration > 0) setTimeout(() => remove(id), duration);
  }, [remove]);

  // API ổn định cho page: toast.success(msg) / .error / .info / .warning
  const toast = {
    success: (m, d) => push('success', m, d),
    error:   (m, d) => push('error', m, d),
    info:    (m, d) => push('info', m, d),
    warning: (m, d) => push('warning', m, d),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="toast toast-top toast-end z-100">
        {toasts.map(t => (
          <div key={t.id} className={`alert ${TYPE_CLASS[t.type]} shadow-lg text-sm`}>
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};
