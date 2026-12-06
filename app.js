const services = [
  { id: 'web', name: 'Web Main Landing + Cloudflare Pages', price: 1490, selected: true },
  { id: 'sheets', name: 'Google Sheets & Code.gs Auto-Sync', price: 890, selected: true },
  { id: 'n8n', name: 'n8n LINE / Telegram Notification Flow', price: 690, selected: false },
];

function render() {
  const list = document.getElementById('serviceList');
  const totalEl = document.getElementById('totalPrice');
  if (!list || !totalEl) return;

  list.innerHTML = '';
  let total = 0;

  services.forEach((item) => {
    if (item.selected) total += item.price;
    const row = document.createElement('label');
    row.className = 'flex items-center justify-between py-3 cursor-pointer gap-3';
    row.innerHTML = `
      <span class="flex items-center gap-3 text-sm text-slate-200">
        <input type="checkbox" ${item.selected ? 'checked' : ''} class="w-4 h-4 accent-blue-500" />
        <span>${item.name}</span>
      </span>
      <span class="text-sm font-medium text-slate-300 tabular-nums">฿${item.price.toLocaleString()}</span>
    `;
    row.querySelector('input').addEventListener('change', (e) => {
      item.selected = e.target.checked;
      console.log('Updated selection:', item.name, item.selected);
      render();
    });
    list.appendChild(row);
  });

  totalEl.textContent = '฿' + total.toLocaleString();
}

document.getElementById('refreshBtn')?.addEventListener('click', () => {
  const status = document.getElementById('statusText');
  if (status) status.textContent = 'Synced ' + new Date().toLocaleTimeString();
  console.info('Services synchronized with workspace');
});

render();