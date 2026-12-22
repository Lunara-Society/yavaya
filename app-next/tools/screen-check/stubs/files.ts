/** Pictures by the name the screens use for them: ready, or on their way (see gl.tsx). */
const pictures = ((globalThis as unknown as { PICTURES?: Map<string, unknown> }).PICTURES ??= new Map());
const bring = (uri: string, source: string) => {
  const picture = new Image();
  picture.src = source;
  pictures.set(uri, picture.decode().then(() => { pictures.set(uri, picture); return picture; }));
};
for (const uri of Object.keys((globalThis as { DISK?: Record<string, string> }).DISK ?? {})) if (uri.startsWith('data:')) bring(uri, uri);

/** The app's private folder, kept in memory for as long as the picture takes. */
const disk = new Map<string, string>(Object.entries((globalThis as { DISK?: Record<string, string> }).DISK ?? {}));
export const Paths = { document: 'doc', cache: 'cache' };
export class File {
  uri: string;
  constructor(...parts: string[]) { this.uri = parts.join('/'); }
  get exists() { return disk.has(this.uri) || this.uri.endsWith('.mp4'); }
  create() { disk.set(this.uri, ''); }
  write(text: string, options?: { encoding?: string }) {
    disk.set(this.uri, text);
    if (options?.encoding === 'base64') bring(this.uri, `data:image/png;base64,${text}`);
  }
  /** A photo is its own address here, so a copy of it is the same picture. */
  copySync(to: File) { to.uri = this.uri; disk.set(this.uri, 'photo'); if (this.uri.startsWith('data:')) bring(this.uri, this.uri); }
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
