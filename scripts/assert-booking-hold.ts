/**
 * Booking slot holds — real Postgres, real repository code.
 *
 * Runs the hold logic against an embedded Postgres (PGlite) served over TCP, so
 * the SQL, the partial unique index and the release/retry path are exercised
 * for real. Covers:
 *  - the column and the partial unique index exist on a fresh database;
 *  - an expired hold frees the slot and the next booking succeeds (forced
 *    release + retry after the unique violation);
 *  - a confirmed slot still answers SLOT_TAKEN;
 *  - an existing database without the column gets it from ensureBookingSchema.
 *
 * Run: npx tsx scripts/assert-booking-hold.ts
 */
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

const HOST = '127.0.0.1';
const PORT = 55432;

// Point the shared db layer at the embedded database, before importing it.
process.env.DATABASE_URL = `postgresql://postgres:postgres@${HOST}:${PORT}/postgres`;
process.env.SQL_SSL = 'false';
process.env.SQL_POOL_MAX = '1';
delete process.env.SQL_HOST;
// Keep the test offline: no Groq call, no mail, no Google Calendar.
delete process.env.TAROTALIACHATGENERICAGROQ_API_KEY;
delete process.env.TAROTITALIACHATGENERICAGROQ_API_KEY;
delete process.env.GOOGLE_CALENDAR_REFRESH_TOKEN;
delete process.env.ZOHO_PASSWORD;

let failed = 0;
function assert(cond: boolean, label: string) {
  if (!cond) {
    console.error('FAIL:', label);
    failed += 1;
  } else {
    console.log('PASS:', label);
  }
}

let pg: PGlite | null = null;
let server: PGLiteSocketServer | null = null;

async function columnExists(): Promise<boolean> {
  const res = await pg!.query(
    `SELECT 1 FROM information_schema.columns
     WHERE table_name = 'consultation_bookings' AND column_name = 'hold_expires_at'`
  );
  return res.rows.length === 1;
}

async function main() {
  pg = await PGlite.create();
  server = new PGLiteSocketServer({
    db: pg,
    port: PORT,
    host: HOST,
    // pg Pool opens more than one socket while it warms up.
    maxConnections: 10,
  });
  server.addEventListener('error', (event: Event) =>
    console.error('PGlite socket error:', (event as unknown as Error).message ?? event)
  );
  await server.start();

  const { ensureBookingSchema } = await import(
    '../src/db/ensureBookingSchema.ts'
  );
  const repo = await import('../src/db/repository.ts');

  const slot = {
    tariffId: '60m' as const,
    scheduledDate: '2027-05-10',
    scheduledTime: '10:00',
    sessionIntent: '',
    deontologyAccepted: true,
    status: 'pending_payment' as const,
  };
  const contact = { phoneWhatsApp: '3331234567' };

  // --- A. fresh database: column + partial index --------------------------
  await ensureBookingSchema();
  assert(await columnExists(), 'A1: hold_expires_at created on a fresh database');
  const idx = await pg.query(
    `SELECT indexdef FROM pg_indexes WHERE indexname = 'consultation_bookings_active_slot_idx'`
  );
  assert(idx.rows.length === 1, 'A2: active slot index exists');
  assert(
    /WHERE/i.test(String((idx.rows[0] as { indexdef?: string })?.indexdef ?? '')),
    'A3: active slot index is partial (WHERE status IN ...)'
  );

  // --- B. expired hold: the slot can be booked again ----------------------
  const first = await repo.createConsultationBooking({
    ...slot,
    ...contact,
    fullName: 'Test A',
    email: 'a@example.com',
  });
  assert(
    first.holdExpiresAt instanceof Date &&
      first.holdExpiresAt.getTime() > Date.now() + 30 * 60_000,
    'B1: a new booking holds the slot for ~35 minutes'
  );

  await pg.query(
    `UPDATE consultation_bookings SET hold_expires_at = NOW() - interval '1 minute' WHERE id = ${first.id}`
  );

  const occupied = await repo.listOccupiedSlots('2027-05-10', '2027-05-10');
  assert(
    !occupied.some((s) => s.slot === '10:00'),
    'B2: an expired hold no longer occupies the slot'
  );

  // Right after the release above, so the throttled cleanup is still skipped:
  // this step exercises the forced release + retry after the unique violation.
  const second = await repo.createConsultationBooking({
    ...slot,
    ...contact,
    fullName: 'Test B',
    email: 'b@example.com',
  });
  assert(second.id !== first.id, 'B3: booking the freed slot succeeds');
  const firstRow = await repo.getBookingById(first.id);
  assert(
    firstRow?.status === 'cancelled',
    'B4: the expired hold is cancelled'
  );

  // --- C. confirmed slot: still SLOT_TAKEN --------------------------------
  await pg.query(
    `UPDATE consultation_bookings SET status = 'confirmed', paid_at = NOW() WHERE id = ${second.id}`
  );
  let takenMessage = '';
  try {
    await repo.createConsultationBooking({
      ...slot,
      ...contact,
      fullName: 'Test C',
      email: 'c@example.com',
    });
  } catch (error) {
    takenMessage = error instanceof Error ? error.message : String(error);
  }
  assert(
    takenMessage === 'SLOT_TAKEN',
    `C1: confirmed slot answers SLOT_TAKEN (${takenMessage || 'no error'})`
  );

  // --- D. existing database without the column ----------------------------
  await pg.query(`ALTER TABLE consultation_bookings DROP COLUMN hold_expires_at`);
  assert(
    !(await columnExists()),
    'D1: column dropped to simulate an older database'
  );
  await ensureBookingSchema();
  assert(
    await columnExists(),
    'D2: ensureBookingSchema adds hold_expires_at to an existing database'
  );

  if (failed > 0) {
    console.error(`\n${failed} assertion(s) failed`);
    process.exit(1);
  }
  console.log('\nAll booking hold asserts passed.');
}

main()
  .catch((error) => {
    console.error('ERRORE:', error);
    failed += 1;
  })
  .finally(async () => {
    try {
      await server?.stop();
      await pg?.close();
    } catch {
      /* ignore */
    }
    process.exit(failed === 0 ? 0 : 1);
  });
