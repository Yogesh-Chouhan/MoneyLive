import { describe, expect, it } from "vitest";
import {
  decryptBackupJson,
  encryptBackupJson,
  isEncryptedEnvelope,
} from "@/lib/crypto/backupCrypto";
import {
  computeWorkspaceContentHash,
  parseAndValidateBackup,
  serializeBackupForStorage,
} from "./backupPayload";
import { createDemoWorkspace } from "@/lib/storage/demoSeed";

describe("AES-GCM Encryption & Backup Validation Engine", () => {
  it("encrypts and decrypts backup payloads with AES-GCM-256 and rejects wrong passwords", async () => {
    const demo = createDemoWorkspace("teacher_business", "u-enc");
    const serialized = await serializeBackupForStorage(demo, {
      encrypt: true,
      password: "MyStrongBackupPassword#1",
    });

    expect(serialized.encrypted).toBe(true);
    const parsedEnvelope = JSON.parse(serialized.content);
    expect(isEncryptedEnvelope(parsedEnvelope)).toBe(true);
    expect(serialized.content).not.toContain("School Salary"); // plaintext hidden

    // Without password -> prompts for password cleanly
    const needsPw = await parseAndValidateBackup(serialized.content);
    expect(needsPw.ok).toBe(false);
    expect(needsPw.needsPassword).toBe(true);

    // Wrong password -> rejected safely
    const wrongPw = await parseAndValidateBackup(serialized.content, "WrongPass123");
    expect(wrongPw.ok).toBe(false);
    expect(wrongPw.needsPassword).toBe(false);

    // Correct password -> decrypted & validated with accurate preview counts
    const valid = await parseAndValidateBackup(
      serialized.content,
      "MyStrongBackupPassword#1"
    );
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.preview.encrypted).toBe(true);
      expect(valid.preview.counts.incomeSources).toBe(demo.incomeSources.length);
      expect(valid.preview.counts.expenses).toBe(demo.expenses.length);
      expect(valid.workspace.profile.fullName).toBe("Ramesh Sharma");
    }
  });

  it("validates plain JSON backups and rejects corrupted or incompatible files", async () => {
    const demo = createDemoWorkspace("student_creator", "u-plain");
    const serialized = await serializeBackupForStorage(demo, { encrypt: false });

    const okRes = await parseAndValidateBackup(serialized.content);
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.preview.encrypted).toBe(false);
      expect(okRes.preview.ownerName).toBe("Ananya Gupta");
    }

    const corrupted = await parseAndValidateBackup("{invalid json");
    expect(corrupted.ok).toBe(false);

    const incompatible = await parseAndValidateBackup(
      JSON.stringify({ app: "OtherApp", schemaVersion: 99, data: {} })
    );
    expect(incompatible.ok).toBe(false);

    const rawEnv = await encryptBackupJson('{"test":1}', "pass1234");
    await expect(decryptBackupJson(rawEnv, "badpass")).rejects.toThrow();
  });

  it("computes deterministic content hashes to prevent redundant auto-backups", () => {
    const ws = createDemoWorkspace("teacher_business", "u-hash");
    const h1 = computeWorkspaceContentHash(ws);
    const h2 = computeWorkspaceContentHash(ws);
    expect(h1).toBe(h2);

    ws.expenses.push({
      ...ws.expenses[0],
      id: "exp-new-hash",
      amount: 999,
    });
    const h3 = computeWorkspaceContentHash(ws);
    expect(h3).not.toBe(h1);
  });
});
