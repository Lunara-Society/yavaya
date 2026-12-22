// On the phone a picture that comes with the app is a file the graphics chip reads. Here the "file" is the picture
// itself, already read, under the address the app will ask for (see gl.tsx).
const pictures = ((globalThis as unknown as { PICTURES?: Map<string, unknown> }).PICTURES ??= new Map());
export const Asset = {
  fromModule: (source: string) => ({
    async downloadAsync() {
      const picture = new Image();
      picture.src = source;
      await picture.decode();
      pictures.set(source, picture);
      return { localUri: source };
    },
  }),
};
