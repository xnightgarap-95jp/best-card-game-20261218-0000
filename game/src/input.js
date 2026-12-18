// Ember Ledger — mouse and keyboard, translated into game intents.
// render.js reports where it painted each target; this module only maps
// raw events onto those targets and the documented keys:
//   1-5 select a hand card · ←/→ choose a lane · Enter play it
//   Space end the turn · M mute · Enter also starts / restarts

export function attachInput(canvas, getHits, handlers) {
  function toTablePoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    const point = toTablePoint(event);
    // Later targets were painted on top, so search back to front.
    const hits = getHits();
    for (let i = hits.length - 1; i >= 0; i -= 1) {
      const hit = hits[i];
      if (point.x >= hit.x && point.x <= hit.x + hit.w && point.y >= hit.y && point.y <= hit.y + hit.h) {
        handlers.onTarget(hit);
        return;
      }
    }
    handlers.onEmptyTable();
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key;
    if (key >= '1' && key <= '5') handlers.onSelectCard(Number(key) - 1);
    else if (key === 'ArrowLeft') handlers.onMoveLane(-1);
    else if (key === 'ArrowRight') handlers.onMoveLane(1);
    else if (key === 'Enter') handlers.onConfirm();
    else if (key === ' ' || key === 'Spacebar') {
      event.preventDefault();
      handlers.onEndTurn();
    } else if (key === 'm' || key === 'M') handlers.onToggleMute();
    else if (key === 'Escape') handlers.onClearSelection();
  });
}
