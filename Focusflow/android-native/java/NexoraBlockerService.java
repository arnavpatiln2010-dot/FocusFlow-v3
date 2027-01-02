package com.nexora.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.core.app.NotificationCompat;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

public class NexoraBlockerService extends Service {
    private final Handler handler = new Handler(Looper.getMainLooper());
    private boolean running = false;
    private WindowManager windowManager;
    private View overlayView;

    private int dp(float v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private final Runnable checkLoop = new Runnable() {
        @Override
        public void run() {
            if (!running) return;
            checkForegroundApp();
            handler.postDelayed(this, 1800);
        }
    };

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationChannel ch = new NotificationChannel(
                    "nexora_blocker",
                    "Nexora Shield",
                    NotificationManager.IMPORTANCE_LOW
                );
                NotificationManager nm = getSystemService(NotificationManager.class);
                if (nm != null) nm.createNotificationChannel(ch);
            }

            Notification notif = new NotificationCompat.Builder(this, "nexora_blocker")
                .setContentTitle("Nexora Shield Active")
                .setContentText("Protecting your focus session")
                .setSmallIcon(android.R.drawable.ic_lock_idle_lock)
                .setOngoing(true)
                .build();

            try {
                if (Build.VERSION.SDK_INT >= 34) {
                    startForeground(2001, notif, 1073741824); // SPECIAL_USE
                } else {
                    startForeground(2001, notif);
                }
            } catch (Throwable fallback) {
                try {
                    startForeground(2001, notif);
                } catch (Throwable ignored) {}
            }
        } catch (Throwable ignored) {}

        if (!running) {
            running = true;
            handler.post(checkLoop);
        }
        return START_STICKY;
    }

    private void checkForegroundApp() {
        SharedPreferences sp = getSharedPreferences(NexoraNativePlugin.SHIELD_PREFS, MODE_PRIVATE);
        if (!sp.getBoolean("active", false)) return;

        long endTs = sp.getLong("sessionEndTimestamp", 0L);
        if (endTs > 0L && System.currentTimeMillis() > endTs) {
            sp.edit().putBoolean("active", false).putLong("sessionEndTimestamp", 0L).apply();
            removeOverlay();
            stopSelf();
            return;
        }

        Set<String> blockedTerms = sp.getStringSet("blockedPackages", new HashSet<>());
        if (blockedTerms == null || blockedTerms.isEmpty()) return;

        UsageStatsManager usm = (UsageStatsManager) getSystemService(Context.USAGE_STATS_SERVICE);
        if (usm == null) return;

        long now = System.currentTimeMillis();
        UsageEvents events = usm.queryEvents(now - 6000, now);
        String topPkg = null;
        UsageEvents.Event ev = new UsageEvents.Event();
        while (events.hasNextEvent()) {
            events.getNextEvent(ev);
            if (ev.getEventType() == UsageEvents.Event.ACTIVITY_RESUMED) {
                topPkg = ev.getPackageName();
            }
        }

        if (topPkg == null || topPkg.equals(getPackageName())) {
            removeOverlay();
            return;
        }
        String lowTop = topPkg.toLowerCase(Locale.ROOT);
        if (lowTop.equals("com.android.settings") || lowTop.equals("com.android.systemui") || lowTop.contains("dialer") || lowTop.equals("com.android.phone") || lowTop.contains("emergency")) {
            return;
        }

        for (String term : blockedTerms) {
            if (topPkg.toLowerCase(Locale.ROOT).contains(term.toLowerCase(Locale.ROOT))) {
                triggerShield(topPkg);
                return;
            }
        }
    }

    private void triggerShield(String pkgName) {
        Intent homeIntent = new Intent(Intent.ACTION_MAIN);
        homeIntent.addCategory(Intent.CATEGORY_HOME);
        homeIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { startActivity(homeIntent); } catch (Exception ignored) {}

        Intent launch = new Intent(this, MainActivity.class);
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        try { startActivity(launch); } catch (Exception ignored) {}

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(this)) return;
        if (overlayView != null) return;

        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        if (windowManager == null) return;

        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            : WindowManager.LayoutParams.TYPE_PHONE;
        WindowManager.LayoutParams params = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            type,
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        );
        params.gravity = Gravity.CENTER;

        FrameLayout backdrop = new FrameLayout(this);
        backdrop.setBackgroundColor(Color.parseColor("#EB0A0A0C"));
        backdrop.setPadding(dp(24), dp(24), dp(24), dp(24));

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER_HORIZONTAL);
        card.setPadding(dp(28), dp(32), dp(28), dp(28));

        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setColor(Color.parseColor("#151515"));
        cardBg.setCornerRadius(dp(28));
        cardBg.setStroke(dp(1.5f), Color.parseColor("#D4C4A8"));
        card.setBackground(cardBg);

        TextView title = new TextView(this);
        title.setText("Stay Aligned");
        title.setTextSize(30);
        title.setTypeface(Typeface.SERIF, Typeface.BOLD);
        title.setTextColor(Color.parseColor("#F2F2F2"));
        title.setGravity(Gravity.CENTER);
        title.setPadding(0, dp(20), 0, dp(14));

        TextView msg = new TextView(this);
        msg.setText("This app is paused during Focus.");
        msg.setTextSize(15);
        msg.setTextColor(Color.parseColor("#D4D4D8"));
        msg.setGravity(Gravity.CENTER);
        msg.setPadding(0, 0, 0, dp(28));

        TextView backBtn = new TextView(this);
        backBtn.setText("Return to Nexora");
        backBtn.setTextSize(15);
        backBtn.setTextColor(Color.parseColor("#09090B"));
        backBtn.setGravity(Gravity.CENTER);
        backBtn.setPadding(dp(20), dp(15), dp(20), dp(15));
        GradientDrawable primaryBg = new GradientDrawable(
            GradientDrawable.Orientation.TL_BR,
            new int[]{ Color.parseColor("#8CE0C1"), Color.parseColor("#3A7D63") }
        );
        primaryBg.setCornerRadius(dp(99));
        backBtn.setBackground(primaryBg);
        backBtn.setOnClickListener(v -> {
            removeOverlay();
            startActivity(launch);
        });

        card.addView(title);
        card.addView(msg);
        card.addView(backBtn);
        backdrop.addView(card, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.CENTER
        ));

        overlayView = backdrop;
        try {
            windowManager.addView(overlayView, params);
        } catch (Exception ignored) {
            overlayView = null;
        }
    }

    private void removeOverlay() {
        if (overlayView != null && windowManager != null) {
            try {
                windowManager.removeView(overlayView);
            } catch (Exception ignored) {}
            overlayView = null;
        }
    }

    @Override
    public void onDestroy() {
        running = false;
        handler.removeCallbacks(checkLoop);
        removeOverlay();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
