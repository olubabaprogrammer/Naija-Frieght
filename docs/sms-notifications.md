# SMS notifications

The database queues a message when something happens. The app sends the queue
through [Termii](https://termii.com) right after the action that caused it.

| What happened | Who gets the SMS |
| --- | --- |
| A new request, or a new offer | The side that has to answer (at most 5 a day) |
| Accepted or declined | The side that asked |
| The farmer paid | Truck owner |
| The load arrived, with the 3-day deadline | Farmer |
| Last day before the automatic payout | Farmer |
| The farmer reported a problem | Truck owner |
| Payout approved | Truck owner |
| Refund approved | Farmer |

## Setup

1. Run `supabase/migrations/016_notifications.sql` in the Supabase SQL editor.
2. Create a Termii account, add credit and register a sender ID (3 to 11
   characters).
3. Ask support@termii.com to activate the **DND** route. It is the one for
   transactional messages. The `generic` route does not reach numbers on Do Not
   Disturb, or MTN numbers between 8PM and 8AM.
4. Fill in `TERMII_API_KEY`, `TERMII_BASE_URL` and `TERMII_SENDER_ID` (see
   `.env.example`). `SUPABASE_SERVICE_ROLE_KEY` has to be set as well.

Without these settings the app works as before and sends nothing. Messages
older than a day are never sent, so turning SMS on does not send old news.

## The scheduler, once the app is online

Reminders, automatic payouts and retries have no user action behind them, so
Supabase has to call the app every 5 minutes. Supabase cannot reach
`localhost`, so do this after deploying:

1. Set `CRON_SECRET` on the server to a long random text.
2. Turn on the **pg_net** extension (Database -> Extensions).
3. Run this in the SQL editor with your own secret and address:

```sql
select vault.create_secret('YOUR_CRON_SECRET', 'cron_secret');

select cron.schedule(
  'send-notifications',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://YOUR_APP_ADDRESS/api/notifications/send',
    headers := jsonb_build_object(
      'Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets
                    where name = 'cron_secret')
    )
  );
  $$
);
```

## When a message does not arrive

```sql
select kind, status, attempts, error, created_at
from public.notifications
order by created_at desc
limit 20;
```
