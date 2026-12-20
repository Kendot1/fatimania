-- Review-only. Send as one parameterized statement on the approved owner socket
-- after the empty-cluster install and the two approved synthetic mailboxes are confirmed.
-- Bind $1/$2 to owner UUID/mailbox, $3/$4 to control UUID/mailbox.
-- Never print parameter/record values. Expected output: exactly the two static markers.
WITH intended(owner_id, mailbox, marker, form) AS (
  VALUES
    ($1::uuid, $2::text, 'fixture-owner'::text,
     '^fatimania-qa-owner-[0-9a-f]{12}@example\.test$'::text),
    ($3::uuid, $4::text, 'fixture-control'::text,
     '^fatimania-qa-control-[0-9a-f]{12}@example\.test$'::text)
),
confirmed AS (
  SELECT i.owner_id, i.marker
  FROM intended AS i JOIN auth.users AS u ON u.id = i.owner_id AND u.email = i.mailbox
  WHERE i.mailbox ~ i.form AND u.email_confirmed_at IS NOT NULL
    AND u.is_anonymous IS FALSE AND u.deleted_at IS NULL
    AND (u.banned_until IS NULL OR u.banned_until <= pg_catalog.statement_timestamp())
)
INSERT INTO fatimania_qa_data.owned_marker (owner_id, marker)
SELECT owner_id, marker
FROM confirmed
WHERE (SELECT count(*) FROM confirmed) = 2
  AND (SELECT count(DISTINCT owner_id) FROM confirmed) = 2
  AND NOT EXISTS (SELECT FROM fatimania_qa_data.owned_marker)
RETURNING marker;
