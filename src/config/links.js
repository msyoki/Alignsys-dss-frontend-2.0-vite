// Public links used across the app. Each comes from .env (VITE_*), so it can
// differ per deployment; the value after ?? is used when .env doesn't set it.
// Backend addresses live in ./env.js.

/** Alignsys website: the logo/"Powered by" links. */
export const ALIGNSYS_WEBSITE = import.meta.env.VITE_ALIGNSYS_WEBSITE ?? 'https://alignsys.tech';

/** Alignsys EDMS: the link on the sign-in and sign-up pages. */
export const EDMS_WEBSITE = import.meta.env.VITE_EDMS_WEBSITE ?? 'https://edms.alignsys.tech';

/** The signer's public IP address, recorded with signing actions ({ ip }). */
export const PUBLIC_IP_URL = import.meta.env.VITE_PUBLIC_IP_URL ?? 'https://api.ipify.org?format=json';

/** IP address with location details, recorded at sign-in. */
export const GEO_IP_URL = import.meta.env.VITE_GEO_IP_URL ?? 'https://ipapi.co/json';
