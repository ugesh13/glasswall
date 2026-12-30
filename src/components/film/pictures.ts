import { LinearMipmapLinearFilter, MirroredRepeatWrapping, SRGBColorSpace, type Texture, TextureLoader } from "three";

/** Loads photographs for the film. Connections break often on mobile networks, and one lost file must not
 *  cost the visitor the whole film, so every file gets a second chance. */
export async function loadPictures<const N extends string>(names: readonly N[], signal: AbortSignal): Promise<Record<N, Texture>> {
  const loader = new TextureLoader();
  const load = async (name: N) => {
    const url = `/photo/${name}.webp`;
    const picture = await loader.loadAsync(url).catch(async () => {
      await new Promise((done) => setTimeout(done, 500));
      signal.throwIfAborted();
      return loader.loadAsync(url);
    });
    picture.colorSpace = SRGBColorSpace;
    // Drawn smaller than it is. Without smaller copies, fine lines such as the cables of a bridge would shimmer.
    picture.minFilter = LinearMipmapLinearFilter;
    picture.anisotropy = 4;
    picture.wrapS = picture.wrapT = MirroredRepeatWrapping;
    return [name, picture] as const;
  };
  return Object.fromEntries(await Promise.all(names.map(load))) as Record<N, Texture>;
}
