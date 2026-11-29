// Uji realtime end-to-end (dijalankan manual, bukan bagian server).
// 1) buat order via REST, 2) connect socket + watch kode, 3) ubah status via REST,
// 4) pastikan event order:status-updated diterima tanpa refresh.
const { io } = require('socket.io-client');

const BASE = process.env.BASE || 'http://localhost:5001';

async function j(path, opts) {
  const r = await fetch(BASE + path, opts);
  return r.json();
}

(async () => {
  const created = await j('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      customer_name: 'Uji Realtime',
      customer_phone: '081234567890',
      order_type: 'takeaway',
      payment_method: 'cash',
      items: [{ product_id: 2, quantity: 1 }],
    }),
  });
  const code = created.data.order_code;
  const id = created.data.order_id;
  console.log('created', code, id);

  const socket = io(BASE, { transports: ['websocket', 'polling'] });
  let gotStatus = false;

  socket.on('connect', () => {
    console.log('socket connected', socket.id);
    socket.emit('order:watch', { code }, (ack) => {
      console.log('watch ack', JSON.stringify(ack));
      // ubah status -> confirmed
      j(`/api/orders/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'confirmed' }),
      });
    });
  });

  socket.on('order:status-updated', (p) => {
    gotStatus = true;
    console.log('EVENT order:status-updated', JSON.stringify(p));
  });

  setTimeout(() => {
    console.log(gotStatus ? 'PASS: realtime status diterima' : 'FAIL: tidak ada event');
    // uji watch kode salah
    const s2 = io(BASE, { transports: ['websocket', 'polling'] });
    s2.on('connect', () => s2.emit('order:watch', { code: 'ZZZ-NOPE' }, (ack) => {
      console.log('bad-code ack', JSON.stringify(ack));
      socket.close(); s2.close(); process.exit(gotStatus ? 0 : 1);
    }));
  }, 6000);
})();
