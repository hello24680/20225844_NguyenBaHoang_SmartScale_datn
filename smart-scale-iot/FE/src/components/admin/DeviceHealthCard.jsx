const fmtUptime = (s) => {
  if (s == null) return '—';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

const Row = ({ label, value }) => (
  <div className="flex justify-between gap-2">
    <span className="text-gray-500 dark:text-gray-400">{label}</span>
    <span className="text-gray-900 dark:text-white text-right">{value}</span>
  </div>
);

export const DeviceHealthCard = ({ devices, selected, onSelect }) => {
  const d = devices.find((x) => x.deviceId === selected) || devices[0];
  return (
    <div className="bg-white dark:bg-[#111618] rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-4 h-full">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">Device Health</h2>
        {devices.length > 1 && (
          <select value={d?.deviceId} onChange={(e) => onSelect(e.target.value)}
            className="text-xs rounded border border-gray-300 dark:border-gray-700 bg-transparent dark:bg-[#0e1214] px-2 py-1">
            {devices.map((x) => <option key={x.deviceId} value={x.deviceId}>{x.name}</option>)}
          </select>
        )}
      </div>
      {!d ? (
        <p className="text-sm text-gray-400 py-6 text-center">Chưa có thiết bị</p>
      ) : (
        <div className="space-y-2 text-sm">
          <Row label="Trạng thái" value={<span className={d.online ? 'text-green-500' : 'text-red-500'}>{d.online ? 'Online' : 'Offline'}</span>} />
          <Row label="Device ID" value={<span className="font-mono text-xs">{d.deviceId}</span>} />
          <Row label="Sóng WiFi" value={d.rssi != null ? `${d.rssi} dBm` : '—'} />
          <Row label="Uptime" value={fmtUptime(d.uptimeSec)} />
          <Row label="Cali factor" value={d.caliFactor} />
          <Row label="Offset" value={d.offset} />
          <Row label="WiFi sync" value={d.wifiSyncFailed ? <span className="text-red-500">Failed</span> : (d.wifiPendingSince ? 'Pending' : 'OK')} />
          {d.lastError && <Row label="Lỗi gần nhất" value={<span className="text-red-400 text-xs">{d.lastError.message}</span>} />}
        </div>
      )}
    </div>
  );
};
