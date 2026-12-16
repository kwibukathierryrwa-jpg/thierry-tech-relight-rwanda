import 'dotenv/config';
import crypto from 'crypto';
import express, {type NextFunction, type Request, type Response} from 'express';
import fs from 'fs';
import path from 'path';
import type {
  RequestStatus,
  SessionUser,
  UserRole,
} from './src/types.ts';
import {
  createAccount,
  createBroadcast,
  createInvoice,
  createMessage,
  createProduct,
  createProject,
  createRequest,
  createReview,
  createTechnician,
  findAccountByPhone,
  getSetting,
  listAccounts,
  listBroadcasts,
  listInvoices,
  listMessages,
  listProducts,
  listProjects,
  listRequests,
  listReviews,
  listTechnicians,
  markThreadRead,
  removeAccount,
  removeProduct,
  removeProject,
  removeTechnician,
  setSetting,
  updateRequestStatus,
} from './server/store.ts';

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const VALID_STATUSES: ReadonlyArray<RequestStatus> = [
  'Pending',
  'Received',
  'Processing',
  'In Repair',
  'Completed',
  'Delivered',
];

interface TokenPayload {
  id: number;
  name: string;
  phone: string;
  address: string;
  role: UserRole;
  email?: string;
  exp: number;
}

interface AuthedRequest extends Request {
  authUser?: SessionUser;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const da = crypto.createHash('sha256').update(a).digest();
  const db = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(da, db);
}

function signToken(user: SessionUser): string {
  const payload: TokenPayload = {
    ...user,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): SessionUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  if (!constantTimeStringEqual(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as TokenPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return {
      id: parsed.id,
      name: parsed.name,
      phone: parsed.phone,
      address: parsed.address,
      role: parsed.role,
      email: parsed.email,
    };
  } catch {
    return null;
  }
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({error: 'Unauthorized'});
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const user = verifyToken(token);
  if (!user) {
    res.status(401).json({error: 'Invalid or expired session'});
    return;
  }
  req.authUser = user;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.role !== 'Admin') {
    res.status(403).json({error: 'Admin access required'});
    return;
  }
  next();
}

function cleanStr(val: unknown, max = 500): string {
  return String(val ?? '').trim().slice(0, max);
}

function isValidImageDataUrl(val: string, maxChars = 3_500_000): boolean {
  if (!val) return true;
  return val.startsWith('data:image/') && val.length <= maxChars;
}

async function isAdminSetupNeeded(): Promise<boolean> {
  if (process.env.ADMIN_PASSWORD?.trim()) {
    return false;
  }
  const existingHash = await getSetting('admin_password_hash');
  return !existingHash;
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({limit: '10mb'}));

  // Public bootstrap (no PII exposed)
  app.get('/api/public/bootstrap', async (_req, res) => {
    try {
      const [projects, reviews, adminProfilePhoto, waBusinessNumber, needsAdminSetup] =
        await Promise.all([
          listProjects(),
          listReviews(),
          getSetting('admin_profile_photo'),
          getSetting('wa_business_number'),
          isAdminSetupNeeded(),
        ]);
      res.json({
        projects,
        reviews,
        adminProfilePhoto,
        waBusinessNumber,
        needsAdminSetup,
      });
    } catch (error) {
      console.error('Public bootstrap failed:', error);
      res.status(500).json({error: 'Failed to load public data'});
    }
  });

  // Public direct contact message (works from any phone or computer without requiring login)
  app.post('/api/public/contact', async (req, res) => {
    try {
      const name = cleanStr(req.body?.name, 120);
      const phone = cleanStr(req.body?.phone, 30);
      const text = cleanStr(req.body?.text, 2000);
      if (!name || !phone || !text) {
        res.status(400).json({error: 'Name, phone, and message are required.'});
        return;
      }
      const msg = await createMessage({
        id: Date.now(),
        phone,
        from: 'Visitor',
        fromName: name,
        text,
        date: new Date().toLocaleString(),
        isRead: false,
      });
      res.status(201).json({message: msg});
    } catch (error) {
      console.error('Public contact failed:', error);
      res.status(500).json({error: 'Failed to send message'});
    }
  });

  // Customer / Partner registration
  app.post('/api/auth/register', async (req, res) => {
    try {
      const name = cleanStr(req.body?.name, 120);
      const district = cleanStr(req.body?.district, 80);
      const sector = cleanStr(req.body?.sector, 80);
      const rawAddress = cleanStr(req.body?.address, 200);
      const address =
        rawAddress ||
        [district ? `${district} District` : '', sector ? `${sector} Sector` : '']
          .filter(Boolean)
          .join(', ');
      const phone = cleanStr(req.body?.phone, 30);
      const email = cleanStr(req.body?.email, 120);
      const password = String(req.body?.password ?? '');
      const role = req.body?.role === 'Partner' ? 'Partner' : 'Customer';
      const bulbs = cleanStr(req.body?.bulbs, 30);
      const bulbType = cleanStr(req.body?.bulbType, 60);
      const partnerNote = cleanStr(req.body?.partnerNote, 500);

      if (!name || !phone || password.length < 6) {
        res.status(400).json({
          error: 'Name, phone number, and a password of at least 6 characters are required.',
        });
        return;
      }

      const existing = await findAccountByPhone(phone);
      if (existing) {
        res.status(409).json({
          error: 'This phone number is already registered. Please log in.',
        });
        return;
      }

      const account = await createAccount({
        id: Date.now(),
        name,
        phone,
        email,
        district,
        sector,
        address,
        role,
        passwordHash: hashPassword(password),
        bulbs: role === 'Partner' ? bulbs : '',
        bulbType: role === 'Partner' ? bulbType : '',
        partnerNote: role === 'Partner' ? partnerNote : '',
      });

      const user: SessionUser = {
        id: account.id,
        name: account.name,
        phone: account.phone,
        address: account.address,
        role: account.role,
        email: account.email,
      };
      const token = signToken(user);
      res.status(201).json({token, user});
    } catch (error) {
      console.error('Register failed:', error);
      res.status(500).json({error: 'Registration failed'});
    }
  });

  // Customer / Partner login
  app.post('/api/auth/login', async (req, res) => {
    try {
      const phone = cleanStr(req.body?.phone, 30);
      const password = String(req.body?.password ?? '');
      if (!phone || !password) {
        res.status(400).json({error: 'Phone number and password are required.'});
        return;
      }
      const account = await findAccountByPhone(phone);
      if (!account || !verifyPassword(password, account.passwordHash)) {
        res.status(401).json({error: 'Invalid phone number or password.'});
        return;
      }
      const user: SessionUser = {
        id: account.id,
        name: account.name,
        phone: account.phone,
        address: account.address,
        role: account.role,
        email: account.email,
      };
      const token = signToken(user);
      res.json({token, user});
    } catch (error) {
      console.error('Login failed:', error);
      res.status(500).json({error: 'Login failed'});
    }
  });

  // First-run Admin Claim/Setup (only when ADMIN_PASSWORD env var is unset and no admin hash exists yet)
  app.post('/api/auth/admin/setup', async (req, res) => {
    try {
      const needed = await isAdminSetupNeeded();
      if (!needed) {
        res.status(403).json({error: 'Admin account is already configured.'});
        return;
      }
      const username = cleanStr(req.body?.username, 60);
      const password = String(req.body?.password ?? '');
      if (!username || password.length < 6) {
        res.status(400).json({
          error: 'Username and password (at least 6 characters) are required.',
        });
        return;
      }
      await setSetting('admin_username', username);
      await setSetting('admin_password_hash', hashPassword(password));

      const user: SessionUser = {
        id: 1,
        name: 'KWIBUKA Thierry',
        phone: '0736303601',
        address: 'MUHANGA District, NYAMABUYE Sector',
        role: 'Admin',
        email: 'nthierry371@gmail.com',
      };
      const token = signToken(user);
      res.status(201).json({token, user});
    } catch (error) {
      console.error('Admin setup failed:', error);
      res.status(500).json({error: 'Admin setup failed'});
    }
  });

  // Admin Login
  app.post('/api/auth/admin/login', async (req, res) => {
    try {
      const username = cleanStr(req.body?.username, 60);
      const password = String(req.body?.password ?? '');
      if (!username || !password) {
        res.status(400).json({error: 'Username and password are required.'});
        return;
      }

      const envPass = process.env.ADMIN_PASSWORD?.trim();
      if (envPass) {
        const envUser = process.env.ADMIN_USERNAME?.trim() || 'Thierry';
        if (
          !constantTimeStringEqual(username, envUser) ||
          !constantTimeStringEqual(password, envPass)
        ) {
          res.status(401).json({error: 'Invalid admin username or password.'});
          return;
        }
      } else {
        const storedUser = (await getSetting('admin_username')) || 'Thierry';
        const storedHash = await getSetting('admin_password_hash');
        if (!storedHash) {
          res.status(409).json({
            error: 'Admin password has not been claimed yet. Complete first-run setup.',
          });
          return;
        }
        if (
          !constantTimeStringEqual(username, storedUser) ||
          !verifyPassword(password, storedHash)
        ) {
          res.status(401).json({error: 'Invalid admin username or password.'});
          return;
        }
      }

      const user: SessionUser = {
        id: 1,
        name: 'KWIBUKA Thierry',
        phone: '0736303601',
        address: 'MUHANGA District, NYAMABUYE Sector',
        role: 'Admin',
        email: 'nthierry371@gmail.com',
      };
      const token = signToken(user);
      res.json({token, user});
    } catch (error) {
      console.error('Admin login failed:', error);
      res.status(500).json({error: 'Admin login failed'});
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({user: req.authUser});
  });

  // Authenticated workspace bootstrap (strictly scoped by role)
  app.get('/api/workspace/bootstrap', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const user = req.authUser!;
      const isAdmin = user.role === 'Admin';

      const [
        accounts,
        requests,
        messages,
        broadcasts,
        projects,
        reviews,
        invoices,
        products,
        technicians,
        adminProfilePhoto,
        waBusinessNumber,
      ] = await Promise.all([
        isAdmin ? listAccounts() : Promise.resolve([]),
        isAdmin ? listRequests() : listRequests(user.phone),
        isAdmin ? listMessages() : listMessages(user.phone),
        isAdmin ? listBroadcasts() : listBroadcasts(user.phone),
        listProjects(),
        listReviews(),
        isAdmin ? listInvoices() : Promise.resolve([]),
        isAdmin ? listProducts() : Promise.resolve([]),
        isAdmin ? listTechnicians() : Promise.resolve([]),
        getSetting('admin_profile_photo'),
        getSetting('wa_business_number'),
      ]);

      res.json({
        accounts,
        requests,
        messages,
        broadcasts,
        projects,
        reviews,
        invoices,
        products,
        technicians,
        adminProfilePhoto,
        waBusinessNumber,
      });
    } catch (error) {
      console.error('Workspace bootstrap failed:', error);
      res.status(500).json({error: 'Failed to load workspace data'});
    }
  });

  // Repair / Appointment requests
  app.post('/api/requests', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const user = req.authUser!;
      const type = req.body?.type === 'Appointment' ? 'Appointment' : 'Repair';
      const bulb = cleanStr(req.body?.bulb, 120);
      const qty = Math.max(1, Math.min(10000, Number(req.body?.qty) || 1));
      const date =
        cleanStr(req.body?.date, 30) || new Date().toISOString().slice(0, 10);
      const phone = cleanStr(req.body?.phone, 30) || user.phone;
      const location = cleanStr(req.body?.location, 200) || user.address;
      const note = cleanStr(req.body?.note, 2000);
      const photo = typeof req.body?.photo === 'string' ? req.body.photo : '';

      if (!bulb || !phone) {
        res.status(400).json({error: 'Bulb type and phone are required.'});
        return;
      }
      if (!isValidImageDataUrl(photo)) {
        res.status(400).json({error: 'Invalid or oversized photo attachment.'});
        return;
      }

      const item = await createRequest({
        id: Date.now(),
        type,
        bulb,
        qty,
        date,
        phone,
        location,
        note,
        photo,
        owner: user.name,
        ownerPhone: user.phone,
        ownerAddress: user.address,
        status: 'Pending',
      });
      res.status(201).json({request: item});
    } catch (error) {
      console.error('Create request failed:', error);
      res.status(500).json({error: 'Failed to submit request'});
    }
  });

  app.patch(
    '/api/requests/:id/status',
    requireAuth,
    requireAdmin,
    async (req: AuthedRequest, res) => {
      try {
        const id = Number(req.params.id);
        const status = req.body?.status as RequestStatus;
        if (!Number.isFinite(id) || !VALID_STATUSES.includes(status)) {
          res.status(400).json({error: 'Invalid request ID or status.'});
          return;
        }
        const updated = await updateRequestStatus(id, status);
        if (!updated) {
          res.status(404).json({error: 'Request not found.'});
          return;
        }
        await createBroadcast({
          id: Date.now(),
          toPhone: updated.ownerPhone || updated.phone || '',
          text: `Ubusabe #${id} bugeze kuri status: ${status}.`,
          date: new Date().toLocaleString(),
          from: 'RELIGHT RWANDA',
        });
        res.json({ok: true});
      } catch (error) {
        console.error('Update request status failed:', error);
        res.status(500).json({error: 'Failed to update status'});
      }
    },
  );

  // Private messages
  app.post('/api/messages', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const user = req.authUser!;
      const text = cleanStr(req.body?.text, 2000);
      const targetPhone =
        user.role === 'Admin' ? cleanStr(req.body?.phone, 30) : user.phone;
      if (!targetPhone || !text) {
        res.status(400).json({error: 'Recipient and message text are required.'});
        return;
      }
      const msg = await createMessage({
        id: Date.now(),
        phone: targetPhone,
        from: user.role === 'Admin' ? 'Admin' : 'Customer',
        fromName: user.name,
        text,
        date: new Date().toLocaleString(),
        isRead: user.role === 'Admin',
      });
      res.status(201).json({message: msg});
    } catch (error) {
      console.error('Send message failed:', error);
      res.status(500).json({error: 'Failed to send message'});
    }
  });

  app.post(
    '/api/messages/:phone/read',
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const phone = cleanStr(req.params.phone, 30);
        if (phone) {
          await markThreadRead(phone);
        }
        res.json({ok: true});
      } catch (error) {
        console.error('Mark read failed:', error);
        res.status(500).json({error: 'Failed to mark messages read'});
      }
    },
  );

  // Broadcasts
  app.post(
    '/api/broadcasts',
    requireAuth,
    requireAdmin,
    async (req: AuthedRequest, res) => {
      try {
        const text = cleanStr(req.body?.text, 2000);
        if (!text) {
          res.status(400).json({error: 'Announcement text is required.'});
          return;
        }
        const notice = await createBroadcast({
          id: Date.now(),
          text,
          date: new Date().toLocaleString(),
          from: 'KWIBUKA Thierry',
        });
        res.status(201).json({broadcast: notice});
      } catch (error) {
        console.error('Create broadcast failed:', error);
        res.status(500).json({error: 'Failed to send announcement'});
      }
    },
  );

  // Project photos
  app.post(
    '/api/projects',
    requireAuth,
    requireAdmin,
    async (req: AuthedRequest, res) => {
      try {
        const title = cleanStr(req.body?.title, 150);
        const description = cleanStr(req.body?.description, 1000);
        const image = typeof req.body?.image === 'string' ? req.body.image : '';
        if (!title || !image || !isValidImageDataUrl(image)) {
          res.status(400).json({error: 'Valid title and image are required.'});
          return;
        }
        const project = await createProject({
          id: Date.now(),
          title,
          description,
          image,
          created: new Date().toLocaleDateString(),
        });
        res.status(201).json({project});
      } catch (error) {
        console.error('Create project failed:', error);
        res.status(500).json({error: 'Failed to save project photo'});
      }
    },
  );

  app.delete(
    '/api/projects/:id',
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isFinite(id)) {
          res.status(400).json({error: 'Invalid project ID'});
          return;
        }
        await removeProject(id);
        res.json({ok: true});
      } catch (error) {
        console.error('Delete project failed:', error);
        res.status(500).json({error: 'Failed to delete project photo'});
      }
    },
  );

  // Reviews
  app.post('/api/reviews', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const user = req.authUser!;
      const text = cleanStr(req.body?.text, 1000);
      const stars = Math.min(5, Math.max(1, Number(req.body?.stars) || 5));
      if (!text) {
        res.status(400).json({error: 'Review text is required.'});
        return;
      }
      const review = await createReview({
        id: Date.now(),
        name: user.name,
        text,
        stars,
      });
      res.status(201).json({review});
    } catch (error) {
      console.error('Create review failed:', error);
      res.status(500).json({error: 'Failed to submit review'});
    }
  });

  // Admin accounts management
  app.delete(
    '/api/accounts/:id',
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isFinite(id)) {
          res.status(400).json({error: 'Invalid account ID'});
          return;
        }
        await removeAccount(id);
        res.json({ok: true});
      } catch (error) {
        console.error('Delete account failed:', error);
        res.status(500).json({error: 'Failed to delete account'});
      }
    },
  );

  // Admin invoices
  app.post(
    '/api/invoices',
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const customer = cleanStr(req.body?.customer, 120);
        const phone = cleanStr(req.body?.phone, 30);
        const description = cleanStr(req.body?.description, 300);
        const amount = Math.max(0, Number(req.body?.amount) || 0);
        if (!customer || !phone || !description) {
          res.status(400).json({error: 'Customer, phone, and description are required.'});
          return;
        }
        const invoice = await createInvoice({
          id: String(Date.now()),
          number: `RR-${Date.now().toString().slice(-7)}`,
          customer,
          phone,
          description,
          amount,
          date: new Date().toLocaleDateString(),
        });
        res.status(201).json({invoice});
      } catch (error) {
        console.error('Create invoice failed:', error);
        res.status(500).json({error: 'Failed to create invoice'});
      }
    },
  );

  // Admin products
  app.post(
    '/api/products',
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const name = cleanStr(req.body?.name, 120);
        const price = Math.max(0, Number(req.body?.price) || 0);
        const stock = Math.max(0, Math.floor(Number(req.body?.stock) || 0));
        if (!name) {
          res.status(400).json({error: 'Product name is required.'});
          return;
        }
        const product = await createProduct({
          id: String(Date.now()),
          name,
          price,
          stock,
        });
        res.status(201).json({product});
      } catch (error) {
        console.error('Create product failed:', error);
        res.status(500).json({error: 'Failed to add product'});
      }
    },
  );

  app.delete(
    '/api/products/:id',
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        await removeProduct(cleanStr(req.params.id, 60));
        res.json({ok: true});
      } catch (error) {
        console.error('Delete product failed:', error);
        res.status(500).json({error: 'Failed to delete product'});
      }
    },
  );

  // Admin technicians
  app.post(
    '/api/technicians',
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        const name = cleanStr(req.body?.name, 120);
        const phone = cleanStr(req.body?.phone, 30);
        const skill = cleanStr(req.body?.skill, 150);
        if (!name || !phone || !skill) {
          res.status(400).json({error: 'Name, phone, and skill are required.'});
          return;
        }
        const technician = await createTechnician({
          id: String(Date.now()),
          name,
          phone,
          skill,
        });
        res.status(201).json({technician});
      } catch (error) {
        console.error('Create technician failed:', error);
        res.status(500).json({error: 'Failed to add technician'});
      }
    },
  );

  app.delete(
    '/api/technicians/:id',
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        await removeTechnician(cleanStr(req.params.id, 60));
        res.json({ok: true});
      } catch (error) {
        console.error('Delete technician failed:', error);
        res.status(500).json({error: 'Failed to delete technician'});
      }
    },
  );

  // Admin settings (profile photo, WhatsApp number)
  app.put('/api/settings', requireAuth, requireAdmin, async (req, res) => {
    try {
      if (typeof req.body?.adminProfilePhoto === 'string') {
        const photo = req.body.adminProfilePhoto;
        if (!isValidImageDataUrl(photo, 2_900_000)) {
          res.status(400).json({error: 'Invalid or oversized profile photo.'});
          return;
        }
        await setSetting('admin_profile_photo', photo);
      }
      if (typeof req.body?.waBusinessNumber === 'string') {
        const digits = req.body.waBusinessNumber.replace(/\D/g, '').slice(0, 20);
        await setSetting('wa_business_number', digits);
      }
      res.json({ok: true});
    } catch (error) {
      console.error('Update settings failed:', error);
      res.status(500).json({error: 'Failed to update settings'});
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RELIGHT RWANDA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup error:', err);
  process.exit(1);
});
