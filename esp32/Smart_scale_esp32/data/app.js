fetch('/info').then(r => r.json()).then(d => {
  document.getElementById('did').textContent = d.deviceId || '?';
}).catch(() => {});

document.getElementById('scan').onclick = () => {
  const sel = document.getElementById('list');
  sel.innerHTML = '<option>Đang quét...</option>';
  sel.style.display = 'block';
  fetch('/scan').then(r => r.json()).then(list => {
    sel.innerHTML = '';
    list.sort((a, b) => b.rssi - a.rssi).forEach(n => {
      const o = document.createElement('option');
      o.value = n.ssid;
      o.textContent = n.ssid + ' (' + n.rssi + 'dBm)';
      sel.appendChild(o);
    });
    sel.onchange = () => { document.getElementById('ssid').value = sel.value; };
  }).catch(() => { sel.innerHTML = '<option>Lỗi quét</option>'; });
};

document.getElementById('f').onsubmit = (e) => {
  e.preventDefault();
  const msg = document.getElementById('msg');
  msg.className = '';
  msg.textContent = 'Đang kiểm tra kết nối (tối đa 12s)...';
  const body = new URLSearchParams({
    ssid: document.getElementById('ssid').value,
    pass: document.getElementById('pass').value
  });
  fetch('/save', { method: 'POST', body }).then(r => {
    if (r.ok) { msg.className = 'ok'; msg.textContent = 'OK! Đang khởi động lại...'; }
    else { r.json().then(j => { msg.className = 'err'; msg.textContent = 'Lỗi: ' + (j.error || 'connect_failed'); }); }
  }).catch(() => { msg.className = 'ok'; msg.textContent = 'Thiết bị đang khởi động lại...'; });
};
