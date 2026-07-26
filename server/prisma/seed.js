import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  const hashedPassword = await bcrypt.hash('Admin@123', 12);

  // Super Admin
  await prisma.user.upsert({
    where: { email: 'admin@denr.gov.ph' },
    update: {},
    create: {
      fullname: 'Super Administrator',
      email: 'admin@denr.gov.ph',
      password: hashedPassword,
      role: 'SUPER_ADMIN',
    },
  });

  // District Admin
  await prisma.user.upsert({
    where: { email: 'district@denr.gov.ph' },
    update: {},
    create: {
      fullname: 'District Administrator',
      email: 'district@denr.gov.ph',
      password: hashedPassword,
      role: 'DISTRICT_ADMIN',
      district: 'District I',
    },
  });

  // Sample Client User
  let clientUser = await prisma.user.findUnique({ where: { email: 'client@example.com' } });
  if (!clientUser) {
    const usernameTaken = await prisma.user.findUnique({ where: { username: 'juan.delacruz' } });
    clientUser = await prisma.user.create({
      data: {
        fullname: 'Juan Dela Cruz',
        email: 'client@example.com',
        username: usernameTaken ? null : 'juan.delacruz',
        password: hashedPassword,
        role: 'CLIENT',
        status: 'ACTIVE',
        contactNumber: '09171234567',
        address: '123 Main St, Manila',
      },
    });
  }

  // Sample Permits
  const permits = [
    {
      region: 'NCR', penro: 'NCR PENRO', district: 'District I', cenro: 'Manila CENRO',
      muniCity: 'Manila', psgc: '133900000', capDr: 'CAP-001',
      dateIssd: new Date('2024-01-15'), dateExpy: new Date('2026-06-15'),
      permHoldr: 'Juan Dela Cruz', northings: '1640000', eastings: '1210000',
      remarks: 'Residential lot', permNo: 'DENR-2024-0001', proprietor: 'Juan Dela Cruz',
      typeLd: 'Residential', userId: clientUser.id, status: 'ACTIVE',
    },
    {
      region: 'NCR', penro: 'NCR PENRO', district: 'District I', cenro: 'Quezon CENRO',
      muniCity: 'Quezon City', psgc: '137400000', capDr: 'CAP-002',
      dateIssd: new Date('2023-06-01'), dateExpy: new Date('2025-07-20'),
      permHoldr: 'Maria Santos', northings: '1650000', eastings: '1215000',
      remarks: 'Commercial lot', permNo: 'DENR-2024-0002', proprietor: 'Maria Santos',
      typeLd: 'Commercial', status: 'EXPIRING_SOON',
    },
    {
      region: 'NCR', penro: 'NCR PENRO', district: 'District II', cenro: 'Makati CENRO',
      muniCity: 'Makati', psgc: '137600000', capDr: 'CAP-003',
      dateIssd: new Date('2022-03-10'), dateExpy: new Date('2025-03-10'),
      permHoldr: 'Pedro Reyes', northings: '1635000', eastings: '1212000',
      remarks: 'Industrial lot', permNo: 'DENR-2023-0003', proprietor: 'Pedro Reyes',
      typeLd: 'Industrial', status: 'EXPIRED', isExpired: true,
    },
  ];

  for (const permit of permits) {
    await prisma.permit.upsert({
      where: { permNo: permit.permNo },
      update: {},
      create: permit,
    });
  }

  // Sample Collections
  const permit1 = await prisma.permit.findUnique({ where: { permNo: 'DENR-2024-0001' } });
  if (permit1) {
    await prisma.collection.upsert({
      where: { id: 1 },
      update: {},
      create: {
        permitId: permit1.id,
        orNumber: 'OR-2024-001',
        amount: 5000.00,
        collectionDate: new Date(),
        collector: 'District Administrator',
        remarks: 'Annual permit fee',
      },
    });
  }

  console.log('✅ Seed completed!');
  console.log('   Admin: admin@denr.gov.ph / Admin@123');
  console.log('   District Admin: district@denr.gov.ph / Admin@123');
  console.log('   Client: client@example.com / Admin@123');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
