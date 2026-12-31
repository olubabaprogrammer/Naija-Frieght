-- Payment records can no longer be deleted along with a load, a trip or a truck.
-- Run this file in the Supabase SQL editor after 014_auto_approve_payouts.sql.
-- It is safe to run again.
--
-- Deleting a load, a trip or a truck also deletes its matches, and that used
-- to delete the payments too: a farmer could delete a paid load, and a truck
-- owner lost the record of the money they were still owed by deleting the
-- truck. Now the database refuses to delete a match that has a payment, and
-- with it everything the match hangs on.

alter table public.payments drop constraint if exists payments_match_id_fkey;
alter table public.payments add constraint payments_match_id_fkey
  foreign key (match_id) references public.matches (id) on delete restrict;
  