import { appProfile } from './prototype-ui.mjs';

export const workspaceStoragePrefix = appProfile.storagePrefix;
export const infrastructureStoragePrefix = appProfile.infrastructurePrefix;
export const ADMIN_DATA_KEY = workspaceStoragePrefix + 'admin';
export const AUTH_DATA_KEY = workspaceStoragePrefix + 'auth';
