import 'dotenv/config';
import { PrismaClient, Rol } from '../generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcryptjs';

/**
 * Crea (o actualiza) el admin con ADMIN_EMAIL / ADMIN_PASSWORD.
 *
 *   npm run seed:admin                       → crea el admin o le pone esa contraseña
 *   node dist/scripts/create-admin.js --al-arrancar
 *        → modo del arranque en producción: solo lo crea si no existe, nunca cambia una
 *          contraseña existente, y si faltan las variables no hace nada (no detiene el arranque).
 */
async function main() {
  const alArrancar = process.argv.includes('--al-arrancar');
  const email = process.env.ADMIN_EMAIL ?? 'admin@asiatruk.com';
  const password = process.env.ADMIN_PASSWORD;

  // Sin clave por defecto: un admin con una clave conocida sería una puerta abierta en producción
  if (!password || password.length < 8) {
    if (alArrancar) return;
    throw new Error('Define ADMIN_PASSWORD (mínimo 8 caracteres) en el .env antes de crear el admin.');
  }

  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter });

  try {
    if (alArrancar && (await prisma.usuario.findUnique({ where: { email } }))) return;

    const hashed = await bcrypt.hash(password, 10);
    const admin = await prisma.usuario.upsert({
      where: { email },
      update: { password: hashed, rol: Rol.ADMIN, emailVerificado: true },
      create: { email, password: hashed, rol: Rol.ADMIN, nombre: 'Admin', emailVerificado: true },
    });
    console.log(`Admin listo: ${admin.email} (rol: ${admin.rol})`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
