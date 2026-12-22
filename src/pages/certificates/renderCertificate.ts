import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export async function renderCertificate(pdf: Blob): Promise<Blob> {
  GlobalWorkerOptions.workerSrc = workerUrl;
  const task = getDocument({ data: new Uint8Array(await pdf.arrayBuffer()) });
  const canvas = document.createElement('canvas');
  try {
    const page = await (await task.promise).getPage(1);
    const viewport = page.getViewport({scale: 3});
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({canvas, viewport}).promise;
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG export failed')), 'image/png')
    );
  } finally {
    canvas.width = canvas.height = 0;
    await task.destroy();
  }
}
