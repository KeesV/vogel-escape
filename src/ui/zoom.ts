/**
 * Two thumbs that move look like a pinch to Safari, and a page that is zoomed in is unplayable.
 * Scripts cannot zoom out again, so when the page is zoomed after all, the player may pinch.
 */
export function keepPageUnzoomed(): void {
  const isZoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;

  // Safari ignores the maximum scale of the page, but does listen to this.
  for (const type of ['gesturestart', 'gesturechange']) {
    const block = (event: Event) => {
      if (!isZoomed()) event.preventDefault();
    };
    document.addEventListener(type, block, { passive: false });
  }

  // Takes away `touch-action`, see the style sheet.
  const update = () => document.documentElement.classList.toggle('zoomed', isZoomed());
  window.visualViewport?.addEventListener('resize', update);
  update();
}
