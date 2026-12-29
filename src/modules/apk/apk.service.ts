import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection } from '@nestjs/mongoose';
import { createReadStream, openAsBlob } from 'node:fs';
import { open } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { Connection, isValidObjectId, mongo } from 'mongoose';

export const APK_MIME = 'application/vnd.android.package-archive';
const APPETIZE_API = 'https://api.appetize.io/v1/apps';
const DAY_MS = 24 * 60 * 60 * 1000;

export type StoredApk = {
  fileId: string;
  fileName: string;
  size: number;
};

export type UploadResult = StoredApk & {
  /** Present when the APK was also sent to Appetize.io for in-browser streaming. */
  embedUrl?: string;
  /** Non-fatal problem (e.g. Appetize rejected the build); the APK itself is stored. */
  warning?: string;
};

/**
 * Stores APKs in MongoDB using GridFS (files are split into chunks, so they are not
 * limited by the 16 MB document size) and optionally forwards them to Appetize.io,
 * which streams a real Android emulator into the browser.
 */
@Injectable()
export class ApkService {
  private readonly logger = new Logger(ApkService.name);
  private bucketInstance?: mongo.GridFSBucket;

  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly config: ConfigService,
  ) {}

  private get bucket(): mongo.GridFSBucket {
    if (!this.bucketInstance) {
      if (!this.connection.db) throw new Error('Database not connected');
      this.bucketInstance = new mongo.GridFSBucket(this.connection.db, {
        bucketName: 'apks',
      });
    }
    return this.bucketInstance;
  }

  get appetizeEnabled(): boolean {
    return Boolean(this.config.get<string>('APPETIZE_API_TOKEN'));
  }

  get maxApkMb(): number {
    return Number(this.config.get('MAX_APK_MB', 150));
  }

  /** APKs are zip archives: check the extension and the "PK\x03\x04" signature. */
  async assertIsApk(file: Express.Multer.File): Promise<void> {
    if (!/\.apk$/i.test(file.originalname)) {
      throw new BadRequestException('Only .apk files can be uploaded');
    }
    const handle = await open(file.path, 'r');
    try {
      const header = Buffer.alloc(4);
      await handle.read(header, 0, 4, 0);
      if (!header.equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) {
        throw new BadRequestException('That file is not a valid APK');
      }
    } finally {
      await handle.close();
    }
  }

  async store(file: Express.Multer.File): Promise<StoredApk> {
    const id = new mongo.ObjectId();
    const fileName = sanitizeFileName(file.originalname);
    await pipeline(
      createReadStream(file.path),
      this.bucket.openUploadStreamWithId(id, fileName, {
        metadata: { contentType: APK_MIME },
      }),
    );
    return { fileId: id.toHexString(), fileName, size: file.size };
  }

  /**
   * Uploads the APK to Appetize.io. Passing an existing public key updates that app in
   * place, so its embed URL (and any links to it) keep working.
   */
  async sendToAppetize(
    file: Express.Multer.File,
    existingKey?: string,
  ): Promise<{ embedUrl?: string; warning?: string }> {
    const token = this.config.get<string>('APPETIZE_API_TOKEN');
    if (!token) return {};

    const key =
      existingKey && /^[A-Za-z0-9_-]{1,64}$/.test(existingKey)
        ? existingKey
        : undefined;

    const form = new FormData();
    form.append(
      'file',
      await openAsBlob(file.path, { type: APK_MIME }),
      sanitizeFileName(file.originalname),
    );
    form.append('platform', 'android');

    try {
      const res = await fetch(key ? `${APPETIZE_API}/${key}` : APPETIZE_API, {
        method: 'POST',
        headers: { 'X-API-KEY': token },
        body: form,
      });
      if (!res.ok) {
        const detail = (await res.text()).slice(0, 300);
        this.logger.warn(`Appetize upload failed (${res.status}): ${detail}`);
        return {
          warning: `The APK was saved, but Appetize.io rejected it (HTTP ${res.status}), so it can't run in the browser yet.`,
        };
      }
      const body = (await res.json()) as { publicKey?: string };
      if (!body.publicKey) {
        return {
          warning: 'The APK was saved, but Appetize.io returned no app key.',
        };
      }
      return { embedUrl: `https://appetize.io/embed/${body.publicKey}` };
    } catch (err) {
      this.logger.warn(`Appetize upload error: ${(err as Error).message}`);
      return {
        warning:
          'The APK was saved, but Appetize.io could not be reached, so it cannot run in the browser yet.',
      };
    }
  }

  async openDownload(id: string) {
    if (!isValidObjectId(id)) throw new NotFoundException('File not found');
    const _id = new mongo.ObjectId(id);
    const [file] = await this.bucket.find({ _id }).limit(1).toArray();
    if (!file) throw new NotFoundException('File not found');
    return { file, stream: this.bucket.openDownloadStream(_id) };
  }

  /**
   * Deletes APKs no content document references any more. Files younger than `minAgeMs`
   * are kept, because an APK is uploaded before the editor saves the reference to it.
   */
  async pruneUnreferenced(referenced: Iterable<string>, minAgeMs = DAY_MS) {
    const keep = new Set(referenced);
    const stale = await this.bucket
      .find(
        { uploadDate: { $lt: new Date(Date.now() - minAgeMs) } },
        { projection: { _id: 1 } },
      )
      .toArray();
    for (const f of stale) {
      if (!keep.has(f._id.toHexString())) {
        await this.bucket.delete(f._id);
        this.logger.log(`Pruned unreferenced APK ${f._id.toHexString()}`);
      }
    }
  }
}

export function sanitizeFileName(name: string): string {
  const cleaned = name
    .replace(/[^\w.-]+/g, '-')
    .replace(/-+/g, '-')
    .slice(-120);
  return cleaned || 'app.apk';
}
