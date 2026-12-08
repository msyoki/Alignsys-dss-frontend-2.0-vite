// Licences. All calls go through this backend (which checks permissions and
// passes them on to dsscall); the browser never calls dsscall directly.
import axios from 'axios';
import * as constants from '../config/env';

const url = (path) => `${constants.devApiBaseUrl}/api/licensing/${path}`;
const auth = (token) => ({ headers: { Authorization: `Bearer ${token}` } });

// -> { company_id, company_name, has_license, status: { numberOfLicenses, allocatedLicenses, remaining, expiryDate, licenseDate } | null }
export const getCompanyLicense = (token, companyId) =>
  axios.get(url(`company/${companyId}/`), auth(token)).then((r) => r.data);

// Super admins only. terms = { number_of_users, number_of_years }
export const issueCompanyLicense = (token, companyId, terms) =>
  axios.post(url(`company/${companyId}/`), terms, auth(token)).then((r) => r.data);

export const changeCompanyLicense = (token, companyId, terms) =>
  axios.put(url(`company/${companyId}/`), terms, auth(token)).then((r) => r.data);

// Organisation admins (own users) and super admins. -> { user_id, is_licensed, company_status }
export const assignUserLicense = (token, userId) =>
  axios.post(url(`user/${userId}/assign/`), {}, auth(token)).then((r) => r.data);

export const withdrawUserLicense = (token, userId) =>
  axios.post(url(`user/${userId}/withdraw/`), {}, auth(token)).then((r) => r.data);

export const licenseError = (err, fallback = 'The licence request failed. Please try again.') =>
  err?.response?.data?.error || err?.response?.data?.message || fallback;

// Per-field messages from a 400 answer: { number_of_users: '...', number_of_years: '...' }
export const licenseFieldErrors = (err) => err?.response?.data?.fields || {};

// Super admins: suspend an organisation (nobody in it can sign in) or restore it.
// dsscall's licence is left as it is. -> { company_id, suspended, active, licence_expires }
export const setCompanySuspended = (token, companyId, suspended) =>
  axios.post(url(`company/${companyId}/suspend/`), { suspended }, auth(token)).then((r) => r.data);

// Super admins: licence usage of every approved organisation, one dsscall request each (in parallel).
// -> [{ company_id, has_license, users, allocated, remaining, expires, active, error }]
export const getCompaniesLicenceUsage = (token) =>
  axios.get(url('companies/'), auth(token)).then((r) => r.data);
