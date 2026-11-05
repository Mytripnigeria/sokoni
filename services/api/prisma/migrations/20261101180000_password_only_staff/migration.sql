-- Staff sign in with email and password. The authenticator code is no longer used, so its secret and flag go.
ALTER TABLE "AdminUser" DROP COLUMN "totpSecretEnc",
DROP COLUMN "mfaEnabled";
