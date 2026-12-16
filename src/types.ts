export type SiteLanguage = 'rw' | 'en' | 'fr';

export type UserRole = 'Customer' | 'Partner' | 'Admin';

export type RequestStatus =
  | 'Pending'
  | 'Received'
  | 'Processing'
  | 'In Repair'
  | 'Completed'
  | 'Delivered';

export interface AccountRecord {
  id: number;
  name: string;
  phone: string;
  email: string;
  district: string;
  sector: string;
  address: string;
  role: 'Customer' | 'Partner';
  bulbs: string;
  bulbType: string;
  partnerNote: string;
}

export interface SessionUser {
  id: number;
  name: string;
  phone: string;
  address: string;
  role: UserRole;
  email?: string;
}

export interface RepairRequest {
  id: number;
  type: 'Appointment' | 'Repair';
  bulb: string;
  qty: number;
  date: string;
  phone: string;
  location: string;
  note: string;
  photo: string;
  owner: string;
  ownerPhone: string;
  ownerAddress: string;
  status: RequestStatus;
}

export interface ChatMessage {
  id: number;
  phone: string;
  from: 'Customer' | 'Visitor' | 'Admin';
  fromName: string;
  text: string;
  date: string;
  isRead: boolean;
}

export interface BroadcastNotice {
  id: number;
  toPhone?: string;
  text: string;
  date: string;
  from: string;
}

export interface ProjectPhoto {
  id: number;
  title: string;
  description: string;
  image: string;
  created: string;
}

export interface CustomerReview {
  id: number;
  name: string;
  text: string;
  stars: number;
}

export interface InvoiceRecord {
  id: string;
  number: string;
  customer: string;
  phone: string;
  description: string;
  amount: number;
  date: string;
}

export interface ProductRecord {
  id: string;
  name: string;
  price: number;
  stock: number;
}

export interface TechnicianRecord {
  id: string;
  name: string;
  phone: string;
  skill: string;
}

export interface PublicBootstrapData {
  projects: ProjectPhoto[];
  reviews: CustomerReview[];
  adminProfilePhoto: string;
  waBusinessNumber: string;
  needsAdminSetup: boolean;
}

export interface WorkspaceBootstrapData {
  accounts: AccountRecord[];
  requests: RepairRequest[];
  messages: ChatMessage[];
  broadcasts: BroadcastNotice[];
  projects: ProjectPhoto[];
  reviews: CustomerReview[];
  invoices: InvoiceRecord[];
  products: ProductRecord[];
  technicians: TechnicianRecord[];
  adminProfilePhoto: string;
  waBusinessNumber: string;
}
