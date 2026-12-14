"""Apply every migration to a throwaway local Postgres and run supabase/tests/rls_phase1.sql.

Needs Docker. Never connects to a Supabase project: it starts its own container from the
Supabase Postgres image and removes it at the end.
"""

import pathlib
import subprocess
import sys
import time
import uuid

ROOT = pathlib.Path(__file__).resolve().parent.parent
IMAGE = "public.ecr.aws/supabase/postgres:17.12.0.006"


def docker(*args, **kwargs):
    return subprocess.run(["docker", *args], capture_output=True, text=True, encoding="utf-8", **kwargs)


def psql(name, path, user="postgres"):
    result = docker(
        "exec", "-i", "-e", "PGPASSWORD=postgres", name,
        "psql", "-h", "127.0.0.1", "-U", user, "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-q",
        "-o", "/dev/null", "-f", "-",
        input=path.read_text(encoding="utf-8"),
    )
    if result.returncode != 0:
        print(result.stdout + result.stderr)
        sys.exit(f"FAILED: {path.relative_to(ROOT)}")
    return result.stdout + result.stderr


def wait_until_ready(name):
    """The image restarts Postgres once during init, so require two good checks in a row."""
    good = 0
    for _ in range(90):
        check = docker(
            "exec", "-e", "PGPASSWORD=postgres", name,
            "psql", "-h", "127.0.0.1", "-U", "postgres", "-tAc",
            "select 1 from pg_roles where rolname = 'authenticated'",
        )
        good = good + 1 if check.stdout.strip() == "1" else 0
        if good == 3:
            return
        time.sleep(2)
    sys.exit("Postgres did not become ready")


def main():
    name = f"fellow-rls-{uuid.uuid4().hex[:8]}"
    started = docker("run", "-d", "--name", name, "-e", "POSTGRES_PASSWORD=postgres", IMAGE)
    if started.returncode != 0:
        sys.exit(f"Could not start the database container:\n{started.stderr}")
    try:
        wait_until_ready(name)
        psql(name, ROOT / "supabase" / "tests" / "local_stubs.sql", user="supabase_admin")
        for migration in sorted((ROOT / "supabase" / "migrations").glob("*.sql")):
            psql(name, migration)
            print(f"applied {migration.name}")
        output = psql(name, ROOT / "supabase" / "tests" / "rls_phase1.sql")
        for line in output.splitlines():
            if "ok - " in line or "PASSED" in line:
                print(line.split("NOTICE:  ")[-1])
        print("ALL RLS TESTS PASSED")
    finally:
        docker("rm", "-f", "-v", name)


if __name__ == "__main__":
    main()
