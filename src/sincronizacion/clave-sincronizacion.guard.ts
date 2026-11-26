import { CanActivate, ExecutionContext, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';

/**
 * Solo el sistema de proformas puede sincronizar: envía la clave compartida (SYNC_API_KEY)
 * en el header "x-clave-sincronizacion".
 */
@Injectable()
export class ClaveSincronizacionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const esperada = process.env.SYNC_API_KEY;
    if (!esperada) {
      throw new ServiceUnavailableException('La sincronización no está configurada (falta SYNC_API_KEY).');
    }

    const recibida = context.switchToHttp().getRequest<Request>().header('x-clave-sincronizacion') ?? '';
    const a = Buffer.from(recibida);
    const b = Buffer.from(esperada);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException('Clave de sincronización inválida');
    }
    return true;
  }
}
