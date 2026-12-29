import { PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDefined,
  IsIn,
  IsInt,
  Min,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Validate,
  ValidateNested,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

/** App slugs are used in URLs, so they must be unique within the list. */
@ValidatorConstraint({ name: 'uniqueSlugs' })
class UniqueSlugs implements ValidatorConstraintInterface {
  validate(apps: unknown) {
    if (!Array.isArray(apps)) return true;
    const slugs = apps.map((a: { slug?: unknown }) => a?.slug);
    return new Set(slugs).size === slugs.length;
  }

  defaultMessage() {
    return 'each app must have a unique slug';
  }
}

// Images are stored as data URLs, so image fields allow large strings.
const MAX_IMAGE = 4_000_000;

export class SkillDto {
  @IsString()
  @MaxLength(100)
  skill: string;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_IMAGE)
  image?: string;
}

export class ProjectItemDto {
  @IsString()
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  body?: string;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_IMAGE)
  image?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2_000)
  link?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  skills?: string[];
}

export class ContactsDto {
  @IsOptional()
  @IsString()
  @MaxLength(320)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2_000)
  linkedinUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2_000)
  githubUrl?: string;
}

export const APP_PLATFORMS = [
  'android',
  'ios',
  'cross-platform',
  'web',
] as const;

// Optional URL fields: empty string, or an absolute http(s) URL.
const URL_OR_EMPTY = /^$|^https?:\/\/\S+$/i;
const URL_MESSAGE = '$property must be an http(s) URL';

/** A mobile app that visitors can try in the browser on the /apps page. */
export class AppItemDto {
  /** URL id: /apps?app=<slug>. */
  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'slug may only contain lowercase letters, numbers and dashes',
  })
  @MaxLength(60)
  slug: string;

  @IsString()
  @MaxLength(100)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  tagline?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_IMAGE)
  icon?: string;

  @IsOptional()
  @IsIn(APP_PLATFORMS)
  platform?: (typeof APP_PLATFORMS)[number];

  /** Interactive build shown in the phone frame (Appetize, Expo Snack, web build…). */
  @IsOptional()
  @IsString()
  @Matches(URL_OR_EMPTY, { message: URL_MESSAGE })
  @MaxLength(2_000)
  embedUrl?: string;

  @IsOptional()
  @IsString()
  @Matches(URL_OR_EMPTY, { message: URL_MESSAGE })
  @MaxLength(2_000)
  downloadUrl?: string;

  @IsOptional()
  @IsString()
  @Matches(URL_OR_EMPTY, { message: URL_MESSAGE })
  @MaxLength(2_000)
  playStoreUrl?: string;

  @IsOptional()
  @IsString()
  @Matches(URL_OR_EMPTY, { message: URL_MESSAGE })
  @MaxLength(2_000)
  appStoreUrl?: string;

  @IsOptional()
  @IsString()
  @Matches(URL_OR_EMPTY, { message: URL_MESSAGE })
  @MaxLength(2_000)
  sourceUrl?: string;

  /** GridFS id returned by POST /apk/upload (empty when no APK is attached). */
  @IsOptional()
  @IsString()
  @Matches(/^$|^[a-f0-9]{24}$/, { message: 'apkFileId must be a file id' })
  apkFileId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  apkFileName?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  apkSize?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  skills?: string[];
}

export class CreateProjectDto {
  @IsString()
  @MaxLength(300)
  homePageHeader: string;

  @IsString()
  @MaxLength(5_000)
  homePageBody: string;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_IMAGE)
  homePageImage?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SkillDto)
  homePageSkills: SkillDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProjectItemDto)
  projects: ProjectItemDto[];

  @IsString()
  @MaxLength(20_000)
  aboutMe: string;

  @IsDefined()
  @ValidateNested()
  @Type(() => ContactsDto)
  contacts: ContactsDto;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => AppItemDto)
  @Validate(UniqueSlugs)
  apps?: AppItemDto[];
}

export class UpdateProjectDto extends PartialType(CreateProjectDto) {}
