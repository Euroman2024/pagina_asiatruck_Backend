import { Module } from '@nestjs/common';
import { RepuestosService } from './repuestos.service';
import { RepuestosController } from './repuestos.controller';
import { SincronizacionModule } from '../sincronizacion/sincronizacion.module';

@Module({
  imports: [SincronizacionModule],
  controllers: [RepuestosController],
  providers: [RepuestosService],
})
export class RepuestosModule {}
