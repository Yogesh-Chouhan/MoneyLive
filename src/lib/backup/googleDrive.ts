const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const BACKUP_FOLDER_NAME = "MoneyLive Backups";
const BACKUP_FILE_NAME = "MoneyLive_Backup.json";
const GIS_SCRIPT_URL = "https://accounts.google.com/gsi/client";

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface TokenClient {
  requestAccessToken: (opts?: { prompt?: string }) => void;
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (resp: TokenResponse) => void;
    error_callback?: (err: { type?: string; message?: string }) => void;
  }) => TokenClient;
  revoke: (token: string, done?: () => void) => void;
}

export function getGoogleClientId(): string {
  return (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "").trim();
}

export function isGoogleDriveConfigured(): boolean {
  const id = getGoogleClientId();
  return Boolean(id && !id.includes("your-google-oauth-client-id"));
}

let gisLoadPromise: Promise<void> | null = null;

export function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google Identity Services requires a browser."));
  }
  const win = window as unknown as { google?: { accounts?: { oauth2?: GoogleAccountsOAuth2 } } };
  if (win.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoadPromise = null;
      reject(new Error("Failed to load Google Identity Services. Check internet connection."));
    };
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

export async function requestGoogleDriveAccessToken(
  promptMode: "" | "consent" | "select_account" = "consent"
): Promise<{ accessToken: string; expiresAt: number }> {
  const clientId = getGoogleClientId();
  if (!isGoogleDriveConfigured()) {
    throw new Error(
      "Google OAuth Client ID (NEXT_PUBLIC_GOOGLE_CLIENT_ID) is not configured yet."
    );
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error("इंटरनेट उपलब्ध नहीं है। Google Sign-In के लिए इंटरनेट ज़रूरी है।");
  }

  await loadGoogleIdentityScript();
  const win = window as unknown as { google?: { accounts?: { oauth2?: GoogleAccountsOAuth2 } } };
  const oauth2 = win.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error("Google Identity Services failed to initialize.");
  }

  return new Promise((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(
            new Error(resp.error_description || resp.error || "Google authorization was cancelled.")
          );
          return;
        }
        const expiresInSec = Number(resp.expires_in) || 3500;
        resolve({
          accessToken: resp.access_token,
          expiresAt: Date.now() + expiresInSec * 1000,
        });
      },
      error_callback: (err) => {
        reject(new Error(err?.message || err?.type || "Google sign-in popup blocked or failed."));
      },
    });
    client.requestAccessToken({ prompt: promptMode });
  });
}

export function revokeGoogleToken(accessToken: string): void {
  if (typeof window === "undefined" || !accessToken) return;
  const win = window as unknown as { google?: { accounts?: { oauth2?: GoogleAccountsOAuth2 } } };
  win.google?.accounts?.oauth2?.revoke(accessToken, () => {});
}

export async function fetchGoogleDriveUserInfo(
  accessToken: string
): Promise<{ email?: string; displayName?: string }> {
  const res = await fetch(
    "https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)",
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (res.status === 401) {
    throw new Error("GOOGLE_TOKEN_EXPIRED");
  }
  if (!res.ok) {
    return {};
  }
  const data = (await res.json()) as {
    user?: { displayName?: string; emailAddress?: string };
  };
  return {
    displayName: data.user?.displayName,
    email: data.user?.emailAddress,
  };
}

async function findOrCreateBackupFolder(accessToken: string): Promise<string> {
  const query = encodeURIComponent(
    `name='${BACKUP_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)&spaces=drive`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (searchRes.status === 401) throw new Error("GOOGLE_TOKEN_EXPIRED");
  if (!searchRes.ok) {
    throw new Error(`Google Drive folder lookup failed (${searchRes.status}).`);
  }

  const searchData = (await searchRes.json()) as {
    files?: Array<{ id: string; name: string }>;
  };
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }

  const createRes = await fetch("https://www.googleapis.com/drive/v3/files", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: BACKUP_FOLDER_NAME,
      mimeType: "application/vnd.google-apps.folder",
    }),
  });

  if (createRes.status === 401) throw new Error("GOOGLE_TOKEN_EXPIRED");
  if (!createRes.ok) {
    throw new Error(`Could not create '${BACKUP_FOLDER_NAME}' folder (${createRes.status}).`);
  }

  const created = (await createRes.json()) as { id: string };
  return created.id;
}

async function listBackupFilesInFolder(
  accessToken: string,
  folderId: string
): Promise<Array<{ id: string; name: string; modifiedTime?: string }>> {
  const query = encodeURIComponent(
    `name='${BACKUP_FILE_NAME}' and '${folderId}' in parents and trashed=false`
  );
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (res.status === 401) throw new Error("GOOGLE_TOKEN_EXPIRED");
  if (!res.ok) {
    throw new Error(`Failed to list backup files (${res.status}).`);
  }
  const data = (await res.json()) as {
    files?: Array<{ id: string; name: string; modifiedTime?: string }>;
  };
  return data.files ?? [];
}

/**
 * Safely uploads a fresh MoneyLive_Backup.json inside 'MoneyLive Backups'
 * and ONLY removes older copies AFTER the new upload is verified successful.
 */
export async function uploadBackupToGoogleDrive(
  accessToken: string,
  jsonContent: string
): Promise<{ fileId: string; modifiedTime?: string }> {
  const folderId = await findOrCreateBackupFolder(accessToken);
  const previousFiles = await listBackupFilesInFolder(accessToken, folderId);

  const boundary = `moneylive_${Date.now()}`;
  const metadata = JSON.stringify({
    name: BACKUP_FILE_NAME,
    parents: [folderId],
    mimeType: "application/json",
  });

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${jsonContent}\r\n` +
    `--${boundary}--`;

  const uploadRes = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );

  if (uploadRes.status === 401) throw new Error("GOOGLE_TOKEN_EXPIRED");
  if (!uploadRes.ok) {
    throw new Error(`Google Drive upload failed (${uploadRes.status}). Previous backup is safe.`);
  }

  const uploaded = (await uploadRes.json()) as { id: string; modifiedTime?: string };

  // Only after new backup succeeds, clean up older backup file copies
  for (const oldFile of previousFiles) {
    if (oldFile.id !== uploaded.id) {
      await fetch(`https://www.googleapis.com/drive/v3/files/${oldFile.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${accessToken}` },
      }).catch(() => {});
    }
  }

  return { fileId: uploaded.id, modifiedTime: uploaded.modifiedTime };
}

export async function downloadBackupFromGoogleDrive(
  accessToken: string
): Promise<{ rawText: string; modifiedTime?: string }> {
  const folderId = await findOrCreateBackupFolder(accessToken);
  const files = await listBackupFilesInFolder(accessToken, folderId);
  if (files.length === 0) {
    throw new Error(
      `No '${BACKUP_FILE_NAME}' found inside '${BACKUP_FOLDER_NAME}' on your Google Drive.`
    );
  }

  const latest = files[0];
  const dlRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${latest.id}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (dlRes.status === 401) throw new Error("GOOGLE_TOKEN_EXPIRED");
  if (!dlRes.ok) {
    throw new Error(`Failed to download backup from Google Drive (${dlRes.status}).`);
  }

  const rawText = await dlRes.text();
  return { rawText, modifiedTime: latest.modifiedTime };
}
