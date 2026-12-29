import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from './schema/user.schema';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
  ) {}

  create(data: { email: string; password: string }) {
    return this.userModel.create(data);
  }

  /** Exact match first (for accounts created before emails were normalised), then lowercase. */
  async findByEmail(email: string) {
    const trimmed = email.trim();
    const user = await this.userModel.findOne({ email: trimmed }).exec();
    if (user || trimmed === trimmed.toLowerCase()) return user;
    return this.userModel.findOne({ email: trimmed.toLowerCase() }).exec();
  }
}
