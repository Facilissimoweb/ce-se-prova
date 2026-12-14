-- Release legacy `pending_payment` bookings with no hold deadline.
--
-- Before hold expiration existed, `pending_payment` rows were written with
-- `hold_expires_at` NULL. `occupiedSlotCondition()` in src/db/repository.ts lets
-- those rows keep their slot forever, because nothing can prove they are stale.
--
-- This script cancels them, the same way releaseExpiredBookingHolds() cancels
-- an expired hold: status -> 'cancelled'. A cancelled row no longer occupies
-- the slot, and the partial unique index stops counting it.
--
-- Safety rules, in the WHERE clause:
--   1. only `pending_payment` (confirmed bookings are never touched);
--   2. only rows without a deadline (`hold_expires_at IS NULL`);
--   3. only unpaid rows (`paid_at IS NULL`);
--   4. a row with a Stripe session is released only when that session is dead.
--      Stripe closes a Checkout session at most 24 hours after creation, so we
--      wait 25 hours to be sure. A live session is left alone: a payment can
--      still arrive, and the webhook would put the booking back to 'confirmed'.
--   5. rows created in the last 25 hours stay: they may still be in checkout.
--
-- Rows are locked with FOR UPDATE SKIP LOCKED, in one short transaction with a
-- statement timeout. Re-running the script is safe: it changes nothing the
-- second time. If a row was locked by another transaction, the run skips it;
-- run the script again later to catch it.

------------------------------------------------------------------
-- 1. DRY RUN — look before you change anything.
--    Copy the output: it is your only simple way back.
------------------------------------------------------------------
SELECT
  id,
  scheduled_date,
  scheduled_time,
  status,
  created_at,
  round(extract(epoch FROM now() - created_at) / 3600) AS age_hours,
  stripe_session_id,
  full_name,
  email
FROM consultation_bookings
WHERE status = 'pending_payment'
  AND hold_expires_at IS NULL
  AND paid_at IS NULL
  AND (stripe_session_id IS NULL OR created_at < now() - interval '25 hours')
ORDER BY scheduled_date, scheduled_time, id;

------------------------------------------------------------------
-- 2. How many rows block a slot right now, and how many this script frees.
------------------------------------------------------------------
SELECT
  count(*) AS blocked_now,
  count(*) FILTER (
    WHERE stripe_session_id IS NULL
       OR created_at < now() - interval '25 hours'
  ) AS freed_by_this_script,
  count(*) FILTER (
    WHERE stripe_session_id IS NOT NULL
      AND created_at >= now() - interval '25 hours'
  ) AS still_in_checkout
FROM consultation_bookings
WHERE status = 'pending_payment'
  AND hold_expires_at IS NULL
  AND paid_at IS NULL;

------------------------------------------------------------------
-- 3. RELEASE — run this block on its own, inside one transaction.
--    Delete the DRY RUN above first if your client runs the whole file.
------------------------------------------------------------------
BEGIN;

SET LOCAL statement_timeout = '30s';

WITH legacy AS (
  SELECT id
  FROM consultation_bookings
  WHERE status = 'pending_payment'
    AND hold_expires_at IS NULL
    AND paid_at IS NULL
    AND (stripe_session_id IS NULL OR created_at < now() - interval '25 hours')
  FOR UPDATE SKIP LOCKED
)
UPDATE consultation_bookings AS b
SET status = 'cancelled',
    updated_at = now()
FROM legacy
WHERE b.id = legacy.id
  -- Re-check after the lock: the row may have been paid in the meantime.
  AND b.status = 'pending_payment'
  AND b.hold_expires_at IS NULL
  AND b.paid_at IS NULL
RETURNING b.id, b.scheduled_date, b.scheduled_time, b.stripe_session_id;

COMMIT;

------------------------------------------------------------------
-- 4. VERIFY — after the release.
--    `held_now` should be only rows still inside their 25 hours.
--    `freed` is the number of rows step 3 cancelled.
------------------------------------------------------------------
SELECT
  count(*) FILTER (
    WHERE status = 'pending_payment' AND hold_expires_at IS NULL
  ) AS held_now,
  count(*) FILTER (
    WHERE status = 'cancelled'
      AND hold_expires_at IS NULL
      AND updated_at > now() - interval '1 hour'
  ) AS freed
FROM consultation_bookings;
