import type {
  ExecutionResult,
  PythonPackageName,
  RuntimeStatus,
} from '../types/coding';
import { PYTHON_HARNESS_SOURCE } from './pythonHarness';

export const PYODIDE_VERSION = '0.27.3';
export const PYODIDE_INDEX_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
export const SANDBOX_CHANNEL = 'learnml-py-sandbox';

export interface SandboxInitRequest {
  channel: typeof SANDBOX_CHANNEL;
  nonce: string;
  requestId: string;
  type: 'init';
}

export interface SandboxRunRequest {
  channel: typeof SANDBOX_CHANNEL;
  nonce: string;
  requestId: string;
  type: 'run';
  code: string;
  packages: PythonPackageName[];
  datasets: { filename: string; csv: string }[];
  tests: { name: string; code: string; failureHint: string }[];
  captureDataFrames?: boolean;
}

export interface SandboxResetRequest {
  channel: typeof SANDBOX_CHANNEL;
  nonce: string;
  requestId: string;
  type: 'reset';
}

export type SandboxRequestMessage =
  | SandboxInitRequest
  | SandboxRunRequest
  | SandboxResetRequest;

export interface SandboxStatusMessage {
  channel: typeof SANDBOX_CHANNEL;
  nonce: string;
  requestId: string;
  type: 'status';
  status: RuntimeStatus;
  message: string;
  packages?: PythonPackageName[];
}

export interface SandboxReadyMessage {
  channel: typeof SANDBOX_CHANNEL;
  nonce: string;
  requestId: string;
  type: 'ready';
}

export interface SandboxResultMessage {
  channel: typeof SANDBOX_CHANNEL;
  nonce: string;
  requestId: string;
  type: 'result';
  result: Omit<ExecutionResult, 'durationMs' | 'loadedPackages'> & {
    loadedPackages: PythonPackageName[];
  };
}

export interface SandboxErrorMessage {
  channel: typeof SANDBOX_CHANNEL;
  nonce: string;
  requestId: string;
  type: 'error';
  message: string;
}

export type SandboxResponseMessage =
  | SandboxStatusMessage
  | SandboxReadyMessage
  | SandboxResultMessage
  | SandboxErrorMessage;

export function generateSessionNonce(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Generates an opaque-origin sandboxed HTML document (`sandbox="allow-scripts"`, NO `allow-same-origin`).
 * Inside it runs a dedicated Web Worker so heavy Python code never freezes the iframe or parent UI.
 */
export function buildSandboxSrcDoc(nonce: string): string {
  const escapedHarness = JSON.stringify(PYTHON_HARNESS_SOURCE);
  const escapedIndexUrl = JSON.stringify(PYODIDE_INDEX_URL);
  const escapedNonce = JSON.stringify(nonce);
  const escapedChannel = JSON.stringify(SANDBOX_CHANNEL);

  // Strict CSP: restricts network traffic to Pyodide CDN / PyPI, blocks frames/forms/objects.
  const csp = [
    "default-src 'none'",
    `script-src 'unsafe-inline' 'unsafe-eval' blob: ${PYODIDE_INDEX_URL}`,
    `worker-src blob:`,
    `connect-src ${PYODIDE_INDEX_URL} https://pypi.org/ https://files.pythonhosted.org/ blob:`,
    "img-src data: blob:",
    "frame-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
  ].join('; ');

  const workerCode = `
const INDEX_URL = ${escapedIndexUrl};
const HARNESS = ${escapedHarness};

let pyodide = null;
const loadedPackages = new Set();
const writtenDatasets = new Set();

function postStatus(requestId, status, message, packages) {
  self.postMessage({ type: 'status', requestId, status, message, packages });
}

async function ensurePyodide(requestId) {
  if (pyodide) return pyodide;
  postStatus(requestId, 'loading-runtime', 'Loading Python runtime (Pyodide ${PYODIDE_VERSION})…');
  importScripts(INDEX_URL + 'pyodide.js');
  pyodide = await loadPyodide({ indexURL: INDEX_URL });
  await pyodide.runPythonAsync(HARNESS);
  try {
    pyodide.FS.mkdir('/data');
  } catch (e) {
    // Directory already exists
  }
  postStatus(requestId, 'ready', 'Python runtime ready.');
  return pyodide;
}

self.onmessage = async (event) => {
  const msg = event.data;
  if (!msg || !msg.type) return;

  try {
    if (msg.type === 'init') {
      await ensurePyodide(msg.requestId);
      self.postMessage({ type: 'ready', requestId: msg.requestId });
      return;
    }

    if (msg.type === 'reset') {
      if (pyodide) {
        await pyodide.runPythonAsync('_learnml_reset_ns()');
      }
      self.postMessage({ type: 'ready', requestId: msg.requestId });
      return;
    }

    if (msg.type === 'run') {
      const py = await ensurePyodide(msg.requestId);
      const needed = (msg.packages || []).filter((p) => !loadedPackages.has(p));
      if (needed.length > 0) {
        postStatus(
          msg.requestId,
          'loading-packages',
          'Loading ' + needed.join(', ') + '…',
          needed
        );
        await py.loadPackage(needed);
        for (const p of needed) loadedPackages.add(p);
      }

      if (msg.datasets && msg.datasets.length > 0) {
        for (const ds of msg.datasets) {
          if (!writtenDatasets.has(ds.filename)) {
            py.FS.writeFile('/data/' + ds.filename, ds.csv, { encoding: 'utf8' });
            writtenDatasets.add(ds.filename);
          }
        }
      }

      postStatus(msg.requestId, 'running', 'Running Python code…');
      py.globals.set('_learnml_src_input', msg.code || '');
      py.globals.set('_learnml_tests_input', JSON.stringify(msg.tests || []));
      py.globals.set('_learnml_cap_df', msg.captureDataFrames !== false);

      const jsonStr = await py.runPythonAsync(
        '_learnml_run(_learnml_src_input, _learnml_tests_input, _learnml_cap_df)'
      );
      const parsed = JSON.parse(jsonStr);
      parsed.loadedPackages = Array.from(loadedPackages);

      self.postMessage({
        type: 'result',
        requestId: msg.requestId,
        result: parsed,
      });
    }
  } catch (err) {
    self.postMessage({
      type: 'error',
      requestId: msg.requestId,
      message: (err && err.message) ? String(err.message) : String(err),
    });
  }
};
`;

  const escapedWorkerCode = JSON.stringify(workerCode);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="${csp}" />
<title>Learnbit Python Sandbox</title>
</head>
<body>
<script>
(function() {
  const CHANNEL = ${escapedChannel};
  const NONCE = ${escapedNonce};
  const WORKER_SOURCE = ${escapedWorkerCode};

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
</script>
</body>
</html>`;
}
