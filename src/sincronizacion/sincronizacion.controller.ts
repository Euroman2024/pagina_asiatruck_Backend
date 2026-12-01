import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { SincronizacionService } from './sincronizacion.service';
import { SincronizarRepuestoDto } from './dto/sincronizar-repuesto.dto';
import { SincronizarCatalogoDto } from './dto/sincronizar-catalogo.dto';
import { EliminarRepuestoDto } from './dto/eliminar-repuesto.dto';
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

  @Post('repuestos/eliminar')
  @HttpCode(HttpStatus.OK)
  eliminarRepuesto(@Body() dto: EliminarRepuestoDto) {
    return this.sincronizacionService.eliminarRepuesto(dto.sku);
  }

  @Post('catalogos')
  @HttpCode(HttpStatus.OK)
  sincronizarCatalogo(@Body() dto: SincronizarCatalogoDto) {
    return this.sincronizacionService.sincronizarCatalogo(dto);
  }
}
