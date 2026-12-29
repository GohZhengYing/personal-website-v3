import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

const DEFAULT_ORIGINS = ['https://gohzhengying.netlify.app'];

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  // Images are stored inline as data URLs, so allow larger JSON bodies.
  const bodyLimit = config.get<string>('BODY_LIMIT', '10mb');
  app.useBodyParser('json', { limit: bodyLimit });
  app.useBodyParser('urlencoded', { limit: bodyLimit, extended: true });

  // Trust the first proxy (Render/Railway/etc.) so rate limiting sees real client IPs.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  const allowedOrigins = new Set(
    [
      ...DEFAULT_ORIGINS,
      ...(config.get<string>('FRONTEND_URL') ?? '').split(','),
    ]
      .map((o) => o.trim().replace(/\/+$/, ''))
      .filter(Boolean),
  );

  app.enableCors({
    origin: (origin, callback) => {
      // Non-browser clients (curl, health checks) send no Origin header.
      if (!origin || allowedOrigins.has(origin)) return callback(null, true);
      callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86400,
  });

  app.enableShutdownHooks();

  const port = config.get<number>('PORT', 3000);
  // Listen on 0.0.0.0 so cloud providers can route to the container.
  await app.listen(port, '0.0.0.0');
  // Allow slow connections time to upload large APKs (Node's default is 5 minutes).
  app.getHttpServer().requestTimeout = 30 * 60 * 1000;
  logger.log(`Server listening on port ${port}`);
  logger.log(`CORS origins: ${[...allowedOrigins].join(', ')}`);
}

void bootstrap();
