import { MAX_FILE_BYTES } from '../core/io';
import { isParquetBytes } from '../core/interop';
import { parquetFooterLength } from '../core/parquet';

// File access without a server: the File System Access API where the browser offers it
// (so Ctrl+S overwrites the opened file), otherwise a classic download / file input.

interface FileType {
  description: string;
  mime: string;
  extensions: string[];
}

export const MODEL_FILE: FileType = { description: 'Open Modeler data model', mime: 'application/json', extensions: ['.dmj', '.json'] };
export const SQL_FILE: FileType = { description: 'SQL script', mime: 'text/plain', extensions: ['.sql', '.ddl', '.txt'] };
export const HTML_FILE: FileType = { description: 'HTML document', mime: 'text/html', extensions: ['.html'] };
export const SVG_FILE: FileType = { description: 'SVG image', mime: 'image/svg+xml', extensions: ['.svg'] };
export const CSV_FILE: FileType = { description: 'CSV (Excel)', mime: 'text/csv', extensions: ['.csv'] };
export const JSON_FILE: FileType = { description: 'JSON', mime: 'application/json', extensions: ['.json'] };
export const YAML_FILE: FileType = { description: 'YAML', mime: 'text/yaml', extensions: ['.yml', '.yaml'] };
export const PNG_FILE: FileType = { description: 'PNG image', mime: 'image/png', extensions: ['.png'] };
export const JPEG_FILE: FileType = { description: 'JPEG image', mime: 'image/jpeg', extensions: ['.jpg', '.jpeg'] };
export const DOCX_FILE: FileType = { description: 'Word document', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', extensions: ['.docx'] };
export const AVRO_FILE: FileType = { description: 'Avro schema', mime: 'application/json', extensions: ['.avsc'] };
export const JS_FILE: FileType = { description: 'mongosh script', mime: 'text/javascript', extensions: ['.js'] };
export const DBML_FILE: FileType = { description: 'DBML', mime: 'text/plain', extensions: ['.dbml'] };
export const XSD_FILE: FileType = { description: 'XML Schema', mime: 'application/xml', extensions: ['.xsd'] };
export const TTL_FILE: FileType = { description: 'Turtle (RDF)', mime: 'text/turtle', extensions: ['.ttl'] };
export const BPMN_FILE: FileType = { description: 'BPMN 2.0 process', mime: 'application/xml', extensions: ['.bpmn', '.xml'] };
export const SCHEMA_FILE: FileType = { description: 'Schema file', mime: 'application/json', extensions: ['.json', '.yaml', '.yml', '.avsc', '.proto', '.parquet', '.dbml'] };

type Handle = { name: string; createWritable(): Promise<{ write(data: Blob): Promise<void>; close(): Promise<void> }>; getFile(): Promise<File> };
type PickerWindow = Window & {
  showSaveFilePicker?: (opts: unknown) => Promise<Handle>;
  showOpenFilePicker?: (opts: unknown) => Promise<Handle[]>;
};

/** Handle of the model file currently open, when the browser gave us one. */
let modelHandle: Handle | null = null;
export const forgetModelHandle = (): void => {
  modelHandle = null;
};

const isAbort = (err: unknown): boolean => err instanceof DOMException && err.name === 'AbortError';
const pickerTypes = (type: FileType) => [{ description: type.description, accept: { [type.mime]: type.extensions } }];

function download(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Saves a file. Returns the saved file name, or null when the user cancelled.
 * `reuseModelHandle` overwrites the open model file in place when possible.
 */
export async function saveFile(
  suggestedName: string, data: string | Blob, type: FileType, opts: { reuseModelHandle?: boolean; rememberHandle?: boolean } = {},
): Promise<string | null> {
  const blob = typeof data === 'string' ? new Blob([data], { type: type.mime }) : data;
  const w = window as PickerWindow;
  try {
    if (opts.reuseModelHandle && modelHandle) {
      const writable = await modelHandle.createWritable();
      await writable.write(blob);
      await writable.close();
      return modelHandle.name;
    }
    if (w.showSaveFilePicker) {
      const handle = await w.showSaveFilePicker({ suggestedName, types: pickerTypes(type) });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      if (opts.rememberHandle) modelHandle = handle;
      return handle.name;
    }
  } catch (err) {
    if (isAbort(err)) return null;
    // Picker blocked (e.g. sandboxed frame) or write failed: fall back to a download.
  }
  download(suggestedName, blob);
  return suggestedName;
}

/** Lets the user pick one file. Returns null when the user cancelled. */
async function pickFile(type: FileType, rememberHandle: boolean): Promise<{ file: File; handle?: Handle } | null> {
  const w = window as PickerWindow;
  if (w.showOpenFilePicker) {
    try {
      const [handle] = await w.showOpenFilePicker({ types: pickerTypes(type), multiple: false });
      return { file: await handle.getFile(), handle };
    } catch (err) {
      if (isAbort(err)) return null;
      // Picker not allowed here: fall back to the file input.
    }
  }
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = type.extensions.join(',');
    input.onchange = () => {
      const file = input.files?.[0];
      resolve(file ? { file } : null);
    };
    input.oncancel = () => resolve(null);
    if (rememberHandle) modelHandle = null;
    input.click();
  });
}

/** Opens a text file. Returns null when the user cancelled. */
export async function openTextFile(type: FileType, rememberHandle = false): Promise<{ name: string; text: string } | null> {
  const picked = await pickFile(type, rememberHandle);
  if (!picked) return null;
  if (picked.file.size > MAX_FILE_BYTES) throw new Error('File is too large.');
  const text = await picked.file.text();
  // Remember where the model came from only once it has been read.
  if (rememberHandle && picked.handle) modelHandle = picked.handle;
  return { name: picked.file.name, text };
}

/** Opens a file as bytes (for formats that declare their own text encoding, such as XML). */
export async function openBytesFile(type: FileType): Promise<{ name: string; bytes: Uint8Array } | null> {
  const picked = await pickFile(type, false);
  if (!picked) return null;
  if (picked.file.size > MAX_FILE_BYTES) throw new Error('File is too large.');
  return { name: picked.file.name, bytes: new Uint8Array(await picked.file.arrayBuffer()) };
}

/**
 * Opens a schema file. A Parquet file (binary) is not read whole: only its footer, which holds
 * the schema, is taken from the end of the file, so files of any size open quickly.
 */
export async function openSchemaFile(): Promise<{ name: string; text?: string; bytes?: Uint8Array } | null> {
  const picked = await pickFile(SCHEMA_FILE, false);
  if (!picked) return null;
  const { file } = picked;
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  if (isParquetBytes(head) || /\.parquet$/i.test(file.name)) {
    if (file.size < 12) throw new Error('This is not a Parquet file: it is too short.');
    const len = parquetFooterLength(new Uint8Array(await file.slice(file.size - 8).arrayBuffer()));
    if (len > MAX_FILE_BYTES) throw new Error('The Parquet footer is too large.');
    if (len + 8 > file.size) throw new Error('The Parquet footer is cut short: the file is incomplete.');
    return { name: file.name, bytes: new Uint8Array(await file.slice(file.size - 8 - len).arrayBuffer()) };
  }
  if (file.size > MAX_FILE_BYTES) throw new Error('File is too large.');
  return { name: file.name, text: await file.text() };
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

/** Rasterizes SVG markup to a PNG blob. */
export function svgToPng(svg: string, width: number, height: number, scale = 2): Promise<Blob> {
  return svgToImage(svg, width, height, 'image/png', scale);
}

/** Rasterizes SVG markup to a PNG or JPEG blob (white background). */
export function svgToImage(svg: string, width: number, height: number, type: 'image/png' | 'image/jpeg', scale = 2): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const maxSide = 12000;
    const s = Math.min(scale, maxSide / Math.max(width, height, 1));
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * s));
      canvas.height = Math.max(1, Math.round(height * s));
      const ctx = canvas.getContext('2d');
      URL.revokeObjectURL(url);
      if (!ctx) return reject(new Error('Canvas is not available.'));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Image encoding failed.'))), type, 0.92);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('The diagram could not be rendered.'));
    };
    img.src = url;
  });
}
