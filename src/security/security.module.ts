import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserEntity } from '../database/entities/user.entity';
import { DummyWorkHelper } from './dummy/dummy-work.helper';
import { ActiveUserGuard } from './guards/active-user.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RateLimitGuard } from './guards/rate-limit.guard';
import { RecaptchaGuard } from './guards/recaptcha.guard';
import { RolesGuard } from './guards/roles.guard';
import { DelayService } from './interceptors/delay.service';
import { MinDurationInterceptor } from './interceptors/min-duration.interceptor';
import { JwtSecurityService } from './jwt/jwt-security.service';
import { PasswordService } from './password/password.service';
import { RedisRateLimiterService } from './rate-limit/redis-rate-limiter.service';
import { RecaptchaService } from './recaptcha/recaptcha.service';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([UserEntity])],
  providers: [
    PasswordService,
    DummyWorkHelper,
    JwtSecurityService,
    RedisRateLimiterService,
    JwtAuthGuard,
    RolesGuard,
    ActiveUserGuard,
    RateLimitGuard,
    RecaptchaGuard,
    RecaptchaService,
    DelayService,
    MinDurationInterceptor,
  ],
  exports: [
    PasswordService,
    DummyWorkHelper,
    JwtSecurityService,
    RedisRateLimiterService,
    JwtAuthGuard,
    RolesGuard,
    ActiveUserGuard,
    RateLimitGuard,
    RecaptchaGuard,
    RecaptchaService,
    DelayService,
    MinDurationInterceptor,
  ],
})
export class SecurityModule {}
