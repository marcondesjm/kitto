/* Uma única preferência para CSS, scroll e cenas 3D. */
(function () {
  let mode = 'full';
  try {
    const saved = localStorage.getItem('nx-motion');
    if (saved === 'reduced') mode = saved;
  } catch (e) {}
  window.NX_REDUCED_MOTION = mode === 'reduced';
  document.documentElement.dataset.motion = mode;
})();
