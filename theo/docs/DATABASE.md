# The database (optional)

Without it, everything lives on one tablet. With it, his progress is backed up, can move to another device, and Claude can read what happened and send a tune-up without anyone touching the tablet.

It is set up: Supabase project `theos-world`, in Seoul. The steps below are for doing it again.

## Set up (Supabase)

1. Create a project. Seoul is `ap-northeast-2`. The free plan is plenty, but free projects pause when unused for about a week.
2. Run `supabase/001_theo.sql` in the SQL editor.
3. Make up a long family code (four random words or more) and add the learner. Run it in the SQL editor; don't save it in this repository:
   ```sql
   insert into theo.learners (nickname, code_hash)
   values ('T', encode(extensions.digest('YOUR-LONG-CODE', 'sha256'), 'hex'));
   ```
4. Put the project URL and the *publishable* key into `js/data/config.js`, and bump `VERSION` in `sw.js`.
5. On the tablet: grown-ups → Settings → type the family code.

The publishable key is public by design. It can't read or write any table; it can only call `theo_sync`, which does nothing without the family code. Never put the secret or service-role key in the app.

## The feedback loop

```sql
select * from theo.skill_report order by share_right;           -- last 14 days, with the usual mistake
select at, skill, ok, tag, data from theo.events where area = 'math' order by at desc limit 200;

insert into theo.tuneups (learner_id, plan)                      -- written following docs/TUNEUP.md
select id, '{"forParent": "…", "focus": {"tt": 1}}'::jsonb from theo.learners;
```

The tablet checks every tune-up again and drops anything malformed. To withdraw one: `update theo.tuneups set active = false where id = …;`

To erase everything: `delete from theo.learners;` removes his events, backup and tune-ups with him.
