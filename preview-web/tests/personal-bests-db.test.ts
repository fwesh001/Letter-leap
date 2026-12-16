import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

test('Postgres enforces private account reads and atomic high scores', { timeout: 15_000 }, async () => {
  const db = new PGlite();
  try {
    const a = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const b = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated, anon;
      insert into auth.users values ('${a}'), ('${b}');
    `);
    await db.exec(readFileSync(new URL('../supabase/migrations/202612170001_personal_bests.sql', import.meta.url), 'utf8'));
    const rpc = (owner: string, value: number, metric = 'classic.easy') =>
      db.query<{ best: number }>('select public.letter_leap_record_best($1, $2, $3) as best', [owner, metric, value]);
    await db.exec('set role anon');
    await assert.rejects(rpc(a, 99), { code: '42501' });
    await assert.rejects(db.query('select * from public.letter_leap_bests'), { code: '42501' });

    await db.exec(`set role authenticated; set request.jwt.claim.sub = '${a}'`);
    await assert.rejects(rpc(b, 500), { code: '42501' });
    assert.deepEqual((await rpc(a, 80)).rows, [{ best: 80 }]);
    assert.deepEqual((await rpc(a, 10)).rows, [{ best: 80 }]);
    await assert.rejects(rpc(a, 111, 'multiplayer'), { code: '23514' });
    await assert.rejects(rpc(a, 0), { code: '23514' });
    await assert.rejects(db.query('update public.letter_leap_bests set value = 500'), { code: '42501' });

    await db.exec(`set request.jwt.claim.sub = '${b}'`);
    assert.deepEqual((await db.query('select * from public.letter_leap_bests')).rows, []);
    assert.deepEqual((await rpc(b, 25)).rows, [{ best: 25 }]);
    const rows = await db.query('select user_id, value from public.letter_leap_bests');
    assert.deepEqual(rows.rows, [{ user_id: b, value: 25 }]);

    await db.exec(`reset role; delete from auth.users where id = '${a}';`);
    assert.deepEqual((await db.query('select user_id from public.letter_leap_bests')).rows, [{ user_id: b }]);
  } finally {
    await db.close();
  }
});
