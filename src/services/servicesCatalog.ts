import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  getDocsFromServer,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  AUTHORIZED_ADMIN_UID,
  db,
  SERVICES_COLLECTION,
} from '../lib/firebase';
import {
  SERVICE_CATEGORIES,
  type ServiceInput,
  type ServiceItem,
  type ServicePackage,
} from '../types/service';
import { formatFirestoreError, parseCreatedAt } from './inquiries';

function assertAuthorizedAdmin(): void {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== AUTHORIZED_ADMIN_UID) {
    throw new Error('Unauthorized: Administrator authentication is required.');
  }
}

export function normalizeServiceCategory(raw: unknown): string {
  if (typeof raw !== 'string') return SERVICE_CATEGORIES[0];
  const trimmed = raw.trim();
  return trimmed || SERVICE_CATEGORIES[0];
}

export function sanitizeServicePackages(
  packages: ServicePackage[],
): ServicePackage[] {
  return packages.map((pkg, index) => {
    const cleanId =
      typeof pkg.id === 'string' && pkg.id.trim()
        ? pkg.id.trim()
        : `pkg_${index + 1}_${Date.now()}`;
    const price = Number.isFinite(pkg.priceUgx)
      ? Math.max(0, Math.round(pkg.priceUgx))
      : 0;
    const features = Array.isArray(pkg.features)
      ? pkg.features.map((f) => String(f).trim()).filter(Boolean)
      : [];

    return {
      id: cleanId,
      name: (pkg.name ?? '').trim(),
      priceUgx: price,
      deliveryTimeline: (pkg.deliveryTimeline ?? '').trim(),
      features,
      isActive: Boolean(pkg.isActive),
    };
  });
}

export function validateServiceInput(input: ServiceInput): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = input.name.trim();
  const category = input.category.trim();
  const description = input.description.trim();

  if (!name) {
    errors.name = 'Service name is required.';
  } else if (name.length > 140) {
    errors.name = 'Service name must be 140 characters or fewer.';
  }

  if (!category) {
    errors.category = 'Category is required.';
  } else if (category.length > 80) {
    errors.category = 'Category must be 80 characters or fewer.';
  }

  if (description.length > 2000) {
    errors.description = 'Description must be 2,000 characters or fewer.';
  }

  if (!Array.isArray(input.packages) || input.packages.length === 0) {
    errors.packages = 'Add at least one pricing package for this service.';
  } else if (input.packages.length > 25) {
    errors.packages = 'Maximum 25 packages allowed per service.';
  } else {
    for (let i = 0; i < input.packages.length; i += 1) {
      const pkg = input.packages[i];
      const pkgLabel = `Package #${i + 1}`;
      const pkgId = typeof pkg.id === 'string' ? pkg.id.trim() : '';
      const cleanFeatures = Array.isArray(pkg.features)
        ? pkg.features.map((f) => String(f).trim()).filter(Boolean)
        : [];

      if (pkgId.length > 128) {
        errors.packages = `${pkgLabel} ID must be 128 characters or fewer.`;
        break;
      }
      if (
        !pkg.name.trim() ||
        pkg.name.trim().length > 100 ||
        !Number.isFinite(pkg.priceUgx) ||
        pkg.priceUgx < 0 ||
        pkg.deliveryTimeline.trim().length > 100
      ) {
        errors.packages =
          'Each package requires a name (<= 100 chars), non-negative UGX price, and delivery timeline (<= 100 chars).';
        break;
      }
      if (cleanFeatures.length > 30) {
        errors.packages = `${pkgLabel} can include a maximum of 30 features (currently ${cleanFeatures.length}).`;
        break;
      }
      if (cleanFeatures.some((feature) => feature.length > 1000)) {
        errors.packages = `Every feature in ${pkgLabel} must be 1,000 characters or fewer.`;
        break;
      }
    }
  }

  return errors;
}

function mapServiceDoc(id: string, data: Record<string, unknown>): ServiceItem {
  const rawPackages = Array.isArray(data.packages) ? data.packages : [];
  const packages: ServicePackage[] = rawPackages.map((entry, idx) => {
    const p = (entry ?? {}) as Record<string, unknown>;
    return {
      id:
        typeof p.id === 'string' && p.id.trim() ? p.id.trim() : `pkg_${idx + 1}`,
      name: typeof p.name === 'string' ? p.name.trim() : `Package ${idx + 1}`,
      priceUgx:
        typeof p.priceUgx === 'number' && Number.isFinite(p.priceUgx)
          ? Math.max(0, p.priceUgx)
          : 0,
      deliveryTimeline:
        typeof p.deliveryTimeline === 'string' ? p.deliveryTimeline.trim() : '',
      features: Array.isArray(p.features)
        ? p.features.map((f) => String(f).trim()).filter(Boolean)
        : [],
      isActive: typeof p.isActive === 'boolean' ? p.isActive : true,
    };
  });

  return {
    id,
    name:
      typeof data.name === 'string' && data.name.trim()
        ? data.name.trim()
        : 'Untitled Service',
    category: normalizeServiceCategory(data.category),
    description: typeof data.description === 'string' ? data.description : '',
    isActive: typeof data.isActive === 'boolean' ? data.isActive : true,
    packages,
    createdAt: parseCreatedAt(data.createdAt),
    updatedAt: parseCreatedAt(data.updatedAt),
  };
}

function sortServicesAsc(items: ServiceItem[]): ServiceItem[] {
  return [...items].sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    const catCmp = a.category.localeCompare(b.category);
    if (catCmp !== 0) return catCmp;
    return a.name.localeCompare(b.name);
  });
}

export async function fetchServices(forceServer = false): Promise<ServiceItem[]> {
  assertAuthorizedAdmin();
  const ref = collection(db, SERVICES_COLLECTION);
  const snapshot = forceServer
    ? await getDocsFromServer(ref).catch(() => getDocs(ref))
    : await getDocs(ref);
  return sortServicesAsc(
    snapshot.docs.map((d) =>
      mapServiceDoc(d.id, d.data() as Record<string, unknown>),
    ),
  );
}

export function subscribeToServices(
  onData: (services: ServiceItem[]) => void,
  onError: (message: string) => void,
): Unsubscribe {
  assertAuthorizedAdmin();
  const ref = collection(db, SERVICES_COLLECTION);
  return onSnapshot(
    ref,
    (snapshot) => {
      onData(
        sortServicesAsc(
          snapshot.docs.map((d) =>
            mapServiceDoc(d.id, d.data() as Record<string, unknown>),
          ),
        ),
      );
    },
    (error) => onError(formatFirestoreError(error)),
  );
}

export async function createService(input: ServiceInput): Promise<string> {
  assertAuthorizedAdmin();
  const errors = validateServiceInput(input);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const sanitizedPackages = sanitizeServicePackages(input.packages);
  const ref = collection(db, SERVICES_COLLECTION);
  const docRef = await addDoc(ref, {
    name: input.name.trim(),
    category: input.category.trim(),
    description: input.description.trim(),
    isActive: Boolean(input.isActive),
    packages: sanitizedPackages,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateService(
  serviceId: string,
  input: ServiceInput,
): Promise<void> {
  assertAuthorizedAdmin();
  const errors = validateServiceInput(input);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  const sanitizedPackages = sanitizeServicePackages(input.packages);
  await updateDoc(doc(db, SERVICES_COLLECTION, serviceId), {
    name: input.name.trim(),
    category: input.category.trim(),
    description: input.description.trim(),
    isActive: Boolean(input.isActive),
    packages: sanitizedPackages,
    updatedAt: serverTimestamp(),
  });
}

export async function toggleServiceActive(
  serviceId: string,
  isActive: boolean,
): Promise<void> {
  assertAuthorizedAdmin();
  await updateDoc(doc(db, SERVICES_COLLECTION, serviceId), {
    isActive: Boolean(isActive),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteServiceRecord(serviceId: string): Promise<void> {
  assertAuthorizedAdmin();
  await deleteDoc(doc(db, SERVICES_COLLECTION, serviceId));
}
