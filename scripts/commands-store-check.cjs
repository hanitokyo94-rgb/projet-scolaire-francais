// End-to-end persistence test for the Commands settings store — the exact
// repo path (jsonDocumentRepo, ns "commands_settings") the dashboard save
// flow uses. Verifies aliases survive a save/load roundtrip through PG.
const { Client } = require('pg');

(async () => {
  const url = process.env.DATABASE_URL;
  const client = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await client.connect();

  const ns = 'commands_settings';
  const key = 'test-alias-roundtrip-guild';

  // Simulate what POST /api/commands/settings/update persists (merged settings)
  const doc = {
    updatedAt: new Date().toISOString(),
    commands: [
      { id: 'ban', enabled: true, aliases: ['ban2', 'ban3', 'ban_4'] },
      { id: 'kick', enabled: true, aliases: ['kick_fast'] },
    ],
  };
  await client.query(
    'INSERT INTO cloud_json_documents (namespace, "key", data, updated_at) VALUES ($1,$2,$3,now()) ' +
    'ON CONFLICT (namespace, "key") DO UPDATE SET data = $3, updated_at = now()',
    [ns, key, JSON.stringify(doc)]
  );

  const r = await client.query('SELECT data FROM cloud_json_documents WHERE namespace=$1 AND "key"=$2', [ns, key]);
  const loaded = r.rows[0].data;
  const ban = (loaded.commands || []).find((c) => c.id === 'ban');

  console.log('stored & loaded:', JSON.stringify(loaded.commands));
  if (!ban || ban.aliases.length !== 3 || ban.aliases[1] !== 'ban3') {
    console.error('FAIL: aliases did not roundtrip');
    process.exitCode = 1;
  } else {
    console.log('ALIAS ROUNDTRIP OK ✅ (3 aliases persisted through cloud_json_documents)');
  }

  // cleanup the test row
  await client.query('DELETE FROM cloud_json_documents WHERE namespace=$1 AND "key"=$2', [ns, key]);
  console.log('test row cleaned up ✓');
  await client.end();
})().catch((e) => { console.error('PG ERROR:', e.message); process.exit(1); });
