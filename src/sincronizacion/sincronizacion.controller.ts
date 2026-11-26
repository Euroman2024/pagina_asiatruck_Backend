import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { SincronizacionService } from './sincronizacion.service';
import { SincronizarRepuestoDto } from './dto/sincronizar-repuesto.dto';
import { ClaveSincronizacionGuard } from './clave-sincronizacion.guard';

/** Punto de entrada para el sistema de proformas (no lo usa el navegador) */
@Controller('sincronizacion')
@UseGuards(ClaveSincronizacionGuard)
export class SincronizacionController {
  constructor(private readonly sincronizacionService: SincronizacionService) {}

  @Post('repuestos')
  @HttpCode(HttpStatus.OK)
  sincronizarRepuesto(@Body() dto: SincronizarRepuestoDto) {
    return this.sincronizacionService.sincronizarRepuesto(dto);
  }
}
