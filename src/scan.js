import { createWorker } from "tesseract.js";
import workerPath from "tesseract.js/dist/worker.min.js?url";
import corePath from "tesseract.js-core/tesseract-core-lstm.wasm.js?url";

export async function scanner() {
  const worker = await createWorker("san+eng", 1, {
    workerPath,
    corePath,
    langPath: "/ocr",
    errorHandler: () => {},
  });
  return {
    async read(page) {
      const initial = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({
        scale: Math.min(3, 2100 / Math.max(initial.width, initial.height)),
      });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport }).promise;
      const result = await worker.recognize(canvas);
      return result.data.text;
    },
    close: () => worker.terminate(),
  };
}
