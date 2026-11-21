import { useEffect, useState } from 'react';
import { formatClock, formatDateLong } from '../utils/format.js';

// Jam browser terformat WIB.
export function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  now.time = formatClock(now);
  now.date = formatDateLong(now);
  now.now = now;
  return now;
}
