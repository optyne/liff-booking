import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, MinLength } from 'class-validator';

export class PlatformLoginDto {
  @IsString() account: string;
  @IsString() password: string;
}

export class AdminLoginDto {
  @IsString() tenantSlug: string;
  @IsString() account: string;
  @IsString() password: string;
}

export class LiffLoginDto {
  @IsString() tenantSlug: string;
  @IsOptional() @IsString() lineUserId?: string;
  @IsOptional() @IsString() idToken?: string;
  @IsOptional() @IsString() displayName?: string;
  @IsOptional() @IsString() pictureUrl?: string;
}

export class RegisterMemberDto {
  @IsString() registerToken: string;
  @IsString() displayName: string;
  @IsOptional() @IsString() nickname?: string;
  @IsOptional() @IsIn(['PERSON', 'COMPANY']) memberType?: 'PERSON' | 'COMPANY';
  @IsOptional() @IsString() companyName?: string;
  @IsOptional() @IsString() taxId?: string;
  @IsString() @MinLength(8) phone: string;
  @IsEmail() email: string;
  @IsBoolean() agree: boolean;
}
