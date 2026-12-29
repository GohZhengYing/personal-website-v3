import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Connection } from 'mongoose';
import { ApkService, sanitizeFileName } from './apk.service';

describe('ApkService', () => {
  let dir: string;
  const env: Record<string, string> = {};
  const service = new ApkService(
    {} as Connection,
    { get: (k: string, d?: unknown) => env[k] ?? d } as ConfigService,
  );

  const fakeUpload = async (name: string, bytes: number[]) => {
    const path = join(dir, `upload-${Math.random()}`);
    await writeFile(path, Buffer.from(bytes));
    return {
      originalname: name,
      path,
      size: bytes.length,
    } as Express.Multer.File;
  };

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'apk-spec-'));
  });
  afterAll(() => rm(dir, { recursive: true, force: true }));

  describe('assertIsApk', () => {
    it('accepts a zip-signed .apk', async () => {
      const file = await fakeUpload('app.apk', [0x50, 0x4b, 0x03, 0x04, 1, 2]);
      await expect(service.assertIsApk(file)).resolves.toBeUndefined();
    });

    it('rejects other extensions', async () => {
      const file = await fakeUpload('app.exe', [0x50, 0x4b, 0x03, 0x04]);
      await expect(service.assertIsApk(file)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('rejects files that are not zip archives', async () => {
      const file = await fakeUpload('app.apk', [0x4d, 0x5a, 0x90, 0x00]);
      await expect(service.assertIsApk(file)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('sendToAppetize', () => {
    it('does nothing when no API token is configured', async () => {
      const file = await fakeUpload('app.apk', [0x50, 0x4b, 0x03, 0x04]);
      await expect(service.sendToAppetize(file)).resolves.toEqual({});
      expect(service.appetizeEnabled).toBe(false);
    });
  });

  it('sanitises file names for Content-Disposition', () => {
    expect(sanitizeFileName('my "cool" app (v1).apk')).toBe(
      'my-cool-app-v1-.apk',
    );
    expect(sanitizeFileName('')).toBe('app.apk');
  });
});
