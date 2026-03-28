export interface GoogleDriveTokens {
  access_token: string;
  refresh_token?: string;
  scope: string;
  token_type: string;
  expiry_date: number;
}

export async function getGoogleAuthUrl() {
  const response = await fetch("/api/auth/google/url");
  const { url } = await response.json();
  return url;
}

export async function uploadToDrive(tokens: GoogleDriveTokens, fileName: string, content: string, mimeType: string = "text/plain") {
  const response = await fetch("/api/drive/upload", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      tokens,
      fileName,
      content,
      mimeType,
    }),
  });
  
  if (!response.ok) {
    throw new Error("Failed to upload to Google Drive");
  }
  
  return await response.json();
}

export function saveTokens(tokens: GoogleDriveTokens) {
  localStorage.setItem("google_drive_tokens", JSON.stringify(tokens));
}

export function getTokens(): GoogleDriveTokens | null {
  const tokens = localStorage.getItem("google_drive_tokens");
  return tokens ? JSON.parse(tokens) : null;
}

export function clearTokens() {
  localStorage.removeItem("google_drive_tokens");
}
