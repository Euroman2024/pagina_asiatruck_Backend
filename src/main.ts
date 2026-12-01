import 'dotenv/config';
//console.log('DATABASE_URL cargada:', process.env.DATABASE_URL);
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { json, urlencoded } from 'express';
import { AppModule } from './app.module';

/** Muestra al arrancar qué variables de configuración llegaron (solo nombres y largo, nunca el valor). */
function revisarVariables() {
  const nombres = ['NODE_ENV', 'PORT', 'DATABASE_URL', 'JWT_SECRET', 'FRONTEND_URL', 'SYNC_API_KEY', 'PROFORMAS_SYNC_URL'];
  const estado = nombres.map((n) => {
    const v = process.env[n];
    return `${n}=${v === undefined ? 'NO EXISTE' : v.trim() === '' ? 'VACÍA' : `ok (${v.length} car.)`}`;
  });
  console.log(`[config] ${estado.join(' | ')}`);
  const parecidas = Object.keys(process.env).filter((k) => /jwt|secret/i.test(k) && k !== 'JWT_SECRET');
  if (parecidas.length) console.log(`[config] variables con nombre parecido: ${parecidas.join(', ')}`);
}

async function bootstrap() {
  revisarVariables();
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.use(json({ limit: '15mb' }));
  app.use(urlencoded({ extended: true, limit: '15mb' }));
  app.use(cookieParser());
  app.enableCors({
    origin: process.env.FRONTEND_URL ?? 'http://localhost:3001',
    credentials: true,
  });
  app.useGlobalPipes(new ValidationPipe({ transform: true }));
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
