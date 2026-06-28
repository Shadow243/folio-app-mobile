export interface User {
  id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  phone: string | null;
  locale: string;
  avatar: string | null;
  is_active: boolean;
  email_verified_at: string | null;
  two_factor_enabled: boolean;
  last_login_at: string | null;
  roles: string[];
  created_at: string;
}

export type OrganisationType = 'family' | 'business' | 'association';

export interface Organisation {
  id: string;
  name: string;
  type: OrganisationType;
  type_label: string;
  description: string | null;
  avatar: string | null;
  locale: string;
  is_active: boolean;
  members_count?: number;
  my_role?: string;
  my_role_label?: string;
  created_at: string;
}

export type AccountType = 'bank' | 'mobile_money' | 'cash';

export interface Account {
  id: string;
  organisation_id: string;
  name: string;
  type: AccountType;
  type_label: string;
  icon: string | null;
  color: string | null;
  currency: string;
  balance: number;
  initial_balance: number;
  description: string | null;
  is_active: boolean;
  income_this_month?: number;
  expenses_this_month?: number;
  created_at: string;
}

export type TransactionType   = 'income' | 'expense' | 'transfer';
export type TransactionStatus = 'pending_approval' | 'approved' | 'rejected';

export interface Transaction {
  id: string;
  organisation_id: string;
  account_id: string;
  to_account_id: string | null;
  account_name: string | null;
  to_account_name: string | null;
  type: TransactionType;
  type_label: string;
  status: TransactionStatus;
  status_label: string;
  status_color: 'warning' | 'success' | 'danger';
  amount: number;
  currency: string;
  category: string | null;
  description: string | null;
  reference: string | null;
  submitted_by: { id: string; full_name: string } | null;
  approved_by: { id: string; full_name: string } | null;
  rejection_reason: string | null;
  transacted_at: string;
  created_at: string;
}

export type LoanDirection = 'borrowed' | 'lent';
export type LoanStatus    = 'active' | 'paid' | 'overdue';
export type PaymentMethod = 'account' | 'cash';

export interface LoanRepayment {
  id: string;
  loan_id: string;
  amount: number;
  currency: string;
  payment_method: PaymentMethod;
  account_id: string | null;
  account_name: string | null;
  description: string | null;
  repaid_at: string;
  created_at: string;
}

export interface Loan {
  id: string;
  organisation_id: string;
  direction: LoanDirection;
  direction_label: string;
  contact_name: string;
  contact_phone: string | null;
  amount: number;
  amount_remaining: number;
  currency: string;
  account_id: string | null;
  account_name: string | null;
  status: LoanStatus;
  status_label: string;
  status_color: 'warning' | 'success' | 'danger';
  progress_percent: number;
  due_date: string | null;
  loaned_at: string;
  paid_at: string | null;
  description: string | null;
  repayments?: LoanRepayment[];
  repayments_count?: number;
  created_at: string;
}

export interface ApiResponse<T> {
  data: T;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface ValidationError {
  message: string;
  errors: Record<string, string[]>;
}
