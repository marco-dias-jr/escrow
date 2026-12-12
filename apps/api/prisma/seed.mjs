import 'dotenv/config';
import { randomBytes, scryptSync } from 'node:crypto';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

async function main() {
  const personas = [
    {
      id: 'client-acme',
      email: 'client@escrow.com',
      name: 'Acme Corp (Client)',
      role: 'CLIENT',
      taxId: '11222333000181',
      passwordHash: hashPassword('123456'),
    },
    {
      id: 'provider-studio',
      email: 'provider@escrow.com',
      name: 'DevStudio LLC (Provider)',
      role: 'PROVIDER',
      taxId: '22333444000172',
      passwordHash: hashPassword('123456'),
    },
    {
      id: 'mediator-escrow',
      email: 'mediator@escrow.com',
      name: 'Escrow Mediation Desk (Mediator)',
      role: 'MEDIATOR',
      taxId: '33444555000163',
      passwordHash: hashPassword('123456'),
    },
  ];

  for (const p of personas) {
    await prisma.user.upsert({
      where: { id: p.id },
      update: {
        email: p.email,
        name: p.name,
        role: p.role,
        passwordHash: p.passwordHash,
      },
      create: p,
    });
  }

  console.log('B2B users seeded in PostgreSQL/NeonDB via Prisma.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
