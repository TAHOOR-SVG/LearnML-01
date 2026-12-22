import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  FileText,
  Loader2,
  Maximize2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist/types/src/display/api';
import { fetchValidatedPdfBytes, triggerPdfBlobDownload } from './devPdfUtils';

if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

export interface DevPdfPreviewTarget {
  title: string;
  url: string;
  filename: string;
}

interface DevPdfPreviewModalProps {
  target: DevPdfPreviewTarget | null;
  onClose: () => void;
}

export const DevPdfPreviewModal: React.FC<DevPdfPreviewModalProps> = ({
  target,
  onClose,
}) => {
  const [loading, setLoading] = useState(false);
  const [renderingPage, setRenderingPage] = useState(false);
  const [error, setError] = useState('');
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [resolvedFilename, setResolvedFilename] = useState('');
  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [zoom, setZoom] = useState(1.0);
  const [reloadNonce, setReloadNonce] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportWrapRef = useRef<HTMLDivElement | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);

  useEffect(() => {
    setPageInput(String(pageNumber));
  }, [pageNumber]);

  // Close on Escape, navigate pages with Arrow keys
  useEffect(() => {
    if (!target) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      const activeTag = document.activeElement?.tagName.toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea') return;
      if (event.key === 'ArrowRight' && numPages > 0) {
        setPageNumber((p) => Math.min(numPages, p + 1));
      } else if (event.key === 'ArrowLeft' && numPages > 0) {
        setPageNumber((p) => Math.max(1, p - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, numPages, onClose]);

  // Fetch binary PDF bytes and load PDF.js document
  useEffect(() => {
    if (!target) {
      setPdfDoc(null);
      setPdfBytes(null);
      setNumPages(0);
      setPageNumber(1);
      setError('');
      return;
    }

    let cancelled = false;
    let loadingTask: ReturnType<typeof pdfjsLib.getDocument> | null = null;

    setLoading(true);
    setError('');
    setPdfDoc(null);
    setPdfBytes(null);
    setNumPages(0);
    setPageNumber(1);
    setZoom(1.0);

    (async () => {
      try {
        const result = await fetchValidatedPdfBytes(target.url, target.filename);
        if (cancelled) return;

        // Pass a copy so PDF.js worker transfer never detaches result.bytes needed for Download
        loadingTask = pdfjsLib.getDocument({
          data: result.bytes.slice(),
        });
        const loadedDoc = await loadingTask.promise;
        if (cancelled) {
          await loadingTask.destroy().catch(() => undefined);
          return;
        }

        setPdfBytes(result.bytes);
        setResolvedFilename(result.filename);
        setPdfDoc(loadedDoc);
        setNumPages(loadedDoc.numPages);
        setPageNumber(1);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load PDF preview.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
      if (loadingTask) {
        void loadingTask.destroy().catch(() => undefined);
      }
    };
  }, [target, reloadNonce]);

  // Render active page to high-DPI canvas
  const renderCurrentPage = useCallback(async () => {
    if (!pdfDoc || !canvasRef.current) return;
    if (pageNumber < 1 || pageNumber > pdfDoc.numPages) return;

    if (renderTaskRef.current) {
      renderTaskRef.current.cancel();
      renderTaskRef.current = null;
    }

    setRenderingPage(true);
    try {
      const page = await pdfDoc.getPage(pageNumber);
      const containerWidth = Math.max(
        300,
        (viewportWrapRef.current?.clientWidth || 760) - 32,
      );
      const unscaled = page.getViewport({ scale: 1 });
      const baseFitScale = Math.min(1.6, containerWidth / unscaled.width);
      const effectiveScale = Math.max(0.4, baseFitScale * zoom);

      const viewport = page.getViewport({ scale: effectiveScale });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (!context) return;

      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      const task = page.render({
        canvasContext: context,
        canvas,
        viewport,
      });
      renderTaskRef.current = task;
      await task.promise;
      if (viewportWrapRef.current) {
        viewportWrapRef.current.scrollTop = 0;
      }
    } catch (err) {
      const name = err && typeof err === 'object' && 'name' in err ? String(err.name) : '';
      if (name !== 'RenderingCancelledException') {
        setError(err instanceof Error ? err.message : 'Failed to render PDF page.');
      }
    } finally {
      setRenderingPage(false);
    }
  }, [pdfDoc, pageNumber, zoom]);

  useEffect(() => {
    void renderCurrentPage();
  }, [renderCurrentPage]);

  if (!target) return null;

  const commitPageInput = () => {
    const parsed = Number.parseInt(pageInput, 10);
    if (!Number.isFinite(parsed) || numPages < 1) {
      setPageInput(String(pageNumber));
      return;
    }
    const clamped = Math.max(1, Math.min(numPages, parsed));
    setPageNumber(clamped);
    setPageInput(String(clamped));
  };

  const handleDownloadFromModal = () => {
    if (!pdfBytes) return;
    try {
      triggerPdfBlobDownload(pdfBytes, resolvedFilename || target.filename);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to trigger PDF download.');
    }
  };

  const sizeLabel = pdfBytes
    ? pdfBytes.byteLength >= 1024 * 1024
      ? `${(pdfBytes.byteLength / (1024 * 1024)).toFixed(2)} MB`
      : `${Math.max(1, Math.round(pdfBytes.byteLength / 1024))} KB`
    : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#141329]/70 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`PDF Preview: ${target.title}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl h-[92vh] flex flex-col rounded-[22px] bg-white border border-[#E4E0F0] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-[#E4E0F0] bg-[#FCFAF6] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-[10px] bg-[#141329] text-[#C1FA48] flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-[#141329] truncate">
                {target.title}
              </h2>
              <p className="font-mono text-[11px] text-[#4B4962] truncate">
                {resolvedFilename || target.filename}
                {numPages > 0 ? ` · ${numPages} page${numPages === 1 ? '' : 's'}` : ''}
                {sizeLabel ? ` · ${sizeLabel}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadFromModal}
              disabled={!pdfBytes || loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[#6842FA] text-white text-xs font-bold hover:bg-[#522EE0] disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close PDF preview"
              className="w-9 h-9 rounded-full border border-[#E4E0F0] bg-white flex items-center justify-center text-[#4B4962] hover:text-[#141329] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation & Zoom Toolbar */}
        <div className="px-4 py-2.5 border-b border-[#ECE8F4] bg-white flex flex-wrap items-center justify-between gap-2 text-xs">
          {/* Page Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPageNumber(1)}
              disabled={!pdfDoc || pageNumber <= 1}
              aria-label="First page"
              className="w-8 h-8 rounded-[8px] border border-[#E4E0F0] flex items-center justify-center text-[#141329] hover:border-[#6842FA] disabled:opacity-40 cursor-pointer"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
              disabled={!pdfDoc || pageNumber <= 1}
              aria-label="Previous page"
              className="w-8 h-8 rounded-[8px] border border-[#E4E0F0] flex items-center justify-center text-[#141329] hover:border-[#6842FA] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                commitPageInput();
              }}
              className="flex items-center gap-1.5 px-1"
            >
              <span className="text-[#4B4962] font-mono text-[11px]">Page</span>
              <input
                type="number"
                min={1}
                max={Math.max(1, numPages)}
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                onBlur={commitPageInput}
                aria-label="Page number"
                disabled={!pdfDoc}
                className="w-14 h-8 px-2 text-center rounded-[8px] border border-[#D8D4E8] bg-[#FCFAF6] font-mono text-xs font-bold text-[#141329]"
              />
              <span className="text-[#4B4962] font-mono text-[11px]">
                of {numPages || '—'}
              </span>
            </form>

            <button
              type="button"
              onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
              disabled={!pdfDoc || pageNumber >= numPages}
              aria-label="Next page"
              className="w-8 h-8 rounded-[8px] border border-[#E4E0F0] flex items-center justify-center text-[#141329] hover:border-[#6842FA] disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setPageNumber(numPages)}
              disabled={!pdfDoc || pageNumber >= numPages}
              aria-label="Last page"
              className="w-8 h-8 rounded-[8px] border border-[#E4E0F0] flex items-center justify-center text-[#141329] hover:border-[#6842FA] disabled:opacity-40 cursor-pointer"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
          </div>

          {/* Zoom Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
              disabled={!pdfDoc || zoom <= 0.5}
              aria-label="Zoom out"
              className="w-8 h-8 rounded-[8px] border border-[#E4E0F0] flex items-center justify-center text-[#141329] hover:border-[#6842FA] disabled:opacity-40 cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span
              className="min-w-[52px] text-center font-mono text-[11px] font-bold text-[#141329]"
              aria-label="Zoom percentage"
            >
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
              disabled={!pdfDoc || zoom >= 2.5}
              aria-label="Zoom in"
              className="w-8 h-8 rounded-[8px] border border-[#E4E0F0] flex items-center justify-center text-[#141329] hover:border-[#6842FA] disabled:opacity-40 cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1.0)}
              disabled={!pdfDoc}
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-[8px] border border-[#E4E0F0] text-[11px] font-semibold text-[#4B4962] hover:text-[#141329] hover:border-[#6842FA] cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" aria-hidden="true" />
              <span>Fit</span>
            </button>
          </div>
        </div>

        {/* Scrollable PDF Canvas Viewport */}
        <div
          ref={viewportWrapRef}
          className="flex-1 overflow-auto bg-[#EDEAFA] p-4 flex justify-center items-start relative"
        >
          {loading && (
            <div className="my-auto flex flex-col items-center gap-2.5 text-[#4B4962]">
              <Loader2 className="w-7 h-7 animate-spin text-[#6842FA]" />
              <p className="text-xs font-mono font-semibold">
                Loading and validating PDF binary…
              </p>
            </div>
          )}

          {!loading && error && (
            <div className="my-auto max-w-md w-full rounded-[16px] border border-red-200 bg-white p-5 text-center space-y-3 shadow-xs">
              <p className="text-sm font-bold text-red-700">Could not preview PDF</p>
              <p className="text-xs text-[#4B4962]">{error}</p>
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[#6842FA] text-white text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          )}

          {!loading && !error && pdfDoc && (
            <div className="relative shadow-lg bg-white rounded-[4px] overflow-hidden">
              {renderingPage && (
                <div className="absolute top-2 right-2 z-10 px-2 py-1 rounded bg-[#141329]/80 text-white font-mono text-[10px]">
                  Rendering…
                </div>
              )}
              <canvas
                ref={canvasRef}
                aria-label={`PDF page ${pageNumber} of ${numPages}`}
                className="block"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
