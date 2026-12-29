import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ApkService } from '../apk/apk.service';
import { CreateProjectDto, UpdateProjectDto } from './dto/project.dto';
import { Project, ProjectDocument } from './schema/project.schema';

@Injectable()
export class ProjectsService {
  private readonly logger = new Logger(ProjectsService.name);

  constructor(
    @InjectModel(Project.name)
    private readonly projectModel: Model<ProjectDocument>,
    private readonly apkService: ApkService,
  ) {}

  /** Removes APKs that were replaced or deleted in the editor (runs in the background). */
  private pruneApks() {
    this.projectModel
      .distinct('apps.apkFileId')
      .exec()
      .then((ids) => this.apkService.pruneUnreferenced(ids.map(String)))
      .catch((err: Error) =>
        this.logger.warn(`APK cleanup failed: ${err.message}`),
      );
  }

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
    if (data.apps) this.pruneApks();
    return project;
  }

  async delete(id: string) {
    const project = await this.projectModel.findByIdAndDelete(id).lean().exec();
    if (!project) throw new NotFoundException('Project not found');
    this.pruneApks();
    return { deleted: true };
  }
}
