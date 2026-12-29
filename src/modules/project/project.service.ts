import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateProjectDto, UpdateProjectDto } from './dto/project.dto';
import { Project, ProjectDocument } from './schema/project.schema';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectModel(Project.name)
    private readonly projectModel: Model<ProjectDocument>,
  ) {}

  create(data: CreateProjectDto) {
    return this.projectModel.create(data);
  }

  findAll() {
    return this.projectModel.find().lean().exec();
  }

  async findOne(id: string) {
    const project = await this.projectModel.findById(id).lean().exec();
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async update(id: string, data: UpdateProjectDto) {
    const project = await this.projectModel
      .findByIdAndUpdate(id, data, {
        returnDocument: 'after',
        runValidators: true,
      })
      .lean()
      .exec();
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async delete(id: string) {
    const project = await this.projectModel.findByIdAndDelete(id).lean().exec();
    if (!project) throw new NotFoundException('Project not found');
    return { deleted: true };
  }
}
