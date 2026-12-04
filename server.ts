import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_PROFILE } from './src/data/defaultProfile';
import type { BioProfile, GuestbookEntry } from './src/types/bio';
import {
  hashPasscode,
  issueSessionToken,
  type StoredOwnerCredential,
  verifyEnvPasscode,
  verifySessionToken,
  verifyStoredPasscode,
} from './src/utils/authUtils';
import { createId, mergeProfile } from './src/utils/profileUtils';
import { confineUploadPath, resolveSafeUploadExt } from './src/utils/uploadUtils';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const IS_VERCEL = process.env.VERCEL === '1';
const DATA_DIR = IS_VERCEL
  ? path.join('/tmp', 'monolith-bio-data')
  : path.join(__dirname, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const PROFILE_PATH = path.join(DATA_DIR, 'profile.json');
const OWNER_AUTH_PATH = path.join(DATA_DIR, 'owner-auth.json');
const GUESTBOOK_PATH = path.join(DATA_DIR, 'guestbook.json');
const PORT = Number(process.env.PORT) || 3000;

function resolveSessionSigningKey(): Buffer {
  if (process.env.SESSION_SECRET) {
    return crypto.createHash('sha256').update(process.env.SESSION_SECRET).digest();
  }
  const envPasscode = (process.env.ADMIN_PASSCODE ?? '').trim();
  if (envPasscode) {
    return crypto
      .createHmac('sha256', 'monolith-bio-session-key')
      .update(envPasscode)
      .digest();
  }
  return crypto.randomBytes(32);
}

const SESSION_SIGNING_KEY = resolveSessionSigningKey();

function getConfiguredEnvPasscode(): string {
  return (process.env.ADMIN_PASSCODE ?? '').trim();
}

async function readStoredCredential(): Promise<StoredOwnerCredential | null> {
  try {
    const raw = await fs.readFile(OWNER_AUTH_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredOwnerCredential>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return { salt: parsed.salt, hash: parsed.hash };
    }
    return null;
  } catch {
    return null;
  }
}

async function writeStoredCredential(cred: StoredOwnerCredential): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tempPath = `${OWNER_AUTH_PATH}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(cred, null, 2), 'utf8');
  await fs.rename(tempPath, OWNER_AUTH_PATH);
}

function extractBearerToken(req: Request): string {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return '';
  return header.slice(7).trim();
}

function isRequestAuthenticated(req: Request): boolean {
  const token = extractBearerToken(req);
  return verifySessionToken(token, SESSION_SIGNING_KEY);
}

function requireOwnerAuth(req: Request, res: Response, next: NextFunction) {
  if (!isRequestAuthenticated(req)) {
    res.status(401).json({ error: 'Owner authentication required.' });
    return;
  }
  next();
}

async function readSavedProfile(): Promise<BioProfile> {
  try {
    const raw = await fs.readFile(PROFILE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<BioProfile>;
    return mergeProfile(parsed, DEFAULT_PROFILE);
  } catch {
    return DEFAULT_PROFILE;
  }
}

async function writeSavedProfile(profile: BioProfile): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tempPath = `${PROFILE_PATH}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(profile, null, 2), 'utf8');
  await fs.rename(tempPath, PROFILE_PATH);
}

async function readGuestbook(): Promise<GuestbookEntry[]> {
  try {
    const raw = await fs.readFile(GUESTBOOK_PATH, 'utf8');
    const parsed = JSON.parse(raw) as GuestbookEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeGuestbook(entries: GuestbookEntry[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tempPath = `${GUESTBOOK_PATH}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(entries.slice(0, 50), null, 2), 'utf8');
  await fs.rename(tempPath, GUESTBOOK_PATH);
}

export async function createApp({
  serveClient = true,
}: {
  serveClient?: boolean;
} = {}): Promise<express.Express> {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });

  const app = express();

  // Serve uploaded audio & image files safely with range streaming support
  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d', dotfiles: 'deny' }));

  // Binary upload routes (before JSON parser)
  app.post(
    '/api/upload/audio',
    requireOwnerAuth,
    express.raw({ type: ['audio/*', 'application/octet-stream'], limit: '25mb' }),
    async (req, res) => {
      try {
        const buf = req.body;
        if (!Buffer.isBuffer(buf) || buf.length === 0) {
          res.status(400).json({ error: 'Empty audio upload.' });
          return;
        }
        const rawMime =
          (typeof req.headers['x-file-mime'] === 'string' &&
            req.headers['x-file-mime']) ||
          (req.headers['content-type'] ?? '');
        const ext = resolveSafeUploadExt(rawMime, 'audio');
        if (!ext) {
          res
            .status(400)
            .json({ error: 'Unsupported audio format. Use MP3, WAV, OGG, M4A, AAC, or FLAC.' });
          return;
        }
        const filename = `${crypto.randomUUID()}${ext}`;
        const dest = confineUploadPath(UPLOADS_DIR, filename);
        if (!dest) {
          res.status(400).json({ error: 'Invalid upload destination.' });
          return;
        }
        await fs.writeFile(dest, buf);
        res.status(201).json({ url: `/uploads/${filename}` });
      } catch (error) {
        res.status(500).json({
          error: error instanceof Error ? error.message : 'Audio upload failed.',
        });
      }
    },
  );

  app.post(
    '/api/upload/image',
    requireOwnerAuth,
    express.raw({ type: ['image/*', 'application/octet-stream'], limit: '10mb' }),
    async (req, res) => {
      try {
        const buf = req.body;
        if (!Buffer.isBuffer(buf) || buf.length === 0) {
          res.status(400).json({ error: 'Empty image upload.' });
          return;
        }
        const rawMime =
          (typeof req.headers['x-file-mime'] === 'string' &&
            req.headers['x-file-mime']) ||
          (req.headers['content-type'] ?? '');
        const ext = resolveSafeUploadExt(rawMime, 'image');
        if (!ext) {
          res
            .status(400)
            .json({ error: 'Unsupported image format. Use JPG, PNG, WebP, or GIF.' });
          return;
        }
        const filename = `${crypto.randomUUID()}${ext}`;
        const dest = confineUploadPath(UPLOADS_DIR, filename);
        if (!dest) {
          res.status(400).json({ error: 'Invalid upload destination.' });
          return;
        }
        await fs.writeFile(dest, buf);
        res.status(201).json({ url: `/uploads/${filename}` });
      } catch (error) {
        res.status(500).json({
          error: error instanceof Error ? error.message : 'Image upload failed.',
        });
      }
    },
  );

  app.use(express.json({ limit: '4mb' }));

  app.get('/api/auth/status', async (req, res) => {
    try {
      const envPasscode = getConfiguredEnvPasscode();
      const storedCred = envPasscode ? null : await readStoredCredential();
      const needsSetup = !envPasscode && !storedCred;
      res.json({
        needsSetup,
        usesEnvPasscode: Boolean(envPasscode),
        authenticated: isRequestAuthenticated(req),
      });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to check auth status.',
      });
    }
  });

  app.post('/api/auth/setup', async (req, res) => {
    try {
      const envPasscode = getConfiguredEnvPasscode();
      if (envPasscode) {
        res.status(409).json({ error: 'Owner passcode is already configured.' });
        return;
      }
      const existing = await readStoredCredential();
      if (existing) {
        res.status(409).json({ error: 'Owner passcode has already been claimed.' });
        return;
      }

      const passcode =
        typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
      if (passcode.length < 6 || passcode.length > 128) {
        res
          .status(400)
          .json({ error: 'Choose a passcode between 6 and 128 characters.' });
        return;
      }

      const cred = hashPasscode(passcode);
      await writeStoredCredential(cred);
      const token = issueSessionToken(SESSION_SIGNING_KEY);
      res.status(201).json({ token });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to claim owner access.',
      });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const passcode =
        typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
      if (!passcode) {
        res.status(400).json({ error: 'Enter your owner passcode.' });
        return;
      }

      const envPasscode = getConfiguredEnvPasscode();
      if (envPasscode) {
        if (!verifyEnvPasscode(passcode, envPasscode)) {
          res.status(401).json({ error: 'Incorrect passcode.' });
          return;
        }
        res.json({ token: issueSessionToken(SESSION_SIGNING_KEY) });
        return;
      }

      const stored = await readStoredCredential();
      if (!stored) {
        res.status(409).json({ error: 'No owner passcode claimed yet.' });
        return;
      }
      if (!verifyStoredPasscode(passcode, stored)) {
        res.status(401).json({ error: 'Incorrect passcode.' });
        return;
      }

      res.json({ token: issueSessionToken(SESSION_SIGNING_KEY) });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Login failed.',
      });
    }
  });

  app.get('/api/profile', async (_req, res) => {
    try {
      const profile = await readSavedProfile();
      res.json(profile);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to load profile.',
      });
    }
  });

  app.put('/api/profile', requireOwnerAuth, async (req, res) => {
    try {
      if (!req.body || typeof req.body !== 'object') {
        res.status(400).json({ error: 'Invalid profile payload.' });
        return;
      }
      const current = await readSavedProfile();
      const merged = mergeProfile(req.body as Partial<BioProfile>, current);
      await writeSavedProfile(merged);
      res.json(merged);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to save profile.',
      });
    }
  });

  app.post('/api/profile/view', async (_req, res) => {
    try {
      const current = await readSavedProfile();
      const updated: BioProfile = {
        ...current,
        viewsCount: current.viewsCount + 1,
      };
      await writeSavedProfile(updated);
      res.json({ viewsCount: updated.viewsCount });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to record view.',
      });
    }
  });

  app.post('/api/profile/click', async (req, res) => {
    try {
      const linkId = typeof req.body?.linkId === 'string' ? req.body.linkId : '';
      if (!linkId) {
        res.status(400).json({ error: 'Missing linkId.' });
        return;
      }
      const current = await readSavedProfile();
      const nextLinks = current.siteLinks.map((l) =>
        l.id === linkId ? { ...l, clicks: (l.clicks ?? 0) + 1 } : l,
      );
      await writeSavedProfile({ ...current, siteLinks: nextLinks });
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to track click.',
      });
    }
  });

  app.post('/api/profile/react', async (req, res) => {
    try {
      const reactionId =
        typeof req.body?.reactionId === 'string' ? req.body.reactionId.trim() : '';
      if (!reactionId) {
        res.status(400).json({ error: 'Missing reactionId.' });
        return;
      }
      const current = await readSavedProfile();
      if (!current.reactionsEnabled) {
        res.status(403).json({ error: 'Reactions are disabled.' });
        return;
      }
      if (!current.reactions.some((r) => r.id === reactionId)) {
        res.status(404).json({ error: 'Reaction not found.' });
        return;
      }
      const nextReactions = current.reactions.map((r) =>
        r.id === reactionId ? { ...r, count: (r.count ?? 0) + 1 } : r,
      );
      await writeSavedProfile({ ...current, reactions: nextReactions });
      res.json({ reactions: nextReactions });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to record reaction.',
      });
    }
  });

  app.post('/api/profile/vote', async (req, res) => {
    try {
      const optionId =
        typeof req.body?.optionId === 'string' ? req.body.optionId.trim() : '';
      if (!optionId) {
        res.status(400).json({ error: 'Missing optionId.' });
        return;
      }
      const current = await readSavedProfile();
      if (!current.poll.enabled || current.poll.options.length < 2) {
        res.status(403).json({ error: 'Poll is not active.' });
        return;
      }
      if (!current.poll.options.some((o) => o.id === optionId)) {
        res.status(404).json({ error: 'Poll option not found.' });
        return;
      }
      const nextPoll = {
        ...current.poll,
        options: current.poll.options.map((o) =>
          o.id === optionId ? { ...o, votes: (o.votes ?? 0) + 1 } : o,
        ),
      };
      await writeSavedProfile({ ...current, poll: nextPoll });
      res.json({ poll: nextPoll });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to submit vote.',
      });
    }
  });

  app.post('/api/profile/reset', requireOwnerAuth, async (_req, res) => {
    try {
      await writeSavedProfile(DEFAULT_PROFILE);
      res.json(DEFAULT_PROFILE);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to reset profile.',
      });
    }
  });

  app.get('/api/guestbook', async (_req, res) => {
    try {
      const entries = await readGuestbook();
      res.json(entries);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to load guestbook.',
      });
    }
  });

  app.post('/api/guestbook', async (req, res) => {
    try {
      const profile = await readSavedProfile();
      if (!profile.guestbookEnabled) {
        res.status(403).json({ error: 'Guestbook is disabled.' });
        return;
      }
      const author =
        typeof req.body?.author === 'string' ? req.body.author.trim().slice(0, 32) : '';
      const message =
        typeof req.body?.message === 'string'
          ? req.body.message.trim().slice(0, 140)
          : '';
      if (!author || !message) {
        res.status(400).json({ error: 'Enter both your name and a short note.' });
        return;
      }
      const entries = await readGuestbook();
      const entry: GuestbookEntry = {
        id: createId('gb'),
        author,
        message,
        createdAt: new Date().toISOString(),
      };
      await writeGuestbook([entry, ...entries]);
      res.status(201).json(entry);
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to post note.',
      });
    }
  });

  app.delete('/api/guestbook/:id', requireOwnerAuth, async (req, res) => {
    try {
      const id = typeof req.params.id === 'string' ? req.params.id : '';
      const entries = await readGuestbook();
      const filtered = entries.filter((e) => e.id !== id);
      await writeGuestbook(filtered);
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to delete note.',
      });
    }
  });

  if (serveClient) {
    if (process.env.NODE_ENV !== 'production') {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distDir = path.join(__dirname, 'dist');
      app.use(express.static(distDir));
      app.get('/{*splat}', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  return app;
}

async function startServer() {
  const app = await createApp({ serveClient: true });
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Monolith Bio listening on http://0.0.0.0:${PORT}`);
  });
}

const isDirectRun =
  !IS_VERCEL &&
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === __filename;

if (isDirectRun) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
