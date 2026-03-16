const puppeteer = require('/tmp/node_modules/puppeteer');
const fs = require('fs');
const path = require('path');

const WIDTH = 1290;
const HEIGHT = 2796;

// Theme colors from the app (black & off-white palette)
const theme = {
  primary: '#111827',
  primaryLight: '#374151',
  secondary: '#059669',
  accent: '#EA580C',
  background: '#FAFAFA',
  surface: '#FFFFFF',
  surfaceSecondary: '#F3F4F6',
  text: '#0A0A0A',
  textSecondary: '#6B7280',
  textTertiary: '#9CA3AF',
  border: '#E5E7EB',
  success: '#059669',
  successBg: '#ECFDF5',
  successBorder: '#05966930',
  error: '#DC2626',
};

// Lucide-style SVG icons (no emoji)
const icons = {
  car: `<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M5 17h14M5 17a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1l2-3h8l2 3h1a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2M5 17v2m14-2v2"/><circle cx="7.5" cy="14" r="1.5"/><circle cx="16.5" cy="14" r="1.5"/></svg>`,
  carSmall: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 17h14M5 17a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1l2-3h8l2 3h1a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2M5 17v2m14-2v2"/><circle cx="7.5" cy="14" r="1.5"/><circle cx="16.5" cy="14" r="1.5"/></svg>`,
  navigate: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>`,
  clock: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  clockLg: `<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  user: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
  location: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
  locationLg: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
  chevronRight: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"/></svg>`,
  check: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>`,
  notifications: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
  moon: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
  carSport: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 17h14M5 17a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1l2-3h8l2 3h1a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2M5 17v2m14-2v2"/><circle cx="7.5" cy="14" r="1.5"/><circle cx="16.5" cy="14" r="1.5"/></svg>`,
  trash: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
  logOut: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`,
  mapPin: `<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
  compass: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`,
  arrowUp: `<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>`,
  route: `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/></svg>`,
};

const commonStyles = `
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    width: ${WIDTH}px;
    height: ${HEIGHT}px;
    font-family: -apple-system, 'SF Pro Display', 'SF Pro Text', 'Helvetica Neue', Arial, sans-serif;
    background: ${theme.background};
    overflow: hidden;
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .caption-area {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 120px 100px 60px;
    text-align: center;
  }
  .caption-text {
    font-size: 88px;
    font-weight: 800;
    color: ${theme.text};
    letter-spacing: -2px;
    line-height: 1.08;
  }
  .caption-sub {
    font-size: 38px;
    font-weight: 400;
    color: ${theme.textSecondary};
    margin-top: 20px;
    letter-spacing: -0.5px;
  }
  .phone-frame {
    width: 860px;
    height: 1860px;
    background: #1A1A1A;
    border-radius: 72px;
    border: 6px solid #2A2A2A;
    overflow: hidden;
    position: relative;
    box-shadow: 0 60px 140px rgba(0,0,0,0.25), 0 20px 40px rgba(0,0,0,0.1);
    flex-shrink: 0;
  }
  .phone-screen {
    width: 100%;
    height: 100%;
    background: ${theme.background};
    overflow: hidden;
    position: relative;
    border-radius: 66px;
  }
  .status-bar {
    height: 60px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 40px;
    font-size: 19px;
    font-weight: 600;
    color: ${theme.text};
    background: transparent;
    position: relative;
    z-index: 5;
  }
  .status-bar-time { font-weight: 700; font-size: 19px; }
  .status-icons { display: flex; gap: 8px; align-items: center; font-size: 15px; }
  .signal-bars { display: flex; gap: 2px; align-items: flex-end; height: 14px; }
  .signal-bar { width: 4px; background: ${theme.text}; border-radius: 1px; }
  .battery { width: 28px; height: 14px; border: 2px solid ${theme.text}; border-radius: 3px; position: relative; }
  .battery::after { content:''; position: absolute; right: -5px; top: 3px; width: 3px; height: 6px; background: ${theme.text}; border-radius: 0 1px 1px 0; }
  .battery-fill { width: 80%; height: 100%; background: ${theme.text}; border-radius: 1px; }
  .notch {
    width: 200px;
    height: 40px;
    background: #1A1A1A;
    border-radius: 0 0 28px 28px;
    position: absolute;
    top: 0;
    left: 50%;
    transform: translateX(-50%);
    z-index: 10;
  }
  .tab-bar {
    height: 96px;
    background: ${theme.surface};
    border-top: 1px solid ${theme.border};
    display: flex;
    align-items: flex-start;
    justify-content: space-around;
    padding: 10px 24px 0;
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    z-index: 5;
  }
  .tab-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    font-size: 13px;
    font-weight: 500;
    color: ${theme.textTertiary};
  }
  .tab-item.active { color: ${theme.primary}; }
  .tab-item svg { width: 26px; height: 26px; }
`;

const statusBar = `
  <div class="status-bar">
    <span class="status-bar-time">9:41</span>
    <div class="status-icons">
      <div class="signal-bars">
        <div class="signal-bar" style="height:4px"></div>
        <div class="signal-bar" style="height:7px"></div>
        <div class="signal-bar" style="height:10px"></div>
        <div class="signal-bar" style="height:14px"></div>
      </div>
      <span style="font-size:15px;font-weight:600">5G</span>
      <div class="battery"><div class="battery-fill"></div></div>
    </div>
  </div>
`;

const tabBar = (active) => `
  <div class="tab-bar">
    <div class="tab-item ${active === 'park' ? 'active' : ''}">
      ${icons.carSmall}
      <span>Park</span>
    </div>
    <div class="tab-item ${active === 'history' ? 'active' : ''}">
      ${icons.clock}
      <span>History</span>
    </div>
    <div class="tab-item ${active === 'profile' ? 'active' : ''}">
      ${icons.user}
      <span>Profile</span>
    </div>
  </div>
`;

// Screenshot 1: Home screen — Big "Park It" button
const homeScreenHTML = `<!DOCTYPE html><html><head><style>
${commonStyles}
.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 32px;
  width: 100%;
}
.logo {
  font-size: 34px;
  font-weight: 800;
  color: ${theme.text};
  letter-spacing: -0.5px;
}
.location-pill {
  display: flex;
  align-items: center;
  gap: 6px;
  background: ${theme.primary}10;
  padding: 8px 16px;
  border-radius: 999px;
  color: ${theme.primary};
  font-size: 13px;
  font-weight: 600;
}
.park-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 40px;
  padding-bottom: 96px;
}
.prompt {
  font-size: 20px;
  font-weight: 500;
  color: ${theme.textSecondary};
}
.park-button {
  width: 260px;
  height: 260px;
  border-radius: 130px;
  background: ${theme.primary};
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  box-shadow: 0 20px 60px rgba(17,24,39,0.35), 0 8px 20px rgba(17,24,39,0.15);
  color: white;
}
.park-button svg { stroke: white; width: 60px; height: 60px; }
.park-button-text {
  font-size: 36px;
  font-weight: 900;
  letter-spacing: 3px;
  color: white;
}
</style></head><body>
<div class="caption-area">
  <div class="caption-text">One Tap.<br>Parked.</div>
  <div class="caption-sub">Save your parking location instantly</div>
</div>
<div class="phone-frame"><div class="phone-screen">
  <div class="notch"></div>
  ${statusBar}
  <div class="app-header">
    <span class="logo">Park It</span>
    <div class="location-pill">
      ${icons.location}
      <span>37.785, -122.409</span>
    </div>
  </div>
  <div class="park-content">
    <span class="prompt">Tap to save your parking location</span>
    <div class="park-button">
      ${icons.car}
      <span class="park-button-text">PARK IT</span>
    </div>
  </div>
  ${tabBar('park')}
</div></div>
</body></html>`;

// Screenshot 2: Find My Car — distance/directions to parked car
const findMyCarHTML = `<!DOCTYPE html><html><head><style>
${commonStyles}
.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 32px;
  width: 100%;
}
.logo {
  font-size: 34px;
  font-weight: 800;
  color: ${theme.text};
  letter-spacing: -0.5px;
}
.parked-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 20px;
  padding: 0 40px 96px;
}
.status-pill {
  display: flex;
  align-items: center;
  gap: 10px;
  background: ${theme.successBg};
  border: 1px solid ${theme.successBorder};
  padding: 10px 24px;
  border-radius: 999px;
}
.status-dot {
  width: 10px;
  height: 10px;
  border-radius: 5px;
  background: ${theme.success};
}
.status-label {
  font-size: 15px;
  font-weight: 700;
  color: ${theme.success};
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.distance-display {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  margin: 16px 0;
}
.distance-value {
  font-size: 72px;
  font-weight: 800;
  color: ${theme.text};
  letter-spacing: -2px;
}
.distance-unit {
  font-size: 20px;
  font-weight: 500;
  color: ${theme.textSecondary};
}
.address-card {
  display: flex;
  align-items: center;
  gap: 14px;
  background: #F5F5F5;
  border: 1px solid #E5E5E5;
  padding: 18px 24px;
  border-radius: 16px;
  width: 100%;
  margin-top: 8px;
}
.address-card svg { color: ${theme.textSecondary}; flex-shrink: 0; }
.address-text {
  font-size: 18px;
  font-weight: 500;
  color: ${theme.text};
  flex: 1;
}
.find-button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  width: 100%;
  height: 64px;
  background: ${theme.primary};
  border-radius: 16px;
  margin-top: 24px;
  box-shadow: 0 8px 24px rgba(17,24,39,0.2);
}
.find-button svg { stroke: white; }
.find-button-text {
  font-size: 22px;
  font-weight: 700;
  color: white;
}
.clear-text {
  font-size: 15px;
  font-weight: 600;
  color: ${theme.textSecondary};
  margin-top: 16px;
}
</style></head><body>
<div class="caption-area">
  <div class="caption-text">Find Your Car<br>Instantly</div>
  <div class="caption-sub">Distance and directions, one tap away</div>
</div>
<div class="phone-frame"><div class="phone-screen">
  <div class="notch"></div>
  ${statusBar}
  <div class="app-header">
    <span class="logo">Park It</span>
  </div>
  <div class="parked-content">
    <div class="status-pill">
      <div class="status-dot"></div>
      <span class="status-label">Car Parked</span>
    </div>
    <div class="distance-display">
      <span class="distance-value">0.3 mi</span>
      <span class="distance-unit">away from your car</span>
    </div>
    <div class="address-card">
      ${icons.location}
      <span class="address-text">742 Evergreen Terrace, San Francisco, CA</span>
    </div>
    <div class="find-button">
      ${icons.navigate}
      <span class="find-button-text">Find My Car</span>
    </div>
    <span class="clear-text">Mark as Retrieved</span>
  </div>
  ${tabBar('park')}
</div></div>
</body></html>`;

// Screenshot 3: Active parking session — Elapsed timer
const activeSessionHTML = `<!DOCTYPE html><html><head><style>
${commonStyles}
.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 32px;
  width: 100%;
}
.logo {
  font-size: 34px;
  font-weight: 800;
  color: ${theme.text};
  letter-spacing: -0.5px;
}
.session-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 0 40px 96px;
}
.status-pill {
  display: flex;
  align-items: center;
  gap: 10px;
  background: ${theme.successBg};
  border: 1px solid ${theme.successBorder};
  padding: 10px 24px;
  border-radius: 999px;
}
.status-dot {
  width: 10px;
  height: 10px;
  border-radius: 5px;
  background: ${theme.success};
}
.status-label {
  font-size: 15px;
  font-weight: 700;
  color: ${theme.success};
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.timer {
  font-size: 72px;
  font-weight: 800;
  color: ${theme.text};
  letter-spacing: -1px;
  font-variant-numeric: tabular-nums;
  margin-top: 24px;
}
.timer-label {
  font-size: 16px;
  font-weight: 500;
  color: ${theme.textSecondary};
  margin-top: -4px;
}
.address-card {
  display: flex;
  align-items: center;
  gap: 14px;
  background: #F5F5F5;
  border: 1px solid #E5E5E5;
  padding: 18px 24px;
  border-radius: 16px;
  width: 100%;
  margin-top: 20px;
}
.address-card svg { color: ${theme.textSecondary}; flex-shrink: 0; }
.address-text {
  font-size: 18px;
  font-weight: 500;
  color: ${theme.text};
  flex: 1;
}
.distance-text {
  font-size: 15px;
  font-weight: 600;
  color: ${theme.textSecondary};
  margin-top: 8px;
}
.find-button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  width: 100%;
  height: 64px;
  background: ${theme.primary};
  border-radius: 16px;
  margin-top: 24px;
  box-shadow: 0 8px 24px rgba(17,24,39,0.2);
}
.find-button svg { stroke: white; }
.find-button-text {
  font-size: 22px;
  font-weight: 700;
  color: white;
}
.clear-text {
  font-size: 15px;
  font-weight: 600;
  color: ${theme.textSecondary};
  margin-top: 16px;
}
</style></head><body>
<div class="caption-area">
  <div class="caption-text">Track Your<br>Parking Time</div>
  <div class="caption-sub">Know exactly how long you've been parked</div>
</div>
<div class="phone-frame"><div class="phone-screen">
  <div class="notch"></div>
  ${statusBar}
  <div class="app-header">
    <span class="logo">Park It</span>
  </div>
  <div class="session-content">
    <div class="status-pill">
      <div class="status-dot"></div>
      <span class="status-label">Car Parked</span>
    </div>
    <div class="timer">02:34:17</div>
    <div class="timer-label">Time parked</div>
    <div class="address-card">
      ${icons.location}
      <span class="address-text">185 Berry St, San Francisco, CA</span>
    </div>
    <span class="distance-text">0.2 mi away</span>
    <div class="find-button">
      ${icons.navigate}
      <span class="find-button-text">Find My Car</span>
    </div>
    <span class="clear-text">Mark as Retrieved</span>
  </div>
  ${tabBar('park')}
</div></div>
</body></html>`;

// Screenshot 4: Parking history
const historyHTML = `<!DOCTYPE html><html><head><style>
${commonStyles}
.history-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24px 32px 16px;
  width: 100%;
}
.history-title {
  font-size: 34px;
  font-weight: 700;
  color: ${theme.text};
  letter-spacing: -0.5px;
}
.count-badge {
  background: ${theme.primary}15;
  padding: 8px 18px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 600;
  color: ${theme.primary};
}
.history-list {
  width: 100%;
  padding: 0 24px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow: hidden;
  flex: 1;
  padding-bottom: 96px;
}
.history-card {
  display: flex;
  align-items: center;
  padding: 18px;
  background: ${theme.surface};
  border: 1px solid #E5E5E5;
  border-radius: 16px;
}
.card-icon {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  background: ${theme.primary}10;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 16px;
  flex-shrink: 0;
  color: ${theme.primary};
}
.card-content { flex: 1; min-width: 0; }
.card-address {
  font-size: 18px;
  font-weight: 600;
  color: ${theme.text};
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.card-meta {
  font-size: 14px;
  color: ${theme.textSecondary};
  margin-top: 3px;
}
.card-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  margin-left: 12px;
  flex-shrink: 0;
}
.card-duration {
  font-size: 18px;
  font-weight: 700;
  color: ${theme.primary};
}
.card-chevron { color: ${theme.textTertiary}; }
</style></head><body>
<div class="caption-area">
  <div class="caption-text">Your Parking<br>History</div>
  <div class="caption-sub">Every session, saved and searchable</div>
</div>
<div class="phone-frame"><div class="phone-screen">
  <div class="notch"></div>
  ${statusBar}
  <div class="history-header">
    <span class="history-title">History</span>
    <span class="count-badge">12 sessions</span>
  </div>
  <div class="history-list">
    <div class="history-card">
      <div class="card-icon">${icons.location}</div>
      <div class="card-content">
        <div class="card-address">185 Berry St, San Francisco</div>
        <div class="card-meta">Today at 2:15 PM</div>
      </div>
      <div class="card-right">
        <span class="card-duration">2h 34m</span>
        <span class="card-chevron">${icons.chevronRight}</span>
      </div>
    </div>
    <div class="history-card">
      <div class="card-icon">${icons.location}</div>
      <div class="card-content">
        <div class="card-address">742 Evergreen Terrace</div>
        <div class="card-meta">Yesterday at 10:30 AM</div>
      </div>
      <div class="card-right">
        <span class="card-duration">1h 15m</span>
        <span class="card-chevron">${icons.chevronRight}</span>
      </div>
    </div>
    <div class="history-card">
      <div class="card-icon">${icons.location}</div>
      <div class="card-content">
        <div class="card-address">450 Mission St, San Francisco</div>
        <div class="card-meta">2 days ago at 6:45 PM</div>
      </div>
      <div class="card-right">
        <span class="card-duration">45m</span>
        <span class="card-chevron">${icons.chevronRight}</span>
      </div>
    </div>
    <div class="history-card">
      <div class="card-icon">${icons.location}</div>
      <div class="card-content">
        <div class="card-address">1 Ferry Building, Embarcadero</div>
        <div class="card-meta">3 days ago at 12:00 PM</div>
      </div>
      <div class="card-right">
        <span class="card-duration">3h 20m</span>
        <span class="card-chevron">${icons.chevronRight}</span>
      </div>
    </div>
    <div class="history-card">
      <div class="card-icon">${icons.location}</div>
      <div class="card-content">
        <div class="card-address">Pier 39, Fisherman's Wharf</div>
        <div class="card-meta">5 days ago at 11:15 AM</div>
      </div>
      <div class="card-right">
        <span class="card-duration">4h 10m</span>
        <span class="card-chevron">${icons.chevronRight}</span>
      </div>
    </div>
    <div class="history-card">
      <div class="card-icon">${icons.location}</div>
      <div class="card-content">
        <div class="card-address">Golden Gate Park, JFK Dr</div>
        <div class="card-meta">1 week ago at 9:00 AM</div>
      </div>
      <div class="card-right">
        <span class="card-duration">2h 5m</span>
        <span class="card-chevron">${icons.chevronRight}</span>
      </div>
    </div>
  </div>
  ${tabBar('history')}
</div></div>
</body></html>`;

// Screenshot 5: Profile — with 3-tab layout visible
const profileHTML = `<!DOCTYPE html><html><head><style>
${commonStyles}
.profile-scroll {
  width: 100%;
  padding: 0 28px;
  overflow: hidden;
  flex: 1;
  padding-bottom: 96px;
}
.profile-header {
  padding: 20px 4px 8px;
}
.profile-title {
  font-size: 32px;
  font-weight: 800;
  color: ${theme.text};
  letter-spacing: -0.5px;
}
.avatar-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 0 24px;
}
.avatar {
  width: 90px;
  height: 90px;
  border-radius: 45px;
  background: ${theme.primary};
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}
.avatar-initials {
  color: white;
  font-size: 32px;
  font-weight: 800;
}
.user-name {
  font-size: 26px;
  font-weight: 700;
  color: ${theme.text};
}
.user-email {
  font-size: 15px;
  color: ${theme.textSecondary};
  margin-top: 4px;
}
.stats-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 48px;
  margin-top: 24px;
}
.stat-item { text-align: center; }
.stat-value {
  font-size: 26px;
  font-weight: 800;
  color: ${theme.text};
}
.stat-label {
  font-size: 13px;
  font-weight: 500;
  color: ${theme.textSecondary};
  margin-top: 2px;
}
.stat-divider {
  width: 1px;
  height: 36px;
  background: #E5E5E5;
}
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 28px 4px 14px;
}
.section-title {
  font-size: 22px;
  font-weight: 700;
  color: ${theme.text};
}
.add-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  background: ${theme.primary}15;
  padding: 8px 16px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 600;
  color: ${theme.primary};
}
.vehicle-card {
  display: flex;
  align-items: center;
  padding: 16px;
  background: ${theme.surface};
  border: 1px solid #E5E5E5;
  border-radius: 16px;
  margin-bottom: 10px;
}
.vehicle-icon {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  background: ${theme.primary}15;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 16px;
  color: ${theme.primary};
}
.vehicle-info { flex: 1; }
.vehicle-name {
  font-size: 18px;
  font-weight: 700;
  color: ${theme.text};
}
.vehicle-plate {
  font-size: 14px;
  color: ${theme.textSecondary};
  margin-top: 2px;
}
.settings-card {
  background: ${theme.surface};
  border: 1px solid #E5E5E5;
  border-radius: 16px;
  overflow: hidden;
}
.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  min-height: 56px;
}
.setting-left {
  display: flex;
  align-items: center;
  gap: 14px;
  color: ${theme.textSecondary};
}
.setting-label {
  font-size: 18px;
  font-weight: 500;
  color: ${theme.text};
}
.setting-divider {
  height: 1px;
  background: #F0F0F0;
  margin-left: 52px;
}
.toggle {
  width: 54px;
  height: 32px;
  border-radius: 16px;
  position: relative;
}
.toggle-on { background: ${theme.primary}60; }
.toggle-off { background: #E5E5E5; }
.toggle-thumb {
  width: 28px;
  height: 28px;
  border-radius: 14px;
  position: absolute;
  top: 2px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.15);
}
.toggle-on .toggle-thumb { right: 2px; background: ${theme.primary}; }
.toggle-off .toggle-thumb { left: 2px; background: #D4D4D4; }
</style></head><body>
<div class="caption-area">
  <div class="caption-text">Your Profile<br>& Settings</div>
  <div class="caption-sub">Vehicles, preferences, all in one place</div>
</div>
<div class="phone-frame"><div class="phone-screen">
  <div class="notch"></div>
  ${statusBar}
  <div class="profile-scroll">
    <div class="profile-header">
      <span class="profile-title">Profile</span>
    </div>
    <div class="avatar-section">
      <div class="avatar"><span class="avatar-initials">JD</span></div>
      <span class="user-name">John Doe</span>
      <span class="user-email">john.doe@email.com</span>
      <div class="stats-row">
        <div class="stat-item">
          <div class="stat-value">2</div>
          <div class="stat-label">Vehicles</div>
        </div>
        <div class="stat-divider"></div>
        <div class="stat-item">
          <div class="stat-value">3</div>
          <div class="stat-label">Favorites</div>
        </div>
      </div>
    </div>

    <div class="section-header">
      <span class="section-title">My Vehicles</span>
      <div class="add-btn">+ Add</div>
    </div>
    <div class="vehicle-card">
      <div class="vehicle-icon">${icons.carSport}</div>
      <div class="vehicle-info">
        <div class="vehicle-name">Toyota Camry</div>
        <div class="vehicle-plate">ABC 1234 - Silver</div>
      </div>
      ${icons.trash}
    </div>
    <div class="vehicle-card">
      <div class="vehicle-icon">${icons.carSport}</div>
      <div class="vehicle-info">
        <div class="vehicle-name">Honda Civic</div>
        <div class="vehicle-plate">XYZ 5678 - Black</div>
      </div>
      ${icons.trash}
    </div>

    <div class="section-header">
      <span class="section-title">Settings</span>
    </div>
    <div class="settings-card">
      <div class="setting-row">
        <div class="setting-left">
          ${icons.notifications}
          <span class="setting-label">Push Notifications</span>
        </div>
        <div class="toggle toggle-on"><div class="toggle-thumb"></div></div>
      </div>
      <div class="setting-divider"></div>
      <div class="setting-row">
        <div class="setting-left">
          ${icons.location}
          <span class="setting-label">Location Services</span>
        </div>
        <div class="toggle toggle-on"><div class="toggle-thumb"></div></div>
      </div>
      <div class="setting-divider"></div>
      <div class="setting-row">
        <div class="setting-left">
          ${icons.moon}
          <span class="setting-label">Dark Mode Override</span>
        </div>
        <div class="toggle toggle-off"><div class="toggle-thumb"></div></div>
      </div>
    </div>
  </div>
  ${tabBar('profile')}
</div></div>
</body></html>`;

// Screenshot 6: GPS Navigation — Directions to find your car
const navigationHTML = `<!DOCTYPE html><html><head><style>
${commonStyles}
.phone-screen-nav {
  width: 100%;
  height: 100%;
  background: ${theme.background};
  overflow: hidden;
  position: relative;
  border-radius: 66px;
  display: flex;
  flex-direction: column;
}
.map-area {
  width: 100%;
  flex: 1;
  background: linear-gradient(155deg, #E8ECF0 0%, #D6DCE4 30%, #E2E8EE 60%, #D0D8E2 100%);
  position: relative;
  overflow: hidden;
}
.map-road {
  position: absolute;
  background: rgba(255,255,255,0.8);
}
.map-road-h { height: 6px; width: 100%; }
.map-road-v { width: 6px; height: 100%; }
.map-block {
  position: absolute;
  background: #C9D1DB;
  border-radius: 6px;
  opacity: 0.5;
}
.route-line {
  position: absolute;
  border: 4px dashed ${theme.primary};
  border-radius: 0;
  opacity: 0.6;
}
.car-pin {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  filter: drop-shadow(0 6px 12px rgba(0,0,0,0.25));
}
.pin-bubble {
  padding: 10px 18px;
  border-radius: 14px;
  font-size: 16px;
  font-weight: 700;
  color: white;
  background: ${theme.primary};
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.pin-arrow {
  width: 0;
  height: 0;
  border-left: 10px solid transparent;
  border-right: 10px solid transparent;
  border-top: 12px solid ${theme.primary};
  margin-top: -1px;
}
.user-dot {
  position: absolute;
  width: 24px;
  height: 24px;
  border-radius: 12px;
  background: #3B82F6;
  border: 4px solid white;
  box-shadow: 0 4px 12px rgba(59,130,246,0.4);
}
.user-pulse {
  position: absolute;
  width: 60px;
  height: 60px;
  border-radius: 30px;
  background: rgba(59,130,246,0.12);
}
.nav-panel {
  background: ${theme.surface};
  border-radius: 28px 28px 0 0;
  padding: 20px 28px 28px;
  box-shadow: 0 -8px 30px rgba(0,0,0,0.08);
  margin-top: -28px;
  position: relative;
  z-index: 6;
}
.nav-handle {
  width: 48px;
  height: 5px;
  background: ${theme.border};
  border-radius: 3px;
  margin: 0 auto 18px;
}
.nav-info {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 18px;
}
.nav-distance {
  font-size: 36px;
  font-weight: 800;
  color: ${theme.text};
}
.nav-eta {
  font-size: 18px;
  font-weight: 600;
  color: ${theme.textSecondary};
}
.nav-address {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 16px;
  color: ${theme.textSecondary};
  margin-bottom: 18px;
}
.nav-address svg { flex-shrink: 0; }
.direction-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 0;
  border-top: 1px solid ${theme.border};
}
.direction-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: ${theme.primary}10;
  display: flex;
  align-items: center;
  justify-content: center;
  color: ${theme.primary};
}
.direction-text {
  font-size: 17px;
  font-weight: 500;
  color: ${theme.text};
}
.direction-dist {
  font-size: 14px;
  font-weight: 600;
  color: ${theme.textSecondary};
  margin-left: auto;
}
</style></head><body>
<div class="caption-area">
  <div class="caption-text">Navigate<br>Back to Your Car</div>
  <div class="caption-sub">Turn-by-turn directions when you need them</div>
</div>
<div class="phone-frame"><div class="phone-screen-nav">
  <div class="notch"></div>
  ${statusBar}
  <div class="map-area">
    <!-- Map roads -->
    <div class="map-road map-road-h" style="top: 200px"></div>
    <div class="map-road map-road-h" style="top: 500px"></div>
    <div class="map-road map-road-h" style="top: 800px"></div>
    <div class="map-road map-road-v" style="left: 150px"></div>
    <div class="map-road map-road-v" style="left: 430px"></div>
    <div class="map-road map-road-v" style="left: 680px"></div>
    <!-- Map blocks -->
    <div class="map-block" style="top:60px;left:30px;width:100px;height:120px"></div>
    <div class="map-block" style="top:60px;left:180px;width:220px;height:120px"></div>
    <div class="map-block" style="top:240px;left:30px;width:100px;height:230px"></div>
    <div class="map-block" style="top:240px;left:180px;width:220px;height:230px"></div>
    <div class="map-block" style="top:540px;left:460px;width:190px;height:230px"></div>
    <div class="map-block" style="top:240px;left:460px;width:190px;height:230px"></div>
    <div class="map-block" style="top:60px;left:460px;width:190px;height:120px"></div>
    <div class="map-block" style="top:60px;left:710px;width:120px;height:120px"></div>
    <!-- Route dashed line -->
    <div class="route-line" style="top:500px;left:350px;width:0;height:280px;border-left:4px dashed ${theme.primary};border-top:none;border-right:none;border-bottom:none"></div>
    <div class="route-line" style="top:500px;left:350px;width:130px;height:0;border-top:4px dashed ${theme.primary};border-left:none;border-right:none;border-bottom:none"></div>
    <div class="route-line" style="top:310px;left:480px;width:0;height:194px;border-left:4px dashed ${theme.primary};border-top:none;border-right:none;border-bottom:none"></div>
    <!-- Car pin -->
    <div class="car-pin" style="top:230px;left:420px;transform:translateX(-50%)">
      <div class="pin-bubble">${icons.carSmall} Your Car</div>
      <div class="pin-arrow"></div>
    </div>
    <!-- User location -->
    <div class="user-pulse" style="top:750px;left:320px;transform:translate(-50%,-50%)"></div>
    <div class="user-dot" style="top:750px;left:320px;transform:translate(-50%,-50%)"></div>
  </div>
  <div class="nav-panel">
    <div class="nav-handle"></div>
    <div class="nav-info">
      <span class="nav-distance">0.3 mi</span>
      <span class="nav-eta">5 min walk</span>
    </div>
    <div class="nav-address">
      ${icons.location}
      <span>742 Evergreen Terrace, San Francisco</span>
    </div>
    <div class="direction-row">
      <div class="direction-icon">${icons.compass}</div>
      <span class="direction-text">Head north on Berry St</span>
      <span class="direction-dist">0.1 mi</span>
    </div>
    <div class="direction-row">
      <div class="direction-icon">${icons.route}</div>
      <span class="direction-text">Turn right on 4th St</span>
      <span class="direction-dist">0.2 mi</span>
    </div>
  </div>
  ${tabBar('park')}
</div></div>
</body></html>`;

// ── Generate all screenshots ──
const screenshots = [
  { name: '01_home_park_it', html: homeScreenHTML },
  { name: '02_find_my_car', html: findMyCarHTML },
  { name: '03_active_session', html: activeSessionHTML },
  { name: '04_parking_history', html: historyHTML },
  { name: '05_profile_settings', html: profileHTML },
  { name: '06_gps_navigation', html: navigationHTML },
];

(async () => {
  const outputDir = path.join(__dirname, 'appstore');
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  // Clean old screenshots
  const oldFiles = fs.readdirSync(outputDir).filter(f => f.endsWith('.png'));
  for (const f of oldFiles) fs.unlinkSync(path.join(outputDir, f));

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu'],
  });

  for (const { name, html } of screenshots) {
    const page = await browser.newPage();
    await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: 'networkidle0' });
    const outputPath = path.join(outputDir, `${name}.png`);
    await page.screenshot({ path: outputPath, type: 'png' });
    await page.close();
    console.log(`Generated: ${name}.png`);
  }

  await browser.close();
  console.log(`\nAll ${screenshots.length} screenshots generated in ${outputDir}`);
})();
