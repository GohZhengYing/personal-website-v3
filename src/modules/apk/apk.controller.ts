import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { unlink } from 'node:fs/promises';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { APK_MIME, ApkService, UploadResult } from './apk.service';

@Controller('apk')
export class ApkController {
  constructor(private readonly apkService: ApkService) {}

  /** Lets the editor tell the owner whether uploads will be runnable in the browser. */
  @Get('config')
  config() {
    return {
      appetizeEnabled: this.apkService.appetizeEnabled,
      maxApkMb: this.apkService.maxApkMb,
    };
  }

  /**
   * multipart/form-data with a `file` field (the .apk) and an optional `appetizeKey`
   * to update an app already on Appetize instead of creating a new one.
   */
  @Post('upload')
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @UseInterceptors(FileInterceptor('file'))
  async upload(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body('appetizeKey') appetizeKey?: string,
  ): Promise<UploadResult> {
    if (!file) throw new BadRequestException('No file uploaded');
    try {
      await this.apkService.assertIsApk(file);
      const stored = await this.apkService.store(file);
      const appetize = await this.apkService.sendToAppetize(file, appetizeKey);
      return { ...stored, ...appetize };
    } finally {
      // Multer writes uploads to a temp file; always clean it up.
      await unlink(file.path).catch(() => undefined);
    }
  }

  @Get(':id')
  async download(@Param('id') id: string): Promise<StreamableFile> {
    const { file, stream } = await this.apkService.openDownload(id);
    return new StreamableFile(stream, {
      type: APK_MIME,
      length: file.length,
      disposition: `attachment; filename="${file.filename}"`,
    });
  }
}
