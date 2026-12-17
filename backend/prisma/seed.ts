import { PrismaMssql } from '@prisma/adapter-mssql';
import { PrismaClient } from '../src/generated/prisma/client.js';

/** Productores de la sección 4.1 del enunciado (datos sintéticos). */
const PRODUCTORES = [
  { codigo: 'PR-0101', nombre: 'Ana Lucía Rueda Pinzón', cedula: '1098765432', cuentaBancaria: 'Ahorros 4521-889-2310', municipio: 'San Vicente de Chucurí' },
  { codigo: 'PR-0102', nombre: 'Ernesto Gómez Ardila', cedula: '91234518', cuentaBancaria: 'Ahorros 0388-112-4518', municipio: 'San Vicente de Chucurí' },
  { codigo: 'PR-0103', nombre: 'Rosa Elvira Vargas Díaz', cedula: '63450937', cuentaBancaria: 'Corriente 7710-045-9921', municipio: 'El Carmen de Chucurí' },
  { codigo: 'PR-0104', nombre: 'Jhon Fredy Quintero Mora', cedula: '1101203344', cuentaBancaria: 'Ahorros 2290-631-0075', municipio: 'Betulia' },
  { codigo: 'PR-0105', nombre: 'María del Carmen Sanabria', cedula: '37820116', cuentaBancaria: 'Ahorros 5103-208-6644', municipio: 'San Vicente de Chucurí' },
  { codigo: 'PR-0106', nombre: 'Luis Alberto Cárdenas Ríos', cedula: '13567202', cuentaBancaria: 'Corriente 3349-770-1810', municipio: 'Landázuri' },
];

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL no está definida');
const prisma = new PrismaClient({ adapter: new PrismaMssql(url) });

try {
  // Upsert por cédula: el seed se puede ejecutar varias veces sin duplicar.
  for (const p of PRODUCTORES) {
    await prisma.productor.upsert({ where: { cedula: p.cedula }, update: {}, create: p });
  }
  console.log(`Productores cargados: ${PRODUCTORES.length}`);
} finally {
  await prisma.$disconnect();
}
