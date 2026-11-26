import { Injectable, Logger, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { OAuth2Client } from 'google-auth-library';

export interface PerfilGoogle {
  googleId: string;
  email: string;
  nombre: string | null;
}

/** Verifica el comprobante (ID token) que entrega el botón "Continuar con Google". */
@Injectable()
export class GoogleService {
  private readonly logger = new Logger(GoogleService.name);
  private readonly clientId = process.env.GOOGLE_CLIENT_ID;
  private readonly client = new OAuth2Client();

  async verificar(credential: string): Promise<PerfilGoogle> {
    if (!this.clientId) {
      throw new ServiceUnavailableException('El acceso con Google no está configurado.');
    }

    let payload;
    try {
      // Comprueba la firma de Google, el vencimiento y que el comprobante sea para esta aplicación
      const ticket = await this.client.verifyIdToken({ idToken: credential, audience: this.clientId });
      payload = ticket.getPayload();
    } catch (err) {
      this.logger.warn(`Comprobante de Google rechazado: ${(err as Error).message}`);
      throw new UnauthorizedException('No pudimos validar tu cuenta de Google. Inténtalo de nuevo.');
    }

    if (!payload?.sub || !payload.email || !payload.email_verified) {
      throw new UnauthorizedException('Tu cuenta de Google no tiene un correo verificado.');
    }

    return {
      googleId: payload.sub,
      email: payload.email.trim().toLowerCase(),
      nombre: payload.name?.trim() || null,
    };
  }
}
