-- Better Auth uses the user ID as the account ID for password credentials.
-- Keep an existing canonical row. A prior recovery may have created it alongside a legacy row.
WITH legacy_credentials AS (
  SELECT DISTINCT ON (legacy."userId") legacy."id"
  FROM "account" AS legacy
  WHERE legacy."providerId" = 'credential'
    AND NOT EXISTS (
      SELECT 1
      FROM "account" AS canonical
      WHERE canonical."userId" = legacy."userId"
        AND canonical."providerId" = 'credential'
        AND canonical."accountId" = canonical."userId"::text
    )
  ORDER BY legacy."userId", (legacy."password" IS NOT NULL) DESC, legacy."updatedAt" DESC, legacy."id"
)
UPDATE "account" AS credential
SET "accountId" = credential."userId"::text
FROM legacy_credentials
WHERE credential."id" = legacy_credentials."id";
