import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomInt } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import type { PerfilGoogle } from './google.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResendCodeDto, VerifyEmailDto } from './dto/verify-email.dto';
import { Rol } from '../generated/prisma/client';

const CODIGO_MINUTOS = 10;
const CODIGO_MAX_INTENTOS = 5;
const REENVIO_SEGUNDOS = 60;

const normalizarEmail = (email: string) => email.trim().toLowerCase();

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private mail: MailService,
  ) {}

  /** Crea la cuenta sin verificar y envía el código. No inicia sesión todavía. */
  async register(dto: RegisterDto) {
    const email = normalizarEmail(dto.email);
    const existente = await this.prisma.usuario.findUnique({ where: { email } });
    if (existente?.emailVerificado) {
      throw new ConflictException('Ese email ya está registrado. Inicia sesión.');
    }

    const password = await bcrypt.hash(dto.password, 10);
    const datos = {
      password,
      nombre: dto.nombre?.trim() || null,
      telefono: dto.telefono,
      comentario: dto.comentario || null,
    };
    const nombre = datos.nombre;
    // Si quedó un registro a medias (sin verificar), se actualiza con los datos nuevos
    const usuario = existente
      ? await this.prisma.usuario.update({ where: { id: existente.id }, data: datos })
      : await this.prisma.usuario.create({ data: { email, ...datos, rol: Rol.CLIENTE } });

    const espera = this.segundosDeEspera(usuario.codigoEnviadoEn);
    if (espera === 0) {
      await this.emitirCodigo(usuario.id, email, nombre);
    }
    return { email, reenviarEnSegundos: espera || REENVIO_SEGUNDOS, minutos: CODIGO_MINUTOS };
  }

  async verifyEmail(dto: VerifyEmailDto) {
    const email = normalizarEmail(dto.email);
    const usuario = await this.prisma.usuario.findUnique({ where: { email } });
    if (!usuario || usuario.emailVerificado || !usuario.codigoHash || !usuario.codigoExpira) {
      throw new BadRequestException('El código no es válido. Pide uno nuevo.');
    }
    if (usuario.codigoExpira < new Date()) {
      throw new BadRequestException('El código venció. Pide uno nuevo.');
    }
    if (usuario.codigoIntentos >= CODIGO_MAX_INTENTOS) {
      throw new BadRequestException('Demasiados intentos fallidos. Pide un código nuevo.');
    }

    const correcto = await bcrypt.compare(dto.codigo, usuario.codigoHash);
    if (!correcto) {
      const intentos = usuario.codigoIntentos + 1;
      await this.prisma.usuario.update({ where: { id: usuario.id }, data: { codigoIntentos: intentos } });
      const restantes = CODIGO_MAX_INTENTOS - intentos;
      throw new BadRequestException(
        restantes > 0
          ? `Código incorrecto. Te ${restantes === 1 ? 'queda 1 intento' : `quedan ${restantes} intentos`}.`
          : 'Demasiados intentos fallidos. Pide un código nuevo.',
      );
    }

    const verificado = await this.prisma.usuario.update({
      where: { id: usuario.id },
      data: {
        emailVerificado: true,
        codigoHash: null,
        codigoExpira: null,
        codigoIntentos: 0,
        codigoEnviadoEn: null,
      },
    });
    return this.buildSession(verificado);
  }

  async resendCode(dto: ResendCodeDto) {
    const email = normalizarEmail(dto.email);
    const usuario = await this.prisma.usuario.findUnique({ where: { email } });
    // Misma respuesta exista o no la cuenta, para no revelar qué emails están registrados
    if (usuario && !usuario.emailVerificado) {
      const espera = this.segundosDeEspera(usuario.codigoEnviadoEn);
      if (espera > 0) {
        throw new HttpException(
          `Espera ${espera} segundos antes de pedir otro código.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      await this.emitirCodigo(usuario.id, email, usuario.nombre);
    }
    return { email, reenviarEnSegundos: REENVIO_SEGUNDOS, minutos: CODIGO_MINUTOS };
  }

  async login(dto: LoginDto) {
    const usuario = await this.prisma.usuario.findUnique({ where: { email: normalizarEmail(dto.email) } });
    if (!usuario) {
      throw new UnauthorizedException('Email o contraseña incorrectos');
    }

    if (!usuario.password) {
      // Cuenta creada con Google: no tiene contraseña
      throw new UnauthorizedException('Esta cuenta usa Google. Entra con el botón "Continuar con Google".');
    }

    const passwordValida = await bcrypt.compare(dto.password, usuario.password);
    if (!passwordValida) {
      throw new UnauthorizedException('Email o contraseña incorrectos');
    }

    if (!usuario.emailVerificado) {
      throw new ForbiddenException({
        statusCode: HttpStatus.FORBIDDEN,
        error: 'Forbidden',
        code: 'EMAIL_NO_VERIFICADO',
        message: 'Tu correo todavía no está verificado. Ingresa el código que te enviamos.',
      });
    }

    return this.buildSession(usuario);
  }

  /**
   * Inicia sesión con un perfil ya verificado por Google.
   * Crea la cuenta si no existe o la vincula a una existente con el mismo correo.
   */
  async loginConGoogle(perfil: PerfilGoogle) {
    const porGoogle = await this.prisma.usuario.findUnique({ where: { googleId: perfil.googleId } });
    if (porGoogle) {
      return this.buildSession(porGoogle);
    }

    const porEmail = await this.prisma.usuario.findUnique({ where: { email: perfil.email } });
    if (!porEmail) {
      const nuevo = await this.prisma.usuario.create({
        data: {
          email: perfil.email,
          googleId: perfil.googleId,
          nombre: perfil.nombre,
          rol: Rol.CLIENTE,
          emailVerificado: true, // Google ya verificó el correo
        },
      });
      return this.buildSession(nuevo);
    }

    const vinculado = await this.prisma.usuario.update({
      where: { id: porEmail.id },
      data: {
        googleId: perfil.googleId,
        nombre: porEmail.nombre ?? perfil.nombre,
        emailVerificado: true,
        codigoHash: null,
        codigoExpira: null,
        codigoIntentos: 0,
        codigoEnviadoEn: null,
        // Si el registro con contraseña nunca se verificó, pudo hacerlo otra persona con este correo:
        // se descarta esa contraseña para que no sirva para entrar a la cuenta del dueño real.
        password: porEmail.emailVerificado ? porEmail.password : null,
      },
    });
    return this.buildSession(vinculado);
  }

  private segundosDeEspera(enviadoEn: Date | null) {
    if (!enviadoEn) return 0;
    const transcurridos = (Date.now() - enviadoEn.getTime()) / 1000;
    return Math.max(0, Math.ceil(REENVIO_SEGUNDOS - transcurridos));
  }

  private async emitirCodigo(usuarioId: string, email: string, nombre: string | null) {
    const codigo = randomInt(0, 1_000_000).toString().padStart(6, '0');
    await this.prisma.usuario.update({
      where: { id: usuarioId },
      data: {
        codigoHash: await bcrypt.hash(codigo, 8),
        codigoExpira: new Date(Date.now() + CODIGO_MINUTOS * 60_000),
        codigoIntentos: 0,
        codigoEnviadoEn: new Date(),
      },
    });

    try {
      await this.mail.enviarCodigoVerificacion(email, nombre, codigo, CODIGO_MINUTOS);
    } catch (err) {
      // Si el correo no salió, se libera la espera para poder reintentar enseguida
      await this.prisma.usuario.update({ where: { id: usuarioId }, data: { codigoEnviadoEn: null } });
      throw err;
    }
  }

  private buildSession(usuario: { id: string; email: string; nombre: string | null; rol: Rol }) {
    const payload = { sub: usuario.id, email: usuario.email, rol: usuario.rol };
    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      usuario: {
        id: usuario.id,
        email: usuario.email,
        nombre: usuario.nombre,
        rol: usuario.rol,
      },
    };
  }
}
