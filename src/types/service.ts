export interface ServicePackage {
  id: string;
  name: string;
  priceUgx: number;
  deliveryTimeline: string;
  features: string[];
  isActive: boolean;
}

export interface ServiceItem {
  id: string;
  name: string;
  category: string;
  description: string;
  isActive: boolean;
  packages: ServicePackage[];
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface ServiceInput {
  name: string;
  category: string;
  description: string;
  isActive: boolean;
  packages: ServicePackage[];
}

export const SERVICE_CATEGORIES: readonly string[] = [
  'Web & App Systems',
  'Business Consulting',
  'Branding & Marketing',
  'Enterprise Operations',
  'Advisory & Support',
] as const;
