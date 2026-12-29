import { PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsDefined,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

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
}

export class UpdateProjectDto extends PartialType(CreateProjectDto) {}
