import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { MulterModule } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { tmpdir } from 'node:os';
import { Readable } from 'node:stream';
import request from 'supertest';
import { App } from 'supertest/types';
import { HealthController } from '../src/health.controller';
import { ApkController } from '../src/modules/apk/apk.controller';
import { ApkService } from '../src/modules/apk/apk.service';
import { JwtStrategy } from '../src/modules/auth/jwt.strategy';
import { ProjectController } from '../src/modules/project/project.controller';
import { ProjectsService } from '../src/modules/project/project.service';

const SECRET = 'test-secret';
const ID = '69777d53f34c5481bb1b78cb';

/**
 * HTTP-level tests for routing, auth guards and validation.
 * The database layer is mocked, so no MongoDB instance is needed.
 */
describe('API (e2e)', () => {
  let app: INestApplication<App>;
  let token: string;
  const projects = {
    findAll: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue({ _id: ID, aboutMe: 'hi' }),
    create: jest.fn().mockResolvedValue({ _id: ID }),
    update: jest.fn().mockImplementation((_id: string, body: object) => ({
      _id: ID,
      ...body,
    })),
    delete: jest.fn().mockResolvedValue({ deleted: true }),
  };
  const apks = {
    appetizeEnabled: false,
    maxApkMb: 150,
    assertIsApk: jest.fn().mockResolvedValue(undefined),
    store: jest.fn().mockResolvedValue({
      fileId: ID,
      fileName: 'demo.apk',
      size: 6,
    }),
    sendToAppetize: jest.fn().mockResolvedValue({
      embedUrl: 'https://appetize.io/embed/key123',
    }),
    openDownload: jest.fn().mockImplementation(() => ({
      file: { length: 3, filename: 'demo.apk' },
      stream: Readable.from([Buffer.from('APK')]),
    })),
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = SECRET;
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ ignoreEnvFile: true }),
        PassportModule,
        JwtModule.register({ secret: SECRET }),
        MulterModule.register({ dest: tmpdir() }),
      ],
      controllers: [HealthController, ProjectController, ApkController],
      providers: [
        JwtStrategy,
        { provide: ProjectsService, useValue: projects },
        { provide: ApkService, useValue: apks },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
    token = moduleRef.get(JwtService).sign({ sub: 'user1' });
  });

  afterAll(() => app.close());

  it('GET /health is ok', () =>
    request(app.getHttpServer()).get('/health').expect(200));

  it('GET /project/:id is public', () =>
    request(app.getHttpServer()).get(`/project/${ID}`).expect(200));

  it('GET /project/:id rejects malformed ids', () =>
    request(app.getHttpServer()).get('/project/not-an-id').expect(400));

  it('PUT /project/:id requires a token', () =>
    request(app.getHttpServer())
      .put(`/project/${ID}`)
      .send({ aboutMe: 'x' })
      .expect(401));

  it('DELETE /project/:id requires a token', async () => {
    await request(app.getHttpServer()).delete(`/project/${ID}`).expect(401);
    expect(projects.delete).not.toHaveBeenCalled();
  });

  it('PUT /project/:id validates and strips unknown fields', async () => {
    await request(app.getHttpServer())
      .put(`/project/${ID}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ homePageSkills: 'not-an-array' })
      .expect(400);

    await request(app.getHttpServer())
      .put(`/project/${ID}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ aboutMe: 'updated', _id: 'evil', isAdmin: true })
      .expect(200);

    expect(projects.update).toHaveBeenLastCalledWith(ID, {
      aboutMe: 'updated',
    });
  });

  describe('apps', () => {
    const put = (apps: unknown) =>
      request(app.getHttpServer())
        .put(`/project/${ID}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ apps });

    const valid = {
      slug: 'my-app',
      name: 'My App',
      platform: 'android',
      embedUrl: 'https://appetize.io/embed/abc123',
      downloadUrl: '',
    };

    it('accepts a valid app', () => put([valid]).expect(200));

    it('rejects slugs that are not URL-safe', () =>
      put([{ ...valid, slug: 'My App!' }]).expect(400));

    it('rejects duplicate slugs', () => put([valid, valid]).expect(400));

    it('rejects non-http embed URLs', () =>
      put([{ ...valid, embedUrl: 'javascript:alert(1)' }]).expect(400));

    it('rejects unknown platforms', () =>
      put([{ ...valid, platform: 'symbian' }]).expect(400));
  });

  describe('apk', () => {
    const apkBytes = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0, 0]);

    it('GET /apk/config reports upload settings', () =>
      request(app.getHttpServer())
        .get('/apk/config')
        .expect(200, { appetizeEnabled: false, maxApkMb: 150 }));

    it('POST /apk/upload requires a token', async () => {
      await request(app.getHttpServer())
        .post('/apk/upload')
        .attach('file', apkBytes, 'demo.apk')
        .expect(401);
      expect(apks.store).not.toHaveBeenCalled();
    });

    it('POST /apk/upload rejects a request without a file', () =>
      request(app.getHttpServer())
        .post('/apk/upload')
        .set('Authorization', `Bearer ${token}`)
        .expect(400));

    it('POST /apk/upload stores the APK and returns the embed URL', async () => {
      const res = await request(app.getHttpServer())
        .post('/apk/upload')
        .set('Authorization', `Bearer ${token}`)
        .field('appetizeKey', 'key123')
        .attach('file', apkBytes, 'demo.apk')
        .expect(201);

      expect(res.body).toEqual({
        fileId: ID,
        fileName: 'demo.apk',
        size: 6,
        embedUrl: 'https://appetize.io/embed/key123',
      });
      expect(apks.sendToAppetize).toHaveBeenCalledWith(
        expect.objectContaining({ originalname: 'demo.apk' }),
        'key123',
      );
    });

    it('GET /apk/:id streams the file as a download', async () => {
      const res = await request(app.getHttpServer())
        .get(`/apk/${ID}`)
        .expect(200);
      expect(res.headers['content-type']).toBe(
        'application/vnd.android.package-archive',
      );
      expect(res.headers['content-disposition']).toBe(
        'attachment; filename="demo.apk"',
      );
    });
  });
});
