import { useState, useEffect } from 'react';

export const DEFAULT_APP_NAME = 'Book Distribute Management';
export const DEFAULT_APP_SHORT_NAME = 'BDM';
const rawLandingName = (import.meta.env.VITE_LANDING_APP_NAME || '').trim();
export const LANDING_APP_NAME =
  rawLandingName && rawLandingName.toUpperCase() !== 'N/A'
    ? rawLandingName
    : 'India Book Center';

const STORAGE_KEY = 'ibc_app_branding';

function loadCachedBranding() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        appName: (parsed.app_name && parsed.app_name.trim()) ? parsed.app_name.trim() : DEFAULT_APP_NAME,
        appShortName: (parsed.app_short_name && parsed.app_short_name.trim()) ? parsed.app_short_name.trim() : DEFAULT_APP_SHORT_NAME,
        shopAddress: parsed.shop_address || '',
        shopPhone: parsed.shop_phone || '',
        shopGst: parsed.shop_gst || ''
      };
    }
  } catch (e) {
    // Ignore storage read errors
  }
  return {
    appName: DEFAULT_APP_NAME,
    appShortName: DEFAULT_APP_SHORT_NAME,
    shopAddress: '',
    shopPhone: '',
    shopGst: ''
  };
}

const initialBranding = loadCachedBranding();
export const APP_NAME = initialBranding.appName;
export const APP_SHORT_NAME = initialBranding.appShortName;

export function setRuntimeAppBranding({ app_name, app_short_name, shop_address, shop_phone, shop_gst }) {
  const prev = loadCachedBranding();
  const next = {
    app_name: (app_name && app_name.trim()) ? app_name.trim() : DEFAULT_APP_NAME,
    app_short_name: (app_short_name && app_short_name.trim()) ? app_short_name.trim() : DEFAULT_APP_SHORT_NAME,
    shop_address: shop_address !== undefined ? String(shop_address || '').trim() : prev.shopAddress,
    shop_phone: shop_phone !== undefined ? String(shop_phone || '').trim() : prev.shopPhone,
    shop_gst: shop_gst !== undefined ? String(shop_gst || '').trim() : prev.shopGst
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch (e) {
    // Ignore storage write errors
  }
  window.dispatchEvent(new CustomEvent('app-branding-updated', { detail: next }));
}

export function useAppBranding() {
  const [branding, setBranding] = useState(loadCachedBranding);

  useEffect(() => {
    const handler = (e) => {
      const detail = e?.detail;
      if (detail) {
        setBranding({
          appName: detail.app_name || DEFAULT_APP_NAME,
          appShortName: detail.app_short_name || DEFAULT_APP_SHORT_NAME,
          shopAddress: detail.shop_address || '',
          shopPhone: detail.shop_phone || '',
          shopGst: detail.shop_gst || ''
        });
      } else {
        setBranding(loadCachedBranding());
      }
    };
    window.addEventListener('app-branding-updated', handler);
    return () => window.removeEventListener('app-branding-updated', handler);
  }, []);

  return branding;
}
