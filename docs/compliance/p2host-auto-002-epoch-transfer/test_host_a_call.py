import subprocess, json

def pg_execute(sql: str) -> str:
    cmd = [
        'docker', 'exec', '-i', 'lockerphycer-canary-lockerphycer-postgres-1',
        'psql', '-U', 'lockerphycer_user', '-d', 'lockerphycer_production',
        '-c', sql
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    return res.stdout.strip() + ' | STDERR: ' + res.stderr.strip()

sql = """
SELECT commit_consequence_idempotent(
    'effect:host_a:urn:uuid:7f3b891e-4c12-4d89-9a21-88f17a99210c:delta_750',
    'urn:uuid:7f3b891e-4c12-4d89-9a21-88f17a99210c:delta_750',
    'scope:veklom:consequence:001',
    3,
    'HOST_A',
    'urn:uuid:109b8ed5-50a4-4334-b955-601c9a8d3374',
    '{"delta": 750}'::jsonb
);
"""
print(pg_execute(sql))
