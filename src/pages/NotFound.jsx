import React, { useContext } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Box } from '@mui/material';
import { LuArrowLeft, LuFileQuestion } from 'react-icons/lu';
import Logo from '../images/ZFWHITE.png';
import Authcontext from '../context/AuthContext';

const sentence = (s = '') => {
    const t = s.trim();
    return t ? `${t[0].toUpperCase()}${t.slice(1)}${/[.!?]$/.test(t) ? '' : '.'}` : '';
};

/**
 * Any unknown address, and /404 (the signing flow sends a used link here with the
 * document's title). Styled like the Signed Successfully page: blue page, frosted card.
 */
function NotFound() {
    const { user } = useContext(Authcontext) || {};
    const { pathname, state } = useLocation();
    const doctitle = state?.doctitle || '';
    const tip = state?.msg
        ? sentence(state.msg)
        : 'This link may have expired or been typed wrong. If someone sent it to you to sign, ask them for a new link.';

    return (
        <Box sx={{ minHeight: '100vh', bgcolor: '#1C4690', display: 'flex', alignItems: 'center', justifyContent: 'center', px: 2, py: 3, fontFamily: 'Roboto, Arial, sans-serif' }}>
            <Box component="main" sx={{
                maxWidth: 400, width: '100%', textAlign: 'center',
                bgcolor: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '20px',
                px: { xs: 2.5, sm: 4 }, pt: { xs: 4, sm: 5 }, pb: 3.5,
                backdropFilter: 'blur(8px)', boxShadow: '0 8px 40px rgba(0,0,0,0.25)',
            }}>
                <img src={Logo} alt="Alignsys" style={{ width: 180, maxWidth: '70%', objectFit: 'contain', marginBottom: 32 }} />

                <Box aria-hidden sx={{
                    width: { xs: 68, sm: 80 }, height: { xs: 68, sm: 80 }, mx: 'auto', mb: 2.25, borderRadius: 999,
                    bgcolor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.22)', color: '#fff',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                    <LuFileQuestion size={32} strokeWidth={1.8} />
                </Box>

                <Box component="p" sx={{ m: 0, mb: 0.75, fontSize: 11, fontWeight: 600, letterSpacing: '0.14em', color: 'rgba(255,255,255,0.55)' }}>ERROR 404</Box>
                <Box component="h1" sx={{ m: 0, mb: 0.75, color: '#fff', fontWeight: 600, fontSize: 16 }}>Page not found</Box>
                <Box component="p" sx={{ m: 0, mb: 2.25, fontSize: 13, color: 'rgba(255,255,255,0.7)', fontStyle: 'italic', wordBreak: 'break-all' }}>
                    {doctitle || pathname}
                </Box>

                <Box sx={{ bgcolor: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.18)', borderRadius: '12px', px: 2.25, py: 1.75, textAlign: 'left' }}>
                    <Box component="p" sx={{ m: 0, mb: 0.5, fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>What you can do</Box>
                    <Box component="p" sx={{ m: 0, fontSize: 13, color: '#fff', lineHeight: 1.45 }}>{tip}</Box>
                </Box>

                <Box component={Link} to={user ? '/' : '/login'} sx={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center', height: 42, mt: 2.5,
                    borderRadius: 999, bgcolor: '#fff', color: '#1C4690', fontSize: 14, fontWeight: 500, textDecoration: 'none',
                    '&:hover': { bgcolor: '#eaf0fa', color: '#1C4690' },
                    '&:focus-visible': { outline: '2px solid #fff', outlineOffset: 2 },
                }}>
                    {user ? 'Go to dashboard' : 'Go to sign in'}
                </Box>
                <Box component="button" type="button" onClick={() => window.history.back()} sx={{
                    all: 'unset', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 0.75, mt: 1.75,
                    color: 'rgba(255,255,255,0.8)', fontSize: 13, '&:hover': { color: '#fff' },
                    '&:focus-visible': { outline: '2px solid #fff', outlineOffset: 2, borderRadius: '4px' },
                }}>
                    <LuArrowLeft size={15} aria-hidden /> Go back
                </Box>
                <Box component="p" sx={{ m: 0, mt: 2.5, fontSize: 11, color: 'rgba(255,255,255,0.4)' }}>Alignsys Digital Signing</Box>
            </Box>
        </Box>
    );
}

export default NotFound;
