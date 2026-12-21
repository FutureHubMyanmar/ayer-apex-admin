-- One-time credential change for the existing Ayer Apex administrator.
UPDATE "User"
SET "password" = '$2a$12$1UOwnPAyxoEO5Y3QLtNNb.MZ5I.7txSSeabdE6a8DIvdUQBZdDuK2',
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "email" = 'admin@ayerapex.com';
