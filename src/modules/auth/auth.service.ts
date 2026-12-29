import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';

// Compared against when the user doesn't exist, so response timing doesn't reveal valid emails.
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser', 10);

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(email: string, password: string) {
    if (this.config.get<string>('ALLOW_REGISTRATION') !== 'true') {
      throw new ForbiddenException('Registration is disabled');
    }

    const normalized = email.trim().toLowerCase();
    if (await this.usersService.findByEmail(normalized)) {
      throw new ConflictException('An account with this email already exists');
    }

    const hash = await bcrypt.hash(password, 12);
    const user = await this.usersService.create({
      email: normalized,
      password: hash,
    });
    return this.signToken(user._id.toString());
  }

  async login(email: string, password: string) {
    const user = await this.usersService.findByEmail(email);
    const match = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
    if (!user || !match) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.signToken(user._id.toString());
  }

  private signToken(userId: string) {
    return {
      accessToken: this.jwtService.sign({ sub: userId }),
    };
  }
}
