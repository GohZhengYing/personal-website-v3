import {
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  const users = { findByEmail: jest.fn(), create: jest.fn() };
  const env: Record<string, string> = {};

  beforeEach(async () => {
    jest.resetAllMocks();
    for (const k of Object.keys(env)) delete env[k];

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: users },
        { provide: JwtService, useValue: { sign: () => 'signed-token' } },
        { provide: ConfigService, useValue: { get: (k: string) => env[k] } },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  describe('register', () => {
    it('is forbidden unless ALLOW_REGISTRATION=true', async () => {
      await expect(service.register('a@b.co', 'password1')).rejects.toThrow(
        ForbiddenException,
      );
      expect(users.create).not.toHaveBeenCalled();
    });

    it('rejects duplicate emails', async () => {
      env.ALLOW_REGISTRATION = 'true';
      users.findByEmail.mockResolvedValue({ _id: 'x' });
      await expect(service.register('a@b.co', 'password1')).rejects.toThrow(
        ConflictException,
      );
    });

    it('normalises the email and stores a hash', async () => {
      env.ALLOW_REGISTRATION = 'true';
      users.findByEmail.mockResolvedValue(null);
      users.create.mockResolvedValue({ _id: 'id1' });

      await expect(
        service.register('  Me@Example.COM ', 'password1'),
      ).resolves.toEqual({ accessToken: 'signed-token' });

      const [[saved]] = users.create.mock.calls as [
        [{ email: string; password: string }],
      ];
      expect(saved.email).toBe('me@example.com');
      expect(saved.password).not.toBe('password1');
      expect(await bcrypt.compare('password1', saved.password)).toBe(true);
    });
  });

  describe('login', () => {
    it('rejects unknown users', async () => {
      users.findByEmail.mockResolvedValue(null);
      await expect(service.login('a@b.co', 'x')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('rejects wrong passwords', async () => {
      users.findByEmail.mockResolvedValue({
        _id: 'id1',
        password: await bcrypt.hash('right', 4),
      });
      await expect(service.login('a@b.co', 'wrong')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('returns a token for valid credentials', async () => {
      users.findByEmail.mockResolvedValue({
        _id: 'id1',
        password: await bcrypt.hash('right', 4),
      });
      await expect(service.login('a@b.co', 'right')).resolves.toEqual({
        accessToken: 'signed-token',
      });
    });
  });
});
