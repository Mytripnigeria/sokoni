import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/** Stores listing photos. Local disk for development; swap for object storage in production. */
export abstract class ImageStorage {
  abstract save(bytes: Buffer, extension: string): Promise<string>;
  abstract remove(storageKey: string): Promise<void>;
  abstract urlFor(storageKey: string): string;
}

export class LocalImageStorage extends ImageStorage {
  constructor(
    private readonly directory: string,
    private readonly publicBaseUrl: string,
  ) {
    super();
  }

  async save(bytes: Buffer, extension: string): Promise<string> {
    await mkdir(this.directory, { recursive: true });
    const key = `${randomUUID()}.${extension}`;
    await writeFile(join(this.directory, key), bytes);
    return key;
  }

  async remove(storageKey: string): Promise<void> {
    await unlink(join(this.directory, storageKey)).catch(() => undefined);
  }

  urlFor(storageKey: string): string {
    return `${this.publicBaseUrl}/uploads/${storageKey}`;
  }
}
