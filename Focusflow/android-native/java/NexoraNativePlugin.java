package com.nexora.app;

import android.Manifest;
import android.app.AppOpsManager;
import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.text.TextUtils;
import android.view.Window;
import androidx.core.content.ContextCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Collections;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@CapacitorPlugin(
    name = "NexoraNative",
    permissions = {
        @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "notifications"),
        @Permission(strings = { Manifest.permission.ACTIVITY_RECOGNITION }, alias = "steps"),
        @Permission(strings = { Manifest.permission.CAMERA }, alias = "camera"),
        @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = "microphone")
    }
)
public class NexoraNativePlugin extends Plugin {
    public static final String SHIELD_PREFS = "NexoraShieldPrefs";

    private static String pendingAction = null;
    private static String pendingTaskId = null;

    public static synchronized void setPendingLaunch(String action, String taskId) {
        if (action != null && !action.isEmpty()) pendingAction = action;
        if (taskId != null && !taskId.isEmpty()) pendingTaskId = taskId;
    }

    @PluginMethod
    public void consumePendingLaunch(PluginCall call) {
        JSObject res = new JSObject();
        synchronized (NexoraNativePlugin.class) {
            res.put("action", pendingAction);
            res.put("taskId", pendingTaskId);
            pendingAction = null;
            pendingTaskId = null;
        }
        call.resolve(res);
    }

    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED) {
            call.resolve(new JSObject().put("granted", true));
            return;
        }
        requestPermissionForAlias("notifications", call, "notifPermCallback");
    }

    @PermissionCallback
    private void notifPermCallback(PluginCall call) {
        boolean ok = getPermissionState("notifications") == PermissionState.GRANTED;
        call.resolve(new JSObject().put("granted", ok));
    }

    @PluginMethod
    public void requestStepPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || getPermissionState("steps") == PermissionState.GRANTED) {
            NexoraWidgetHelper.initStepTracker(getContext());
            call.resolve(new JSObject().put("granted", true));
            return;
        }
        requestPermissionForAlias("steps", call, "stepPermCallback");
    }

    @PermissionCallback
    private void stepPermCallback(PluginCall call) {
        boolean ok = getPermissionState("steps") == PermissionState.GRANTED;
        if (ok) {
            NexoraWidgetHelper.initStepTracker(getContext());
        }
        call.resolve(new JSObject().put("granted", ok));
    }

    @PluginMethod
    public void getDailySteps(PluginCall call) {
        try {
            int steps = NexoraWidgetHelper.getDailySteps(getContext());
            call.resolve(new JSObject().put("steps", steps));
        } catch (Throwable e) {
            call.resolve(new JSObject().put("steps", 0));
        }
    }

    @PluginMethod
    public void setStatusBarTheme(PluginCall call) {
        final String colorHex = call.getString("color", "#08090C");
        final boolean isDark = Boolean.TRUE.equals(call.getBoolean("isDark", true));
        if (getActivity() == null) {
            call.resolve(new JSObject().put("applied", false));
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                Window window = getActivity().getWindow();
                if (window != null) {
                    int parsed = Color.parseColor(colorHex != null && !colorHex.isEmpty() ? colorHex : "#08090C");
                    window.setStatusBarColor(parsed);
                    window.setNavigationBarColor(parsed);
                    WindowInsetsControllerCompat ctrl = WindowCompat.getInsetsController(window, window.getDecorView());
                    if (ctrl != null) {
                        ctrl.setAppearanceLightStatusBars(!isDark);
                        ctrl.setAppearanceLightNavigationBars(!isDark);
                    }
                }
                call.resolve(new JSObject().put("applied", true));
            } catch (Throwable e) {
                call.resolve(new JSObject().put("applied", false));
            }
        });
    }

    @PluginMethod
    public void updateWidgetStats(PluginCall call) {
        try {
            Context ctx = getContext();
            JSONObject obj = new JSONObject();
            obj.put("score", call.getString("score", "0"));
            obj.put("studyLabel", call.getString("studyLabel", "0.0h / 6.0h"));
            obj.put("studyMins", call.getInt("studyMins", 0));
            obj.put("studyTargetMins", call.getInt("studyTargetMins", 360));
            obj.put("nextTaskTitle", call.getString("nextTaskTitle", "All tasks complete"));
            obj.put("nextTaskTime", call.getString("nextTaskTime", ""));
            obj.put("topTasksJson", call.getString("topTasksJson", "[]"));
            obj.put("habitPct", call.getInt("habitPct", 0));
            obj.put("habitLabel", call.getString("habitLabel", "0/0"));
            obj.put("weekHabitDotsJson", call.getString("weekHabitDotsJson", "[0,0,0,0,0,0,0]"));
            obj.put("weekStudyPctJson", call.getString("weekStudyPctJson", "[0,0,0,0,0,0,0]"));
            obj.put("screenMins", call.getInt("screenMins", 0));
            obj.put("fitnessLabel", call.getString("fitnessLabel", "Move Today"));
            obj.put("fitnessMins7d", call.getInt("fitnessMins7d", 0));
            obj.put("themeWidgets", Boolean.TRUE.equals(call.getBoolean("themeWidgets", true)));
            Integer ga = call.getInt("glassAlpha", 12);
            obj.put("glassAlpha", ga != null ? Math.max(0, Math.min(60, ga)) : 12);
            obj.put("themeAccent", call.getString("themeAccent", "#D4C4A8"));
            obj.put("themeSecondary", call.getString("themeSecondary", "#55A88B"));
            obj.put("themeBg", call.getString("themeBg", "#101218"));
            obj.put("themeConcept", call.getString("themeConcept", "none"));

            NexoraWidgetHelper.saveStats(ctx, obj);
            NexoraWidgetHelper.refreshAllWidgets(ctx);
            call.resolve(new JSObject().put("updated", true));
        } catch (Throwable e) {
            call.resolve(new JSObject().put("updated", false));
        }
    }

    @PluginMethod
    public void scheduleReminder(PluginCall call) {
        try {
            Context ctx = getContext();
            int id = call.getInt("id", 101);
            String title = call.getString("title", "Nexora");
            String body = call.getString("body", "");
            Long trigObj = call.getLong("triggerAtMs");
            long triggerAtMs = trigObj != null ? trigObj : (System.currentTimeMillis() + 60000L);
            String taskId = call.getString("taskId", "");
            String category = call.getString("category", "reminder");
            NexoraNotificationHelper.schedule(ctx, id, title, body, triggerAtMs, taskId, category);
            call.resolve(new JSObject().put("scheduled", true));
        } catch (Throwable e) {
            call.resolve(new JSObject().put("scheduled", false));
        }
    }

    @PluginMethod
    public void cancelReminder(PluginCall call) {
        try {
            NexoraNotificationHelper.cancel(getContext(), call.getInt("id", 101));
            call.resolve(new JSObject().put("cancelled", true));
        } catch (Throwable e) {
            call.resolve(new JSObject().put("cancelled", false));
        }
    }

    @PluginMethod
    public void showStudyNotification(PluginCall call) {
        try {
            NexoraNotificationHelper.showOngoingStudy(
                getContext(),
                call.getString("title", "Deep Focus Active"),
                call.getString("body", "Stay locked in.")
            );
            call.resolve(new JSObject().put("shown", true));
        } catch (Throwable e) {
            call.resolve(new JSObject().put("shown", false));
        }
    }

    @PluginMethod
    public void clearStudyNotification(PluginCall call) {
        try {
            NexoraNotificationHelper.clearOngoingStudy(getContext());
            call.resolve(new JSObject().put("cleared", true));
        } catch (Throwable e) {
            call.resolve(new JSObject().put("cleared", false));
        }
    }

    @PluginMethod
    public void getShieldStats(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences sp = ctx.getSharedPreferences(SHIELD_PREFS, Context.MODE_PRIVATE);
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        String storedDate = sp.getString("blockedDate", "");
        int count = today.equals(storedDate) ? sp.getInt("blockedCount", 0) : 0;
        call.resolve(new JSObject().put("active", sp.getBoolean("active", false)).put("blockedCount", count));
    }

    @PluginMethod
    public void getAppUsageToday(PluginCall call) {
        Context ctx = getContext();
        UsageStatsManager usm = (UsageStatsManager) ctx.getSystemService(Context.USAGE_STATS_SERVICE);
        if (usm == null) {
            call.resolve(new JSObject().put("available", false).put("permissionMissing", true));
            return;
        }
        if (!isUsageAccessGranted(ctx)) {
            call.resolve(new JSObject().put("available", true).put("permissionMissing", true).put("totalMinutes", 0).put("apps", new JSArray()));
            return;
        }

        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, 0);
        cal.set(Calendar.MINUTE, 0);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        List<UsageStats> stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, cal.getTimeInMillis(), System.currentTimeMillis());
        if (stats == null || stats.isEmpty()) {
            call.resolve(new JSObject().put("available", true).put("permissionMissing", false).put("totalMinutes", 0).put("apps", new JSArray()));
            return;
        }

        long totalTimeMs = 0;
        JSArray appArr = new JSArray();
        PackageManager pm = ctx.getPackageManager();
        for (UsageStats us : stats) {
            long foregroundMs = us.getTotalTimeInForeground();
            if (foregroundMs > 60000) {
                totalTimeMs += foregroundMs;
                try {
                    String pkg = us.getPackageName();
                    String label = pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString();
                    appArr.put(new JSObject().put("package", pkg).put("name", label).put("minutes", Math.round(foregroundMs / 60000f)));
                } catch (Exception ignored) {}
            }
        }
        call.resolve(new JSObject().put("available", true).put("permissionMissing", false).put("totalMinutes", (int) Math.round(totalTimeMs / 60000f)).put("apps", appArr));
    }

    @PluginMethod
    public void getInstalledApps(PluginCall call) {
        new Thread(() -> {
            try {
                Context ctx = getContext();
                PackageManager pm = ctx.getPackageManager();
                Intent mainIntent = new Intent(Intent.ACTION_MAIN, null);
                mainIntent.addCategory(Intent.CATEGORY_LAUNCHER);
                List<ResolveInfo> pkgAppsList = pm.queryIntentActivities(mainIntent, 0);
                Collections.sort(pkgAppsList, new ResolveInfo.DisplayNameComparator(pm));

                JSArray apps = new JSArray();
                Set<String> seen = new HashSet<>();
                String myPkg = ctx.getPackageName();
                for (ResolveInfo ri : pkgAppsList) {
                    if (ri.activityInfo == null) continue;
                    String pkg = ri.activityInfo.packageName;
                    String low = pkg.toLowerCase(Locale.ROOT);
                    if (pkg.equals(myPkg) || seen.contains(pkg)) continue;
                    if (low.equals("com.android.settings") || low.equals("com.android.systemui")
                        || low.contains("dialer") || low.equals("com.android.phone") || low.contains("emergency")) continue;
                    seen.add(pkg);
                    String iconB64 = "";
                    try {
                        android.graphics.drawable.Drawable d = ri.loadIcon(pm);
                        if (d != null) {
                            android.graphics.Bitmap bmp = android.graphics.Bitmap.createBitmap(48, 48, android.graphics.Bitmap.Config.ARGB_8888);
                            android.graphics.Canvas c = new android.graphics.Canvas(bmp);
                            d.setBounds(0, 0, 48, 48);
                            d.draw(c);
                            java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
                            bmp.compress(android.graphics.Bitmap.CompressFormat.PNG, 85, baos);
                            iconB64 = "data:image/png;base64," + android.util.Base64.encodeToString(baos.toByteArray(), android.util.Base64.NO_WRAP);
                            bmp.recycle();
                        }
                    } catch (Throwable ignored) {}
                    apps.put(new JSObject().put("name", ri.loadLabel(pm).toString()).put("package", pkg).put("icon", iconB64));
                }
                call.resolve(new JSObject().put("apps", apps));
            } catch (Exception e) {
                call.reject("Failed to list installed apps: " + e.getMessage());
            }
        }).start();
    }

    @PluginMethod
    public void requestMicPermission(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            call.resolve(new JSObject().put("granted", true));
            return;
        }
        requestPermissionForAlias("microphone", call, "micPermCallback");
    }

    @PermissionCallback
    private void micPermCallback(PluginCall call) {
        boolean ok = ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
        call.resolve(new JSObject().put("granted", ok));
    }

    @PluginMethod
    public void requestCameraPermission(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            call.resolve(new JSObject().put("granted", true));
            return;
        }
        requestPermissionForAlias("camera", call, "camPermCallback");
    }

    @PermissionCallback
    private void camPermCallback(PluginCall call) {
        boolean ok = ContextCompat.checkSelfPermission(getContext(), Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
        call.resolve(new JSObject().put("granted", ok));
    }

    @PluginMethod
    public void checkPermissions(PluginCall call) {
        Context ctx = getContext();
        boolean overlay = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(ctx);
        boolean usage = isUsageAccessGranted(ctx);
        boolean accessibility = isAccessibilityServiceEnabled(ctx, NexoraAccessibilityService.class);
        boolean notifications = Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        boolean steps = Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED;
        boolean mic = ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
        boolean camera = ContextCompat.checkSelfPermission(ctx, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
        boolean battery = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            android.os.PowerManager pm = (android.os.PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
            battery = pm != null && pm.isIgnoringBatteryOptimizations(ctx.getPackageName());
        }
        call.resolve(new JSObject()
            .put("overlay", overlay)
            .put("usage", usage)
            .put("accessibility", accessibility)
            .put("notifications", notifications)
            .put("steps", steps)
            .put("mic", mic)
            .put("camera", camera)
            .put("battery", battery));
    }

    private boolean isUsageAccessGranted(Context ctx) {
        AppOpsManager appOps = (AppOpsManager) ctx.getSystemService(Context.APP_OPS_SERVICE);
        if (appOps == null) return false;
        int mode = appOps.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, android.os.Process.myUid(), ctx.getPackageName());
        return mode == AppOpsManager.MODE_ALLOWED;
    }

    private boolean isAccessibilityServiceEnabled(Context ctx, Class<?> service) {
        ComponentName expected = new ComponentName(ctx, service);
        String enabledServices = Settings.Secure.getString(ctx.getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        if (enabledServices == null) return false;
        TextUtils.SimpleStringSplitter splitter = new TextUtils.SimpleStringSplitter(':');
        splitter.setString(enabledServices);
        while (splitter.hasNext()) {
            ComponentName cn = ComponentName.unflattenFromString(splitter.next());
            if (cn != null && cn.equals(expected)) return true;
        }
        return false;
    }

    @PluginMethod
    public void openOverlaySettings(PluginCall call) {
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            Intent intent = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + ctx.getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
        }
        call.resolve(new JSObject().put("opened", true));
    }

    @PluginMethod
    public void openUsageSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve(new JSObject().put("opened", true));
    }

    @PluginMethod
    public void openAccessibilitySettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve(new JSObject().put("opened", true));
    }

    @PluginMethod
    public void exitApp(PluginCall call) {
        if (getActivity() instanceof MainActivity) ((MainActivity) getActivity()).handleNativeDoubleBack();
        else if (getActivity() != null) getActivity().finish();
        call.resolve();
    }

    @PluginMethod
    public void startFocusBlocker(PluginCall call) {
        try {
            Context ctx = getContext();
            boolean appBlock = Boolean.TRUE.equals(call.getBoolean("appBlockingEnabled", false));
            boolean webBlock = Boolean.TRUE.equals(call.getBoolean("websiteBlockingEnabled", false));
            boolean strictExit = Boolean.TRUE.equals(call.getBoolean("strictExit", false));
            String warningMessage = call.getString("warningMessage");

            SharedPreferences sp = ctx.getSharedPreferences(SHIELD_PREFS, Context.MODE_PRIVATE);
            SharedPreferences.Editor editor = sp.edit();
            editor.putBoolean("active", true);
            editor.putBoolean("appBlock", appBlock);
            editor.putBoolean("webBlock", webBlock);
            editor.putBoolean("strictExit", strictExit);
            if (warningMessage != null && !warningMessage.isEmpty()) {
                editor.putString("warningMessage", warningMessage);
            }

            if (appBlock) {
                Set<String> blockedSet = new HashSet<>();
                JSArray pkgArr = call.getArray("blockedPackages");
                if (pkgArr != null) {
                    for (int i = 0; i < pkgArr.length(); i++) {
                        try { blockedSet.add(pkgArr.getString(i)); } catch (Exception ignored) {}
                    }
                }
                editor.putStringSet("blockedPackages", blockedSet);
                try { ContextCompat.startForegroundService(ctx, new Intent(ctx, NexoraBlockerService.class)); } catch (Throwable ignored) {}
            }

            if (webBlock) {
                Set<String> webSet = new HashSet<>();
                JSArray webArr = call.getArray("blockedWebsites");
                if (webArr != null) {
                    for (int i = 0; i < webArr.length(); i++) {
                        try { webSet.add(webArr.getString(i)); } catch (Exception ignored) {}
                    }
                }
                editor.putStringSet("blockedWebsites", webSet);
                try { ContextCompat.startForegroundService(ctx, new Intent(ctx, NexoraVpnService.class)); } catch (Throwable ignored) {}
            }

            long endTs = 0L;
            try { endTs = Long.parseLong(String.valueOf(call.getData().optLong("sessionEndTimestamp", 0L))); } catch (Throwable ignored) {}
            editor.putLong("sessionEndTimestamp", endTs);
            editor.putBoolean("isDark", Boolean.TRUE.equals(call.getBoolean("isDark", true)));
            editor.putString("missionTitle", call.getString("missionTitle", "Deep Focus"));
            editor.apply();
            call.resolve(new JSObject().put("started", true));
        } catch (Throwable e) {
            call.reject("Could not start shield: " + e.getMessage());
        }
    }

    @PluginMethod
    public void startAppBlocker(PluginCall call) {
        try {
            Context ctx = getContext();
            SharedPreferences sp = ctx.getSharedPreferences(SHIELD_PREFS, Context.MODE_PRIVATE);
            SharedPreferences.Editor editor = sp.edit();
            Set<String> blockedSet = new HashSet<>();
            JSArray pkgArr = call.getArray("blockedPackages");
            if (pkgArr != null) {
                for (int i = 0; i < pkgArr.length(); i++) {
                    try { blockedSet.add(pkgArr.getString(i)); } catch (Exception ignored) {}
                }
            }
            long endTs = 0L;
            try { endTs = Long.parseLong(String.valueOf(call.getData().optLong("sessionEndTimestamp", 0L))); } catch (Throwable ignored) {}
            editor.putBoolean("active", !blockedSet.isEmpty());
            editor.putBoolean("appBlock", !blockedSet.isEmpty());
            editor.putStringSet("blockedPackages", blockedSet);
            editor.putLong("sessionEndTimestamp", endTs);
            editor.putBoolean("isDark", Boolean.TRUE.equals(call.getBoolean("isDark", true)));
            editor.putString("missionTitle", call.getString("missionTitle", "Deep Focus"));
            editor.apply();
            if (!blockedSet.isEmpty()) {
                try { ContextCompat.startForegroundService(ctx, new Intent(ctx, NexoraBlockerService.class)); } catch (Throwable ignored) {}
            }
            call.resolve(new JSObject().put("started", !blockedSet.isEmpty()));
        } catch (Throwable e) {
            call.resolve(new JSObject().put("started", false));
        }
    }

    @PluginMethod
    public void stopAppBlocker(PluginCall call) {
        stopFocusBlocker(call);
    }

    @PluginMethod
    public void stopFocusBlocker(PluginCall call) {
        try {
            Context ctx = getContext();
            ctx.getSharedPreferences(SHIELD_PREFS, Context.MODE_PRIVATE).edit()
                .putBoolean("active", false)
                .putLong("sessionEndTimestamp", 0L)
                .apply();
            try { ctx.stopService(new Intent(ctx, NexoraBlockerService.class)); } catch (Throwable ignored) {}
            try { ctx.stopService(new Intent(ctx, NexoraVpnService.class)); } catch (Throwable ignored) {}
            call.resolve(new JSObject().put("stopped", true));
        } catch (Throwable e) {
            call.reject("Could not stop shield: " + e.getMessage());
        }
    }

    @PluginMethod
    public void setEdgeGlowState(PluginCall call) {
        try {
            Context ctx = getContext();
            Intent it = new Intent(ctx, NexoraJarvisService.class);
            it.setAction(NexoraJarvisService.ACTION_EDGE_UPDATE);
            it.putExtra("active", Boolean.TRUE.equals(call.getBoolean("active", false)));
            it.putExtra("mood", call.getString("mood", "teal"));
            it.putExtra("speaking", Boolean.TRUE.equals(call.getBoolean("speaking", false)));
            it.putExtra("listening", Boolean.TRUE.equals(call.getBoolean("listening", false)));
            ContextCompat.startForegroundService(ctx, it);
            call.resolve(new JSObject().put("ok", true));
        } catch (Throwable e) {
            call.resolve(new JSObject().put("ok", false));
        }
    }

    @PluginMethod
    public void startStudyForegroundService(PluginCall call) {
        try {
            Context ctx = getContext();
            Intent it = new Intent(ctx, NexoraJarvisService.class);
            it.putExtra("title", call.getString("title", "J.A.R.V.I.S. Study Companion"));
            it.putExtra("body", call.getString("body", "Focus session locked in"));
            ContextCompat.startForegroundService(ctx, it);
            call.resolve(new JSObject().put("started", true));
        } catch (Throwable e) {
            call.resolve(new JSObject().put("started", false));
        }
    }

    @PluginMethod
    public void stopStudyForegroundService(PluginCall call) {
        try {
            Context ctx = getContext();
            ctx.stopService(new Intent(ctx, NexoraJarvisService.class));
            call.resolve(new JSObject().put("stopped", true));
        } catch (Throwable e) {
            call.resolve(new JSObject().put("stopped", false));
        }
    }

    @PluginMethod
    public void installTtsData(PluginCall call) {
        try {
            Intent it = new Intent("android.speech.tts.engine.INSTALL_TTS_DATA");
            it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(it);
            call.resolve(new JSObject().put("opened", true));
        } catch (Throwable e) {
            call.resolve(new JSObject().put("opened", false));
        }
    }

    @PluginMethod
    public void checkBatteryOptimization(PluginCall call) {
        try {
            boolean ignoring = true;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                android.os.PowerManager pm = (android.os.PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
                ignoring = pm != null && pm.isIgnoringBatteryOptimizations(getContext().getPackageName());
            }
            call.resolve(new JSObject().put("ignoring", ignoring));
        } catch (Throwable e) {
            call.resolve(new JSObject().put("ignoring", false));
        }
    }

    @PluginMethod
    public void requestIgnoreBatteryOptimizations(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                Intent it = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                it.setData(Uri.parse("package:" + getContext().getPackageName()));
                it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(it);
            }
            call.resolve(new JSObject().put("opened", true));
        } catch (Throwable e) {
            call.resolve(new JSObject().put("opened", false));
        }
    }

    @PluginMethod
    public void readScreenText(PluginCall call) {
        NexoraAccessibilityService acc = NexoraAccessibilityService.getInstance();
        if (acc == null) {
            call.resolve(new JSObject().put("text", "").put("connected", false));
            return;
        }
        call.resolve(new JSObject().put("text", acc.readActiveScreenText()).put("connected", true));
    }

    @PluginMethod
    public void abortMacro(PluginCall call) {
        NexoraAccessibilityService.abortActiveMacro();
        call.resolve(new JSObject().put("aborted", true));
    }

    @PluginMethod
    public void executePhoneAction(PluginCall call) {
        try {
            Context ctx = getContext();
            String type = call.getString("type", "");
            if ("web_search".equals(type)) {
                Intent it = new Intent(Intent.ACTION_WEB_SEARCH);
                it.putExtra("query", call.getString("query", ""));
                it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(it);
                call.resolve(new JSObject().put("ok", true));
                return;
            }
            if ("set_alarm".equals(type)) {
                Intent it = new Intent(android.provider.AlarmClock.ACTION_SET_ALARM);
                it.putExtra(android.provider.AlarmClock.EXTRA_HOUR, call.getInt("hour", 7));
                it.putExtra(android.provider.AlarmClock.EXTRA_MINUTES, call.getInt("minute", 0));
                it.putExtra(android.provider.AlarmClock.EXTRA_MESSAGE, call.getString("label", "Nexora J.A.R.V.I.S."));
                it.putExtra(android.provider.AlarmClock.EXTRA_SKIP_UI, true);
                it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(it);
                call.resolve(new JSObject().put("ok", true));
                return;
            }
            if ("whatsapp_send".equals(type)) {
                String msg = call.getString("text", "");
                Intent it = new Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/?text=" + Uri.encode(msg)));
                it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(it);
                call.resolve(new JSObject().put("ok", true));
                return;
            }
            if ("open_app".equals(type)) {
                String target = call.getString("target", "").toLowerCase(Locale.ROOT);
                String pkg = null;
                if (target.contains("whatsapp")) pkg = "com.whatsapp";
                else if (target.contains("youtube")) pkg = "com.google.android.youtube";
                else if (target.contains("chrome")) pkg = "com.android.chrome";
                else if (target.contains("spotify")) pkg = "com.spotify.music";
                else if (target.contains("settings")) {
                    Intent sIt = new Intent(Settings.ACTION_SETTINGS);
                    sIt.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    ctx.startActivity(sIt);
                    call.resolve(new JSObject().put("ok", true));
                    return;
                }
                if (pkg != null) {
                    Intent launch = ctx.getPackageManager().getLaunchIntentForPackage(pkg);
                    if (launch != null) {
                        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        ctx.startActivity(launch);
                        call.resolve(new JSObject().put("ok", true));
                        return;
                    }
                }
            }
            if ("set_dnd".equals(type)) {
                Intent dnd = new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS);
                dnd.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(dnd);
                call.resolve(new JSObject().put("ok", true));
                return;
            }
            NexoraAccessibilityService acc = NexoraAccessibilityService.getInstance();
            if (acc != null) {
                if ("click_node".equals(type)) {
                    acc.tapByTextWithRetry(call.getString("target", ""));
                    call.resolve(new JSObject().put("ok", true));
                    return;
                }
                if ("type_text".equals(type)) {
                    acc.typeTextWithRetry(call.getString("text", ""));
                    call.resolve(new JSObject().put("ok", true));
                    return;
                }
                if ("scroll".equals(type)) {
                    boolean ok = acc.performScrollAction(!"up".equals(call.getString("direction", "down")));
                    call.resolve(new JSObject().put("ok", ok));
                    return;
                }
                if ("back".equals(type)) {
                    call.resolve(new JSObject().put("ok", acc.performBackAction()));
                    return;
                }
                if ("home".equals(type)) {
                    call.resolve(new JSObject().put("ok", acc.performHomeAction()));
                    return;
                }
            }
            call.resolve(new JSObject().put("ok", false));
        } catch (Throwable e) {
            call.resolve(new JSObject().put("ok", false).put("error", e.getMessage()));
        }
    }

    private android.speech.tts.TextToSpeech pluginTts;
    private boolean pluginTtsReady = false;

    @PluginMethod
    public void speakTts(PluginCall call) {
        final String text = call.getString("text", "");
        if (text == null || text.trim().isEmpty()) {
            call.resolve(new JSObject().put("spoken", false));
            return;
        }
        final String langTag = call.getString("lang", "en-IN");
        final float rate = call.getFloat("rate", 1.0f);
        final float pitch = call.getFloat("pitch", 0.98f);
        final Context ctx = getContext();

        final android.media.AudioManager am = (android.media.AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
        if (am != null) {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    android.media.AudioFocusRequest req = new android.media.AudioFocusRequest.Builder(android.media.AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                        .setAudioAttributes(new android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_ASSISTANT).setContentType(android.media.AudioAttributes.CONTENT_TYPE_SPEECH).build())
                        .build();
                    am.requestAudioFocus(req);
                } else {
                    am.requestAudioFocus(null, android.media.AudioManager.STREAM_MUSIC, android.media.AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK);
                }
            } catch (Throwable ignored) {}
        }

        Runnable doSpeak = () -> {
            try {
                Locale loc = "hi-IN".equals(langTag) ? new Locale("hi", "IN") : ("mr-IN".equals(langTag) ? new Locale("mr", "IN") : new Locale("en", "IN"));
                pluginTts.setLanguage(loc);
                pluginTts.setSpeechRate(rate);
                pluginTts.setPitch(pitch);
                String uttId = "nx_" + System.currentTimeMillis();
                pluginTts.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener() {
                    @Override public void onStart(String id) {}
                    @Override public void onDone(String id) {
                        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> call.resolve(new JSObject().put("spoken", true)), 250);
                    }
                    @Override public void onError(String id) { call.resolve(new JSObject().put("spoken", false)); }
                });
                pluginTts.speak(text, android.speech.tts.TextToSpeech.QUEUE_FLUSH, null, uttId);
            } catch (Throwable e) {
                call.resolve(new JSObject().put("spoken", false));
            }
        };

        if (pluginTts != null && pluginTtsReady) {
            doSpeak.run();
        } else {
            pluginTts = new android.speech.tts.TextToSpeech(ctx, status -> {
                if (status == android.speech.tts.TextToSpeech.SUCCESS) {
                    pluginTtsReady = true;
                    doSpeak.run();
                } else {
                    call.resolve(new JSObject().put("spoken", false));
                }
            });
        }
    }

    @PluginMethod
    public void checkOfflineTtsPacks(PluginCall call) {
        Context ctx = getContext();
        if (pluginTts != null && pluginTtsReady) {
            resolveTtsPackStatus(call);
            return;
        }
        pluginTts = new android.speech.tts.TextToSpeech(ctx, status -> {
            pluginTtsReady = (status == android.speech.tts.TextToSpeech.SUCCESS);
            resolveTtsPackStatus(call);
        });
    }

    private void resolveTtsPackStatus(PluginCall call) {
        if (!pluginTtsReady || pluginTts == null) {
            call.resolve(new JSObject().put("enIN", false).put("hiIN", false).put("mrIN", false));
            return;
        }
        int en = pluginTts.isLanguageAvailable(new Locale("en", "IN"));
        int hi = pluginTts.isLanguageAvailable(new Locale("hi", "IN"));
        int mr = pluginTts.isLanguageAvailable(new Locale("mr", "IN"));
        call.resolve(new JSObject()
            .put("enIN", en >= android.speech.tts.TextToSpeech.LANG_AVAILABLE)
            .put("hiIN", hi >= android.speech.tts.TextToSpeech.LANG_AVAILABLE)
            .put("mrIN", mr >= android.speech.tts.TextToSpeech.LANG_AVAILABLE));
    }

    @PluginMethod
    public void listenOfflineSpeech(PluginCall call) {
        final Context ctx = getContext();
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            call.resolve(new JSObject().put("text", "").put("permissionMissing", true));
            return;
        }
        final String lang = call.getString("lang", "en-IN");
        // Lightweight VAD energy gate in background before invoking SpeechRecognizer (avoids repeated Samsung mic beeps)
        new Thread(() -> {
            boolean speechDetected = waitForVadEnergy(2200);
            if (!speechDetected) {
                call.resolve(new JSObject().put("text", "").put("vadTimeout", true));
                return;
            }
            if (getActivity() == null) {
                call.resolve(new JSObject().put("text", ""));
                return;
            }
            getActivity().runOnUiThread(() -> {
                try {
                    android.speech.SpeechRecognizer sr = android.speech.SpeechRecognizer.createSpeechRecognizer(ctx);
                    Intent it = new Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                    it.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_MODEL, android.speech.RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                    it.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE, lang);
                    it.putExtra(android.speech.RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
                    it.putExtra(android.speech.RecognizerIntent.EXTRA_MAX_RESULTS, 1);
                    sr.setRecognitionListener(new android.speech.RecognitionListener() {
                        @Override public void onReadyForSpeech(android.os.Bundle p) {}
                        @Override public void onBeginningOfSpeech() {}
                        @Override public void onRmsChanged(float r) {}
                        @Override public void onBufferReceived(byte[] b) {}
                        @Override public void onEndOfSpeech() {}
                        @Override public void onPartialResults(android.os.Bundle p) {}
                        @Override public void onEvent(int t, android.os.Bundle p) {}
                        @Override public void onError(int err) {
                            try { sr.destroy(); } catch (Throwable ignored) {}
                            call.resolve(new JSObject().put("text", "").put("errorCode", err));
                        }
                        @Override public void onResults(android.os.Bundle res) {
                            java.util.ArrayList<String> list = res != null ? res.getStringArrayList(android.speech.SpeechRecognizer.RESULTS_RECOGNITION) : null;
                            String out = (list != null && !list.isEmpty()) ? list.get(0) : "";
                            try { sr.destroy(); } catch (Throwable ignored) {}
                            call.resolve(new JSObject().put("text", out));
                        }
                    });
                    sr.startListening(it);
                } catch (Throwable e) {
                    call.resolve(new JSObject().put("text", ""));
                }
            });
        }).start();
    }

    private boolean waitForVadEnergy(long maxWaitMs) {
        android.media.AudioRecord rec = null;
        try {
            int rate = 16000;
            int minBuf = android.media.AudioRecord.getMinBufferSize(rate, android.media.AudioFormat.CHANNEL_IN_MONO, android.media.AudioFormat.ENCODING_PCM_16BIT);
            if (minBuf <= 0) return true;
            rec = new android.media.AudioRecord(android.media.MediaRecorder.AudioSource.VOICE_RECOGNITION, rate, android.media.AudioFormat.CHANNEL_IN_MONO, android.media.AudioFormat.ENCODING_PCM_16BIT, minBuf);
            if (rec.getState() != android.media.AudioRecord.STATE_INITIALIZED) return true;
            short[] buf = new short[minBuf / 2];
            rec.startRecording();
            long end = System.currentTimeMillis() + maxWaitMs;
            while (System.currentTimeMillis() < end) {
                int n = rec.read(buf, 0, buf.length);
                if (n > 0) {
                    long sum = 0;
                    for (int i = 0; i < n; i++) sum += Math.abs(buf[i]);
                    if ((sum / n) > 380) return true;
                }
                Thread.sleep(40);
            }
            return false;
        } catch (Throwable ignored) {
            return true;
        } finally {
            if (rec != null) {
                try { rec.stop(); rec.release(); } catch (Throwable ignored) {}
            }
        }
    }

    @PluginMethod
    public void getEnvironmentContext(PluginCall call) {
        Context ctx = getContext();
        int batteryPct = 100;
        boolean charging = false;
        try {
            android.content.IntentFilter ifilter = new android.content.IntentFilter(Intent.ACTION_BATTERY_CHANGED);
            Intent bat = ctx.registerReceiver(null, ifilter);
            if (bat != null) {
                int lvl = bat.getIntExtra(android.os.BatteryManager.EXTRA_LEVEL, -1);
                int scale = bat.getIntExtra(android.os.BatteryManager.EXTRA_SCALE, -1);
                if (lvl >= 0 && scale > 0) batteryPct = Math.round((lvl * 100f) / scale);
                int st = bat.getIntExtra(android.os.BatteryManager.EXTRA_STATUS, -1);
                charging = st == android.os.BatteryManager.BATTERY_STATUS_CHARGING || st == android.os.BatteryManager.BATTERY_STATUS_FULL;
            }
        } catch (Throwable ignored) {}

        android.hardware.SensorManager sm = (android.hardware.SensorManager) ctx.getSystemService(Context.SENSOR_SERVICE);
        android.hardware.Sensor light = sm != null ? sm.getDefaultSensor(android.hardware.Sensor.TYPE_LIGHT) : null;
        if (sm == null || light == null) {
            call.resolve(new JSObject().put("lux", -1).put("batteryPct", batteryPct).put("charging", charging));
            return;
        }
        final int fBat = batteryPct;
        final boolean fChg = charging;
        final boolean[] done = { false };
        android.hardware.SensorEventListener sel = new android.hardware.SensorEventListener() {
            @Override public void onSensorChanged(android.hardware.SensorEvent ev) {
                if (done[0]) return;
                done[0] = true;
                try { sm.unregisterListener(this); } catch (Throwable ignored) {}
                float lux = (ev != null && ev.values != null && ev.values.length > 0) ? ev.values[0] : -1f;
                call.resolve(new JSObject().put("lux", lux).put("batteryPct", fBat).put("charging", fChg));
            }
            @Override public void onAccuracyChanged(android.hardware.Sensor s, int a) {}
        };
        sm.registerListener(sel, light, android.hardware.SensorManager.SENSOR_DELAY_NORMAL);
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> {
            if (!done[0]) {
                done[0] = true;
                try { sm.unregisterListener(sel); } catch (Throwable ignored) {}
                call.resolve(new JSObject().put("lux", -1).put("batteryPct", fBat).put("charging", fChg));
            }
        }, 400);
    }
}
