import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { diskStorage } from 'multer';
import { ApkController } from './apk.controller';
import { ApkService } from './apk.service';

@Module({
  imports: [
    // Stream uploads to a temp file instead of buffering large APKs in memory.
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        storage: diskStorage({
          destination: tmpdir(),
          filename: (_req, _file, cb) => cb(null, `apk-${randomUUID()}`),
        }),
        limits: {
          files: 1,
          fileSize: Number(config.get('MAX_APK_MB', 150)) * 1024 * 1024,
        },
      }),
    }),
  ],
  controllers: [ApkController],
  providers: [ApkService],
  exports: [ApkService],
})
export class ApkModule {}
