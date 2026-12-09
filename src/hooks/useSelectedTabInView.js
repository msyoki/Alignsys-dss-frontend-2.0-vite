import { useEffect } from 'react';

// Phones: the admin tab bar is one row you swipe sideways (see AdminDashboard.css), so
// when the tab changes (also from the ☰ menu) the selected tab is scrolled into view.
// Does nothing on wider screens, where the tabs wrap and are all visible.
export default function useSelectedTabInView(value) {
  useEffect(() => {
    if (!window.matchMedia?.('(max-width: 767.98px)').matches) return;
    const tab = document.querySelector('.admin-tabs-wrap .MuiTab-root.Mui-selected');
    tab?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
  }, [value]);
}
