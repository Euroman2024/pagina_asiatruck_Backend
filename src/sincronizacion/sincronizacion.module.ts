import { Module } from '@nestjs/common';
import { SincronizacionController } from './sincronizacion.controller';
import { SincronizacionService } from './sincronizacion.service';
import { ProformasClienteService } from './proformas-cliente.service';

@Module({
  controllers: [SincronizacionController],
  providers: [SincronizacionService, ProformasClienteService],
  exports: [ProformasClienteService],
})
export class SincronizacionModule {}
