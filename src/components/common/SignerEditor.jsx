// Inline editor for one signer of a signing order or workflow: turn SMS OTP verification
// on or off and set the phone number. Used by the admin Workflows panel and the send dialog.
//
//   <SignerEditor signer={{ email, phone? }} otpAvailable otpMessage
//                 onSave={(phone) => ...}   // '' = no SMS code
//                 onCancel={() => ...} />
import React, { useState } from 'react';
import { Box, Button, Switch, TextField, Tooltip } from '@mui/material';
import { jsonPhoneCodesData } from '../../data/countryPhoneCodes';
import { PILL, PILL_OUTLINE } from './pillButton';
import { fieldSx } from './dialogKit';

const DEFAULT_CODE = '+254';

// "+254722000111" -> { code: '+254', number: '722000111' } (the longest matching dial code).
export const splitPhone = (phone = '') => {
  const codes = [DEFAULT_CODE, ...jsonPhoneCodesData.map((c) => c.dial_code)].filter(Boolean);
  const code = codes.filter((c) => phone.startsWith(c)).sort((a, b) => b.length - a.length)[0] || DEFAULT_CODE;
  return { code, number: phone.startsWith(code) ? phone.slice(code.length) : phone.replace(/^\+/, '') };
};

const SignerEditor = ({ signer, otpAvailable = true, otpMessage = '', onSave, onCancel }) => {
  const initial = splitPhone(signer.phone || '');
  const [otp, setOtp] = useState(!!signer.phone);
  const [code, setCode] = useState(initial.code);
  const [number, setNumber] = useState(signer.phone ? initial.number : '');
  const [error, setError] = useState('');

  const save = () => {
    if (otp && !otpAvailable) return setError(otpMessage || 'SMS codes are not available for your organisation.');
    if (otp && !/^[1-9][0-9]{6,14}$/.test(number.trim())) {
      return setError('Enter a valid phone number without the country code, e.g. 722XXXXXX');
    }
    onSave(otp ? `${code}${number.trim()}` : '');
  };

  return (
    <Box
      className="signer-editor"
      sx={{ flex: '1 1 100%', display: 'flex', flexDirection: 'column', gap: 1, mt: 0.5, pt: 1.25, borderTop: '1px dashed #d5ddeb' }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: 12.5, color: '#344054' }}>
        <Tooltip title={!otpAvailable && !signer.phone ? otpMessage : ''} placement="top">
          <span>
            <Switch
              size="small"
              checked={otp}
              disabled={!otpAvailable && !otp}
              onChange={(e) => { setOtp(e.target.checked); setError(''); }}
              inputProps={{ 'aria-label': `SMS OTP for ${signer.email}` }}
            />
          </span>
        </Tooltip>
        <span>SMS OTP verification</span>
      </Box>
      {otp && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          <TextField
            select
            size="small"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            SelectProps={{ native: true }}
            inputProps={{ 'aria-label': 'Select country code' }}
            sx={{ ...fieldSx(), flex: '0 1 170px' }}
          >
            <option value={DEFAULT_CODE}>Kenya ({DEFAULT_CODE})</option>
            {jsonPhoneCodesData.map((item, index) => (
              <option key={index} value={item.dial_code}>{item.name} ({item.dial_code})</option>
            ))}
          </TextField>
          <TextField
            size="small"
            type="tel"
            value={number}
            placeholder="e.g. 722XXXXXX"
            onChange={(e) => { setNumber(e.target.value); setError(''); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } }}
            inputProps={{ maxLength: 15, 'aria-label': 'Phone number' }}
            sx={{ ...fieldSx(), flex: '1 1 160px' }}
          />
        </Box>
      )}
      {error && <Box role="alert" sx={{ fontSize: 12, color: '#b42318' }}>{error}</Box>}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
        <Button type="button" sx={PILL_OUTLINE} onClick={onCancel}>Cancel</Button>
        <Button type="button" variant="contained" sx={PILL} onClick={save}>Save</Button>
      </Box>
    </Box>
  );
};

export default SignerEditor;
