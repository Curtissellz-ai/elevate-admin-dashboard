export interface Client {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  businessName: string;
  notes: string;
  createdAt: Date | null;
  updatedAt: Date | null;
  sourceInquiryId: string | null;
}

export interface ClientInput {
  fullName: string;
  email: string;
  phone: string;
  businessName: string;
  notes: string;
  sourceInquiryId?: string | null;
}
