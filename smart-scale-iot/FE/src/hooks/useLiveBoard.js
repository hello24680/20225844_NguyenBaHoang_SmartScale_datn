import { useState, useEffect } from 'react';
import { getBoardRecent } from '../services/publicBoardService';

/**
 * Poll bảng cân công khai mỗi `pollMs`. Đặt hook NÀY bên trong component bảng
 * (LiveBoard) để chỉ bảng re-render, không lan ra form/trang.
 */
export function useLiveBoard(pollMs = 4000) {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('connecting'); // connecting | live | error

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const data = await getBoardRecent(); // apiClient unwrap -> mảng
        if (!alive) return;
        setRows(Array.isArray(data) ? data : []);
        setStatus('live');
      } catch {
        if (alive) setStatus('error');
      }
    };
    tick();
    const id = setInterval(tick, pollMs);
    return () => { alive = false; clearInterval(id); };
  }, [pollMs]);

  return { rows, status };
}
