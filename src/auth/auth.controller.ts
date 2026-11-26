import { Body, Controller, Get, HttpCode, HttpStatus, Post, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { GoogleLoginDto, ResendCodeDto, VerifyEmailDto } from './dto/verify-email.dto';
import { GoogleService } from './google.service';
import { COOKIE_MAX_AGE_MS, COOKIE_NAME } from './constants';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';
import type { AuthenticatedUser } from './jwt.strategy';

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private google: GoogleService,
  ) {}

  /** Crea la cuenta y envía el código por correo. La sesión se inicia al verificar. */
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(@Body() dto: VerifyEmailDto, @Res({ passthrough: true }) res: Response) {
    const { accessToken, usuario } = await this.authService.verifyEmail(dto);
    this.setAuthCookie(res, accessToken);
    return usuario;
  }

  @Post('resend-code')
  @HttpCode(HttpStatus.OK)
  resendCode(@Body() dto: ResendCodeDto) {
    return this.authService.resendCode(dto);
  }

  /** Acceso con el botón "Continuar con Google": recibe el comprobante firmado por Google. */
  @Post('google')
  @HttpCode(HttpStatus.OK)
  async loginConGoogle(@Body() dto: GoogleLoginDto, @Res({ passthrough: true }) res: Response) {
    const perfil = await this.google.verificar(dto.credential);
    const { accessToken, usuario } = await this.authService.loginConGoogle(perfil);
    this.setAuthCookie(res, accessToken);
    return usuario;
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const { accessToken, usuario } = await this.authService.login(dto);
    this.setAuthCookie(res, accessToken);
    return usuario;
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(COOKIE_NAME);
    return { ok: true };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthenticatedUser) {
    return user;
  }

  private setAuthCookie(res: Response, accessToken: string) {
    res.cookie(COOKIE_NAME, accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: COOKIE_MAX_AGE_MS,
    });
  }
}
