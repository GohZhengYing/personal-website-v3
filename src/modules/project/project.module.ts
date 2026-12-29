import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ApkModule } from '../apk/apk.module';
import { ProjectController } from './project.controller';
import { ProjectsService } from './project.service';
import { Project, ProjectSchema } from './schema/project.schema';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Project.name, schema: ProjectSchema }]),
    ApkModule,
  ],
  providers: [ProjectsService],
  controllers: [ProjectController],
})
export class ProjectModule {}
