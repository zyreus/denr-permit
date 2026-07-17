import { useState, useEffect } from 'react';

/**
 * Debounce a value by `delay` ms (default 500).
 * Used for search inputs to avoid API storms on every keystroke.
 */
export default function useDebouncedValue(value, delay = 500) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);

  return debounced;
}
