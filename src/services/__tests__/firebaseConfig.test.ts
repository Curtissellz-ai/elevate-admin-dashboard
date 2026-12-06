import { describe, expect, it } from 'vitest';
import {
  PRODUCTION_ADMIN_UID,
  PRODUCTION_FIREBASE_CONFIG,
  resolveFirebaseEnvironment,
} from '@/src/lib/firebase';

describe('resolveFirebaseEnvironment (Staging Isolation & Production Preservation)', () => {
  it('preserves production elevate-business-system config and admin UID when env vars are omitted', () => {
    const resolved = resolveFirebaseEnvironment({});
    expect(resolved.appEnv).toBe('production');
    expect(resolved.firebaseConfig).toEqual(PRODUCTION_FIREBASE_CONFIG);
    expect(resolved.authorizedAdminUid).toBe(PRODUCTION_ADMIN_UID);
    expect(resolved.isConfigured).toBe(true);
    expect(resolved.configError).toBeNull();
  });

  it('flags production as unconfigured when VITE_FIREBASE_API_KEY uses a placeholder', () => {
    const resolved = resolveFirebaseEnvironment({
      VITE_APP_ENV: 'production',
      VITE_FIREBASE_API_KEY: 'YOUR_FIREBASE_WEB_API_KEY',
    });
    expect(resolved.appEnv).toBe('production');
    expect(resolved.isConfigured).toBe(false);
    expect(resolved.configError).toMatch(/placeholder/i);
  });

  it('activates isolated staging environment when distinct staging Firebase config and UID are provided', () => {
    const resolved = resolveFirebaseEnvironment({
      VITE_APP_ENV: 'staging',
      VITE_FIREBASE_API_KEY: 'AIzaStagingExampleKey123456',
      VITE_FIREBASE_AUTH_DOMAIN: 'elevate-business-staging.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'elevate-business-staging',
      VITE_FIREBASE_STORAGE_BUCKET: 'elevate-business-staging.firebasestorage.app',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '999888777666',
      VITE_FIREBASE_APP_ID: '1:999888777666:web:stagingapp123',
      VITE_AUTHORIZED_ADMIN_UID: 'StagingAdminUidDistinct999',
    });

    expect(resolved.appEnv).toBe('staging');
    expect(resolved.firebaseConfig.projectId).toBe('elevate-business-staging');
    expect(resolved.authorizedAdminUid).toBe('StagingAdminUidDistinct999');
    expect(resolved.isConfigured).toBe(true);
    expect(resolved.configError).toBeNull();
  });

  it('fails closed in staging when staging variables are incomplete without falling back to production config', () => {
    const resolved = resolveFirebaseEnvironment({
      VITE_APP_ENV: 'staging',
      VITE_FIREBASE_PROJECT_ID: 'elevate-business-staging',
    });

    expect(resolved.appEnv).toBe('staging');
    expect(resolved.isConfigured).toBe(false);
    expect(resolved.firebaseConfig.apiKey).toBe('');
    expect(resolved.authorizedAdminUid).toBe('');
    expect(resolved.configError).toMatch(/incomplete/i);
  });

  it('rejects staging configurations that reuse the production projectId or production admin UID', () => {
    const reusedProject = resolveFirebaseEnvironment({
      VITE_APP_ENV: 'staging',
      VITE_FIREBASE_API_KEY: 'AIzaStagingExampleKey123456',
      VITE_FIREBASE_AUTH_DOMAIN: 'elevate-business-staging.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'elevate-business-system',
      VITE_FIREBASE_APP_ID: '1:999:web:staging',
      VITE_AUTHORIZED_ADMIN_UID: 'StagingAdminUidDistinct999',
    });
    expect(reusedProject.isConfigured).toBe(false);
    expect(reusedProject.configError).toMatch(/elevate-business-system/i);

    const reusedUid = resolveFirebaseEnvironment({
      VITE_APP_ENV: 'staging',
      VITE_FIREBASE_API_KEY: 'AIzaStagingExampleKey123456',
      VITE_FIREBASE_AUTH_DOMAIN: 'elevate-business-staging.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'elevate-business-staging',
      VITE_FIREBASE_APP_ID: '1:999:web:staging',
      VITE_AUTHORIZED_ADMIN_UID: PRODUCTION_ADMIN_UID,
    });
    expect(reusedUid.isConfigured).toBe(false);
    expect(reusedUid.authorizedAdminUid).toBe('');
    expect(reusedUid.configError).toMatch(/reuse the production administrator UID/i);
  });
});
