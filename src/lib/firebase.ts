import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export const PRODUCTION_FIREBASE_CONFIG: Readonly<FirebaseOptions> = {
  apiKey: 'AIzaSyCtRJEFW1CzuI6DxBLj9nPoPNyclGDSQIc',
  authDomain: 'elevate-business-system.firebaseapp.com',
  projectId: 'elevate-business-system',
  storageBucket: 'elevate-business-system.firebasestorage.app',
  messagingSenderId: '767936628667',
  appId: '1:767936628667:web:2d3f48f99f92501450269e',
};

export const PRODUCTION_ADMIN_UID = 'QdOepojzpPV8cTB8jSqgU003lGL2';

export type AppEnvironment = 'production' | 'staging';

export interface FirebaseEnvironmentVars {
  VITE_APP_ENV?: string;
  VITE_FIREBASE_API_KEY?: string;
  VITE_FIREBASE_AUTH_DOMAIN?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_STORAGE_BUCKET?: string;
  VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  VITE_FIREBASE_APP_ID?: string;
  VITE_AUTHORIZED_ADMIN_UID?: string;
}

export interface ResolvedFirebaseEnvironment {
  appEnv: AppEnvironment;
  firebaseConfig: FirebaseOptions;
  authorizedAdminUid: string;
  isConfigured: boolean;
  configError: string | null;
}

function cleanEnvValue(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isPlaceholderValue(value: string): boolean {
  return !value || value.startsWith('YOUR_') || value.startsWith('STAGING_');
}

export function resolveFirebaseEnvironment(
  env?: FirebaseEnvironmentVars,
): ResolvedFirebaseEnvironment {
  const sourceEnv: FirebaseEnvironmentVars =
    env ??
    (typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env as FirebaseEnvironmentVars)
      : {});

  const requestedAppEnv = cleanEnvValue(sourceEnv.VITE_APP_ENV).toLowerCase();
  const envApiKey = cleanEnvValue(sourceEnv.VITE_FIREBASE_API_KEY);
  const envAuthDomain = cleanEnvValue(sourceEnv.VITE_FIREBASE_AUTH_DOMAIN);
  const envProjectId = cleanEnvValue(sourceEnv.VITE_FIREBASE_PROJECT_ID);
  const envStorageBucket = cleanEnvValue(sourceEnv.VITE_FIREBASE_STORAGE_BUCKET);
  const envMessagingSenderId = cleanEnvValue(sourceEnv.VITE_FIREBASE_MESSAGING_SENDER_ID);
  const envAppId = cleanEnvValue(sourceEnv.VITE_FIREBASE_APP_ID);
  const envAdminUid = cleanEnvValue(sourceEnv.VITE_AUTHORIZED_ADMIN_UID);

  const isStagingRequested =
    requestedAppEnv === 'staging' ||
    (Boolean(envProjectId) &&
      !isPlaceholderValue(envProjectId) &&
      envProjectId !== PRODUCTION_FIREBASE_CONFIG.projectId);

  if (isStagingRequested) {
    const stagingConfig: FirebaseOptions = {
      apiKey: envApiKey,
      authDomain: envAuthDomain,
      projectId: envProjectId,
      storageBucket: envStorageBucket,
      messagingSenderId: envMessagingSenderId,
      appId: envAppId,
    };

    if (envProjectId === PRODUCTION_FIREBASE_CONFIG.projectId) {
      return {
        appEnv: 'staging',
        firebaseConfig: stagingConfig,
        authorizedAdminUid: '',
        isConfigured: false,
        configError:
          'Staging isolation violation: VITE_FIREBASE_PROJECT_ID cannot target the production project elevate-business-system.',
      };
    }

    if (
      isPlaceholderValue(envApiKey) ||
      isPlaceholderValue(envAuthDomain) ||
      isPlaceholderValue(envProjectId) ||
      isPlaceholderValue(envAppId)
    ) {
      return {
        appEnv: 'staging',
        firebaseConfig: stagingConfig,
        authorizedAdminUid:
          envAdminUid && envAdminUid !== PRODUCTION_ADMIN_UID && !isPlaceholderValue(envAdminUid)
            ? envAdminUid
            : '',
        isConfigured: false,
        configError:
          'Staging Firebase environment variables are incomplete. Populate .env.staging with dedicated staging Firebase Web App credentials.',
      };
    }

    if (isPlaceholderValue(envAdminUid)) {
      return {
        appEnv: 'staging',
        firebaseConfig: stagingConfig,
        authorizedAdminUid: '',
        isConfigured: false,
        configError:
          'Staging environment requires an explicit non-production VITE_AUTHORIZED_ADMIN_UID.',
      };
    }

    if (envAdminUid === PRODUCTION_ADMIN_UID) {
      return {
        appEnv: 'staging',
        firebaseConfig: stagingConfig,
        authorizedAdminUid: '',
        isConfigured: false,
        configError:
          'Staging isolation violation: staging VITE_AUTHORIZED_ADMIN_UID cannot reuse the production administrator UID.',
      };
    }

    return {
      appEnv: 'staging',
      firebaseConfig: stagingConfig,
      authorizedAdminUid: envAdminUid,
      isConfigured: true,
      configError: null,
    };
  }

  const productionConfig: FirebaseOptions = {
    apiKey: envApiKey || PRODUCTION_FIREBASE_CONFIG.apiKey,
    authDomain: envAuthDomain || PRODUCTION_FIREBASE_CONFIG.authDomain,
    projectId: envProjectId || PRODUCTION_FIREBASE_CONFIG.projectId,
    storageBucket: envStorageBucket || PRODUCTION_FIREBASE_CONFIG.storageBucket,
    messagingSenderId: envMessagingSenderId || PRODUCTION_FIREBASE_CONFIG.messagingSenderId,
    appId: envAppId || PRODUCTION_FIREBASE_CONFIG.appId,
  };

  const productionAdminUid =
    envAdminUid && !isPlaceholderValue(envAdminUid)
      ? envAdminUid
      : PRODUCTION_ADMIN_UID;

  const isProdConfigured = Boolean(
    productionConfig.apiKey &&
      !isPlaceholderValue(String(productionConfig.apiKey)) &&
      productionConfig.projectId &&
      productionAdminUid,
  );

  return {
    appEnv: 'production',
    firebaseConfig: productionConfig,
    authorizedAdminUid: productionAdminUid,
    isConfigured: isProdConfigured,
    configError: isProdConfigured
      ? null
      : 'Firebase Web API Key is missing or uses a placeholder value.',
  };
}

const resolvedEnvironment = resolveFirebaseEnvironment();

export const APP_ENVIRONMENT: AppEnvironment = resolvedEnvironment.appEnv;
export const firebaseConfig: FirebaseOptions = resolvedEnvironment.firebaseConfig;
export const AUTHORIZED_ADMIN_UID: string = resolvedEnvironment.authorizedAdminUid;
export const firebaseConfigError: string | null = resolvedEnvironment.configError;

export const INQUIRIES_COLLECTION = 'inquiries';
export const CLIENTS_COLLECTION = 'clients';
export const PROJECTS_COLLECTION = 'projects';
export const INVOICES_COLLECTION = 'invoices';
export const PAYMENTS_COLLECTION = 'payments';
export const TASKS_COLLECTION = 'tasks';
export const CLIENT_ACTIVITIES_COLLECTION = 'clientActivities';

// Phase 4 collections
export const SERVICES_COLLECTION = 'services';
export const OPPORTUNITIES_COLLECTION = 'opportunities';
export const QUOTATIONS_COLLECTION = 'quotations';
export const CAMPAIGNS_COLLECTION = 'campaigns';

export function isFirebaseConfigured(): boolean {
  return Boolean(
    resolvedEnvironment.isConfigured &&
      firebaseConfig.apiKey &&
      !String(firebaseConfig.apiKey).startsWith('YOUR_'),
  );
}

const sdkInitOptions: FirebaseOptions = resolvedEnvironment.isConfigured
  ? firebaseConfig
  : {
      apiKey: String(firebaseConfig.apiKey || 'UNCONFIGURED_STAGING_KEY'),
      authDomain: String(firebaseConfig.authDomain || 'elevate-business-staging.firebaseapp.com'),
      projectId: String(firebaseConfig.projectId || 'elevate-business-staging'),
      storageBucket: String(firebaseConfig.storageBucket || ''),
      messagingSenderId: String(firebaseConfig.messagingSenderId || ''),
      appId: String(firebaseConfig.appId || '1:000000000000:web:unconfigured'),
    };

const app = getApps().length > 0 ? getApp() : initializeApp(sdkInitOptions);

export const auth = getAuth(app);
export const db = getFirestore(app);

export default app;
