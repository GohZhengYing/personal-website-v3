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

/** A mobile app that can be tried in the browser on the /apps page. */
@Schema({ _id: false })
export class AppItem {
  @Prop({ required: true, trim: true })
  slug: string;

  @Prop({ default: '', trim: true })
  name: string;

  @Prop({ default: '' })
  tagline: string;

  @Prop({ default: '' })
  description: string;

  @Prop({ default: '' })
  icon: string;

  @Prop({ default: 'cross-platform' })
  platform: string;

  @Prop({ default: '', trim: true })
  embedUrl: string;

  @Prop({ default: '', trim: true })
  downloadUrl: string;

  @Prop({ default: '', trim: true })
  playStoreUrl: string;

  @Prop({ default: '', trim: true })
  appStoreUrl: string;

  @Prop({ default: '', trim: true })
  sourceUrl: string;

  @Prop({ type: [String], default: [] })
  skills: string[];

  /** GridFS id of the uploaded APK (bucket "apks"), if one was uploaded. */
  @Prop({ default: '' })
  apkFileId: string;

  @Prop({ default: '' })
  apkFileName: string;

  @Prop({ default: 0 })
  apkSize: number;
}
const AppItemSchema = SchemaFactory.createForClass(AppItem);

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

  @Prop({ type: [AppItemSchema], default: [] })
  apps: AppItem[];
}

export const ProjectSchema = SchemaFactory.createForClass(Project);
