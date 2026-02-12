import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Request, Response } from 'express';
import {
  AccessTokenResponseDto,
  MeResponseDto,
  OkResponseDto,
  TotpSetupResponseDto,
} from './dto/common-response.dto';
import { EmailChangeRequestDto } from './dto/email-change-request.dto';
import { LoginDto } from './dto/login.dto';
import { MfaActivateDto } from './dto/mfa-activate.dto';
import { MfaDisableDto } from './dto/mfa-disable.dto';
import { OauthGoogleDto } from './dto/oauth-google.dto';
import { PasswordForgotDto } from './dto/password-forgot.dto';
import { PasswordResetDto } from './dto/password-reset.dto';
import { RegisterDto } from './dto/register.dto';
import { TokenDto } from './dto/token.dto';
import { AuthService, ACCESS_TOKEN_EXPIRES_SECONDS } from './services/auth.service';
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from './utils/cookie.util';
import { JwtAuthGuard } from '../security/guards/jwt-auth.guard';
import { ActiveUserGuard } from '../security/guards/active-user.guard';
import { RecaptchaGuard } from '../security/guards/recaptcha.guard';
import { RateLimitGuard } from '../security/guards/rate-limit.guard';
import {
  RecaptchaAction,
  RecaptchaFailureMessage,
} from '../security/decorators/recaptcha-action.decorator';
import {
  EnforceMinDuration,
} from '../security/decorators/min-duration.decorator';
import {
  AuthRateLimitAction,
  RateLimitAction,
} from '../security/decorators/rate-limit-action.decorator';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @UseGuards(RecaptchaGuard, RateLimitGuard)
  @RecaptchaAction('register')
  @RateLimitAction(AuthRateLimitAction.REGISTER)
  @ApiOperation({ summary: 'Register user' })
  @ApiHeader({ name: 'X-Recaptcha-Token', required: true })
  @ApiCreatedResponse({ type: OkResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid request' })
  async register(@Body() dto: RegisterDto): Promise<OkResponseDto> {
    await this.authService.register(dto);
    return { message: 'OK' };
  }

  @Post('login')
  @UseGuards(RecaptchaGuard, RateLimitGuard)
  @RecaptchaAction('login')
  @RateLimitAction(AuthRateLimitAction.LOGIN)
  @RecaptchaFailureMessage('Invalid credentials')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login' })
  @ApiHeader({ name: 'X-Recaptcha-Token', required: true })
  @ApiOkResponse({ type: AccessTokenResponseDto })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AccessTokenResponseDto> {
    const result = await this.authService.login(dto, {
      ip: req.clientIp,
      userAgent: req.header('user-agent') ?? undefined,
    });

    setRefreshCookie(res, result.refreshToken, this.authService.getRefreshTokenTtlDays());

    return {
      accessToken: result.accessToken,
      expiresInSeconds: ACCESS_TOKEN_EXPIRES_SECONDS,
    };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh tokens' })
  @ApiCookieAuth('__Host-rt')
  @ApiOkResponse({ type: AccessTokenResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid credentials' })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AccessTokenResponseDto> {
    try {
      const refreshToken = readRefreshCookie(req.headers.cookie);
      const result = await this.authService.refresh(refreshToken, {
        ip: req.clientIp,
        userAgent: req.header('user-agent') ?? undefined,
      });

      setRefreshCookie(res, result.refreshToken, this.authService.getRefreshTokenTtlDays());

      return {
        accessToken: result.accessToken,
        expiresInSeconds: ACCESS_TOKEN_EXPIRES_SECONDS,
      };
    } catch (error) {
      clearRefreshCookie(res);
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout current session' })
  @ApiOkResponse({ type: OkResponseDto })
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<OkResponseDto> {
    const refreshToken = readRefreshCookie(req.headers.cookie);
    await this.authService.logout(refreshToken);
    clearRefreshCookie(res);
    return { message: 'OK' };
  }

  @Post('logout-all')
  @UseGuards(JwtAuthGuard, ActiveUserGuard)
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout all sessions' })
  @ApiOkResponse({ type: OkResponseDto })
  async logoutAll(@Req() req: Request): Promise<OkResponseDto> {
    await this.authService.logoutAll(req.user!.id);
    return { message: 'OK' };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard, ActiveUserGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiOkResponse({ type: MeResponseDto })
  async me(@Req() req: Request): Promise<MeResponseDto> {
    return this.authService.me(req.user!.id);
  }

  @Post('password/forgot')
  @UseGuards(RateLimitGuard)
  @RateLimitAction(AuthRateLimitAction.FORGOT)
  @EnforceMinDuration()
  @HttpCode(HttpStatus.OK)
  @ApiHeader({ name: 'X-Recaptcha-Token', required: true })
  @ApiOperation({ summary: 'Forgot password (enumeration-safe)' })
  @ApiOkResponse({ type: OkResponseDto })
  async forgotPassword(@Req() req: Request, @Body() dto: PasswordForgotDto): Promise<OkResponseDto> {
    await this.authService.forgotPassword(dto, {
      ip: req.clientIp,
      recaptchaToken: req.header('x-recaptcha-token') ?? undefined,
    });
    return { message: 'OK' };
  }

  @Post('email/verify/send')
  @UseGuards(RateLimitGuard)
  @RateLimitAction(AuthRateLimitAction.SEND)
  @EnforceMinDuration()
  @HttpCode(HttpStatus.OK)
  @ApiHeader({ name: 'X-Recaptcha-Token', required: true })
  @ApiOperation({ summary: 'Send email verification (enumeration-safe)' })
  @ApiOkResponse({ type: OkResponseDto })
  async sendEmailVerify(
    @Req() req: Request,
    @Body() dto: PasswordForgotDto,
  ): Promise<OkResponseDto> {
    await this.authService.sendEmailVerification(dto, {
      ip: req.clientIp,
      recaptchaToken: req.header('x-recaptcha-token') ?? undefined,
    });
    return { message: 'OK' };
  }

  @Post('email/verify/confirm')
  @UseGuards(RateLimitGuard)
  @RateLimitAction(AuthRateLimitAction.VERIFY)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirm email verification token' })
  @ApiOkResponse({ type: OkResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid token' })
  async confirmEmailVerify(@Body() dto: TokenDto): Promise<OkResponseDto> {
    await this.authService.confirmEmailVerification(dto);
    return { message: 'OK' };
  }

  @Post('password/reset')
  @HttpCode(HttpStatus.OK)
  @ApiHeader({ name: 'X-Recaptcha-Token', required: true })
  @ApiOperation({ summary: 'Reset password with token' })
  @ApiOkResponse({ type: OkResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid token' })
  async resetPassword(@Req() req: Request, @Body() dto: PasswordResetDto): Promise<OkResponseDto> {
    await this.authService.resetPassword(dto, {
      ip: req.clientIp,
      recaptchaToken: req.header('x-recaptcha-token') ?? undefined,
    });
    return { message: 'OK' };
  }

  @Post('email/change/request')
  @UseGuards(JwtAuthGuard, ActiveUserGuard)
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request email change' })
  @ApiOkResponse({ type: OkResponseDto })
  async requestEmailChange(
    @Req() req: Request,
    @Body() dto: EmailChangeRequestDto,
  ): Promise<OkResponseDto> {
    await this.authService.requestEmailChange(req.user!.id, dto);
    return { message: 'OK' };
  }

  @Post('email/change/confirm')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirm email change token' })
  @ApiOkResponse({ type: OkResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid token' })
  async confirmEmailChange(@Body() dto: TokenDto): Promise<OkResponseDto> {
    await this.authService.confirmEmailChange(dto);
    return { message: 'OK' };
  }

  @Post('oauth/google')
  @UseGuards(RecaptchaGuard)
  @RecaptchaAction('oauth-google')
  @RecaptchaFailureMessage('Invalid credentials')
  @HttpCode(HttpStatus.OK)
  @ApiHeader({ name: 'X-Recaptcha-Token', required: true })
  @ApiOperation({ summary: 'Google OAuth sign-in/up' })
  @ApiOkResponse({ type: AccessTokenResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid credentials' })
  async oauthGoogle(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() dto: OauthGoogleDto,
  ): Promise<AccessTokenResponseDto> {
    const result = await this.authService.oauthGoogle(dto, {
      ip: req.clientIp,
      userAgent: req.header('user-agent') ?? undefined,
    });

    setRefreshCookie(res, result.refreshToken, this.authService.getRefreshTokenTtlDays());

    return {
      accessToken: result.accessToken,
      expiresInSeconds: ACCESS_TOKEN_EXPIRES_SECONDS,
    };
  }

  @Post('mfa/totp/setup')
  @ApiTags('MFA')
  @UseGuards(JwtAuthGuard, ActiveUserGuard)
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Setup TOTP MFA' })
  @ApiOkResponse({ type: TotpSetupResponseDto })
  async setupTotp(@Req() req: Request): Promise<TotpSetupResponseDto> {
    return this.authService.setupMfa(req.user!.id, req.user!.email);
  }

  @Post('mfa/totp/activate')
  @ApiTags('MFA')
  @UseGuards(JwtAuthGuard, ActiveUserGuard)
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Activate TOTP MFA' })
  @ApiOkResponse({ type: OkResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid request' })
  async activateTotp(@Req() req: Request, @Body() dto: MfaActivateDto): Promise<OkResponseDto> {
    await this.authService.activateMfa(req.user!.id, dto);
    return { message: 'OK' };
  }

  @Post('mfa/totp/disable')
  @ApiTags('MFA')
  @UseGuards(JwtAuthGuard, ActiveUserGuard)
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Disable TOTP MFA' })
  @ApiOkResponse({ type: OkResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid request' })
  async disableTotp(@Req() req: Request, @Body() dto: MfaDisableDto): Promise<OkResponseDto> {
    await this.authService.disableMfa(req.user!.id, dto);
    return { message: 'OK' };
  }
}
