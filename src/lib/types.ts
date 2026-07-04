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

export type BudgetPeriod = 'monthly' | 'weekly' | 'annual' | 'custom';
export type BudgetStatus = 'safe' | 'warning' | 'over';

export interface Budget {
  id: string;
  organisation_id: string;
  name: string;
  category: string;
  amount: number;
  currency: string;
  period: BudgetPeriod;
  period_label: string;
  start_date: string | null;
  end_date: string | null;
  is_active: boolean;
  alert_threshold: number;
  description: string | null;
  spent: number;
  remaining: number;
  progress_percent: number;
  is_over_budget: boolean;
  is_near_limit: boolean;
  status: BudgetStatus;
  created_at: string;
}

// ─── Chat ───────────────────────────────────────────────────────────────────

export type ConversationType = 'direct' | 'group';
export type ParticipantRole = 'owner' | 'member';
export type InvitationStatus = 'invited' | 'active' | 'left';
export type MessageType = 'text' | 'poll' | 'system' | 'attachment' | 'share';
export type ShareableType = 'contribution_group' | 'project';

export interface ParticipantUserSummary {
  id: string;
  full_name: string;
  avatar: string | null;
}

export interface ConversationParticipant {
  id: string;
  conversation_id: string;
  user_id: string;
  user?: ParticipantUserSummary;
  conversation?: {
    id: string;
    type: ConversationType;
    title: string | null;
    avatar: string | null;
    contribution_group_name?: string | null;
    project_name?: string | null;
  };
  invited_by?: { id: string; full_name: string } | null;
  role: ParticipantRole;
  role_label: string;
  invitation_status: InvitationStatus;
  invitation_status_label: string;
  invited_at: string | null;
  joined_at: string | null;
  left_at: string | null;
  last_read_at: string | null;
}

export interface MessageReactionSummary {
  emoji: string;
  count: number;
  reacted_by_me: boolean;
}

export interface PollOption {
  id: string;
  label: string;
  position: number;
  votes_count: number;
  voted_by_me: boolean;
}

export interface Poll {
  id: string;
  message_id: string;
  question: string;
  allow_multiple: boolean;
  is_closed: boolean;
  closes_at: string | null;
  created_by: string;
  options: PollOption[];
  total_votes: number;
  created_at: string;
}

export interface MessageAttachment {
  kind: 'image' | 'document';
  url: string;
  filename: string | null;
  mime: string | null;
  size: number | null;
}

export interface MessageShare {
  shareable_type: ShareableType;
  shareable_id: string;
  organisation_id: string;
  name: string;
  type_label?: string | null;
  amount?: number | null;
  currency?: string | null;
  period_label?: string | null;
  target_amount?: number | null;
}

export interface MessageReplyPreview {
  id: string;
  sender_name: string | null;
  type: MessageType;
  preview: string;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender?: ParticipantUserSummary;
  type: MessageType;
  type_label: string;
  is_deleted?: boolean;
  body: string | null;
  poll: Poll | null;
  attachment: MessageAttachment | null;
  share: MessageShare | null;
  reply_to?: MessageReplyPreview | null;
  metadata: Record<string, unknown> | null;
  reactions: MessageReactionSummary[];
  edited_at: string | null;
  created_at: string;
  /** Vrai uniquement côté client, tant que l'envoi optimiste n'a pas été confirmé par le serveur. */
  pending?: boolean;
  /** Vrai uniquement côté client, si l'envoi optimiste a échoué (permet un "réessayer"). */
  failed?: boolean;
}

export interface Conversation {
  id: string;
  type: ConversationType;
  type_label: string;
  title: string | null;
  avatar: string | null;
  created_by: string;
  contribution_group_id: string | null;
  contribution_group: { id: string; name: string } | null;
  project_id: string | null;
  project: { id: string; name: string } | null;
  participants?: ConversationParticipant[];
  last_message: ChatMessage | null;
  unread_count: number;
  last_message_at: string | null;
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
