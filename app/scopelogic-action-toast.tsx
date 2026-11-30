'use client';

import { useEffect, useRef, useState } from 'react';

type ToastKind = 'success' | 'error' | 'info';
type Toast = { id: string; kind: ToastKind; message: string };

type ToastEventDetail = { kind?: ToastKind; message?: string };

const ERROR_WORDS = /\b(error|failed|failure|could not|unable|unavailable|required|invalid|not available)\b/i;

function messageKind(message: string, preferred?: ToastKind): ToastKind {
  if (preferred) return preferred;
  return ERROR_WORDS.test(message) ? 'error' : 'success';
}

export default function ScopeLogicActionToast() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const recent = useRef(new Map<string, number>());

  useEffect(() => {
    const push = (message: string, preferred?: ToastKind) => {
      const clean = message.replace(/\s+/g, ' ').replace(/×\s*$/, '').trim();
      if (!clean) return;
      const now = Date.now();
      const last = recent.current.get(clean) || 0;
      if (now - last < 1800) return;
      recent.current.set(clean, now);
      const id = crypto.randomUUID();
      const kind = messageKind(clean, preferred);
      setToasts((current) => [...current, { id, kind, message: clean }]);
    };

    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<ToastEventDetail>).detail || {};
      push(String(detail.message || ''), detail.kind);
    };

    const inspect = () => {
      // Existing modal dialogs already display their own acknowledgment.
      document.querySelectorAll<HTMLElement>('.sl-review-workflow-message:not([data-sl-toast-seen])').forEach((node) => {
        node.dataset.slToastSeen = 'true';
        push(node.textContent || '', 'success');
      });
      document.querySelectorAll<HTMLElement>('.sl-review-workflow-error:not([data-sl-toast-seen])').forEach((node) => {
        node.dataset.slToastSeen = 'true';
        push(node.textContent || '', 'error');
      });
      document.querySelectorAll<HTMLElement>('.sl-slr-message:not([data-sl-toast-seen])').forEach((node) => {
        node.dataset.slToastSeen = 'true';
        push(node.textContent || '');
      });
      document.querySelectorAll<HTMLElement>('.error-box:not([data-sl-toast-seen])').forEach((node) => {
        node.dataset.slToastSeen = 'true';
        push(node.textContent || '', 'error');
      });
    };

    window.addEventListener('scopelogic:toast', onToast as EventListener);
    inspect();
    const observer = new MutationObserver(inspect);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scopelogic:toast', onToast as EventListener);
    };
  }, []);

  const active = toasts[0];
  const dismiss = () => setToasts((current) => current.slice(1));

  useEffect(() => {
    if (!active) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = document.querySelector<HTMLElement>('.sl-action-toast');
    const button = panel?.querySelector<HTMLButtonElement>('button');
    button?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        setToasts((current) => current.slice(1));
      } else if (event.key === 'Tab' && button) {
        event.preventDefault();
        button.focus();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      if (previous?.isConnected) previous.focus();
    };
  }, [active?.id]);

  if (!active) return null;
  return <div className="sl-action-toast-stack">
    <section className={`sl-action-toast ${active.kind}`} role={active.kind === 'error' ? 'alertdialog' : 'dialog'} aria-modal="true" aria-labelledby="sl-action-title" aria-describedby="sl-action-message">
      <span className="sl-action-toast-mark" aria-hidden="true">{active.kind === 'error' ? '!' : active.kind === 'success' ? '✓' : 'i'}</span>
      <h3 id="sl-action-title">{active.kind === 'error' ? 'Action Not Completed' : active.kind === 'success' ? 'Action Completed' : 'ScopeLogic Notice'}</h3>
      <p id="sl-action-message">{active.message}</p>
      <button type="button" className="primary" onClick={dismiss}>OK</button>
    </section>
  </div>;
}
