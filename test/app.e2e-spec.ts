import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { HealthController } from '../src/health.controller';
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

  beforeAll(async () => {
    process.env.JWT_SECRET = SECRET;
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ ignoreEnvFile: true }),
        PassportModule,
        JwtModule.register({ secret: SECRET }),
      ],
      controllers: [HealthController, ProjectController],
      providers: [
        JwtStrategy,
        { provide: ProjectsService, useValue: projects },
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
});
