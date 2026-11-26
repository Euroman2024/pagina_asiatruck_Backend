import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;

  constructor() {
    const host = process.env.SMTP_HOST;
    this.from = process.env.SMTP_FROM || process.env.SMTP_USER || 'Asiatruk <no-reply@asiatruk.com>';

    if (!host) {
      this.transporter = null;
      this.logger.warn(
        'SMTP no configurado (falta SMTP_HOST en .env): los códigos de verificación se muestran en esta consola en lugar de enviarse por correo.',
      );
      return;
    }

    const port = Number(process.env.SMTP_PORT ?? 587);
    const user = process.env.SMTP_USER;
    this.transporter = nodemailer.createTransport({
      host,
      port,
      // 465 usa TLS directo; 587/25 negocian STARTTLS
      secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
      auth: user ? { user, pass: process.env.SMTP_PASS } : undefined,
    });
  }

  async enviarCodigoVerificacion(email: string, nombre: string | null, codigo: string, minutos: number) {
    if (!this.transporter) {
      if (process.env.NODE_ENV === 'production') {
        throw new ServiceUnavailableException('El envío de correos no está configurado.');
      }
      this.logger.warn(`[SMTP sin configurar] Código de verificación para ${email}: ${codigo}`);
      return;
    }

    const saludo = nombre ? `Hola, ${escapeHtml(nombre)}:` : 'Hola:';
    try {
      await this.transporter.sendMail({
        from: this.from,
        to: email,
        subject: `${codigo} es tu código de verificación de Asiatruk`,
        text: `${nombre ? `Hola, ${nombre}:` : 'Hola:'}\n\nTu código de verificación de Asiatruk es: ${codigo}\n\nVence en ${minutos} minutos. Si no creaste una cuenta en Asiatruk, ignora este correo.`,
        html: `
<div style="font-family:Arial,Helvetica,sans-serif;background:#f5f3f2;padding:32px 16px;">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;">
    <div style="background:#c92c30;padding:20px 28px;color:#ffffff;font-size:20px;font-weight:bold;">Asiatruk</div>
    <div style="padding:28px;color:#1f2329;">
      <p style="margin:0 0 12px;">${saludo}</p>
      <p style="margin:0 0 20px;">Usa este código para verificar tu correo y activar tu cuenta:</p>
      <p style="margin:0 0 20px;font-size:34px;font-weight:bold;letter-spacing:8px;color:#c92c30;text-align:center;">${codigo}</p>
      <p style="margin:0 0 8px;color:#52525c;font-size:14px;">El código vence en ${minutos} minutos.</p>
      <p style="margin:0;color:#52525c;font-size:14px;">Si no creaste una cuenta en Asiatruk, ignora este correo.</p>
    </div>
  </div>
</div>`,
      });
    } catch (err) {
      this.logger.error(`No se pudo enviar el correo a ${email}: ${(err as Error).message}`);
      throw new ServiceUnavailableException(
        'No pudimos enviar el correo de verificación. Inténtalo de nuevo en unos minutos.',
      );
    }
  }
}

function escapeHtml(texto: string) {
  return texto.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
