import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { google } from "googleapis";
import cookieParser from "cookie-parser";

async function startServer() {
  const app = express();
  const PORT = process.env.PORT || 3000;

  app.use(express.json());
  app.use(cookieParser());

  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_DRIVE_CLIENT_ID,
    process.env.GOOGLE_DRIVE_CLIENT_SECRET,
    process.env.GOOGLE_DRIVE_REDIRECT_URI || `${process.env.APP_URL}/api/auth/google/callback`
  );

  const getRedirectUri = (req: express.Request) => {
    const protocol = req.headers["x-forwarded-proto"] || "https";
    const host = req.headers["host"];
    return `${protocol}://${host}/api/auth/google/callback`;
  };

  // Google OAuth Endpoints
  app.get("/api/auth/google/url", (req, res) => {
    const redirectUri = getRedirectUri(req);
    const oauth2ClientWithRedirect = new google.auth.OAuth2(
      process.env.GOOGLE_DRIVE_CLIENT_ID,
      process.env.GOOGLE_DRIVE_CLIENT_SECRET,
      redirectUri
    );

    const url = oauth2ClientWithRedirect.generateAuthUrl({
      access_type: "offline",
      scope: ["https://www.googleapis.com/auth/drive.file", "https://www.googleapis.com/auth/userinfo.profile", "https://www.googleapis.com/auth/userinfo.email"],
      prompt: "consent",
    });
    res.json({ url });
  });

  app.get("/api/auth/google/callback", async (req, res) => {
    const { code } = req.query;
    const redirectUri = getRedirectUri(req);
    const oauth2ClientWithRedirect = new google.auth.OAuth2(
      process.env.GOOGLE_DRIVE_CLIENT_ID,
      process.env.GOOGLE_DRIVE_CLIENT_SECRET,
      redirectUri
    );

    try {
      const { tokens } = await oauth2ClientWithRedirect.getToken(code as string);
      // In a real app, you'd store these tokens in a secure session or database
      // For this demo, we'll send them back to the opener window
      res.send(`
        <html>
          <body>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: 'GOOGLE_AUTH_SUCCESS', tokens: ${JSON.stringify(tokens)} }, '*');
                window.close();
              } else {
                window.location.href = '/';
              }
            </script>
            <p>Authentication successful. This window should close automatically.</p>
          </body>
        </html>
      `);
    } catch (error) {
      console.error("Google Auth Error:", error);
      res.status(500).send("Authentication failed");
    }
  });

  // Google Drive API Proxy Endpoints
  app.post("/api/drive/upload", async (req, res) => {
    const { tokens, fileName, content, mimeType, folderName } = req.body;
    if (!tokens) return res.status(401).send("Unauthorized");

    try {
      oauth2Client.setCredentials(tokens);
      const drive = google.drive({ version: "v3", auth: oauth2Client });
      
      let folderId = null;
      if (folderName) {
        // Find or create folder
        const folderSearch = await drive.files.list({
          q: `name = '${folderName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
          fields: "files(id)",
        });
        
        if (folderSearch.data.files && folderSearch.data.files.length > 0) {
          folderId = folderSearch.data.files[0].id;
        } else {
          const folderMetadata = {
            name: folderName,
            mimeType: "application/vnd.google-apps.folder",
          };
          const folderResponse = await drive.files.create({
            requestBody: folderMetadata,
            fields: "id",
          });
          folderId = folderResponse.data.id;
        }
      }
      
      const fileMetadata = { 
        name: fileName,
        parents: folderId ? [folderId] : []
      };
      const media = {
        mimeType: mimeType || "text/plain",
        body: content,
      };
      
      const response = await drive.files.create({
        requestBody: fileMetadata,
        media: media,
        fields: "id",
      });
      
      res.json({ fileId: response.data.id, folderId });
    } catch (error) {
      console.error("Drive Upload Error:", error);
      res.status(500).json({ error: "Failed to upload to Drive" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
