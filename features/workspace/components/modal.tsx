'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './icon';

/** Native modal provides browser-managed focus trapping and Escape support. */
export function Modal({ titleId, children, onClose, wide = false }: { titleId: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = oldOverflow; if (dialog?.open) dialog.close(); };
  }, []);
  return <dialog ref={ref} className={`modal ${wide ? 'modal-wide' : ''}`} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="modal-inner">
      <button type="button" className="modal-close icon-button" aria-label="Close dialog" onClick={onClose} autoFocus><Icon name="close"/></button>
      {children}
    </div>
  </dialog>;
}
