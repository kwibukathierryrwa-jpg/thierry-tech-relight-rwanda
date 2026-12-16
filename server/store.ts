import {createClient, type SupabaseClient} from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import type {
  AccountRecord,
  BroadcastNotice,
  ChatMessage,
  CustomerReview,
  InvoiceRecord,
  ProductRecord,
  ProjectPhoto,
  RepairRequest,
  RequestStatus,
  TechnicianRecord,
} from '../src/types.ts';

interface StoredAccount extends AccountRecord {
  passwordHash: string;
}

interface LocalDbData {
  accounts: StoredAccount[];
  requests: RepairRequest[];
  messages: ChatMessage[];
  broadcasts: BroadcastNotice[];
  projects: ProjectPhoto[];
  reviews: CustomerReview[];
  invoices: InvoiceRecord[];
  products: ProductRecord[];
  technicians: TechnicianRecord[];
  settings: Record<string, string>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'relight-store.json');

function createEmptyDb(): LocalDbData {
  return {
    accounts: [],
    requests: [],
    messages: [],
    broadcasts: [],
    projects: [],
    reviews: [],
    invoices: [],
    products: [],
    technicians: [],
    settings: {},
  };
}

function readLocalDb(): LocalDbData {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      return createEmptyDb();
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalDbData>;
    return {
      accounts: parsed.accounts ?? [],
      requests: parsed.requests ?? [],
      messages: parsed.messages ?? [],
      broadcasts: parsed.broadcasts ?? [],
      projects: parsed.projects ?? [],
      reviews: parsed.reviews ?? [],
      invoices: parsed.invoices ?? [],
      products: parsed.products ?? [],
      technicians: parsed.technicians ?? [],
      settings: parsed.settings ?? {},
    };
  } catch (err) {
    console.error('Failed to read local store:', err);
    return createEmptyDb();
  }
}

function writeLocalDb(db: LocalDbData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
  const tmpFile = `${DATA_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);
}

let cachedSupabase: SupabaseClient | null = null;
let supabaseChecked = false;

function getSupabase(): SupabaseClient | null {
  if (supabaseChecked) {
    return cachedSupabase;
  }
  supabaseChecked = true;
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    return null;
  }
  try {
    cachedSupabase = createClient(url, key, {
      auth: {persistSession: false, autoRefreshToken: false},
    });
    return cachedSupabase;
  } catch (err) {
    console.error('Invalid Supabase configuration:', err);
    return null;
  }
}

function stripHash(acc: StoredAccount): AccountRecord {
  const {passwordHash: _removed, ...rest} = acc;
  return rest;
}

export async function getSetting(key: string): Promise<string> {
  const sb = getSupabase();
  if (sb) {
    const {data, error} = await sb
      .from('relight_settings')
      .select('value')
      .eq('key', key)
      .maybeSingle();
    if (!error) {
      return data?.value ?? '';
    }
    console.error('Supabase getSetting error:', error.message);
  }
  const db = readLocalDb();
  return db.settings[key] ?? '';
}

export async function setSetting(key: string, value: string): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    const {error} = await sb
      .from('relight_settings')
      .upsert({key, value, updated_at: new Date().toISOString()}, {onConflict: 'key'});
    if (!error) {
      return;
    }
    console.error('Supabase setSetting error:', error.message);
  }
  const db = readLocalDb();
  db.settings[key] = value;
  writeLocalDb(db);
}

export async function findAccountByPhone(phone: string): Promise<StoredAccount | null> {
  const sb = getSupabase();
  if (sb) {
    const {data, error} = await sb
      .from('relight_accounts')
      .select('*')
      .eq('phone', phone)
      .maybeSingle();
    if (!error) {
      if (!data) return null;
      return {
        id: Number(data.id),
        name: String(data.name),
        phone: String(data.phone),
        email: String(data.email ?? ''),
        district: String(data.district ?? ''),
        sector: String(data.sector ?? ''),
        address: String(data.address ?? ''),
        role: data.role === 'Partner' ? 'Partner' : 'Customer',
        passwordHash: String(data.password_hash),
        bulbs: String(data.bulbs ?? ''),
        bulbType: String(data.bulb_type ?? ''),
        partnerNote: String(data.partner_note ?? ''),
      };
    }
    console.error('Supabase findAccountByPhone error:', error.message);
  }
  const db = readLocalDb();
  return db.accounts.find((a) => a.phone === phone) ?? null;
}

export async function createAccount(account: StoredAccount): Promise<AccountRecord> {
  const sb = getSupabase();
  if (sb) {
    const {error} = await sb.from('relight_accounts').insert({
      id: account.id,
      name: account.name,
      phone: account.phone,
      email: account.email,
      district: account.district,
      sector: account.sector,
      address: account.address,
      role: account.role,
      password_hash: account.passwordHash,
      bulbs: account.bulbs,
      bulb_type: account.bulbType,
      partner_note: account.partnerNote,
    });
    if (!error) {
      return stripHash(account);
    }
    console.error('Supabase createAccount error:', error.message);
  }
  const db = readLocalDb();
  db.accounts.push(account);
  writeLocalDb(db);
  return stripHash(account);
}

export async function listAccounts(): Promise<AccountRecord[]> {
  const sb = getSupabase();
  if (sb) {
    const {data, error} = await sb
      .from('relight_accounts')
      .select('id, name, phone, email, district, sector, address, role, bulbs, bulb_type, partner_note')
      .order('id', {ascending: false});
    if (!error && data) {
      return data.map((row) => ({
        id: Number(row.id),
        name: String(row.name),
        phone: String(row.phone),
        email: String(row.email ?? ''),
        district: String(row.district ?? ''),
        sector: String(row.sector ?? ''),
        address: String(row.address ?? ''),
        role: row.role === 'Partner' ? 'Partner' : 'Customer',
        bulbs: String(row.bulbs ?? ''),
        bulbType: String(row.bulb_type ?? ''),
        partnerNote: String(row.partner_note ?? ''),
      }));
    }
    if (error) console.error('Supabase listAccounts error:', error.message);
  }
  return readLocalDb().accounts.map(stripHash);
}

export async function removeAccount(id: number): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    const {error} = await sb.from('relight_accounts').delete().eq('id', id);
    if (!error) return;
    console.error('Supabase removeAccount error:', error.message);
  }
  const db = readLocalDb();
  db.accounts = db.accounts.filter((a) => Number(a.id) !== Number(id));
  writeLocalDb(db);
}

export async function listRequests(ownerPhone?: string): Promise<RepairRequest[]> {
  const sb = getSupabase();
  if (sb) {
    let q = sb.from('relight_requests').select('*').order('id', {ascending: false});
    if (ownerPhone) {
      q = q.eq('owner_phone', ownerPhone);
    }
    const {data, error} = await q;
    if (!error && data) {
      return data.map((row) => ({
        id: Number(row.id),
        type: row.type === 'Appointment' ? 'Appointment' : 'Repair',
        bulb: String(row.bulb),
        qty: Number(row.qty),
        date: String(row.date),
        phone: String(row.phone),
        location: String(row.location ?? ''),
        note: String(row.note ?? ''),
        photo: String(row.photo ?? ''),
        owner: String(row.owner),
        ownerPhone: String(row.owner_phone),
        ownerAddress: String(row.owner_address ?? ''),
        status: (row.status as RequestStatus) || 'Pending',
      }));
    }
    if (error) console.error('Supabase listRequests error:', error.message);
  }
  const all = readLocalDb().requests;
  const filtered = ownerPhone ? all.filter((r) => r.ownerPhone === ownerPhone) : all;
  return [...filtered].sort((a, b) => b.id - a.id);
}

export async function createRequest(item: RepairRequest): Promise<RepairRequest> {
  const sb = getSupabase();
  if (sb) {
    const {error} = await sb.from('relight_requests').insert({
      id: item.id,
      type: item.type,
      bulb: item.bulb,
      qty: item.qty,
      date: item.date,
      phone: item.phone,
      location: item.location,
      note: item.note,
      photo: item.photo,
      owner: item.owner,
      owner_phone: item.ownerPhone,
      owner_address: item.ownerAddress,
      status: item.status,
    });
    if (!error) return item;
    console.error('Supabase createRequest error:', error.message);
  }
  const db = readLocalDb();
  db.requests.unshift(item);
  writeLocalDb(db);
  return item;
}

export async function updateRequestStatus(
  id: number,
  status: RequestStatus,
): Promise<{ownerPhone: string; phone: string} | null> {
  const sb = getSupabase();
  if (sb) {
    const {data, error} = await sb
      .from('relight_requests')
      .update({status})
      .eq('id', id)
      .select('id, owner_phone, phone');
    if (!error) {
      const row = data?.[0];
      if (!row) return null;
      return {
        ownerPhone: String(row.owner_phone ?? ''),
        phone: String(row.phone ?? ''),
      };
    }
    console.error('Supabase updateRequestStatus error:', error.message);
  }
  const db = readLocalDb();
  const target = db.requests.find((r) => Number(r.id) === Number(id));
  if (!target) return null;
  target.status = status;
  writeLocalDb(db);
  return {ownerPhone: target.ownerPhone, phone: target.phone};
}

export async function listMessages(phone?: string): Promise<ChatMessage[]> {
  const sb = getSupabase();
  if (sb) {
    let q = sb.from('relight_messages').select('*').order('id', {ascending: true});
    if (phone) {
      q = q.eq('phone', phone);
    }
    const {data, error} = await q;
    if (!error && data) {
      return data.map((row) => ({
        id: Number(row.id),
        phone: String(row.phone),
        from:
          row.sender_role === 'Admin'
            ? 'Admin'
            : row.sender_role === 'Visitor'
              ? 'Visitor'
              : 'Customer',
        fromName: String(row.sender_name),
        text: String(row.text),
        date: String(row.date_label),
        isRead: Boolean(row.is_read),
      }));
    }
    if (error) console.error('Supabase listMessages error:', error.message);
  }
  const all = readLocalDb().messages;
  const filtered = phone ? all.filter((m) => m.phone === phone) : all;
  return [...filtered].sort((a, b) => a.id - b.id);
}

export async function createMessage(msg: ChatMessage): Promise<ChatMessage> {
  const sb = getSupabase();
  if (sb) {
    const {error} = await sb.from('relight_messages').insert({
      id: msg.id,
      phone: msg.phone,
      sender_name: msg.fromName,
      sender_role: msg.from,
      text: msg.text,
      date_label: msg.date,
      is_read: msg.isRead,
    });
    if (!error) return msg;
    console.error('Supabase createMessage error:', error.message);
  }
  const db = readLocalDb();
  db.messages.push(msg);
  writeLocalDb(db);
  return msg;
}

export async function markThreadRead(phone: string): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    const {error} = await sb
      .from('relight_messages')
      .update({is_read: true})
      .eq('phone', phone)
      .neq('sender_role', 'Admin');
    if (!error) return;
    console.error('Supabase markThreadRead error:', error.message);
  }
  const db = readLocalDb();
  for (const m of db.messages) {
    if (m.phone === phone && m.from !== 'Admin') {
      m.isRead = true;
    }
  }
  writeLocalDb(db);
}

export async function listBroadcasts(targetPhone?: string): Promise<BroadcastNotice[]> {
  const sb = getSupabase();
  if (sb) {
    const {data, error} = await sb
      .from('relight_broadcasts')
      .select('*')
      .order('id', {ascending: false});
    if (!error && data) {
      const all: BroadcastNotice[] = data.map((row) => ({
        id: Number(row.id),
        toPhone: String(row.to_phone ?? ''),
        text: String(row.text),
        date: String(row.date_label),
        from: String(row.from_name),
      }));
      return targetPhone ? all.filter((b) => !b.toPhone || b.toPhone === targetPhone) : all;
    }
    if (error) console.error('Supabase listBroadcasts error:', error.message);
  }
  const all = [...readLocalDb().broadcasts].sort((a, b) => b.id - a.id);
  return targetPhone ? all.filter((b) => !b.toPhone || b.toPhone === targetPhone) : all;
}

export async function createBroadcast(item: BroadcastNotice): Promise<BroadcastNotice> {
  const sb = getSupabase();
  if (sb) {
    const {error} = await sb.from('relight_broadcasts').insert({
      id: item.id,
      to_phone: item.toPhone ?? '',
      text: item.text,
      from_name: item.from,
      date_label: item.date,
    });
    if (!error) return item;
    console.error('Supabase createBroadcast error:', error.message);
  }
  const db = readLocalDb();
  db.broadcasts.unshift(item);
  writeLocalDb(db);
  return item;
}

export async function listProjects(): Promise<ProjectPhoto[]> {
  const sb = getSupabase();
  if (sb) {
    const {data, error} = await sb
      .from('relight_projects')
      .select('*')
      .order('id', {ascending: false});
    if (!error && data) {
      return data.map((row) => ({
        id: Number(row.id),
        title: String(row.title),
        description: String(row.description ?? ''),
        image: String(row.image),
        created: String(row.created_label),
      }));
    }
    if (error) console.error('Supabase listProjects error:', error.message);
  }
  return [...readLocalDb().projects].sort((a, b) => b.id - a.id);
}

export async function createProject(item: ProjectPhoto): Promise<ProjectPhoto> {
  const sb = getSupabase();
  if (sb) {
    const {error} = await sb.from('relight_projects').insert({
      id: item.id,
      title: item.title,
      description: item.description,
      image: item.image,
      created_label: item.created,
    });
    if (!error) return item;
    console.error('Supabase createProject error:', error.message);
  }
  const db = readLocalDb();
  db.projects.unshift(item);
  writeLocalDb(db);
  return item;
}

export async function removeProject(id: number): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    const {error} = await sb.from('relight_projects').delete().eq('id', id);
    if (!error) return;
    console.error('Supabase removeProject error:', error.message);
  }
  const db = readLocalDb();
  db.projects = db.projects.filter((p) => Number(p.id) !== Number(id));
  writeLocalDb(db);
}

export async function listReviews(): Promise<CustomerReview[]> {
  const sb = getSupabase();
  if (sb) {
    const {data, error} = await sb
      .from('relight_reviews')
      .select('*')
      .order('id', {ascending: false});
    if (!error && data) {
      return data.map((row) => ({
        id: Number(row.id),
        name: String(row.name),
        text: String(row.text),
        stars: Number(row.stars),
      }));
    }
    if (error) console.error('Supabase listReviews error:', error.message);
  }
  return [...readLocalDb().reviews].sort((a, b) => b.id - a.id);
}

export async function createReview(item: CustomerReview): Promise<CustomerReview> {
  const sb = getSupabase();
  if (sb) {
    const {error} = await sb.from('relight_reviews').insert({
      id: item.id,
      name: item.name,
      text: item.text,
      stars: item.stars,
    });
    if (!error) return item;
    console.error('Supabase createReview error:', error.message);
  }
  const db = readLocalDb();
  db.reviews.unshift(item);
  writeLocalDb(db);
  return item;
}

export async function listInvoices(): Promise<InvoiceRecord[]> {
  const sb = getSupabase();
  if (sb) {
    const {data, error} = await sb
      .from('relight_invoices')
      .select('*')
      .order('created_at', {ascending: false});
    if (!error && data) {
      return data.map((row) => ({
        id: String(row.id),
        number: String(row.number),
        customer: String(row.customer),
        phone: String(row.phone),
        description: String(row.description),
        amount: Number(row.amount),
        date: String(row.date_label),
      }));
    }
    if (error) console.error('Supabase listInvoices error:', error.message);
  }
  return readLocalDb().invoices;
}

export async function createInvoice(item: InvoiceRecord): Promise<InvoiceRecord> {
  const sb = getSupabase();
  if (sb) {
    const {error} = await sb.from('relight_invoices').insert({
      id: item.id,
      number: item.number,
      customer: item.customer,
      phone: item.phone,
      description: item.description,
      amount: item.amount,
      date_label: item.date,
    });
    if (!error) return item;
    console.error('Supabase createInvoice error:', error.message);
  }
  const db = readLocalDb();
  db.invoices.unshift(item);
  writeLocalDb(db);
  return item;
}

export async function listProducts(): Promise<ProductRecord[]> {
  const sb = getSupabase();
  if (sb) {
    const {data, error} = await sb
      .from('relight_products')
      .select('*')
      .order('created_at', {ascending: false});
    if (!error && data) {
      return data.map((row) => ({
        id: String(row.id),
        name: String(row.name),
        price: Number(row.price),
        stock: Number(row.stock),
      }));
    }
    if (error) console.error('Supabase listProducts error:', error.message);
  }
  return readLocalDb().products;
}

export async function createProduct(item: ProductRecord): Promise<ProductRecord> {
  const sb = getSupabase();
  if (sb) {
    const {error} = await sb.from('relight_products').insert(item);
    if (!error) return item;
    console.error('Supabase createProduct error:', error.message);
  }
  const db = readLocalDb();
  db.products.unshift(item);
  writeLocalDb(db);
  return item;
}

export async function removeProduct(id: string): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    const {error} = await sb.from('relight_products').delete().eq('id', id);
    if (!error) return;
    console.error('Supabase removeProduct error:', error.message);
  }
  const db = readLocalDb();
  db.products = db.products.filter((p) => p.id !== id);
  writeLocalDb(db);
}

export async function listTechnicians(): Promise<TechnicianRecord[]> {
  const sb = getSupabase();
  if (sb) {
    const {data, error} = await sb
      .from('relight_technicians')
      .select('*')
      .order('created_at', {ascending: false});
    if (!error && data) {
      return data.map((row) => ({
        id: String(row.id),
        name: String(row.name),
        phone: String(row.phone),
        skill: String(row.skill),
      }));
    }
    if (error) console.error('Supabase listTechnicians error:', error.message);
  }
  return readLocalDb().technicians;
}

export async function createTechnician(item: TechnicianRecord): Promise<TechnicianRecord> {
  const sb = getSupabase();
  if (sb) {
    const {error} = await sb.from('relight_technicians').insert(item);
    if (!error) return item;
    console.error('Supabase createTechnician error:', error.message);
  }
  const db = readLocalDb();
  db.technicians.unshift(item);
  writeLocalDb(db);
  return item;
}

export async function removeTechnician(id: string): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    const {error} = await sb.from('relight_technicians').delete().eq('id', id);
    if (!error) return;
    console.error('Supabase removeTechnician error:', error.message);
  }
  const db = readLocalDb();
  db.technicians = db.technicians.filter((t) => t.id !== id);
  writeLocalDb(db);
}
