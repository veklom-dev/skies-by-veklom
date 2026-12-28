import subprocess, json

def pg_execute(sql: str) -> str:
    cmd = [
        'docker', 'exec', '-i', 'lockerphycer-canary-lockerphycer-postgres-1',
        'psql', '-U', 'lockerphycer_user', '-d', 'lockerphycer_production',
        '-c', sql
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    return res.stdout.strip()

sql = """
SELECT commit_consequence_idempotent(
    'effect:host_b:stale-op-02',
    'req-host-b-stale-02',
    'scope:veklom:consequence:001',
    2, -- Stale! Highest accepted is 3
    'HOST_B',
    'urn:uuid:old-receipt-epoch-2',
    '{"delta": 100}'::jsonb
);
"""
print(pg_execute(sql))
