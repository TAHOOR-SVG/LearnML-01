import type {
  CodingTestAssertion,
  ExecutionResult,
  PythonPackageName,
  RuntimeStatus,
  RuntimeStatusEvent,
} from '../types/coding';
import { getDatasetCsvByFilename } from '../datasets/pythonDatasets';
import { detectReferencedDatasets, detectRequiredPackages } from './packageDetector';
import {
  buildSandboxSrcDoc,
  generateSessionNonce,
  SANDBOX_CHANNEL,
  type SandboxRequestMessage,
  type SandboxResponseMessage,
} from './sandboxProtocol';

export interface RunPythonOptions {
  timeoutMs?: number;
  extraPackages?: PythonPackageName[];
  extraDatasets?: string[];
  tests?: CodingTestAssertion[];
  captureDataFrames?: boolean;
}

const DEFAULT_TIMEOUT_MS = 35_000;
const FIRST_LOAD_TIMEOUT_MS = 45_000;
const IFRAME_LOAD_TIMEOUT_MS = 8_000;

interface PendingRequest {
  requestId: string;
  resolve: (value: ExecutionResult | void) => void;
  reject: (err: Error) => void;
  startedAt: number;
  timer: ReturnType<typeof setTimeout>;
  kind: 'init' | 'run' | 'reset';
}

type StatusListener = (event: RuntimeStatusEvent) => void;

class PyodideSandboxClient {
  private iframe: HTMLIFrameElement | null = null;
  private nonce = '';
  private status: RuntimeStatus = 'idle';
  private statusMessage = 'Python loads only when you click Run Code.';
  private runtimeLoaded = false;
  private loadedPackages = new Set<PythonPackageName>();
  private pending: PendingRequest | null = null;
  private listenerBound = false;
  private listeners = new Set<StatusListener>();
  private reqCounter = 0;
  private runGeneration = 0;

  onStatus(listener: StatusListener): () => void {
    this.listeners.add(listener);
    listener({
      status: this.status,
      message: this.statusMessage,
      packages: Array.from(this.loadedPackages),
    });
    return () => {
      this.listeners.delete(listener);
    };
  }

  getStatus(): RuntimeStatus {
    return this.status;
  }

  getLoadedPackages(): PythonPackageName[] {
    return Array.from(this.loadedPackages);
  }

  isLoaded(): boolean {
    return this.runtimeLoaded;
  }

  private emitStatus(
    status: RuntimeStatus,
    message: string,
    packages?: PythonPackageName[],
  ) {
    this.status = status;
    this.statusMessage = message;
    const payload: RuntimeStatusEvent = {
      status,
      message,
      packages: packages ?? Array.from(this.loadedPackages),
    };
    this.listeners.forEach((fn) => fn(payload));
  }

  private bindWindowListener() {
    if (this.listenerBound || typeof window === 'undefined') return;
    window.addEventListener('message', this.handleWindowMessage);
    this.listenerBound = true;
  }

  private handleWindowMessage = (event: MessageEvent) => {
    if (!this.iframe || event.source !== this.iframe.contentWindow) return;
    const data = event.data as SandboxResponseMessage | undefined;
    if (!data || data.channel !== SANDBOX_CHANNEL || data.nonce !== this.nonce) {
      return;
    }

    if (data.type === 'status') {
      if (data.status === 'ready') {
        this.runtimeLoaded = true;
      }
      this.emitStatus(data.status, data.message, data.packages);
      return;
    }

    if (data.type === 'ready') {
      this.runtimeLoaded = true;
      this.emitStatus('ready', 'Python runtime ready.');
      if (this.pending && this.pending.requestId === data.requestId) {
        clearTimeout(this.pending.timer);
        const resolve = this.pending.resolve;
        this.pending = null;
        resolve();
      }
      return;
    }

    if (data.type === 'result') {
      this.runtimeLoaded = true;
      if (data.result.loadedPackages) {
        this.loadedPackages = new Set(data.result.loadedPackages);
      }
      this.emitStatus('ready', 'Python runtime ready.');
      if (this.pending && this.pending.requestId === data.requestId) {
        clearTimeout(this.pending.timer);
        const { resolve, startedAt } = this.pending;
        this.pending = null;
        resolve({
          ...data.result,
          durationMs: Math.round(performance.now() - startedAt),
        });
      }
      return;
    }

    if (data.type === 'error') {
      if (this.pending && data.requestId && data.requestId !== 'worker' && data.requestId !== this.pending.requestId) {
        return;
      }
      this.emitStatus('error', data.message || 'Python runtime encountered an error.');
      if (this.pending) {
        clearTimeout(this.pending.timer);
        const reject = this.pending.reject;
        this.pending = null;
        reject(new Error(data.message || 'Python runtime error.'));
      }
    }
  };

  private ensureIframe() {
    this.bindWindowListener();
    if (this.iframe) return;
    this.nonce = generateSessionNonce();
    const iframe = document.createElement('iframe');
    // Critical security boundary: allow-scripts ONLY, NO allow-same-origin (opaque origin).
    iframe.setAttribute('sandbox', 'allow-scripts');
    iframe.setAttribute('title', 'Learnbit isolated Python runtime');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.width = '1px';
    iframe.style.height = '1px';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    iframe.style.border = '0';
    iframe.style.left = '-9999px';
    iframe.style.top = '-9999px';
    iframe.srcdoc = buildSandboxSrcDoc(this.nonce);
    document.body.appendChild(iframe);
    this.iframe = iframe;
  }

  private destroyIframe() {
    if (this.iframe) {
      this.iframe.remove();
      this.iframe = null;
    }
    this.runtimeLoaded = false;
    this.loadedPackages.clear();
    this.nonce = '';
  }

  private postToIframe(message: SandboxRequestMessage) {
    if (!this.iframe || !this.iframe.contentWindow) {
      throw new Error('Python sandbox frame is unavailable.');
    }
    this.iframe.contentWindow.postMessage(message, '*');
  }

  private waitForIframeLoad(iframe: HTMLIFrameElement): Promise<void> {
    if (iframe.dataset.loaded === '1') return Promise.resolve();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        iframe.removeEventListener('load', onLoad);
        reject(new Error('Isolated Python sandbox took too long to initialize. Please click Retry.'));
      }, IFRAME_LOAD_TIMEOUT_MS);
      const onLoad = () => {
        clearTimeout(timer);
        iframe.dataset.loaded = '1';
        iframe.removeEventListener('load', onLoad);
        resolve();
      };
      iframe.addEventListener('load', onLoad);
    });
  }

  private nextRequestId(): string {
    this.reqCounter += 1;
    return `py-${Date.now()}-${this.reqCounter}`;
  }

  stopAndReset(reason: 'stopped' | 'timeout' = 'stopped') {
    this.runGeneration += 1;
    const active = this.pending;
    if (active) {
      clearTimeout(active.timer);
      this.pending = null;
      if (active.kind === 'run') {
        active.resolve({
          ok: false,
          stdout: '',
          stderr: '',
          lastValue: null,
          dataframes: [],
          figures: [],
          error: {
            type: reason === 'timeout' ? 'TimeoutError' : 'Interrupted',
            message:
              reason === 'timeout'
                ? 'Execution took too long and was stopped safely to protect your browser.'
                : 'Execution was stopped before completion.',
            line: null,
            traceback: '',
          },
          durationMs: Math.round(performance.now() - active.startedAt),
          loadedPackages: [],
          truncatedStdout: false,
          truncatedStderr: false,
          cancelled: reason === 'stopped',
          timedOut: reason === 'timeout',
        });
      } else {
        active.reject(new Error('Execution stopped.'));
      }
    }
    // Destroy iframe completely to halt runaway loops (`while True: pass`).
    this.destroyIframe();
    this.emitStatus(
      reason === 'timeout' ? 'error' : 'stopped',
      reason === 'timeout'
        ? 'Stopped after time limit. Ready to run again.'
        : 'Execution stopped. Runtime reset.',
    );
  }

  async restart(): Promise<void> {
    if (this.pending) {
      this.stopAndReset('stopped');
    } else {
      this.destroyIframe();
      this.emitStatus('idle', 'Runtime reset. Click Run Code to start fresh.');
    }
  }

  async runCode(
    code: string,
    options: RunPythonOptions = {},
  ): Promise<ExecutionResult> {
    if (typeof window === 'undefined') {
      throw new Error('Python execution is only available inside the browser.');
    }

    if (this.pending) {
      this.stopAndReset('stopped');
    }

    const myGeneration = ++this.runGeneration;
    this.emitStatus(
      this.runtimeLoaded ? 'running' : 'loading-runtime',
      this.runtimeLoaded ? 'Running Python code…' : 'Starting isolated Python runtime…',
    );

    this.ensureIframe();
    const iframe = this.iframe!;
    try {
      await this.waitForIframeLoad(iframe);
    } catch (err) {
      if (myGeneration !== this.runGeneration) {
        return {
          ok: false,
          stdout: '',
          stderr: '',
          lastValue: null,
          dataframes: [],
          figures: [],
          error: {
            type: 'Interrupted',
            message: 'Execution was stopped before completion.',
            line: null,
            traceback: '',
          },
          durationMs: 0,
          loadedPackages: [],
          truncatedStdout: false,
          truncatedStderr: false,
          cancelled: true,
          timedOut: false,
        };
      }
      this.destroyIframe();
      this.emitStatus('error', err instanceof Error ? err.message : 'Could not start Python runtime.');
      throw err;
    }

    // Stop/Restart clicked while iframe was loading
    if (myGeneration !== this.runGeneration || !this.iframe) {
      return {
        ok: false,
        stdout: '',
        stderr: '',
        lastValue: null,
        dataframes: [],
        figures: [],
        error: {
          type: 'Interrupted',
          message: 'Execution was stopped before completion.',
          line: null,
          traceback: '',
        },
        durationMs: 0,
        loadedPackages: [],
        truncatedStdout: false,
        truncatedStderr: false,
        cancelled: true,
        timedOut: false,
      };
    }

    const packages = detectRequiredPackages(code, options.extraPackages);
    const datasetNames = detectReferencedDatasets(code, options.extraDatasets);
    const datasets = datasetNames
      .map((filename) => {
        const csv = getDatasetCsvByFilename(filename);
        return csv ? { filename, csv } : null;
      })
      .filter((item): item is { filename: string; csv: string } => item !== null);

    const needsHeavyDownload =
      !this.runtimeLoaded ||
      packages.some((p) => !this.loadedPackages.has(p));
    const timeoutMs =
      options.timeoutMs ??
      (needsHeavyDownload ? FIRST_LOAD_TIMEOUT_MS : DEFAULT_TIMEOUT_MS);

    const requestId = this.nextRequestId();
    const startedAt = performance.now();

    if (!this.runtimeLoaded) {
      this.emitStatus('loading-runtime', 'Starting isolated Python runtime…');
    } else if (packages.some((p) => !this.loadedPackages.has(p))) {
      this.emitStatus(
        'loading-packages',
        `Preparing libraries (${packages.filter((p) => !this.loadedPackages.has(p)).join(', ')})…`,
      );
    } else {
      this.emitStatus('running', 'Running Python code…');
    }

    return new Promise<ExecutionResult>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.stopAndReset('timeout');
      }, timeoutMs);

      this.pending = {
        requestId,
        resolve: (res) => resolve(res as ExecutionResult),
        reject,
        startedAt,
        timer,
        kind: 'run',
      };

      try {
        this.postToIframe({
          channel: SANDBOX_CHANNEL,
          nonce: this.nonce,
          requestId,
          type: 'run',
          code,
          packages,
          datasets,
          tests: options.tests ?? [],
          captureDataFrames: options.captureDataFrames !== false,
        });
      } catch (err) {
        clearTimeout(timer);
        this.pending = null;
        this.emitStatus('error', 'Could not start Python runtime.');
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }
}

export const pyodideClient = new PyodideSandboxClient();
