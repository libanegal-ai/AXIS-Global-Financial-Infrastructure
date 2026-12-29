import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsString, Length } from 'class-validator';
import { AuthService } from './auth.service';
class LoginDto {
  @IsEmail() email!: string;
  @IsString() @Length(12, 200) password!: string;
}
@ApiTags('authentication')
@Controller('api/v1/auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post('login')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Issue a short-lived access token' })
  login(@Body() body: LoginDto) { return this.auth.login(body.email, body.password); }
}