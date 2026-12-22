/** The app's private folder, kept in memory for as long as the picture takes. */
const disk = new Map<string, string>(Object.entries((globalThis as { DISK?: Record<string, string> }).DISK ?? {}));
export const Paths = { document: 'doc', cache: 'cache' };
export class File {
  uri: string;
  constructor(...parts: string[]) { this.uri = parts.join('/'); }
  get exists() { return disk.has(this.uri) || this.uri.endsWith('.mp4'); }
  create() { disk.set(this.uri, ''); }
  write(text: string) { disk.set(this.uri, text); }
  textSync() { return disk.get(this.uri) ?? ''; }
  delete() { disk.delete(this.uri); }
  /** A film of six megabytes, read in pieces as large as they are asked for. */
  get size() { return this.uri.endsWith('.mp4') ? 6 * 1024 * 1024 : (disk.get(this.uri) ?? '').length; }
  open() { return { offset: 0, readBytes: async (length: number) => new Uint8Array(length), close: () => undefined }; }
  /** A photo "brought to the phone": loaded, and kept under the name the screens will use for it. */
  static async downloadFileAsync(uri: string) {
    const pictures = ((globalThis as unknown as { PICTURES?: Map<string, unknown> }).PICTURES ??= new Map());
    const picture = new Image();
    picture.src = uri;
    await picture.decode();
    pictures.set(uri, picture);
    return { uri };
  }
}
/** A folder with nothing in it: no film has been brought yet. */
export class Directory extends File {
  list() { return []; }
}
