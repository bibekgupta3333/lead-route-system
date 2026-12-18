BEGIN;

CREATE TABLE IF NOT EXISTS lead_jobs (
    id uuid PRIMARY KEY,
    key_hash bytea NOT NULL UNIQUE,
    payload_hash bytea NOT NULL,
    payload jsonb,
    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'processing', 'delivered', 'failed')),
    attempt integer NOT NULL DEFAULT 0 CHECK (attempt >= 0),
    available_at timestamptz NOT NULL DEFAULT now(),
    salesforce_id text,
    CHECK ((payload IS NULL) = (status IN ('delivered', 'failed'))),
    CHECK ((salesforce_id IS NOT NULL) = (status = 'delivered'))
);

-- available_at is the retry time for pending jobs or the lease deadline for processing jobs.
CREATE INDEX IF NOT EXISTS lead_jobs_due ON lead_jobs (available_at, id)
    WHERE status IN ('pending', 'processing');

COMMIT;
