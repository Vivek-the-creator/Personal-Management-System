export const APP_NAME = "Doodo";
export const APP_TAGLINE = "Your personal calendar, diary and memory archive.";
export const APP_VERSION = "1.0.0";

export const API_BASE_URL = "/api/v1";

export const ROUTES = {
  HOME: "/",
  LOGIN: "/login",
  REGISTER: "/register",
  CALENDAR: "/calendar",
  TIMELINE: "/timeline",
  FESTIVALS: "/festivals",
  TOOLS: "/tools",
  SEARCH: "/search",
  SETTINGS: "/settings",
  SETTINGS_GENERAL: "/settings/general",
  SETTINGS_APPEARANCE: "/settings/appearance",
  SETTINGS_ACCOUNT: "/settings/account",
  SETTINGS_NOTIFICATIONS: "/settings/notifications",
  SETTINGS_FESTIVALS: "/settings/festivals",
  SETTINGS_SYNC: "/settings/sync",
  SETTINGS_ABOUT: "/settings/about",
  NOT_FOUND: "/404",
} as const;

export const HEADER_HEIGHT = 56;
export const BOTTOM_NAV_HEIGHT = 64;
