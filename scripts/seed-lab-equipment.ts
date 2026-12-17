import { PrismaClient } from '@prisma/client';
import 'dotenv/config';

/**
 * Seed awal peralatan standar Laboratorium dari form F/IKA.6.4.1/MET/04 Tahun 2026
 * (Suhu Udara, Kelembapan Udara, Tekanan Udara, Aliran/Kecepatan Angin).
 *
 * - Alat yang sama di beberapa form (mis. Termohigrometer MI70/HMP 155 di Suhu dan
 *   Kelembapan) digabung jadi SATU alat dengan beberapa ruang lingkup.
 * - Aman dijalankan berulang: alat yang sudah ada (klasifikasi + nama + merek + tipe
 *   + nomor seri sama) dilewati, tidak diduplikasi.
 * - Semua alat diberi status BAIK, berlaku sejak hari skrip dijalankan.
 *
 * Jalankan:  npx tsx scripts/seed-lab-equipment.ts
 */
const prisma = new PrismaClient();
const SEED_ACTOR = 'Seed Awal (MET/04 2026)';

interface SeedItem {
  klasifikasi: 'PRIMER' | 'KERJA' | 'TRANSFER' | 'CEK';
  ruangLingkup: ('SUHU' | 'KELEMBAPAN' | 'TEKANAN' | 'ANGIN')[];
  namaAlat: string;
  merk: string;
  tipe: string;
  nomorSeri: string;
  tanggalKalibrasi: string | null;
  intervalKalibrasi: string;
  catatan: string | null;
}

const ITEMS: SeedItem[] = [
  {
    "klasifikasi": "PRIMER",
    "ruangLingkup": [
      "SUHU"
    ],
    "namaAlat": "Termometer Digital",
    "merk": "Fluke Hart Scientific",
    "tipe": "Display: 1502A\nSensor: 5627A",
    "nomorSeri": "Display: B28147\nSensor: 882428",
    "tanggalKalibrasi": "2026-01-23",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "KERJA",
    "ruangLingkup": [
      "SUHU"
    ],
    "namaAlat": "Termometer Digital",
    "merk": "Fluke-Hart Scientific",
    "tipe": "Display: 1502A\nSensor: 5627A",
    "nomorSeri": "Display: B37393\nSensor: 846229",
    "tanggalKalibrasi": "2026-06-02",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "KERJA",
    "ruangLingkup": [
      "SUHU"
    ],
    "namaAlat": "Termometer Digital",
    "merk": "Fluke-Hart Scientific",
    "tipe": "Display: 1502A\nSensor: 5615",
    "nomorSeri": "Display: B59942\nSensor: 935752",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "KERJA",
    "ruangLingkup": [
      "SUHU"
    ],
    "namaAlat": "Termometer Digital",
    "merk": "Fluke-Hart Scientific",
    "tipe": "Display: 1529\nSensor: 5626",
    "nomorSeri": "Display: B54398\nSensor: 3665",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "TRANSFER",
    "ruangLingkup": [
      "SUHU",
      "KELEMBAPAN"
    ],
    "namaAlat": "Termohigrometer Digital",
    "merk": "Vaisala",
    "tipe": "Display: MI70\nSensor: HMP 155",
    "nomorSeri": "Display: J3440056\nSensor: J3430012",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "TRANSFER",
    "ruangLingkup": [
      "SUHU",
      "KELEMBAPAN"
    ],
    "namaAlat": "Termohigrometer Digital",
    "merk": "Vaisala",
    "tipe": "Display: MI70\nSensor: HMP 155",
    "nomorSeri": "Display: J3440047\nSensor: J3430008",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "TRANSFER",
    "ruangLingkup": [
      "SUHU",
      "KELEMBAPAN"
    ],
    "namaAlat": "Termohigrometer Digital",
    "merk": "Vaisala",
    "tipe": "Display: MI70\nSensor: HMP 155",
    "nomorSeri": "Display: J3440043\nSensor: J3430005",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "TRANSFER",
    "ruangLingkup": [
      "SUHU"
    ],
    "namaAlat": "Termometer Gelas",
    "merk": "Thermo Schneider",
    "tipe": "BB/BK",
    "nomorSeri": "1042/12",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "TRANSFER",
    "ruangLingkup": [
      "SUHU"
    ],
    "namaAlat": "Termometer Gelas",
    "merk": "Thermo Schneider",
    "tipe": "BB/BK",
    "nomorSeri": "1060/12",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "TRANSFER",
    "ruangLingkup": [
      "SUHU"
    ],
    "namaAlat": "Termometer Gelas",
    "merk": "Thermo Schneider",
    "tipe": "BB/BK",
    "nomorSeri": "1398/13",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "TRANSFER",
    "ruangLingkup": [
      "SUHU"
    ],
    "namaAlat": "Termometer Digital",
    "merk": "Fluke-Hart Scientific",
    "tipe": "Display: 53IIB\nSensor: 5627A",
    "nomorSeri": "17280030",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "CEK",
    "ruangLingkup": [
      "SUHU",
      "TEKANAN"
    ],
    "namaAlat": "Barotermohigrometer Digital",
    "merk": "Comet",
    "tipe": "D4141",
    "nomorSeri": "19910161",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "CEK",
    "ruangLingkup": [
      "SUHU"
    ],
    "namaAlat": "Termometer Digital",
    "merk": "Lucx Instruments",
    "tipe": "Sensor 1 : SHT-40",
    "nomorSeri": "",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "CEK",
    "ruangLingkup": [
      "SUHU"
    ],
    "namaAlat": "Termometer Digital",
    "merk": "Lucx Instruments",
    "tipe": "Sensor 2 : SHT-40",
    "nomorSeri": "",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "CEK",
    "ruangLingkup": [
      "SUHU"
    ],
    "namaAlat": "Termometer Digital",
    "merk": "Lucx Instruments",
    "tipe": "Sensor 3 : SHT-40",
    "nomorSeri": "",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "CEK",
    "ruangLingkup": [
      "SUHU"
    ],
    "namaAlat": "Termometer Digital",
    "merk": "Lucx Instruments",
    "tipe": "Sensor 4 : SHT-40",
    "nomorSeri": "",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "CEK",
    "ruangLingkup": [
      "SUHU"
    ],
    "namaAlat": "Termometer Digital",
    "merk": "Lucx Instruments",
    "tipe": "Sensor 5 : SHT-40",
    "nomorSeri": "",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "CEK",
    "ruangLingkup": [
      "SUHU"
    ],
    "namaAlat": "Termometer Digital",
    "merk": "Lucx Instruments",
    "tipe": "Sensor 6: SHT-40",
    "nomorSeri": "",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "PRIMER",
    "ruangLingkup": [
      "KELEMBAPAN"
    ],
    "namaAlat": "Termohigrometer Digital",
    "merk": "Vaisala",
    "tipe": "HMT 333",
    "nomorSeri": "G3020133",
    "tanggalKalibrasi": "2026-01-21",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "KERJA",
    "ruangLingkup": [
      "KELEMBAPAN"
    ],
    "namaAlat": "Termohigrometer Digital",
    "merk": "Vaisala",
    "tipe": "HMT 330",
    "nomorSeri": "H3330119",
    "tanggalKalibrasi": "2026-05-20",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "TRANSFER",
    "ruangLingkup": [
      "KELEMBAPAN"
    ],
    "namaAlat": "Termohigrometer Digital",
    "merk": "Vaisala",
    "tipe": "HMT 333",
    "nomorSeri": "P2320558",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "TRANSFER",
    "ruangLingkup": [
      "KELEMBAPAN"
    ],
    "namaAlat": "Termohigrometer Digital",
    "merk": "Vaisala",
    "tipe": "HMT 333",
    "nomorSeri": "P2320557",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "TRANSFER",
    "ruangLingkup": [
      "KELEMBAPAN"
    ],
    "namaAlat": "Termohigrometer Digital",
    "merk": "Vaisala",
    "tipe": "HMT333",
    "nomorSeri": "U1021236",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "TRANSFER",
    "ruangLingkup": [
      "KELEMBAPAN"
    ],
    "namaAlat": "Termohigrometer Digital",
    "merk": "Vaisala",
    "tipe": "HMT333",
    "nomorSeri": "P2240094",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "TRANSFER",
    "ruangLingkup": [
      "KELEMBAPAN"
    ],
    "namaAlat": "Termohigrometer Analog",
    "merk": "Meter",
    "tipe": "",
    "nomorSeri": "",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "CEK",
    "ruangLingkup": [
      "KELEMBAPAN"
    ],
    "namaAlat": "Termohigrometer Digital",
    "merk": "Vaisala",
    "tipe": "HMT 333",
    "nomorSeri": "P3850588",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "PRIMER",
    "ruangLingkup": [
      "TEKANAN"
    ],
    "namaAlat": "Barometer Digital",
    "merk": "Pharoscientific",
    "tipe": "745-16B",
    "nomorSeri": "143975",
    "tanggalKalibrasi": "2026-01-28",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "KERJA",
    "ruangLingkup": [
      "TEKANAN"
    ],
    "namaAlat": "Barometer Digital",
    "merk": "Vaisala",
    "tipe": "PTB330",
    "nomorSeri": "G2950007",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "KERJA",
    "ruangLingkup": [
      "TEKANAN"
    ],
    "namaAlat": "Barometer Digital",
    "merk": "Vaisala",
    "tipe": "PTB330",
    "nomorSeri": "G2950001",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "KERJA",
    "ruangLingkup": [
      "TEKANAN"
    ],
    "namaAlat": "Barometer Digital",
    "merk": "Vaisala",
    "tipe": "PTB330",
    "nomorSeri": "G2950005",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "KERJA",
    "ruangLingkup": [
      "TEKANAN"
    ],
    "namaAlat": "Barometer Digital",
    "merk": "Vaisala",
    "tipe": "PTB330",
    "nomorSeri": "H3330013",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "KERJA",
    "ruangLingkup": [
      "TEKANAN"
    ],
    "namaAlat": "Barometer Digital",
    "merk": "Vaisala",
    "tipe": "PTB330",
    "nomorSeri": "H3330014",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "KERJA",
    "ruangLingkup": [
      "TEKANAN"
    ],
    "namaAlat": "Barograph Analog",
    "merk": "Fischer",
    "tipe": "Barograph-225",
    "nomorSeri": "369",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "KERJA",
    "ruangLingkup": [
      "TEKANAN"
    ],
    "namaAlat": "Barotermohigrometer Digital",
    "merk": "Comet",
    "tipe": "D4141",
    "nomorSeri": "19910153",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "KERJA",
    "ruangLingkup": [
      "TEKANAN"
    ],
    "namaAlat": "Barotermohigrometer Digital",
    "merk": "Comet",
    "tipe": "D4141",
    "nomorSeri": "19910151",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "TRANSFER",
    "ruangLingkup": [
      "TEKANAN"
    ],
    "namaAlat": "Barometer Digital",
    "merk": "Vaisala",
    "tipe": "Sensor: PTB 330\nDisplay: M170",
    "nomorSeri": "Sensor: J3240006\nDisplay: J344043",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "TRANSFER",
    "ruangLingkup": [
      "TEKANAN"
    ],
    "namaAlat": "Barometer Digital",
    "merk": "Vaisala",
    "tipe": "Sensor: PTB 330\nDisplay: M170",
    "nomorSeri": "Sensor: J3240004\nDisplay: J3440047",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "TRANSFER",
    "ruangLingkup": [
      "TEKANAN"
    ],
    "namaAlat": "Barometer Digital",
    "merk": "Vaisala",
    "tipe": "Sensor: PTB 330\nDisplay: M170",
    "nomorSeri": "Sensor: J3240017\nDisplay: J3440056",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "PRIMER",
    "ruangLingkup": [
      "ANGIN"
    ],
    "namaAlat": "Anemometer Digital",
    "merk": "Vector Instruments",
    "tipe": "A100K",
    "nomorSeri": "3644",
    "tanggalKalibrasi": "2026-01-29",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "KERJA",
    "ruangLingkup": [
      "ANGIN"
    ],
    "namaAlat": "Anemometer Digital",
    "merk": "Vector Instruments",
    "tipe": "A100L2*",
    "nomorSeri": "14577",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": "Alat standar kerja ini digunakan juga sebagai standar cek."
  },
  {
    "klasifikasi": "KERJA",
    "ruangLingkup": [
      "ANGIN"
    ],
    "namaAlat": "Anemometer Digital",
    "merk": "RM Young",
    "tipe": "",
    "nomorSeri": "03002/12333",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "KERJA",
    "ruangLingkup": [
      "ANGIN"
    ],
    "namaAlat": "Anemometer Digital",
    "merk": "Vector Instruments",
    "tipe": "A100L2",
    "nomorSeri": "14580",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "TRANSFER",
    "ruangLingkup": [
      "ANGIN"
    ],
    "namaAlat": "Handheld Anemometer",
    "merk": "AMES",
    "tipe": "RVM-96 B1",
    "nomorSeri": "746",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "TRANSFER",
    "ruangLingkup": [
      "ANGIN"
    ],
    "namaAlat": "Handheld Anemometer",
    "merk": "AMES",
    "tipe": "RVM-96 B1",
    "nomorSeri": "1354",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "TRANSFER",
    "ruangLingkup": [
      "ANGIN"
    ],
    "namaAlat": "Ultrasonic Anemometer (Backup)",
    "merk": "Vaisala",
    "tipe": "WXT532 2B1B1A1A1A1A",
    "nomorSeri": "R4150047",
    "tanggalKalibrasi": null,
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  },
  {
    "klasifikasi": "CEK",
    "ruangLingkup": [
      "ANGIN"
    ],
    "namaAlat": "Handheld Anemometer",
    "merk": "AMES",
    "tipe": "RVM-96 B",
    "nomorSeri": "547",
    "tanggalKalibrasi": "2026-02-18",
    "intervalKalibrasi": "1 Tahun",
    "catatan": null
  }
];

async function main() {
  const today = new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00.000Z');
  let created = 0;
  let skipped = 0;

  for (const it of ITEMS) {
    const exists = await prisma.labEquipment.findFirst({
      where: {
        klasifikasi: it.klasifikasi,
        namaAlat: it.namaAlat,
        merk: it.merk,
        tipe: it.tipe,
        nomorSeri: it.nomorSeri,
      },
    });
    if (exists) {
      skipped += 1;
      continue;
    }
    await prisma.labEquipment.create({
      data: {
        klasifikasi: it.klasifikasi,
        ruangLingkup: it.ruangLingkup,
        namaAlat: it.namaAlat,
        merk: it.merk,
        tipe: it.tipe,
        nomorSeri: it.nomorSeri,
        tanggalKalibrasi: it.tanggalKalibrasi ? new Date(it.tanggalKalibrasi + 'T00:00:00.000Z') : null,
        intervalKalibrasi: it.intervalKalibrasi,
        status: 'BAIK',
        statusSejak: today,
        catatan: it.catatan,
        statusLogs: { create: { status: 'BAIK', tanggal: today, actor: SEED_ACTOR } },
      },
    });
    created += 1;
  }

  console.log(`Selesai. Ditambahkan: ${created}, dilewati (sudah ada): ${skipped}, total data seed: ${ITEMS.length}.`);
}

main()
  .catch((e) => {
    console.error('Seed gagal:', e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());