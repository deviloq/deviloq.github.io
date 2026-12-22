/* Android app (Capacitor) integration. Every function is a no-op on the web.
   Plugins are reached through window.Capacitor.Plugins, which the native
   bridge fills from the plugins registered in the APK (no bundler needed):
   - App           @capacitor/app, hardware Back button
   - DeviloqNative local plugin in android/.../DeviloqNativePlugin.java:
                   printHtml (system print / Save as PDF), saveContact,
                   saveTextFile (resume .txt / .json through the system "Save to" picker) */

function getNativePlugin(name) {
  const capacitor = window.Capacitor;
  if (!capacitor?.isNativePlatform?.()) return null;
  return capacitor.Plugins?.[name] || null;
}

function isNativeApp() {
  return Boolean(window.Capacitor?.isNativePlatform?.());
}

/* Back closes what is on top first, like the Escape key does. */
function closeTopNativeOverlay() {
  const dialogs = [...document.querySelectorAll('dialog[open]')];
  if (dialogs.length) {
    const top = dialogs[dialogs.length - 1];
    // Resume Studio asks before discarding unsaved edits; Back stays in the app either way.
    if (top.id === 'portfolioCvDialog' && typeof closeResumeWorkspacePanel === 'function' && closeResumeWorkspacePanel()) return true;
    if (top.id === 'portfolioCvDialog' && typeof confirmResumeStudioClose === 'function' && !confirmResumeStudioClose()) return true;
    top.close();
    return true;
  }
  const legacyDialog = [...document.querySelectorAll('[data-legacy-dialog]')]
    .filter(dialog => getComputedStyle(dialog).display !== 'none')
    .pop();
  const legacyClose = legacyDialog?.querySelector('.close-modal');
  if (legacyClose) {
    legacyClose.click();
    return true;
  }
  const openMenu = document.querySelector(
    '#mobileSiteNav[open], #portfolioNavMore[open], #dashboardMobileCreate[open], #dashboardSectionTools[open], #layoutManager[open]'
  );
  if (openMenu) {
    openMenu.open = false;
    return true;
  }
  return false;
}

function handleNativeBackButton(event = {}) {
  if (closeTopNativeOverlay()) return;
  if (event.canGoBack) {
    window.history.back();
    return;
  }
  // Opened directly on a portfolio or view (cold start): go to the home page
  // first, so Back never drops the user out of the app from inside it.
  if (window.location.search || window.location.hash) {
    window.location.replace(getBasePageURL().href);
    return;
  }
  getNativePlugin('App')?.exitApp();
}

function initializeNativeApp() {
  const app = getNativePlugin('App');
  if (!app) return;
  // Registering a listener replaces the default behaviour (close the app).
  app.addListener('backButton', handleNativeBackButton);
}

initializeNativeApp();
