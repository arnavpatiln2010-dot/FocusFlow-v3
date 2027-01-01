package com.nexora.app;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

public class NexoraAccessibilityService extends AccessibilityService {
    private long lastTriggerMs = 0;
    private WindowManager wm;
    private View overlayView;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private int dp(float v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event == null || event.getPackageName() == null) return;
        String pkg = event.getPackageName().toString();

        if (pkg.equals(getPackageName())) { removeOverlay(); return; }
        if (pkg.equals("com.android.systemui")) return;

        String lowPkg = pkg.toLowerCase(Locale.ROOT);
        if (lowPkg.contains("inputmethod") || lowPkg.contains("gboard") || lowPkg.contains("launcher")) return;

        SharedPreferences sp = getSharedPreferences(NexoraNativePlugin.SHIELD_PREFS, MODE_PRIVATE);
        if (!sp.getBoolean("active", false)) { removeOverlay(); return; }

        boolean appBlock = sp.getBoolean("appBlock", false);
        boolean webBlock = sp.getBoolean("webBlock", false);
        Set<String> blockedPkgs = sp.getStringSet("blockedPackages", new HashSet<>());
        Set<String> blockedWebs = sp.getStringSet("blockedWebsites", new HashSet<>());
        String warning = sp.getString("warningMessage", "Stay aligned with your focus session.");

        String appLabel = pkg;
        try {
            PackageManager pm = getPackageManager();
            ApplicationInfo ai = pm.getApplicationInfo(pkg, 0);
            appLabel = pm.getApplicationLabel(ai).toString();
        } catch (Exception ignored) {}

        if (appBlock && blockedPkgs != null && !blockedPkgs.isEmpty()) {
            for (String term : blockedPkgs) {
                String t = term.trim().toLowerCase(Locale.ROOT);
                if (!t.isEmpty() && (pkg.equalsIgnoreCase(t) || appLabel.trim().equalsIgnoreCase(t))) {
                    triggerBlock(appLabel, warning, sp);
                    return;
                }
            }
        }

        if (webBlock && blockedWebs != null && !blockedWebs.isEmpty() && isBrowserPackage(lowPkg)) {
            AccessibilityNodeInfo root = getRootInActiveWindow();
            if (root != null) {
                String urlText = findUrlBarText(root);
                if (urlText != null) {
                    String lowerUrl = urlText.toLowerCase(Locale.ROOT);
                    for (String site : blockedWebs) {
                        String clean = site.trim().toLowerCase(Locale.ROOT).replace("https://", "").replace("http://", "");
                        if (!clean.isEmpty() && lowerUrl.contains(clean)) {
                            triggerBlock(clean, warning, sp);
                            return;
                        }
                    }
                }
            }
        }
    }

    private boolean isBrowserPackage(String p) {
        return p.contains("chrome") || p.contains("browser") || p.contains("firefox") || p.contains("brave") || p.contains("edge") || p.contains("emmx") || p.contains("opera") || p.contains("duckduckgo");
    }

    private String findUrlBarText(AccessibilityNodeInfo root) {
        String[] urlIds = new String[]{
            "com.android.chrome:id/url_bar",
            "com.sec.android.app.sbrowser:id/location_bar_edit_text",
            "com.brave.browser:id/url_bar",
            "org.mozilla.firefox:id/mozac_browser_toolbar_url_view",
            "com.microsoft.emmx:id/url_bar",
            "com.opera.browser:id/url_field",
            "com.duckduckgo.mobile.android:id/omnibarTextInput"
        };
        for (String id : urlIds) {
            List<AccessibilityNodeInfo> nodes = root.findAccessibilityNodeInfosByViewId(id);
            if (nodes != null && !nodes.isEmpty() && nodes.get(0).getText() != null) {
                return nodes.get(0).getText().toString();
            }
        }
        return null;
    }

    private void triggerBlock(String targetName, String warningMessage, SharedPreferences sp) {
        long now = System.currentTimeMillis();
        if (now - lastTriggerMs < 1200) return;
        lastTriggerMs = now;

        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        String prevDate = sp.getString("blockedDate", "");
        int nextCount = today.equals(prevDate) ? sp.getInt("blockedCount", 0) + 1 : 1;
        sp.edit().putString("blockedDate", today).putInt("blockedCount", nextCount).apply();

        performGlobalAction(GLOBAL_ACTION_HOME);
        boolean strict = sp.getBoolean("strictExit", false);
        mainHandler.post(() -> showAccessibilityOverlay(targetName, warningMessage, strict, sp));
    }

    private void showAccessibilityOverlay(String blockedAppName, String warningMessage, boolean strictExit, SharedPreferences sp) {
        if (overlayView != null) return;
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        if (wm == null) return;

        int accent = NexoraWidgetHelper.getActiveAccent(this);
        int sec = NexoraWidgetHelper.getActiveSecondary(this);
        int bgCol = NexoraWidgetHelper.getActiveBg(this);
        String concept = NexoraWidgetHelper.getActiveConcept(this);
        String badgeText = NexoraWidgetHelper.getBadgeLabel(concept) + " SHIELD";

        WindowManager.LayoutParams params = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        );
        params.gravity = Gravity.CENTER;

        FrameLayout backdrop = new FrameLayout(this);
        backdrop.setBackgroundColor(Color.argb(236, Color.red(bgCol) / 2, Color.green(bgCol) / 2, Color.blue(bgCol) / 2));
        backdrop.setPadding(dp(24), dp(24), dp(24), dp(24));

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER_HORIZONTAL);
        card.setPadding(dp(28), dp(32), dp(28), dp(28));

        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setColor(Color.argb(245, Math.min(255, Color.red(bgCol) + 10), Math.min(255, Color.green(bgCol) + 10), Math.min(255, Color.blue(bgCol) + 12)));
        cardBg.setCornerRadius(dp(("f22-stealth".equals(concept) || "abyssal-monarch".equals(concept)) ? 10 : 28));
        cardBg.setStroke(dp(1.6f), accent);
        card.setBackground(cardBg);

        TextView badge = new TextView(this);
        badge.setText(badgeText);
        badge.setTextSize(11);
        badge.setTypeface(Typeface.DEFAULT_BOLD);
        badge.setLetterSpacing(0.14f);
        badge.setTextColor(accent);
        badge.setPadding(dp(14), dp(6), dp(14), dp(6));

        GradientDrawable badgeBg = new GradientDrawable();
        badgeBg.setColor(Color.argb(38, Color.red(accent), Color.green(accent), Color.blue(accent)));
        badgeBg.setCornerRadius(dp(99));
        badgeBg.setStroke(dp(1), Color.argb(140, Color.red(accent), Color.green(accent), Color.blue(accent)));
        badge.setBackground(badgeBg);

        TextView title = new TextView(this);
        title.setText("Stay Aligned");
        title.setTextSize(30);
        title.setTypeface(Typeface.SERIF, Typeface.BOLD);
        title.setTextColor(Color.parseColor("#FFFFFF"));
        title.setGravity(Gravity.CENTER);
        title.setPadding(0, dp(20), 0, dp(8));

        TextView appPill = new TextView(this);
        appPill.setText(blockedAppName + " is blocked during Focus");
        appPill.setTextSize(14);
        appPill.setTypeface(Typeface.DEFAULT_BOLD);
        appPill.setTextColor(sec);
        appPill.setGravity(Gravity.CENTER);
        appPill.setPadding(0, 0, 0, dp(14));

        TextView msg = new TextView(this);
        msg.setText(warningMessage);
        msg.setTextSize(15);
        msg.setTextColor(Color.parseColor("#D4D4D8"));
        msg.setGravity(Gravity.CENTER);
        msg.setPadding(0, 0, 0, dp(28));

        TextView backBtn = new TextView(this);
        backBtn.setText("Return to Nexora");
        backBtn.setTextSize(15);
        backBtn.setTypeface(Typeface.DEFAULT_BOLD);
        backBtn.setTextColor(Color.parseColor("#09090B"));
        backBtn.setGravity(Gravity.CENTER);
        backBtn.setPadding(dp(20), dp(15), dp(20), dp(15));

        GradientDrawable primaryBg = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{ accent, sec });
        primaryBg.setCornerRadius(dp(99));
        backBtn.setBackground(primaryBg);

        LinearLayout.LayoutParams btnLp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        btnLp.bottomMargin = dp(12);
        backBtn.setLayoutParams(btnLp);

        backBtn.setOnClickListener(v -> {
            removeOverlay();
            Intent launch = new Intent(this, MainActivity.class);
            launch.putExtra("nxAction", "go_study");
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            startActivity(launch);
        });

        card.addView(badge);
        card.addView(title);
        card.addView(appPill);
        card.addView(msg);
        card.addView(backBtn);

        if (!strictExit) {
            TextView exitBtn = new TextView(this);
            exitBtn.setText("Pause Shield");
            exitBtn.setTextSize(14);
            exitBtn.setTypeface(Typeface.DEFAULT_BOLD);
            exitBtn.setTextColor(Color.parseColor("#C2BCB2"));
            exitBtn.setGravity(Gravity.CENTER);
            exitBtn.setPadding(dp(18), dp(12), dp(18), dp(12));

            GradientDrawable ghostBg = new GradientDrawable();
            ghostBg.setColor(Color.parseColor("#1AFFFFFF"));
            ghostBg.setCornerRadius(dp(99));
            ghostBg.setStroke(dp(1), Color.parseColor("#33FFFFFF"));
            exitBtn.setBackground(ghostBg);
            exitBtn.setLayoutParams(new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
            exitBtn.setOnClickListener(v -> {
                sp.edit().putBoolean("active", false).apply();
                removeOverlay();
            });
            card.addView(exitBtn);
        }

        backdrop.addView(card, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
        overlayView = backdrop;
        try { wm.addView(overlayView, params); } catch (Exception ignored) { overlayView = null; }
    }

    private void removeOverlay() {
        if (overlayView != null && wm != null) {
            mainHandler.post(() -> {
                if (overlayView != null && wm != null) {
                    try { wm.removeView(overlayView); } catch (Exception ignored) {}
                    overlayView = null;
                }
            });
        }
    }

    @Override
    public void onInterrupt() {
        removeOverlay();
    }
}
