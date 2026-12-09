import { useEffect, useState } from 'react';

export function useMobileKeyboardViewport() {
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isNarrow = () => window.matchMedia('(max-width: 1023px)').matches;

    const evaluate = () => {
      if (!isNarrow()) {
        setKeyboardOpen(false);
        return;
      }
      const vv = window.visualViewport;
      const heightDiff = vv ? window.innerHeight - vv.height : 0;
      const activeTag = document.activeElement?.tagName;
      const inputFocused = activeTag === 'INPUT' || activeTag === 'TEXTAREA';
      setKeyboardOpen(heightDiff > 110 || (inputFocused && heightDiff > 40));
    };

    const vv = window.visualViewport;
    vv?.addEventListener('resize', evaluate);
    vv?.addEventListener('scroll', evaluate);
    window.addEventListener('focusin', evaluate);
    window.addEventListener('focusout', evaluate);
    return () => {
      vv?.removeEventListener('resize', evaluate);
      vv?.removeEventListener('scroll', evaluate);
      window.removeEventListener('focusin', evaluate);
      window.removeEventListener('focusout', evaluate);
    };
  }, []);

  return keyboardOpen;
}
