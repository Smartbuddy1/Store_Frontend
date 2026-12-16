import { useRef, useState } from 'react';

export default function useStockSave() {
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const attempt = useRef(null);

  async function save(action) {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    try {
      await action();
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  // Retrying the same form after a lost response must not deduct stock twice.
  async function createOnce(create, body) {
    const payload = JSON.stringify(body);
    if (attempt.current?.payload !== payload) {
      // getRandomValues also works over a plain HTTP LAN connection.
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      const requestId = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
      attempt.current = { payload, requestId };
    }
    const result = await create({ ...body, requestId: attempt.current.requestId });
    attempt.current = null;
    return result;
  }

  return { saving, save, createOnce };
}
