# Set up Supabase (about 10 minutes)

Without these settings the app runs as the local demo with three made-up logins. With them
people log in or create their own account, and data is saved to a shared database.

Menu names are from Supabase's documentation at the time of writing and may differ a
little in the dashboard.

## 1. Create the project

1. Sign in at [supabase.com](https://supabase.com) and press **New project**.
2. Pick the **Free** plan, a name such as `start-hub`, and a region in the EU.
3. Set a database password and keep it for yourself. The app does not use it.
4. Wait until the project is ready.

## 2. Create the tables and rules

1. Open **SQL Editor**, then **New query**.
2. Copy all of [`supabase/schema.sql`](supabase/schema.sql), paste it, press **Run**.
   **Already set up?** Run the whole file again after updating the app. It is safe to repeat.
3. Optional: do the same with [`supabase/sample-events.sql`](supabase/sample-events.sql)
   to have some made-up events.

## 3. Let test accounts sign in without email

1. Open **Authentication**, then **Sign In / Providers**, then **Email**.
2. Turn **Confirm email** off and save.

Why: Supabase's built-in email only delivers to the members of your own Supabase team. With
confirmation on, nobody else can finish signing up unless you connect your own email server.
The trade-off: addresses are not verified. Use this for the demo only.

## 4. Copy the two public values

1. **Project URL**: press **Connect** at the top of the project (looks like
   `https://abcd.supabase.co`).
2. **Publishable key**: **Project Settings**, then **API Keys** (starts with
   `sb_publishable_`).

Never use the **secret** key (`sb_secret_...`) or `service_role` key here. They ignore every
rule. The build refuses them.

## 5. Put them in `.env.local`

Open `.env.local` in the project folder and fill in the two lines:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

`.env.local` is not committed. Then start the app (restart it if it was running):

```
npm run dev
```

## 6. Make yourself the first admin

1. Open the app, choose **Create account**, and sign up. You start as Participant.
2. In the Supabase **SQL Editor**, run this with your login email:

   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'PUT-YOUR-LOGIN-EMAIL-HERE');
   ```

3. It should report one changed row. Reload the app. You now see **Roles** and can give
   others their role there.

## 7. Switch the published site over

1. On GitHub: **Settings**, **Secrets and variables**, **Actions**, tab **Variables**.
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` with the same
   two values.
3. Open **Actions**, **Pipeline**, **Run workflow**.

To go back to the local demo, delete the two variables and run the pipeline again.

## Good to know

- Anyone who has the link can create an account, as Participant. To stop new sign-ups, turn
  off **Allow new users to sign up** in the Authentication settings.
- Email addresses are personal data and are stored in your Supabase project. Use test
  addresses and made-up names.
- **Reset demo** exists only in the local demo. To clear test posts in the database, run
  `delete from public.posts;` in the SQL Editor.
- Free projects are paused after a period without use. Open the dashboard before a demo.

## When something goes wrong

| What you see                              | What to do                                                                                      |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------- |
| "The database is not set up yet"          | Run `supabase/schema.sql` (step 2).                                                             |
| "Email not confirmed"                     | Step 3, then delete that user under **Authentication**, **Users**, and sign up again.           |
| "Invalid login credentials"               | Wrong email or password, or the account does not exist yet.                                     |
| Still the demo accounts on the login page | Both values must be filled in. Restart `npm run dev`; for the live site run the pipeline again. |
| "The server cannot be reached"            | Check the Project URL, and that the project is not paused.                                      |
