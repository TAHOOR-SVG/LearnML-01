(function() {
  const {channel: CHANNEL, nonce: NONCE, source: WORKER_SOURCE} = JSON.parse(document.currentScript.dataset.config);
  let worker = null;

  function sendToParent(payload) {
    window.parent.postMessage(Object.assign({ channel: CHANNEL, nonce: NONCE }, payload), '*');
  }

  function ensureWorker() {
    if (worker) return worker;
    const blob = new Blob([WORKER_SOURCE], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    worker = new Worker(url);
    worker.onmessage = function(ev) {
      if (ev.data) sendToParent(ev.data);
    };
    worker.onerror = function(err) {
      sendToParent({
        type: 'error',
        requestId: 'worker',
        message: (err && err.message) ? err.message : 'Python worker failed to initialize.',
      });
    };
    return worker;
  }

  window.addEventListener('message', function(ev) {
    if (ev.source !== window.parent) return;
    const data = ev.data;
    if (!data || data.channel !== CHANNEL || data.nonce !== NONCE) return;
    try {
      ensureWorker().postMessage(data);
    } catch (err) {
      sendToParent({
        type: 'error',
        requestId: data.requestId || 'bridge',
        message: (err && err.message) ? err.message : 'Could not send message to Python worker.',
      });
    }
  });
})();
