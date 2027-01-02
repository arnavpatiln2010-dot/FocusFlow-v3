/**
 * Focusflow/js/cinema.js — Nexora Direct Focus Launch
 * • Pre-study theme launch animations removed for instant, zero-delay focus entry
 */
(function () {
  'use strict';

  function playLaunch(opts = {}) {
    const stage = document.getElementById('nx-launch-stage');
    if (stage) {
      stage.classList.add('hidden');
      stage.classList.remove('emerging', 'shake');
      stage.innerHTML = '';
    }
    opts?.onDone?.();
  }

  function cancel() {}

  window.NexoraCinema = { playLaunch, cancel };
})();
