/* 动物园派对 · 统一 SVG 图标系统（24x24 viewBox · currentColor · 1.8 圆头描边）
 * 供 A3 布置编辑台与整个 全量完整版使用；与 ui-templates/team/a3-icons-final.html 同一套 symbol。
 */
(function () {
  'use strict';
  var SPRITE = `<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false"><defs>
<!-- HUD / 通用装饰 -->
<symbol id="ic-cash" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18"/><circle cx="16.5" cy="14.5" r="1.4"/><path d="M6.5 14.5h4"/></symbol>
<symbol id="ic-guest" viewBox="0 0 24 24"><circle cx="9" cy="8" r="2.6"/><path d="M4.5 19c0-3 2-5 4.5-5s4.5 2 4.5 5"/><circle cx="17" cy="9" r="2"/><path d="M16 14.5c2.2 0 3.8 1.5 4 4.5"/></symbol>
<symbol id="ic-rep" viewBox="0 0 24 24"><path d="M4 10v4l3 .8 2.2 4.2 2-.9-1.4-3.4 6.2 3V6.3L7 10z"/><path d="M17 9.2c1.5 1 1.5 4.6 0 5.6"/></symbol>
<symbol id="ic-weather-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></symbol>
<symbol id="ic-welfare" viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-9.5C5 7.5 7 6 9 6c1.3 0 2.4.7 3 1.7C12.6 6.7 13.7 6 15 6c2 0 4 1.5 4 4.5 0 5.1-7 9.5-7 9.5z"/></symbol>
<symbol id="ic-reserve" viewBox="0 0 24 24"><path d="M4 8l8-4 8 4v8l-8 4-8-4V8z"/><path d="M4 8l8 4 8-4"/><path d="M12 12v8"/></symbol>
<symbol id="ic-education" viewBox="0 0 24 24"><path d="M3 9l9-4 9 4-9 4-9-4z"/><path d="M7 11v4.2c2 1.5 8 1.5 10 0V11"/><path d="M21 9v5"/></symbol>
<symbol id="ic-panda" viewBox="0 0 24 24"><circle cx="6.5" cy="5.8" r="2.4"/><circle cx="17.5" cy="5.8" r="2.4"/><circle cx="12" cy="12" r="8.2"/><ellipse cx="9.2" cy="11" rx="1.7" ry="2.1" fill="currentColor" stroke="none"/><ellipse cx="14.8" cy="11" rx="1.7" ry="2.1" fill="currentColor" stroke="none"/><path d="M12 13.2v1.3M9.5 16c.8.9 1.6 1.2 2.5 1.2s1.7-.3 2.5-1.2"/></symbol>
<!-- 速度 -->
<symbol id="ic-speed-pause" viewBox="0 0 24 24"><rect x="7" y="5" width="3.5" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.5" y="5" width="3.5" height="14" rx="1.2" fill="currentColor" stroke="none"/></symbol>
<symbol id="ic-speed-1" viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></symbol>
<symbol id="ic-speed-2" viewBox="0 0 24 24"><path d="M4 6l7 6-7 6z"/><path d="M13 6l7 6-7 6z"/></symbol>
<symbol id="ic-speed-4" viewBox="0 0 24 24"><path d="M3 7l4.8 5L3 17z"/><path d="M9.2 7l4.8 5-4.8 5z"/><path d="M15.4 7l4.8 5-4.8 5z"/></symbol>
<symbol id="ic-metrics-more" viewBox="0 0 24 24"><path d="M5 7h14M5 12h14M5 17h14"/><circle cx="9" cy="7" r="2" fill="var(--card,#fffdf9)"/><circle cx="15" cy="12" r="2" fill="var(--card,#fffdf9)"/><circle cx="7.5" cy="17" r="2" fill="var(--card,#fffdf9)"/></symbol>
<!-- 7 个分区 -->
<symbol id="ic-zone-climb" viewBox="0 0 24 24"><path d="M5 20V6h4v14M15 20V6h4v14M5 10h14M5 15h14"/><path d="M3 20h18"/></symbol>
<symbol id="ic-zone-bamboo" viewBox="0 0 24 24"><path d="M8 4v16M12.5 3v18M17 4v16"/><path d="M6.5 8h10M6.5 13h10M6.5 18h10"/></symbol>
<symbol id="ic-zone-water" viewBox="0 0 24 24"><path d="M12 3c3 4 5 6.5 5 9.5a5 5 0 0 1-10 0C7 9.5 9 7 12 3z"/><path d="M9 14c1 .9 2 .9 3 0s2-.9 3 0"/></symbol>
<symbol id="ic-zone-hide" viewBox="0 0 24 24"><path d="M4 11l8-7 8 7"/><path d="M6 10v9h12v-9"/><path d="M10 19v-5h4v5"/></symbol>
<symbol id="ic-zone-view" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="15" rx="2"/><path d="M12 4v15M4 12h16"/></symbol>
<symbol id="ic-zone-empty" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2.5" stroke-dasharray="3 3"/><path d="M12 8v8M8 12h8"/></symbol>
<symbol id="ic-zone-path" viewBox="0 0 24 24"><path d="M4 19c4-1 4-6 8-7s4-5 8-6" stroke-dasharray="2.5 3"/><circle cx="4" cy="19" r="1.3"/><circle cx="20" cy="6" r="1.3"/></symbol>
<symbol id="ic-legend-help" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2.2 5.3-5.3 2.2 2.2-5.3z"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/></symbol>
<!-- 布置工具 -->
<symbol id="ic-edit-rotate" viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/></symbol>
<symbol id="ic-edit-move" viewBox="0 0 24 24"><path d="M4 9h14"/><path d="M15 5l4 4-4 4"/><path d="M20 15H6"/><path d="M9 11l-4 4 4 4"/></symbol>
<symbol id="ic-edit-remove" viewBox="0 0 24 24"><path d="M4 8h16"/><path d="M6 8l1 12h10l1-12"/><path d="M9 12h6"/></symbol>
<symbol id="ic-edit-undo" viewBox="0 0 24 24"><path d="M9 7L4 12l5 5"/><path d="M4 12h9a6 6 0 0 1 6 6v1"/></symbol>
<symbol id="ic-cancel" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></symbol>
<symbol id="ic-confirm" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5.5-7"/></symbol>
<symbol id="ic-tools" viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="11" rx="2"/><path d="M8 8V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 13h18M10 13v2h4v-2"/></symbol>
<!-- 照护与档案 -->
<symbol id="ic-care-habitat" viewBox="0 0 24 24"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M12 17.2c-2-1.4-3-2.5-3-3.9 0-1 .8-1.8 1.8-1.8.5 0 1 .3 1.2.8.2-.5.7-.8 1.2-.8 1 0 1.8.8 1.8 1.8 0 1.4-1 2.5-3 3.9z"/></symbol>
<symbol id="ic-care-view" viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="2"/><rect x="9" y="2.5" width="6" height="3" rx="1"/><path d="M8.5 12l2.5 2.5 4.5-5"/></symbol>
<symbol id="ic-inventory" viewBox="0 0 24 24"><path d="M4 9h16l-2 11H6L4 9z"/><path d="M8 9c0-3 1.8-5 4-5s4 2 4 5"/><path d="M9.5 13v4M14.5 13v4"/></symbol>
<symbol id="ic-camera" viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8 7l1.5-3h5L16 7"/><circle cx="12" cy="13.5" r="3.4"/><path d="M18 10.5h.01"/></symbol>
<symbol id="ic-care-leaf" viewBox="0 0 24 24"><path d="M12 21v-8"/><path d="M12 13c-4 0-6-2-6-5 3 0 6 2 6 5z"/><path d="M12 15c3-1 5-3 5-6-3 0-5 2-5 6z"/><path d="M8 21h8"/></symbol>
<symbol id="ic-codex" viewBox="0 0 24 24"><path d="M4 5c2.5-1 5.5-1 8 1 2.5-2 5.5-2 8-1v14c-2.5-1-5.5-1-8 1-2.5-2-5.5-2-8-1V5z"/><path d="M12 6v14"/></symbol>
<symbol id="ic-more-actions" viewBox="0 0 24 24"><path d="M4 7h12M4 12h12M4 17h12"/><circle cx="19" cy="7" r="1.3" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="19" cy="17" r="1.3" fill="currentColor" stroke="none"/></symbol>
<symbol id="ic-tab-intro" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M8 9h8M8 12h8M8 15h5"/></symbol>
<symbol id="ic-tab-habits" viewBox="0 0 24 24"><path d="M3 12h4l2-5 4 10 2-5h6"/></symbol>
<symbol id="ic-tab-cost" viewBox="0 0 24 24"><path d="M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21V3z"/><path d="M9 8h6M9 12h6M9 16h4"/></symbol>
<symbol id="ic-expand-stats" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 10.5l4 4 4-4"/></symbol>
<symbol id="ic-gift-reward" viewBox="0 0 24 24"><rect x="4" y="9" width="16" height="11" rx="1.5"/><rect x="3" y="6" width="18" height="4" rx="1"/><path d="M12 6v14"/><path d="M12 6c-2.5 0-4-1-4-2.5S9 2 10.5 3.5 12 6 12 6zM12 6c2.5 0 4-1 4-2.5S15 2 13.5 3.5 12 6 12 6z"/></symbol>
<!-- 底部导航 -->
<symbol id="ic-nav-park" viewBox="0 0 24 24"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z"/><path d="M9 4v14M15 6v14"/></symbol>
<symbol id="ic-nav-animals" viewBox="0 0 24 24"><path d="M12 13c-2.4 0-4.3 1.6-4.3 3.5 0 1.4 1.2 2.3 2.6 2.3.9 0 1.3-.4 1.7-.4s.8.4 1.7.4c1.4 0 2.6-.9 2.6-2.3 0-1.9-1.9-3.5-4.3-3.5z"/><circle cx="7.5" cy="10" r="1.6"/><circle cx="10.5" cy="6.5" r="1.7"/><circle cx="14" cy="6.5" r="1.7"/><circle cx="17" cy="10" r="1.6"/></symbol>
<symbol id="ic-nav-market" viewBox="0 0 24 24"><path d="M4 10l2-5h12l2 5"/><path d="M5 10v10h14V10"/><path d="M4 10c0 1.4 1.1 2.5 2.5 2.5S9 11.4 9 10c0 1.4 1.1 2.5 2.5 2.5S14 11.4 14 10c0 1.4 1.1 2.5 2.5 2.5S19 11.4 19 10"/><path d="M9.5 20v-5h5v5"/></symbol>
<symbol id="ic-nav-manage" viewBox="0 0 24 24"><path d="M3 20h18"/><path d="M6 20V11M11 20V5M16 20v-6M21 20V8"/></symbol>
<symbol id="ic-nav-more" viewBox="0 0 24 24"><rect x="4" y="4" width="6" height="6" rx="1.4"/><rect x="14" y="4" width="6" height="6" rx="1.4"/><rect x="4" y="14" width="6" height="6" rx="1.4"/><rect x="14" y="14" width="6" height="6" rx="1.4"/></symbol>
<symbol id="ic-close" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></symbol>
<!-- 抽屉操作 -->
<symbol id="ic-lineage" viewBox="0 0 24 24"><circle cx="12" cy="5" r="2"/><circle cx="6" cy="12" r="2"/><circle cx="18" cy="12" r="2"/><circle cx="12" cy="19" r="2"/><path d="M12 7v4M6 14v2h12v-2M12 14v3"/></symbol>
<symbol id="ic-pairing" viewBox="0 0 24 24"><circle cx="9" cy="12" r="4.5"/><circle cx="15" cy="12" r="4.5"/></symbol>
<symbol id="ic-move-habitat" viewBox="0 0 24 24"><rect x="2" y="7" width="12" height="9" rx="1"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></symbol>
<symbol id="ic-transfer-reserve" viewBox="0 0 24 24"><path d="M4 5h8v14H4z"/><path d="M10 12h9"/><path d="M16 9l3 3-3 3"/><path d="M17 16l2-2"/></symbol>
<symbol id="ic-sell" viewBox="0 0 24 24"><path d="M5 7h14"/><path d="M9 7V4h6v3"/><path d="M7 7l1 13h8l1-13"/><path d="M10 11v6M14 11v6"/></symbol>

<symbol id="ic-warning" viewBox="0 0 24 24"><path d="M12 3.5l9.5 16.5H2.5L12 3.5z"/><path d="M12 9v5"/><circle cx="12" cy="17.2" r=".9" fill="currentColor" stroke="none"/></symbol>
<symbol id="ic-play" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M10 8.2l6 3.8-6 3.8z"/></symbol>
<symbol id="ic-back" viewBox="0 0 24 24"><path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/></symbol>
<symbol id="ic-build" viewBox="0 0 24 24"><path d="M13 4l7 7-2.5 2.5-7-7z"/><path d="M11 8L4 15l3 3 7-7"/><path d="M14.5 14.5l4 4"/></symbol>
<symbol id="ic-blueprint" viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 9h16M9 9v10M15 9v10M9 14h6"/></symbol>
<symbol id="ic-ticket" viewBox="0 0 24 24"><path d="M4 7h16v4a2 2 0 0 0 0 4v2H4v-2a2 2 0 0 0 0-4V7z"/><path d="M14.5 7v10" stroke-dasharray="2 2.5"/></symbol>
<symbol id="ic-staff" viewBox="0 0 24 24"><circle cx="12" cy="7" r="3"/><path d="M5 20c0-4 3-6 7-6s7 2 7 6"/><path d="M9 20v-3h6v3"/></symbol>
<symbol id="ic-save" viewBox="0 0 24 24"><path d="M5 4h11l3 3v13H5z"/><path d="M8 4v6h8V4"/><rect x="8" y="14" width="8" height="6" rx="1"/></symbol>
<symbol id="ic-export" viewBox="0 0 24 24"><path d="M4 15v4h16v-4"/><path d="M12 16V4"/><path d="M8 8l4-4 4 4"/></symbol>
<symbol id="ic-import" viewBox="0 0 24 24"><path d="M4 15v4h16v-4"/><path d="M12 3v12"/><path d="M8 11l4 4 4-4"/></symbol>
<symbol id="ic-folder" viewBox="0 0 24 24"><path d="M3 6h7l2 2h9v11H3z"/></symbol>
<symbol id="ic-clear" viewBox="0 0 24 24"><path d="M4 15l9-9 5 5-9 9H6z"/><path d="M10 9l5 5"/><path d="M4 20h16"/></symbol>
<symbol id="ic-help" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 1 1 4 2.2c-.9.6-1.5 1.1-1.5 2.1"/><circle cx="12" cy="17" r=".9" fill="currentColor" stroke="none"/></symbol>
<symbol id="ic-settings" viewBox="0 0 24 24"><path d="M12 3l1.2 2.2 2.5-.4.6 2.4 2.2 1.2-1 2.3 1 2.3-2.2 1.2-.6 2.4-2.5-.4L12 21l-1.2-2.2-2.5.4-.6-2.4-2.2-1.2 1-2.3-1-2.3 2.2-1.2.6-2.4 2.5.4z"/><circle cx="12" cy="12" r="2.6"/></symbol>
<symbol id="ic-receipt" viewBox="0 0 24 24"><path d="M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2 1.5V3z"/><path d="M9 8h6M9 12h6M9 16h4"/></symbol>
<symbol id="ic-flask" viewBox="0 0 24 24"><path d="M9 3h6"/><path d="M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M8 15h8"/></symbol>
<symbol id="ic-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
<symbol id="ic-minus" viewBox="0 0 24 24"><path d="M5 12h14"/></symbol>
<symbol id="ic-grid-view" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></symbol>
<symbol id="ic-card-view" viewBox="0 0 24 24"><rect x="4" y="5" width="7" height="6" rx="1.5"/><rect x="13" y="5" width="7" height="6" rx="1.5"/><rect x="4" y="13" width="16" height="6" rx="1.5"/></symbol>
<symbol id="ic-collapse" viewBox="0 0 24 24"><path d="M9 4v5H4"/><path d="M15 4v5h5"/><path d="M9 20v-5H4"/><path d="M15 20v-5h5"/></symbol>
<symbol id="ic-expand" viewBox="0 0 24 24"><path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/></symbol>
<symbol id="ic-sprout-plus" viewBox="0 0 24 24"><path d="M12 21v-8"/><path d="M12 13c-3.5 0-5.5-2-5.5-4.5 3 0 5.5 1.8 5.5 4.5z"/><path d="M12 15c2.8-1 4.6-2.8 4.6-5.6-2.8 0-4.6 1.9-4.6 5.6z"/><path d="M19 3v4M17 5h4"/></symbol>
<symbol id="ic-calendar" viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/></symbol>
<symbol id="ic-auto" viewBox="0 0 24 24"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><circle cx="18.5" cy="17.5" r="1.2"/></symbol>
<symbol id="ic-cart" viewBox="0 0 24 24"><path d="M3 5h2l2 10h10l2-7H6"/><circle cx="9" cy="18.5" r="1.5"/><circle cx="16" cy="18.5" r="1.5"/></symbol>
<symbol id="ic-refresh" viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 14-5"/><path d="M20 12a8 8 0 0 1-14 5"/><path d="M18 3v4h-4"/><path d="M6 21v-4h4"/></symbol>
<symbol id="ic-build-habitat" viewBox="0 0 24 24"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M12 13v6M9 16h6"/></symbol>
<symbol id="ic-build-aquarium" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 12c3-2 6 2 9 0s6 2 9 0"/><path d="M12 8.5v4M10 10.5h4"/></symbol>
<symbol id="ic-build-exhibit" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18"/><path d="M7 17c0-3 2-5 6-5 0 4-2 6-6 5z"/><path d="M10 17v3"/></symbol>
<symbol id="ic-build-facility" viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 20v-5h8v5"/><path d="M8 9h8"/></symbol>
<symbol id="ic-landscape" viewBox="0 0 24 24"><circle cx="12" cy="9" r="2.6"/><path d="M12 3v1.6M12 13.4V15M5.5 9h1.6M16.9 9h1.6M7.4 4.4l1.1 1.1M16.6 4.4l-1.1 1.1"/><path d="M12 15v6"/><path d="M12 18c2.5 0 4-1.2 4-3.5-2.5 0-4 1.2-4 3.5z"/></symbol>
<symbol id="ic-build-road" viewBox="0 0 24 24"><path d="M8 21l1.5-7V5h5v9L16 21"/><path d="M12 5v2.5M12 10v2.5M12 15v2.5"/></symbol>
<symbol id="ic-view-eye" viewBox="0 0 24 24"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.6"/></symbol>

<symbol id="ic-chevron-right" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></symbol>

<symbol id="ic-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></symbol>
<symbol id="ic-filter" viewBox="0 0 24 24"><path d="M4 5h16l-6 8v6l-4 1v-7z"/></symbol>
<symbol id="ic-lab" viewBox="0 0 24 24"><path d="M9 3h6"/><path d="M10 3v6l-5.5 9.5A2 2 0 0 0 6.2 22h11.6a2 2 0 0 0 1.7-3.5L14 9V3"/><path d="M7.5 16h9"/><circle cx="11" cy="13" r=".8" fill="currentColor" stroke="none"/></symbol>
<symbol id="ic-project" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 4.5 6 4.5 9s-1.5 6-4.5 9c-3-3-4.5-6-4.5-9s1.5-6 4.5-9z"/></symbol>
<symbol id="ic-equip" viewBox="0 0 24 24"><path d="M14.5 5.5a4 4 0 0 0-5.2 5.2L4 16l4 4 5.3-5.3a4 4 0 0 0 5.2-5.2l-2.5 2.5-2.3-2.3z"/></symbol>
<symbol id="ic-box" viewBox="0 0 24 24"><path d="M3.5 8L12 3.5 20.5 8v8L12 20.5 3.5 16z"/><path d="M3.5 8l8.5 4.5L20.5 8M12 12.5v8"/></symbol>
<symbol id="ic-party" viewBox="0 0 24 24"><path d="M4 20l5-13 8 8-13 5z"/><path d="M13 4c1.5 0 3 1.5 3 3M17 2c2 0 4 2 4 4M15 9l1.5 1.5"/><circle cx="19" cy="11" r=".8" fill="currentColor" stroke="none"/></symbol>
<symbol id="ic-world" viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5z"/><path d="M9 7h7M9 11h5"/></symbol>
<symbol id="ic-star" viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17.3 6.7 20.2l1.1-6.1L3.3 9.9l6.1-.8z"/></symbol>
<symbol id="ic-lock" viewBox="0 0 24 24"><rect x="4.5" y="10" width="15" height="10" rx="2"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/><circle cx="12" cy="15" r="1.2"/></symbol>
<symbol id="ic-upgrade" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 17V8"/><path d="M8 11.5L12 7.5l4 4"/></symbol>
<symbol id="ic-cert" viewBox="0 0 24 24"><circle cx="12" cy="9" r="5"/><path d="M8.5 13.5L7 21l5-2.5L17 21l-1.5-7.5"/><path d="M10 9l1.5 1.5L14.5 7.5"/></symbol>
<symbol id="ic-donate" viewBox="0 0 24 24"><path d="M12 20s-7-4.2-7-9.5A4 4 0 0 1 12 7a4 4 0 0 1 7 3.5C19 15.8 12 20 12 20z"/><path d="M9 12.5h2.2l1.3-2.2 1.3 3.2 1-1h1.7"/></symbol>
<symbol id="ic-info" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.5" r="1" fill="currentColor" stroke="none"/></symbol>
<symbol id="ic-megaphone" viewBox="0 0 24 24"><path d="M4 10v4l4 1 10 4V5L8 9z"/><path d="M8 15l2 5h3l-2-4.2"/></symbol>
</defs></svg>`;
  var INJECTED = false;
  function injectSprite() {
    if (INJECTED || document.getElementById('zoo-icon-sprite')) return;
    var holder = document.createElement('div');
    holder.id = 'zoo-icon-sprite';
    holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    holder.innerHTML = SPRITE;
    document.body.insertBefore(holder, document.body.firstChild);
    INJECTED = true;
  }
  function icon(name, cls) {
    if (!name) return '';
    return '<svg class="ic ' + (cls || '') + '" aria-hidden="true" focusable="false"><use href="#' + name + '"></use></svg>';
  }
  // 映射：data-act / 特殊按钮 → 唯一功能图标
  var ACT_ICON = {
    moreMetrics: 'ic-metrics-more',
    resume: 'ic-play',
    newGame: 'ic-sprout-plus',
    loadSlot: 'ic-folder',
    triggerImport: 'ic-import',
    help: 'ic-help',
    gotoBuild: 'ic-build',
    backToPark: 'ic-back',
    buildRotate: 'ic-edit-rotate',
    buildAuto: 'ic-auto',
    confirmBuild: 'ic-confirm',
    previewBlueprint: 'ic-blueprint',
    confirmBlueprint: 'ic-confirm',
    gotoMarket: 'ic-nav-market',
    gotoOrders: 'ic-receipt',
    gotoStaff: 'ic-staff',
    gotoBusiness: 'ic-ticket',
    gotoManage: 'ic-nav-manage',
    gotoMore: 'ic-nav-more',
    gotoSpecies: 'ic-nav-animals',
    dismissTutorial: 'ic-confirm',
    hireStaff: 'ic-plus',
    hireRec: 'ic-staff',
    dismissStaff: 'ic-cancel',
    confirmDismiss: 'ic-confirm',
    openOrderConfirm: 'ic-cart',
    confirmOrder: 'ic-confirm',
    openReceipt: 'ic-receipt',
    nextReceipt: 'ic-refresh',
    toggleFirstDayClosed: 'ic-calendar',
    collapseFtue: 'ic-collapse',
    toggleNextStop: 'ic-collapse',
    dismissPhase: 'ic-confirm',
    togglePureText: 'ic-view-eye',
    setAutoPauseMode: 'ic-speed-2',
    toggleObserveDay: 'ic-calendar',
    openIncident: 'ic-warning',
    chooseIncident: 'ic-confirm',
    demoIncident: 'ic-flask',
    openPendingSummary: 'ic-receipt',
    openReport: 'ic-receipt',
    continueAfterSummary: 'ic-play',
    saveNow: 'ic-save',
    saveManual: 'ic-save',
    confirmSaveManual: 'ic-confirm',
    loadManual: 'ic-folder',
    confirmLoadManual: 'ic-confirm',
    clearManual: 'ic-clear',
    confirmClearManual: 'ic-confirm',
    exportSave: 'ic-export',
    importSaveSlot: 'ic-import',
    importPickOverwrite: 'ic-import',
    importConfirmOverwrite: 'ic-confirm',
    backToStart: 'ic-back',
    setOrderQty: 'ic-check',
    setOrderTarget: 'ic-check',
    openAnimalDetail: 'ic-view-eye',
    openWorldDetail: 'ic-info',
    backToStart: 'ic-back',
    setWorldFilter: 'ic-filter',
    gotoMarketSpecies: 'ic-nav-market',
    setWorldTab: 'ic-world',

    setAnimalFilter: 'ic-filter',
    setMarketFilter: 'ic-filter',
    setBuildFilter: 'ic-filter',
    openResearch: 'ic-lab',
    gotoResearch: 'ic-lab',
    startResearch: 'ic-lab',
    researchPoint: 'ic-plus',
    gotoProjects: 'ic-project',
    openProjects: 'ic-project',
    startProject: 'ic-project',
    transferProject: 'ic-export',
    abortProject: 'ic-cancel',
    gotoWorld: 'ic-world',
    gotoParty: 'ic-party',
    startParty: 'ic-party',
    toggleLocalAd: 'ic-megaphone',
    buyEquipment: 'ic-equip',
    buyItem: 'ic-box',
    buyGoods: 'ic-gift-reward',
    toggleGoods: 'ic-star',
    toggleExperience: 'ic-ticket',
    triggerWorldIncident: 'ic-warning',
    resolveFullIncident: 'ic-confirm',
    openFullIncident: 'ic-warning',
    buyRsv: 'ic-project',
    certifyRsv: 'ic-cert',
    upgradeBuilding: 'ic-upgrade',
    setDonationPreference: 'ic-donate',
    gotoA3FromAnimal: 'ic-blueprint',
    openDemolish: 'ic-sell',
    confirmDemolish: 'ic-confirm'
  };
  var BUILD_ICON = {
    bld_hab_small: 'ic-build-habitat', bld_hab_medium: 'ic-build-habitat',
    bld_aq_fw_school: 'ic-build-aquarium',
    bld_ex_insect: 'ic-build-exhibit',
    bld_snack: 'ic-build-facility', bld_gift: 'ic-build-facility', bld_restroom: 'ic-build-facility',
    bld_shade: 'ic-landscape', bld_flowerbed: 'ic-landscape',
    bld_stone_path: 'ic-build-road', bld_avenue: 'ic-build-road'
  };
  var CAT_ICON = {
    land: 'ic-build-habitat', aquarium: 'ic-build-aquarium', exhibit: 'ic-build-exhibit',
    facility: 'ic-build-facility', landscape: 'ic-landscape', road: 'ic-build-road'
  };
  function iconForButton(btn) {
    var act = btn.getAttribute('data-act') || '';
    if (act === 'setSpeed') {
      var sp = btn.getAttribute('data-speed');
      return sp === '0' ? 'ic-speed-pause' : sp === '1' ? 'ic-speed-1' : sp === '2' ? 'ic-speed-2' : sp === '4' ? 'ic-speed-4' : null;
    }
    if (act === 'setMapView') return btn.getAttribute('data-mode') === 'grid' ? 'ic-grid-view' : 'ic-card-view';
    if (act === 'setBuildCat') return CAT_ICON[btn.getAttribute('data-cat')] || 'ic-build';
    if (act === 'selectBuild') return BUILD_ICON[btn.getAttribute('data-bld')] || 'ic-build';
    if (act === 'gotoBuild' && btn.getAttribute('data-bld')) return BUILD_ICON[btn.getAttribute('data-bld')] || 'ic-build';
    if (act === 'changeTicket' || act === 'changeCap') {
      var d = btn.getAttribute('data-delta');
      if (d) return Number(d) < 0 ? 'ic-minus' : 'ic-plus';
      return 'ic-refresh';
    }
    if (act === 'setManageTab') {
      var tab = btn.getAttribute('data-tab');
      return tab === 'finance' ? 'ic-tab-cost' : tab === 'incident' ? 'ic-warning' : tab === 'settings' ? 'ic-settings' : tab === 'log' ? 'ic-tab-intro' : 'ic-welfare';
    }
    if (act === 'gotoManage') {
      var t = btn.getAttribute('data-tab');
      if (t === 'incident') return 'ic-warning';
      if (t === 'finance') return 'ic-tab-cost';
      return 'ic-nav-manage';
    }
    if (act === 'closeOverlay') {
      var txt0 = (btn.textContent || '');
      if (/取消/.test(txt0)) return 'ic-cancel';
      return 'ic-close';
    }
    if (act === 'alert') return 'ic-warning';
    return ACT_ICON[act] || null;
  }
  function enhance(root) {
    if (!root) return;
    var btns = root.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      var btn = btns[i];
      // 已有 SVG 图标（A3 页面）或图片图标（物种/建筑图位、顶栏像素图标）的按钮不重复注入
      if (btn.querySelector('svg.ic, img')) continue;
      var name = iconForButton(btn);
      if (!name) continue;
      // 去掉按钮文案开头重复的 emoji/箭头符号
      var walker = document.createTreeWalker(btn, NodeFilter.SHOW_TEXT, null);
      var node;
      while ((node = walker.nextNode())) {
        if (!node.nodeValue) continue;
        if (node.parentElement && node.parentElement.closest && node.parentElement.closest('svg')) continue;
        var after = node.nodeValue.replace(/^[\s\u2190-\u21FF\u2300-\u23FF\u25A0-\u25FF\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u200D\u20E3\u{1F000}-\u{1FAFF}]+/u, '');
        if (after !== node.nodeValue) { node.nodeValue = after; break; }
        if (node.nodeValue.trim()) break;
      }
      var span = document.createElement('span');
      span.className = 'btn-ico-slot';
      span.innerHTML = icon(name, 'ic-btn');
      btn.insertBefore(span, btn.firstChild);
    }
  }
  window.ZooIcons = { icon: icon, iconForButton: iconForButton, enhance: enhance, injectSprite: injectSprite };
})();
