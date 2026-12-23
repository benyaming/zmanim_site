'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { subscribeToToasts, type ToastEvent } from '@/lib/toast';

const TOAST_DURATION_MS = 4000;

/**
 * Renders lib/toast messages: one small self-hiding pill above the footer.
 * A new toast replaces the current one (exports aren't bursty enough to need
 * a queue).
 *
 * The outer element is a live region and stays mounted while empty: screen
 * readers announce changes inside a region they already know, not a region that
 * arrives with its text. `aria-live` is spelled out although role="status"
 * implies it, because an opening dialog hides the rest of the page from
 * assistive technology except elements carrying that attribute (Radix, through
 * the aria-hidden package), and most toasts fire from inside a dialog.
 */
export function Toaster() {
  const t = useTranslations();
  const [toast, setToast] = useState<ToastEvent | null>(null);

  useEffect(() => subscribeToToasts(setToast), []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    // z-[60]: dialogs/sheets sit at z-50 (and portal later in the DOM), and a
    // toast must stay readable over them — exports fire from inside a dialog.
    <div
      className="pointer-events-none fixed inset-x-0 bottom-14 z-[60] flex justify-center px-4"
      role="status"
      aria-live="polite"
    >
      {/* The ring is a halo in the page-background color, so the pill stays
          readable over same-tone surfaces (e.g. a dark primary button).
          Keyed by toast: the same message shown again is a new element, or the
          region would not change and nothing would be announced. */}
      {toast && (
        <div
          key={toast.id}
          className="bg-foreground text-background ring-background max-w-full rounded-full px-4 py-2 text-sm shadow-lg ring-2"
        >
          {t(toast.messageKey)}
        </div>
      )}
    </div>
  );
}
