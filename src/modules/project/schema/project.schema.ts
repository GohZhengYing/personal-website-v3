import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ProjectDocument = HydratedDocument<Project>;

@Schema({ _id: false })
export class Skill {
  @Prop({ default: '', trim: true })
  skill: string;

  @Prop({ default: '' })
  image: string;
}
const SkillSchema = SchemaFactory.createForClass(Skill);

@Schema({ _id: false })
export class ProjectItem {
  @Prop({ default: '', trim: true })
  title: string;

  @Prop({ default: '' })
  body: string;

  @Prop({ default: '' })
  image: string;

  @Prop({ default: '', trim: true })
  link: string;

  @Prop({ type: [String], default: [] })
  skills: string[];
}
const ProjectItemSchema = SchemaFactory.createForClass(ProjectItem);

@Schema({ _id: false })
export class Contacts {
  @Prop({ default: '', trim: true })
  email: string;

  @Prop({ default: '', trim: true })
  linkedinUrl: string;

  @Prop({ default: '', trim: true })
  githubUrl: string;
}
const ContactsSchema = SchemaFactory.createForClass(Contacts);

/** The site's content document: one per portfolio. */
@Schema({ timestamps: true })
export class Project {
  @Prop({ default: '' })
  homePageHeader: string;

  @Prop({ default: '' })
  homePageBody: string;

  @Prop({ default: '' })
  homePageImage: string;

  @Prop({ type: [SkillSchema], default: [] })
  homePageSkills: Skill[];

  @Prop({ type: [ProjectItemSchema], default: [] })
  projects: ProjectItem[];

  @Prop({ default: '' })
  aboutMe: string;

  @Prop({ type: ContactsSchema, default: () => ({}) })
  contacts: Contacts;
}

export const ProjectSchema = SchemaFactory.createForClass(Project);
