// Separate, testable drag behavior for the frameless native panel.
// A click on the header must not invoke start_dragging: the temporary native blur can dismiss the panel.
(() => {
  'use strict';

  function attach(head, hostWindow, invoke, threshold = 5) {
    if (!head || !hostWindow || typeof invoke !== 'function') return () => {};

    let pending = null;
    let dragging = false;

    const onPointerDown = (event) => {
      if (event.button !== 0 || event.isPrimary === false) return;
      if (event.target?.closest?.('button, a, input, select, textarea, [role="button"]')) return;
      pending = { id: event.pointerId, x: event.clientX, y: event.clientY };
    };

    const onPointerMove = (event) => {
      if (!pending || event.pointerId !== pending.id || dragging) return;
      if (Math.hypot(event.clientX - pending.x, event.clientY - pending.y) < threshold) return;
      dragging = true;
      head.classList?.add('dragging');
      Promise.resolve(invoke('drag_window')).catch(() => {
        dragging = false;
        head.classList?.remove('dragging');
        Promise.resolve(invoke('panel_drag_end')).catch(() => {});
      });
    };

    const onPointerEnd = (event) => {
      if (!pending || (event.pointerId != null && event.pointerId !== pending.id)) return;
      pending = null;
      if (!dragging) return;
      dragging = false;
      head.classList?.remove('dragging');
      Promise.resolve(invoke('panel_drag_end')).catch(() => {});
    };

    head.addEventListener('pointerdown', onPointerDown);
    // Listen on window so movement continues to be tracked if the pointer leaves the header.
    hostWindow.addEventListener('pointermove', onPointerMove);
    hostWindow.addEventListener('pointerup', onPointerEnd);
    hostWindow.addEventListener('pointercancel', onPointerEnd);

    return () => {
      head.removeEventListener('pointerdown', onPointerDown);
      hostWindow.removeEventListener('pointermove', onPointerMove);
      hostWindow.removeEventListener('pointerup', onPointerEnd);
      hostWindow.removeEventListener('pointercancel', onPointerEnd);
      pending = null;
      if (dragging) {
        dragging = false;
        head.classList?.remove('dragging');
        Promise.resolve(invoke('panel_drag_end')).catch(() => {});
      }
    };
  }

  if (typeof window !== 'undefined') window.JarvisPanelDrag = { attach };
})();
