import { useState, useEffect } from 'react';

const getApiUrl = () => {
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return 'http://localhost:3000';
  }
  return typeof window !== 'undefined' ? window.location.origin : 'https://sheerit.co';
};

const DEFAULT_WA_NUMBER = '573118587974';
const REFRESH_INTERVAL_MS = 30000;

let cachedWaNumber = DEFAULT_WA_NUMBER;
let lastFetchedAt = 0;
let inFlightFetch: Promise<string> | null = null;
const subscribers = new Set<(num: string) => void>();

function publishWaNumber(cleanNum: string) {
  if (typeof window !== 'undefined') {
    (window as any).__SHEERIT_WA_NUMBER__ = cleanNum;
  }
  if (cleanNum !== cachedWaNumber) {
    cachedWaNumber = cleanNum;
    subscribers.forEach(cb => cb(cleanNum));
  }
}

async function fetchGlobalWaNumber(force = false): Promise<string> {
  if (!force && lastFetchedAt > 0 && Date.now() - lastFetchedAt < REFRESH_INTERVAL_MS) {
    return cachedWaNumber;
  }
  if (inFlightFetch) return inFlightFetch;

  inFlightFetch = (async () => {
    try {
      const apiUrl = getApiUrl();
      const res = await fetch(`${apiUrl}/api/public/support-config`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.whatsapp_contact_number) {
          const cleanNum = String(data.whatsapp_contact_number).replace(/\D/g, '');
          if (cleanNum) {
            lastFetchedAt = Date.now();
            publishWaNumber(cleanNum);
          }
        }
      }
    } catch {
      // Fallback to cached default
    } finally {
      inFlightFetch = null;
    }
    return cachedWaNumber;
  })();

  return inFlightFetch;
}

if (typeof window !== 'undefined') {
  (window as any).__SHEERIT_WA_NUMBER__ = cachedWaNumber;
}

export function useWhatsAppContact() {
  const [waNumber, setWaNumber] = useState<string>(cachedWaNumber);

  useEffect(() => {
    subscribers.add(setWaNumber);
    if (cachedWaNumber !== waNumber) {
      setWaNumber(cachedWaNumber);
    }
    fetchGlobalWaNumber(false);

    const handleFocus = () => {
      fetchGlobalWaNumber(false);
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      subscribers.delete(setWaNumber);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  const getWaLink = (message?: string) => {
    const textParam = message ? `?text=${encodeURIComponent(message)}` : '';
    return `https://wa.me/${waNumber}${textParam}`;
  };

  const getFormattedPhone = () => {
    if (waNumber.startsWith('57') && waNumber.length === 12) {
      return `+57 ${waNumber.slice(2, 5)} ${waNumber.slice(5, 8)} ${waNumber.slice(8)}`;
    }
    return `+${waNumber}`;
  };

  const getLocalPhone = () => {
    if (waNumber.startsWith('57') && waNumber.length === 12) {
      return waNumber.slice(2);
    }
    return waNumber;
  };

  return { waNumber, getWaLink, getFormattedPhone, getLocalPhone };
}
