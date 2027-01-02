package com.nexora.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.DashPathEffect;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PathMeasure;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Bundle;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.Random;

public class NexoraWidgetHelper {
    public static final String PREFS = "NexoraWidgetPrefs";

    public static final int TYPE_HUB = 1;
    public static final int TYPE_SCORE = 2;
    public static final int TYPE_STUDY = 3;
    public static final int TYPE_NEXT_TASK = 4;
    public static final int TYPE_TOP_TASKS = 5;
    public static final int TYPE_HABITS = 6;
    public static final int TYPE_SCREEN = 7;
    public static final int TYPE_FITNESS = 8;
    public static final int TYPE_GAUGE = 9;
    public static final int TYPE_DOCK = 10;

    private static SensorManager stepSensorManager = null;
    private static Sensor stepSensor = null;
    private static boolean stepListenerRegistered = false;

    public static void saveStats(Context ctx, JSONObject data) {
        if (data == null) return;
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        sp.edit()
            .putString("score", data.optString("score", "0"))
            .putString("studyLabel", data.optString("studyLabel", "0.0h / 6.0h"))
            .putInt("studyMins", data.optInt("studyMins", 0))
            .putInt("studyTargetMins", Math.max(1, data.optInt("studyTargetMins", 360)))
            .putString("nextTaskTitle", data.optString("nextTaskTitle", "All tasks complete"))
            .putString("nextTaskTime", data.optString("nextTaskTime", ""))
            .putString("topTasksJson", data.optString("topTasksJson", "[]"))
            .putInt("habitPct", data.optInt("habitPct", 0))
            .putString("habitLabel", data.optString("habitLabel", "0/0"))
            .putString("weekHabitDotsJson", data.optString("weekHabitDotsJson", "[0,0,0,0,0,0,0]"))
            .putString("weekStudyPctJson", data.optString("weekStudyPctJson", "[0,0,0,0,0,0,0]"))
            .putInt("screenMins", data.optInt("screenMins", 0))
            .putString("fitnessLabel", data.optString("fitnessLabel", "Move Today"))
            .putInt("fitnessMins7d", data.optInt("fitnessMins7d", 0))
            .putBoolean("themeWidgets", data.optBoolean("themeWidgets", true))
            .putInt("glassAlpha", Math.max(0, Math.min(60, data.optInt("glassAlpha", 12))))
            .putString("themeAccent", data.optString("themeAccent", "#D4C4A8"))
            .putString("themeSecondary", data.optString("themeSecondary", "#55A88B"))
            .putString("themeBg", data.optString("themeBg", "#101218"))
            .putString("themeConcept", data.optString("themeConcept", "none"))
            .apply();
    }

    public static int parseColorSafe(String hex, int fallback) {
        try {
            if (hex != null && !hex.isEmpty()) return Color.parseColor(hex);
        } catch (Exception ignored) {}
        return fallback;
    }

    private static int withAlpha(int color, int alpha) {
        return Color.argb(Math.max(0, Math.min(255, alpha)), Color.red(color), Color.green(color), Color.blue(color));
    }

    public static int getActiveAccent(Context ctx) {
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        return parseColorSafe(sp.getString("themeAccent", "#D4C4A8"), Color.parseColor("#D4C4A8"));
    }

    public static int getActiveSecondary(Context ctx) {
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        return parseColorSafe(sp.getString("themeSecondary", "#55A88B"), Color.parseColor("#55A88B"));
    }

    public static int getActiveBg(Context ctx) {
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        return parseColorSafe(sp.getString("themeBg", "#101218"), Color.parseColor("#101218"));
    }

    public static String getActiveConcept(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("themeConcept", "none");
    }

    public static String getBadgeLabel(String concept) {
        if (concept == null) return "NEXORA";
        switch (concept) {
            case "f1-pitwall": return "RACE CONTROL";
            case "porsche-gt": return "SPORT CHRONO";
            case "f22-stealth": return "TAC-ALERT";
            case "mission-control": return "FLIGHT DECK";
            case "spider-man": return "SPIDER-SENSE";
            case "crimson-alloy": return "J.A.R.V.I.S.";
            case "crimson-tactical": return "MAX EFFORT";
            case "noir-kevlar": return "WAYNETECH";
            case "velvet-coin": return "CONTINENTAL";
            case "liquid-obsidian": return "SYMBIOTE";
            case "swiss-horology": return "CHRONOGRAPH";
            case "rangefinder-brass": return "OPTICAL";
            case "nixie-lab": return "LAB BENCH";
            case "titanium-studio": return "STUDIO PRO";
            case "event-horizon": return "ENDURANCE";
            case "damascus-forge": return "THE FORGE";
            case "obsidian-iron": return "OBSIDIAN";
            case "amber-dune": return "MERIDIAN";
            case "kyoto-bamboo": return "SANCTUARY";
            case "abyssal-monarch": return "[ SYSTEM ]";
            default: return "NEXORA";
        }
    }

    // Hardware Step Counter (Sensor.TYPE_STEP_COUNTER on Galaxy F23 5G)
    public static synchronized void initStepTracker(Context ctx) {
        if (stepListenerRegistered || ctx == null) return;
        try {
            final Context appCtx = ctx.getApplicationContext();
            stepSensorManager = (SensorManager) appCtx.getSystemService(Context.SENSOR_SERVICE);
            if (stepSensorManager == null) return;
            stepSensor = stepSensorManager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
            if (stepSensor == null) return;

            stepSensorManager.registerListener(new SensorEventListener() {
                @Override
                public void onSensorChanged(SensorEvent event) {
                    if (event == null || event.values.length == 0) return;
                    int total = Math.round(event.values[0]);
                    SharedPreferences sp = appCtx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
                    String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
                    String lastDate = sp.getString("step_date", "");
                    int bootOffset = sp.getInt("step_boot_offset", 0);

                    if (!today.equals(lastDate) || bootOffset == 0 || total < bootOffset) {
                        bootOffset = total;
                        sp.edit().putString("step_date", today).putInt("step_boot_offset", bootOffset).apply();
                    }
                    int daily = Math.max(0, total - bootOffset);
                    sp.edit().putInt("daily_steps", daily).apply();
                }

                @Override
                public void onAccuracyChanged(Sensor sensor, int accuracy) {}
            }, stepSensor, SensorManager.SENSOR_DELAY_UI);

            stepListenerRegistered = true;
        } catch (Throwable ignored) {}
    }

    public static int getDailySteps(Context ctx) {
        initStepTracker(ctx);
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        if (!today.equals(sp.getString("step_date", ""))) return 0;
        return sp.getInt("daily_steps", 0);
    }

    public static void refreshAllWidgets(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        Class<?>[] classes = new Class<?>[]{
            NexoraWidgetProvider.class, NexoraWidgetScoreProvider.class, NexoraWidgetStudyProvider.class,
            NexoraWidgetNextTaskProvider.class, NexoraWidgetTasksProvider.class, NexoraWidgetHabitsProvider.class,
            NexoraWidgetScreenProvider.class, NexoraWidgetFitnessProvider.class, NexoraWidgetGaugeProvider.class,
            NexoraWidgetDockProvider.class
        };
        int[] types = new int[]{
            TYPE_HUB, TYPE_SCORE, TYPE_STUDY, TYPE_NEXT_TASK, TYPE_TOP_TASKS,
            TYPE_HABITS, TYPE_SCREEN, TYPE_FITNESS, TYPE_GAUGE, TYPE_DOCK
        };
        for (int i = 0; i < classes.length; i++) {
            int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, classes[i]));
            if (ids != null && ids.length > 0) updateWidgets(ctx, mgr, ids, types[i]);
        }
    }

    private static String getDashboardAction(int type) {
        switch (type) {
            case TYPE_SCORE: return "go_analytics";
            case TYPE_STUDY: return "go_study";
            case TYPE_NEXT_TASK:
            case TYPE_TOP_TASKS: return "go_timetable";
            case TYPE_HABITS: return "go_habits";
            case TYPE_SCREEN:
            case TYPE_GAUGE: return "go_analytics";
            case TYPE_FITNESS: return "go_fitness";
            default: return "go_home";
        }
    }

    public static void updateWidgets(Context ctx, AppWidgetManager mgr, int[] ids, int type) {
        if (type == TYPE_DOCK) {
            for (int id : ids) {
                RemoteViews views = new RemoteViews(ctx.getPackageName(), R.layout.focusflow_widget_dock);
                views.setOnClickPendingIntent(R.id.dock_task, actionPi(ctx, 101, "add_task"));
                views.setOnClickPendingIntent(R.id.dock_focus, actionPi(ctx, 102, "start_focus"));
                views.setOnClickPendingIntent(R.id.dock_fitness, actionPi(ctx, 103, "log_workout"));
                views.setOnClickPendingIntent(R.id.dock_style, actionPi(ctx, 104, "open_style"));
                mgr.updateAppWidget(id, views);
            }
            return;
        }

        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        PendingIntent pi = actionPi(ctx, 200 + type, getDashboardAction(type));

        for (int id : ids) {
            Bundle opts = mgr.getAppWidgetOptions(id);
            int wDp = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 220) : 220;
            int hDp = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 110) : 110;
            int bmpW = Math.max(240, Math.min(980, Math.round(wDp * 2.4f)));
            int bmpH = Math.max(160, Math.min(980, Math.round(hDp * 2.4f)));

            Bitmap bmp = renderWidgetBitmap(ctx, type, sp, bmpW, bmpH);
            RemoteViews views = new RemoteViews(ctx.getPackageName(), R.layout.focusflow_widget_canvas);
            views.setImageViewBitmap(R.id.widget_canvas_img, bmp);
            views.setOnClickPendingIntent(R.id.widget_root, pi);
            mgr.updateAppWidget(id, views);
        }
    }

    private static PendingIntent actionPi(Context ctx, int reqCode, String action) {
        Intent i = new Intent(ctx, MainActivity.class);
        i.putExtra("nxAction", action);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(ctx, reqCode, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void drawSeededCornerWeb(Canvas c, float originX, float originY, float dirX, float dirY, float radius, long seed, int alpha) {
        Random rnd = new Random(seed);
        int spokes = 5 + rnd.nextInt(3);
        int rings = 3 + rnd.nextInt(2);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeCap(Paint.Cap.ROUND);

        float[] angles = new float[spokes];
        for (int i = 0; i < spokes; i++) {
            float base = (90f * i) / Math.max(1, spokes - 1);
            angles[i] = Math.max(0f, Math.min(90f, base + (rnd.nextFloat() - 0.5f) * 10f));
        }
        p.setColor(Color.argb(alpha, 241, 245, 249));
        p.setStrokeWidth(1.4f);
        for (int i = 0; i < spokes; i++) {
            double rad = Math.toRadians(angles[i]);
            float len = radius * (0.9f + rnd.nextFloat() * 0.14f);
            float ex = originX + dirX * (float) Math.cos(rad) * len;
            float ey = originY + dirY * (float) Math.sin(rad) * len;
            c.drawLine(originX, originY, ex, ey, p);
        }
        for (int r = 1; r <= rings; r++) {
            float rrBase = (radius * r) / rings * (0.85f + rnd.nextFloat() * 0.16f);
            p.setColor(Color.argb(Math.max(24, alpha - r * 8), 226, 232, 240));
            p.setStrokeWidth(1.1f);
            for (int i = 0; i < spokes - 1; i++) {
                double a1 = Math.toRadians(angles[i]);
                double a2 = Math.toRadians(angles[i + 1]);
                float x1 = originX + dirX * (float) Math.cos(a1) * rrBase;
                float y1 = originY + dirY * (float) Math.sin(a1) * rrBase;
                float x2 = originX + dirX * (float) Math.cos(a2) * rrBase;
                float y2 = originY + dirY * (float) Math.sin(a2) * rrBase;
                float pull = 0.66f + rnd.nextFloat() * 0.18f;
                float cx = originX + ((x1 + x2) * 0.5f - originX) * pull;
                float cy = originY + ((y1 + y2) * 0.5f - originY) * pull;
                Path sag = new Path();
                sag.moveTo(x1, y1);
                sag.quadTo(cx, cy, x2, y2);
                c.drawPath(sag, p);
            }
        }
        // Subtle silk dew drop
        double da = Math.toRadians(angles[Math.min(spokes - 1, 1 + rnd.nextInt(Math.max(1, spokes - 1)))]);
        float dr = radius * (0.45f + rnd.nextFloat() * 0.25f);
        Paint drop = new Paint(Paint.ANTI_ALIAS_FLAG);
        drop.setColor(Color.argb(190, 255, 255, 255));
        c.drawCircle(originX + dirX * (float) Math.cos(da) * dr, originY + dirY * (float) Math.sin(da) * dr, 2.2f, drop);
    }

    private static void drawConceptBackdrop(Canvas c, String concept, int w, int h, int accent, int sec, float s, float corner, int widgetType) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        float pad = 18f * s;

        switch (concept) {
            case "f1-pitwall": {
                // Carbon diagonal weave + kerb strip + checkered flap
                p.setColor(Color.argb(24, 255, 255, 255));
                p.setStrokeWidth(2f * s);
                for (int x = -h; x < w + h; x += (int) Math.max(8, 16f * s)) {
                    c.drawLine(x, 0, x + h, h, p);
                }
                p.setColor(accent);
                c.drawRoundRect(new RectF(pad, pad * 0.35f, w * 0.56f, pad * 0.35f + 5f * s), 3f, 3f, p);
                Paint kerb = new Paint(Paint.ANTI_ALIAS_FLAG);
                float kw = 16f * s;
                for (int kx = 0; kx < w; kx += (int) kw) {
                    kerb.setColor(((kx / (int) kw) % 2 == 0) ? withAlpha(accent, 190) : Color.argb(175, 255, 255, 255));
                    c.drawRect(kx, h - 5f * s, kx + kw, h, kerb);
                }
                Paint chk = new Paint(Paint.ANTI_ALIAS_FLAG);
                float sz = 7f * s;
                for (int r = 0; r < 2; r++) {
                    for (int col = 0; col < 5; col++) {
                        if ((r + col) % 2 == 0) {
                            chk.setColor(Color.argb(110, 255, 255, 255));
                            c.drawRect(w - pad - (col + 1) * sz, pad * 0.3f + r * sz, w - pad - col * sz, pad * 0.3f + (r + 1) * sz, chk);
                        }
                    }
                }
                break;
            }
            case "porsche-gt": {
                p.setColor(withAlpha(accent, 185));
                c.drawRoundRect(new RectF(pad, pad * 0.32f, w - pad, pad * 0.32f + 4.5f * s), 4f, 4f, p);
                p.setColor(withAlpha(sec, 130));
                c.drawRect(w * 0.72f, 0, w * 0.735f, h, p);
                break;
            }
            case "spider-man": {
                float wr = Math.min(w, h) * 0.52f;
                drawSeededCornerWeb(c, 0, 0, 1f, 1f, wr, 137L + widgetType * 31L, 78);
                drawSeededCornerWeb(c, w, h, -1f, -1f, wr * 0.74f, 419L + widgetType * 53L, 62);
                break;
            }
            case "crimson-alloy": {
                p.setStyle(Paint.Style.STROKE);
                p.setColor(withAlpha(sec, 95));
                p.setStrokeWidth(2.2f * s);
                float b = 20f * s;
                float m = pad * 0.55f;
                c.drawLine(m, m, m + b, m, p);
                c.drawLine(m, m, m, m + b, p);
                c.drawLine(w - m, h - m, w - m - b, h - m, p);
                c.drawLine(w - m, h - m, w - m, h - m - b, p);
                p.setStyle(Paint.Style.FILL);
                p.setColor(withAlpha(accent, 165));
                c.drawCircle(w - m * 1.15f, m * 1.15f, 3.2f * s, p);
                c.drawCircle(m * 1.15f, h - m * 1.15f, 3.2f * s, p);
                break;
            }
            case "crimson-tactical": {
                Path slash = new Path();
                slash.moveTo(w - 64f * s, 0);
                slash.lineTo(w - 44f * s, 0);
                slash.lineTo(w, 44f * s);
                slash.lineTo(w, 24f * s);
                slash.close();
                p.setColor(withAlpha(accent, 165));
                c.drawPath(slash, p);
                p.setColor(Color.argb(65, 228, 228, 231));
                p.setStrokeWidth(2f * s);
                c.drawLine(w - 72f * s, 0, w, 72f * s, p);
                break;
            }
            case "swiss-horology": {
                // Guilloche sunburst dial lines + 12-hour watch baton ticks + tourbillon sub-dial
                p.setStyle(Paint.Style.STROKE);
                p.setColor(Color.argb(26, 212, 180, 140));
                p.setStrokeWidth(1.2f * s);
                float cx = w * 0.84f, cy = h * 0.52f, rad = h * 0.36f;
                c.drawCircle(cx, cy, rad, p);
                c.drawCircle(cx, cy, rad * 0.62f, p);
                for (int i = 0; i < 12; i++) {
                    double a = (i / 12.0) * Math.PI * 2.0;
                    c.drawLine(cx + (float) Math.cos(a) * rad * 0.78f, cy + (float) Math.sin(a) * rad * 0.78f,
                               cx + (float) Math.cos(a) * rad, cy + (float) Math.sin(a) * rad, p);
                }
                break;
            }
            case "velvet-coin": {
                // Continental burgundy velvet sheen + embossed 24K gold medallion + inner diamond crest
                p.setColor(Color.argb(14, 255, 255, 255));
                p.setStrokeWidth(5f * s);
                for (int x = 0; x < w; x += (int) Math.max(10, 18f * s)) c.drawLine(x, 0, x, h, p);
                float mx = w - pad * 1.1f, my = pad * 1.0f, mr = 10f * s;
                p.setStyle(Paint.Style.FILL);
                p.setColor(Color.argb(220, 143, 34, 59));
                c.drawCircle(mx, my, mr, p);
                p.setStyle(Paint.Style.STROKE);
                p.setColor(withAlpha(accent, 225));
                p.setStrokeWidth(1.4f * s);
                c.drawCircle(mx, my, mr, p);
                c.drawCircle(mx, my, mr * 0.65f, p);
                break;
            }
            case "rangefinder-brass": {
                p.setStyle(Paint.Style.STROKE);
                p.setColor(withAlpha(accent, 42));
                p.setStrokeWidth(1.3f * s);
                float bx = w * 0.85f;
                float by = h * 0.52f;
                c.drawCircle(bx, by, h * 0.42f, p);
                c.drawCircle(bx, by, h * 0.25f, p);
                p.setStyle(Paint.Style.FILL);
                p.setColor(withAlpha(sec, 220));
                c.drawCircle(w - pad * 0.95f, pad * 0.8f, 4.5f * s, p);
                break;
            }
            case "nixie-lab": {
                p.setShader(new RadialGradient(w * 0.85f, h * 0.45f, h * 0.72f, withAlpha(accent, 52), Color.TRANSPARENT, Shader.TileMode.CLAMP));
                c.drawRect(0, 0, w, h, p);
                p.setShader(null);
                p.setStyle(Paint.Style.STROKE);
                p.setColor(withAlpha(accent, 56));
                p.setStrokeWidth(1.3f * s);
                for (float y = h * 0.25f; y < h; y += 22f * s) {
                    c.drawLine(0, y, w, y, p);
                }
                break;
            }
            case "titanium-studio": {
                p.setColor(Color.argb(12, 255, 255, 255));
                p.setStrokeWidth(1.2f * s);
                for (int y = 0; y < h; y += (int) Math.max(4, 6f * s)) {
                    c.drawLine(0, y, w, y, p);
                }
                p.setColor(withAlpha(sec, 120));
                c.drawRect(0, 0, w, 2.5f * s, p);
                break;
            }
            case "liquid-obsidian": {
                p.setStyle(Paint.Style.STROKE);
                p.setColor(Color.argb(48, 244, 244, 245));
                p.setStrokeWidth(2.6f * s);
                Path wave = new Path();
                wave.moveTo(w * 0.45f, 0);
                wave.cubicTo(w * 0.7f, h * 0.35f, w * 0.35f, h * 0.7f, w * 0.82f, h);
                c.drawPath(wave, p);
                break;
            }
            case "f22-stealth": {
                // AN/APG-77 emerald radar sweep + lock-on corner brackets
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(1.4f * s);
                p.setColor(withAlpha(accent, 68));
                p.setPathEffect(new DashPathEffect(new float[]{6f * s, 6f * s}, 0));
                c.drawCircle(w * 0.84f, h * 0.55f, h * 0.46f, p);
                c.drawCircle(w * 0.84f, h * 0.55f, h * 0.25f, p);
                p.setPathEffect(null);
                c.drawLine(w * 0.84f, h * 0.55f, w * 0.98f, h * 0.22f, p);
                break;
            }
            case "noir-kevlar": {
                // Cross-hatched Kevlar weave + Gotham amber spotlight cone
                p.setColor(Color.argb(18, 184, 192, 202));
                p.setStrokeWidth(1.2f * s);
                for (int x = -h; x < w + h; x += (int) Math.max(10, 18f * s)) {
                    c.drawLine(x, 0, x + h, h, p);
                    c.drawLine(x + h, 0, x, h, p);
                }
                p.setShader(new RadialGradient(w * 0.88f, h * 0.18f, h * 0.75f, withAlpha(sec, 48), Color.TRANSPARENT, Shader.TileMode.CLAMP));
                c.drawRect(0, 0, w, h, p);
                p.setShader(null);
                break;
            }
            case "mission-control": {
                // Orbital trajectory ellipse + telemetry tick marks
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(2.0f * s);
                p.setColor(withAlpha(accent, 96));
                c.drawOval(new RectF(w * 0.42f, h * 0.35f, w * 1.18f, h * 1.25f), p);
                p.setStyle(Paint.Style.FILL);
                p.setColor(withAlpha(sec, 190));
                c.drawCircle(w * 0.74f, h * 0.38f, 3.5f * s, p);
                break;
            }
            case "event-horizon": {
                // Black hole shadow + glowing relativistic amber accretion ring
                float bx = w * 0.82f, by = h * 0.52f;
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(3.2f * s);
                p.setColor(withAlpha(accent, 115));
                c.drawOval(new RectF(bx - h * 0.42f, by - h * 0.14f, bx + h * 0.42f, by + h * 0.14f), p);
                p.setStyle(Paint.Style.FILL);
                p.setColor(Color.argb(240, 2, 3, 5));
                c.drawCircle(bx, by, h * 0.22f, p);
                break;
            }
            case "amber-dune": {
                Path dune = new Path();
                dune.moveTo(0, h * 0.84f);
                dune.quadTo(w * 0.38f, h * 0.62f, w * 0.74f, h * 0.80f);
                dune.quadTo(w * 0.90f, h * 0.88f, w, h * 0.76f);
                dune.lineTo(w, h);
                dune.lineTo(0, h);
                dune.close();
                p.setColor(withAlpha(accent, 34));
                c.drawPath(dune, p);
                break;
            }
            case "kyoto-bamboo": {
                p.setStyle(Paint.Style.STROKE);
                p.setColor(withAlpha(accent, 58));
                p.setStrokeWidth(3.5f * s);
                c.drawLine(w * 0.86f, 0, w * 0.86f, h, p);
                c.drawLine(w * 0.92f, 0, w * 0.92f, h, p);
                p.setColor(withAlpha(sec, 62));
                p.setStrokeWidth(1.5f * s);
                c.drawLine(w * 0.83f, h * 0.34f, w * 0.95f, h * 0.34f, p);
                c.drawLine(w * 0.83f, h * 0.68f, w * 0.95f, h * 0.68f, p);
                break;
            }
            case "abyssal-monarch": {
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(2f * s);
                p.setColor(withAlpha(sec, 118));
                Path d = new Path();
                d.moveTo(w - 22f * s, 10f * s);
                d.lineTo(w - 10f * s, 22f * s);
                d.lineTo(w - 22f * s, 34f * s);
                d.lineTo(w - 34f * s, 22f * s);
                d.close();
                c.drawPath(d, p);
                p.setColor(withAlpha(accent, 42));
                c.drawRect(pad * 0.5f, pad * 0.5f, w - pad * 0.5f, h - pad * 0.5f, p);
                break;
            }
            case "damascus-forge": {
                // Folded Damascus steel wave curves + ember glow
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(1.8f * s);
                p.setColor(withAlpha(accent, 78));
                for (int i = 0; i < 4; i++) {
                    float yo = h * (0.2f + i * 0.2f);
                    Path dw = new Path();
                    dw.moveTo(w * 0.45f, yo);
                    dw.quadTo(w * 0.72f, yo - 12f * s, w, yo + 8f * s);
                    c.drawPath(dw, p);
                }
                break;
            }
            case "obsidian-iron": {
                // Heavy chamfered iron plates + dual crimson-ice inlay bars
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(2.4f * s);
                p.setColor(withAlpha(accent, 95));
                c.drawLine(w * 0.58f, 0, w * 0.72f, h * 0.45f, p);
                c.drawLine(w * 0.72f, h * 0.45f, w * 0.65f, h, p);
                p.setColor(withAlpha(sec, 85));
                c.drawLine(w * 0.78f, 0, w * 0.72f, h * 0.45f, p);
                break;
            }
            default: {
                // Subtle diagonal specular glass sheen
                p.setShader(new LinearGradient(0, 0, w * 0.65f, h * 0.5f, Color.argb(18, 255, 255, 255), Color.TRANSPARENT, Shader.TileMode.CLAMP));
                c.drawRect(0, 0, w, h, p);
                break;
            }
        }
    }

    private static Bitmap renderWidgetBitmap(Context ctx, int type, SharedPreferences sp, int w, int h) {
        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);

        float s = Math.max(0.65f, Math.min(2.15f, Math.min(w / 380f, h / 210f)));
        float pad = 22f * s;

        boolean useTheme = sp.getBoolean("themeWidgets", true);
        int glassPct = Math.max(0, Math.min(60, sp.getInt("glassAlpha", 12)));
        int accent = useTheme ? parseColorSafe(sp.getString("themeAccent", "#D4C4A8"), Color.parseColor("#D4C4A8")) : Color.parseColor("#FFFFFF");
        int secondary = useTheme ? parseColorSafe(sp.getString("themeSecondary", "#55A88B"), Color.parseColor("#55A88B")) : Color.argb(220, 226, 232, 240);
        int bgCol = parseColorSafe(sp.getString("themeBg", "#101218"), Color.parseColor("#101218"));
        String concept = useTheme ? sp.getString("themeConcept", "none") : "translucent";

        int cream = Color.parseColor("#FFFFFF");
        int muted = useTheme ? Color.parseColor("#C2BCB2") : Color.argb(225, 238, 240, 246);
        int track = useTheme ? Color.argb(58, 255, 255, 255) : Color.argb(72, 255, 255, 255);

        float corner = ("f22-stealth".equals(concept) || "abyssal-monarch".equals(concept) || "crimson-tactical".equals(concept))
            ? 10f * s
            : (("f1-pitwall".equals(concept) || "porsche-gt".equals(concept)) ? 14f * s : 26f * s);
        RectF cardRect = new RectF(2f, 2f, w - 2f, h - 2f);
        Path clipPath = new Path();
        clipPath.addRoundRect(cardRect, corner, corner, Path.Direction.CW);
        c.save();
        c.clipPath(clipPath);

        Paint cardBgP = new Paint(Paint.ANTI_ALIAS_FLAG);
        if (useTheme) {
            int r = Color.red(bgCol);
            int g = Color.green(bgCol);
            int b = Color.blue(bgCol);
            int topCol = Color.argb(238, Math.min(255, r + 14), Math.min(255, g + 14), Math.min(255, b + 16));
            int botCol = Color.argb(246, r / 2, g / 2, b / 2);
            cardBgP.setShader(new LinearGradient(0, 0, w, h, topCol, botCol, Shader.TileMode.CLAMP));
        } else {
            // Default 12% smoked-black crystal glass (supports true 0% transparency)
            int a = Math.round((glassPct / 100f) * 255f);
            int botA = glassPct == 0 ? 0 : Math.min(255, a + 12);
            cardBgP.setShader(new LinearGradient(0, 0, 0, h, Color.argb(a, 6, 8, 12), Color.argb(botA, 4, 5, 8), Shader.TileMode.CLAMP));
        }
        c.drawRect(cardRect, cardBgP);

        if (useTheme) drawConceptBackdrop(c, concept, w, h, accent, secondary, s, corner, type);
        c.restore();

        Paint borderP = new Paint(Paint.ANTI_ALIAS_FLAG);
        borderP.setStyle(Paint.Style.STROKE);
        borderP.setStrokeWidth(Math.max(1.8f, 2f * s));
        borderP.setColor(useTheme ? withAlpha(accent, 155) : Color.argb(glassPct == 0 ? 60 : 78, 255, 255, 255));
        c.drawRoundRect(cardRect, corner, corner, borderP);

        int shadowCol = Color.argb(useTheme ? 95 : 175, 0, 0, 0);

        Paint titleP = new Paint(Paint.ANTI_ALIAS_FLAG);
        titleP.setColor(accent);
        titleP.setTextSize(15.5f * s);
        titleP.setLetterSpacing(0.08f);
        titleP.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        titleP.setShadowLayer(4f, 0f, 1f, shadowCol);

        Paint bigP = new Paint(Paint.ANTI_ALIAS_FLAG);
        bigP.setColor(cream);
        bigP.setTextSize(38f * s);
        bigP.setTypeface(Typeface.create(
            "f1-pitwall".equals(concept) ? Typeface.SANS_SERIF : Typeface.SERIF,
            "f1-pitwall".equals(concept) ? Typeface.BOLD_ITALIC : Typeface.BOLD
        ));
        bigP.setShadowLayer(6f, 0f, 2f, shadowCol);

        Paint subP = new Paint(Paint.ANTI_ALIAS_FLAG);
        subP.setColor(muted);
        subP.setTextSize(15.5f * s);
        subP.setShadowLayer(4f, 0f, 1f, shadowCol);

        Paint bodyP = new Paint(Paint.ANTI_ALIAS_FLAG);
        bodyP.setColor(cream);
        bodyP.setTextSize(18.5f * s);
        bodyP.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        bodyP.setShadowLayer(4f, 0f, 1f, shadowCol);

        int scoreVal = 0;
        try { scoreVal = Integer.parseInt(sp.getString("score", "0")); } catch (Exception ignored) {}
        String studyLabel = sp.getString("studyLabel", "0.0h / 6.0h");
        int studyMins = sp.getInt("studyMins", 0);
        int studyTarget = Math.max(1, sp.getInt("studyTargetMins", 360));
        int studyPct = Math.min(100, Math.round((studyMins * 100f) / studyTarget));
        String nextTitle = sp.getString("nextTaskTitle", "All tasks complete");
        String nextTime = sp.getString("nextTaskTime", "");
        int habitPct = sp.getInt("habitPct", 0);
        String habitLabel = sp.getString("habitLabel", "0/0");
        int screenMins = sp.getInt("screenMins", 0);
        String fitnessLabel = sp.getString("fitnessLabel", "Move Today");
        int fitMins = sp.getInt("fitnessMins7d", 0);
        int liveSteps = getDailySteps(ctx);

        String brand = useTheme ? getBadgeLabel(concept) : "NEXORA";
        float topY = pad + 16f * s;

        if (type == TYPE_HUB) {
            c.drawText(brand + " HUB", pad, topY, titleP);
            float r = Math.min((h - pad * 2) * 0.34f, w * 0.145f);
            drawConceptRing(c, concept, w - pad - r, h * 0.55f, r, scoreVal, accent, secondary, track, bigP, s);
            float textMaxW = w - pad * 3 - r * 2;
            c.drawText("Study: " + studyLabel, pad, h * 0.44f, bodyP);
            drawConceptBar(c, concept, pad, h * 0.50f, Math.max(80f, textMaxW), 11f * s, studyPct, accent, secondary, track);
            c.drawText("Next: " + ellipsize(nextTitle, Math.max(12, (int) (textMaxW / (10f * s)))), pad, h * 0.75f, bodyP);
            c.drawText((nextTime.isEmpty() ? "" : nextTime + " • ") + "Habits " + habitLabel, pad, h * 0.90f, subP);
        } else if (type == TYPE_SCORE) {
            c.drawText(brand + " SCORE", pad, topY, titleP);
            if (w < h * 1.35f) {
                float r = Math.min(w, h - pad * 2.4f) * 0.32f;
                drawConceptRing(c, concept, w * 0.5f, h * 0.54f, r, scoreVal, accent, secondary, track, bigP, s);
                subP.setTextAlign(Paint.Align.CENTER);
                c.drawText("Study " + studyPct + "% • Habits " + habitPct + "%", w * 0.5f, h - pad * 0.65f, subP);
            } else {
                float r = Math.min((h - pad * 2.5f) * 0.42f, w * 0.18f);
                float cx = pad + r + 4f * s;
                drawConceptRing(c, concept, cx, h * 0.58f, r, scoreVal, accent, secondary, track, bigP, s);
                float tx = cx + r + 20f * s;
                c.drawText(scoreVal + " / 100", tx, h * 0.56f, bigP);
                c.drawText("Study " + studyPct + "%  •  Habits " + habitPct + "%", tx, h * 0.78f, subP);
            }
        } else if (type == TYPE_STUDY) {
            c.drawText("STUDY DIAL", pad, topY, titleP);
            float r = Math.min((h - pad * 2.4f) * 0.40f, w * 0.18f);
            float cx = pad + r + 4f * s;
            drawConceptRing(c, concept, cx, h * 0.58f, r, studyPct, secondary, accent, track, bigP, s);
            float tx = cx + r + 18f * s;
            if (tx + 90f * s < w) {
                c.drawText(studyLabel, tx, h * 0.56f, bodyP);
                c.drawText(studyPct + "% of daily goal", tx, h * 0.76f, subP);
            }
        } else if (type == TYPE_NEXT_TASK) {
            c.drawText("NEXT TASK", pad, topY, titleP);
            Paint bar = new Paint(Paint.ANTI_ALIAS_FLAG);
            bar.setColor(accent);
            c.drawRoundRect(new RectF(pad, h * 0.38f, pad + 7f * s, h - pad), 4f * s, 4f * s, bar);
            c.drawText(ellipsize(nextTitle, Math.max(14, (int) ((w - pad * 3) / (11f * s)))), pad + 18f * s, h * 0.56f, bodyP);
            c.drawText(nextTime.isEmpty() ? "Tap to open Timetable" : "Scheduled: " + nextTime, pad + 18f * s, h * 0.78f, subP);
        } else if (type == TYPE_TOP_TASKS) {
            c.drawText("TODAY'S SCHEDULE", pad, topY, titleP);
            try {
                JSONArray arr = new JSONArray(sp.getString("topTasksJson", "[]"));
                if (arr.length() == 0) {
                    c.drawText("All tasks complete today", pad, h * 0.58f, bodyP);
                } else {
                    int count = Math.min(3, arr.length());
                    float rowStep = (h - pad * 2.5f) / 3f;
                    for (int i = 0; i < count; i++) {
                        JSONObject o = arr.getJSONObject(i);
                        float y = pad * 2.1f + i * rowStep + 14f * s;
                        Paint dot = new Paint(Paint.ANTI_ALIAS_FLAG);
                        dot.setColor(i == 0 ? accent : secondary);
                        c.drawCircle(pad + 6f * s, y - 6f * s, 5.5f * s, dot);
                        c.drawText(ellipsize(o.optString("title", ""), Math.max(14, (int) ((w - 130f * s) / (11f * s)))), pad + 20f * s, y, bodyP);
                        subP.setTextAlign(Paint.Align.RIGHT);
                        c.drawText(o.optString("time", ""), w - pad, y, subP);
                        subP.setTextAlign(Paint.Align.LEFT);
                    }
                }
            } catch (Exception ignored) {
                c.drawText(ellipsize(nextTitle, 22), pad, h * 0.58f, bodyP);
            }
        } else if (type == TYPE_HABITS) {
            c.drawText("HABIT RHYTHM", pad, topY, titleP);
            c.drawText(habitLabel + " (" + habitPct + "%)", pad, h * 0.44f, bodyP);
            drawWeekDots(c, sp.getString("weekHabitDotsJson", "[]"), pad, w - pad * 2, h * 0.70f, accent, secondary, track, subP, s);
        } else if (type == TYPE_SCREEN) {
            c.drawText("SCREEN TIME", pad, topY, titleP);
            c.drawText((screenMins / 60) + "h " + (screenMins % 60) + "m", pad, h * 0.52f, bigP);
            int pct = Math.min(100, Math.round((screenMins * 100f) / 240f));
            drawConceptBar(c, concept, pad, h * 0.66f, w - pad * 2, 13f * s, pct, accent, secondary, track);
            c.drawText("Tap for Analytics", pad, h - pad * 0.6f, subP);
        } else if (type == TYPE_FITNESS) {
            c.drawText("FITNESS & STEPS", pad, topY, titleP);
            c.drawText(fitnessLabel + " • " + liveSteps + " steps", pad, h * 0.48f, bodyP);
            c.drawText("7d activity: " + fitMins + " mins", pad, h * 0.66f, subP);
            drawConceptBar(c, concept, pad, h * 0.76f, w - pad * 2, 11f * s, Math.min(100, fitMins), secondary, accent, track);
        } else if (type == TYPE_GAUGE) {
            c.drawText("7-DAY STUDY MOMENTUM", pad, topY, titleP);
            drawSparkBars(c, sp.getString("weekStudyPctJson", "[]"), pad, w - pad * 2, h * 0.30f, h - pad * 0.8f, accent, secondary, track);
        }
        return bmp;
    }

    private static Path buildDiamondPath(float cx, float cy, float r) {
        Path path = new Path();
        path.moveTo(cx, cy - r);
        path.lineTo(cx + r, cy);
        path.lineTo(cx, cy + r);
        path.lineTo(cx - r, cy);
        path.close();
        return path;
    }

    private static Path buildPolygonGaugePath(String concept, float cx, float cy, float r) {
        Path path = new Path();
        if ("damascus-forge".equals(concept)) {
            path.moveTo(cx - r * 0.62f, cy - r * 0.86f);
            path.lineTo(cx + r * 0.62f, cy - r * 0.86f);
            path.lineTo(cx + r, cy - r * 0.14f);
            path.lineTo(cx + r * 0.56f, cy + r * 0.90f);
            path.lineTo(cx - r * 0.56f, cy + r * 0.90f);
            path.lineTo(cx - r, cy - r * 0.14f);
            path.close();
            return path;
        }
        if ("obsidian-iron".equals(concept)) {
            path.moveTo(cx, cy - r);
            path.lineTo(cx + r * 0.84f, cy - r * 0.55f);
            path.lineTo(cx + r * 0.95f, cy + r * 0.32f);
            path.lineTo(cx + r * 0.34f, cy + r * 0.94f);
            path.lineTo(cx - r * 0.34f, cy + r * 0.94f);
            path.lineTo(cx - r * 0.95f, cy + r * 0.32f);
            path.lineTo(cx - r * 0.84f, cy - r * 0.55f);
            path.close();
            return path;
        }
        // Octagon (f22-stealth / noir-kevlar)
        float c = r * 0.68f;
        path.moveTo(cx - c, cy - r);
        path.lineTo(cx + c, cy - r);
        path.lineTo(cx + r, cy - c);
        path.lineTo(cx + r, cy + c);
        path.lineTo(cx + c, cy + r);
        path.lineTo(cx - c, cy + r);
        path.lineTo(cx - r, cy + c);
        path.lineTo(cx - r, cy - c);
        path.close();
        return path;
    }

    private static void drawConceptRing(Canvas c, String concept, float cx, float cy, float r, int pctRaw, int fg, int sec, int bg, Paint textP, float s) {
        int pct = Math.max(0, Math.min(100, pctRaw));
        float frac = pct / 100f;
        float stroke = Math.max(7f, 10.5f * s);
        RectF oval = new RectF(cx - r, cy - r, cx + r, cy + r);

        // Shadow Monarch — TRUE 4-sided diamond/rhombus gauge (ZERO circles inside!)
        if ("abyssal-monarch".equals(concept)) {
            Path outerFill = buildDiamondPath(cx, cy, r * 1.04f);
            Paint fillP = new Paint(Paint.ANTI_ALIAS_FLAG);
            fillP.setColor(Color.argb(228, 7, 5, 14));
            c.drawPath(outerFill, fillP);

            Path trackDiamond = buildDiamondPath(cx, cy, r * 0.90f);
            Paint trP = new Paint(Paint.ANTI_ALIAS_FLAG);
            trP.setStyle(Paint.Style.STROKE);
            trP.setStrokeWidth(stroke * 0.72f);
            trP.setColor(bg);
            c.drawPath(trackDiamond, trP);

            PathMeasure pm = new PathMeasure(trackDiamond, true);
            Path prog = new Path();
            pm.getSegment(0f, pm.getLength() * frac, prog, true);
            Paint fgP = new Paint(Paint.ANTI_ALIAS_FLAG);
            fgP.setStyle(Paint.Style.STROKE);
            fgP.setStrokeWidth(stroke * 0.78f);
            fgP.setShader(new LinearGradient(cx - r, cy - r, cx + r, cy + r, fg, sec, Shader.TileMode.CLAMP));
            c.drawPath(prog, fgP);

            Path innerDiamond = buildDiamondPath(cx, cy, r * 0.64f);
            Paint inP = new Paint(Paint.ANTI_ALIAS_FLAG);
            inP.setStyle(Paint.Style.STROKE);
            inP.setStrokeWidth(Math.max(1.6f, 2f * s));
            inP.setColor(withAlpha(sec, 140));
            inP.setPathEffect(new DashPathEffect(new float[]{6f * s, 4f * s}, 0));
            c.drawPath(innerDiamond, inP);

            Paint num = new Paint(textP);
            num.setTypeface(Typeface.create(Typeface.MONOSPACE, Typeface.BOLD));
            num.setTextSize(Math.max(15f, r * 0.42f));
            num.setTextAlign(Paint.Align.CENTER);
            c.drawText(pct + "%", cx, cy + (num.getTextSize() * 0.25f), num);

            RectF badgeRect = new RectF(cx - r * 0.50f, cy + r * 0.22f, cx + r * 0.50f, cy + r * 0.46f);
            Paint bFill = new Paint(Paint.ANTI_ALIAS_FLAG);
            bFill.setColor(withAlpha(fg, 65));
            c.drawRoundRect(badgeRect, 2f * s, 2f * s, bFill);
            Paint bStroke = new Paint(Paint.ANTI_ALIAS_FLAG);
            bStroke.setStyle(Paint.Style.STROKE);
            bStroke.setStrokeWidth(1f * s);
            bStroke.setColor(withAlpha(sec, 185));
            c.drawRoundRect(badgeRect, 2f * s, 2f * s, bStroke);
            return;
        }

        // Polygon Gauges (F-22, WayneTech, Beskar Forge, Obsidian & Iron)
        if ("f22-stealth".equals(concept) || "noir-kevlar".equals(concept) || "damascus-forge".equals(concept) || "obsidian-iron".equals(concept)) {
            Path poly = buildPolygonGaugePath(concept, cx, cy, r);
            Paint trP = new Paint(Paint.ANTI_ALIAS_FLAG);
            trP.setStyle(Paint.Style.STROKE);
            trP.setStrokeWidth(stroke * 0.72f);
            trP.setColor(bg);
            c.drawPath(poly, trP);

            PathMeasure pm = new PathMeasure(poly, true);
            Path prog = new Path();
            pm.getSegment(0f, pm.getLength() * frac, prog, true);
            Paint fgP = new Paint(Paint.ANTI_ALIAS_FLAG);
            fgP.setStyle(Paint.Style.STROKE);
            fgP.setStrokeWidth(stroke * 0.78f);
            fgP.setColor(fg);
            c.drawPath(prog, fgP);
        } else if ("f1-pitwall".equals(concept) || "porsche-gt".equals(concept)) {
            int segs = "f1-pitwall".equals(concept) ? 24 : 20;
            int lit = Math.round(frac * segs);
            Paint sp = new Paint(Paint.ANTI_ALIAS_FLAG);
            sp.setStyle(Paint.Style.STROKE);
            sp.setStrokeWidth(stroke);
            for (int i = 0; i < segs; i++) {
                float a0 = -225f + i * (270f / segs);
                sp.setColor(i < lit
                    ? (i >= segs - 4 ? Color.parseColor("#EF4444") : i >= segs - 9 ? Color.parseColor("#FACC15") : Color.parseColor("#22C55E"))
                    : bg);
                c.drawArc(oval, a0, (270f / segs) * 0.65f, false, sp);
            }
            if ("porsche-gt".equals(concept)) {
                double needleAng = Math.toRadians(-225f + frac * 270f);
                Paint np = new Paint(Paint.ANTI_ALIAS_FLAG);
                np.setColor(Color.parseColor("#EF4444"));
                np.setStrokeWidth(2.6f * s);
                np.setStrokeCap(Paint.Cap.ROUND);
                c.drawLine(cx, cy, cx + (float) Math.cos(needleAng) * r * 0.78f, cy + (float) Math.sin(needleAng) * r * 0.78f, np);
            }
        } else if ("crimson-alloy".equals(concept)) {
            // Mark 85 Arc Reactor 10-Coil Ring + Triangle Housing
            Paint coilP = new Paint(Paint.ANTI_ALIAS_FLAG);
            coilP.setStyle(Paint.Style.STROKE);
            coilP.setStrokeWidth(stroke);
            int lit = (int) Math.ceil(frac * 10f);
            for (int i = 0; i < 10; i++) {
                coilP.setColor(i < lit ? sec : withAlpha(sec, 42));
                c.drawArc(oval, i * 36f + 6f, 24f, false, coilP);
            }
            Path tri = new Path();
            tri.moveTo(cx, cy - r * 0.64f);
            tri.lineTo(cx + r * 0.56f, cy + r * 0.36f);
            tri.lineTo(cx - r * 0.56f, cy + r * 0.36f);
            tri.close();
            Paint tp = new Paint(Paint.ANTI_ALIAS_FLAG);
            tp.setStyle(Paint.Style.STROKE);
            tp.setStrokeWidth(2f * s);
            tp.setColor(withAlpha(fg, 165));
            c.drawPath(tri, tp);
        } else if ("spider-man".equals(concept)) {
            Paint webP = new Paint(Paint.ANTI_ALIAS_FLAG);
            webP.setStyle(Paint.Style.STROKE);
            webP.setStrokeWidth(1.2f * s);
            webP.setColor(Color.argb(62, 255, 255, 255));
            for (int i = 0; i < 8; i++) {
                double a = Math.toRadians(i * 45);
                c.drawLine(cx, cy, cx + (float) Math.cos(a) * r, cy + (float) Math.sin(a) * r, webP);
            }
            Paint pFg = new Paint(Paint.ANTI_ALIAS_FLAG);
            pFg.setStyle(Paint.Style.STROKE);
            pFg.setStrokeWidth(stroke);
            pFg.setStrokeCap(Paint.Cap.ROUND);
            pFg.setColor(fg);
            c.drawArc(oval, -90, frac * 360f, false, pFg);
            Paint pSec = new Paint(Paint.ANTI_ALIAS_FLAG);
            pSec.setStyle(Paint.Style.STROKE);
            pSec.setStrokeWidth(stroke * 0.35f);
            pSec.setColor(sec);
            float ir = r * 0.72f;
            c.drawArc(new RectF(cx - ir, cy - ir, cx + ir, cy + ir), 90, frac * 300f, false, pSec);
        } else {
            Paint pBg = new Paint(Paint.ANTI_ALIAS_FLAG);
            pBg.setStyle(Paint.Style.STROKE);
            pBg.setStrokeWidth(stroke);
            pBg.setColor(bg);
            c.drawArc(oval, 0, 360, false, pBg);

            Paint pFg = new Paint(Paint.ANTI_ALIAS_FLAG);
            pFg.setStyle(Paint.Style.STROKE);
            pFg.setStrokeWidth(stroke);
            pFg.setStrokeCap(Paint.Cap.ROUND);
            pFg.setColor(fg);
            c.drawArc(oval, -90, frac * 360f, false, pFg);

            if ("swiss-horology".equals(concept) || "velvet-coin".equals(concept)) {
                Paint tk = new Paint(Paint.ANTI_ALIAS_FLAG);
                tk.setColor(withAlpha(fg, 170));
                tk.setStrokeWidth(1.5f * s);
                for (int i = 0; i < 12; i++) {
                    double a = Math.toRadians(i * 30);
                    c.drawLine(
                        cx + (float) Math.cos(a) * r * 0.78f, cy + (float) Math.sin(a) * r * 0.78f,
                        cx + (float) Math.cos(a) * r * 0.90f, cy + (float) Math.sin(a) * r * 0.90f, tk
                    );
                }
            } else if ("rangefinder-brass".equals(concept)) {
                Paint dot = new Paint(Paint.ANTI_ALIAS_FLAG);
                dot.setColor(sec);
                c.drawCircle(cx, cy - r, 4f * s, dot);
            } else if ("event-horizon".equals(concept)) {
                Paint eq = new Paint(Paint.ANTI_ALIAS_FLAG);
                eq.setStyle(Paint.Style.STROKE);
                eq.setStrokeWidth(2.4f * s);
                eq.setColor(withAlpha(fg, 180));
                c.drawOval(new RectF(cx - r * 1.15f, cy - r * 0.28f, cx + r * 1.15f, cy + r * 0.28f), eq);
            }
        }

        Paint num = new Paint(textP);
        num.setTextSize(Math.max(16f, r * 0.44f));
        num.setTextAlign(Paint.Align.CENTER);
        c.drawText(pct + "%", cx, cy + (num.getTextSize() * 0.35f), num);
    }

    private static void drawConceptBar(Canvas c, String concept, float x, float y, float w, float h, int pct, int fg, int sec, int bg) {
        int clamped = Math.max(0, Math.min(100, pct));
        // Machined Deadpool Ammo-Clip Magazine Bar
        if ("crimson-tactical".equals(concept)) {
            int rounds = 10;
            int lit = Math.round((clamped / 100f) * rounds);
            float gap = 3.5f;
            float cw = (w - gap * (rounds - 1)) / rounds;
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            for (int i = 0; i < rounds; i++) {
                if (i < lit) {
                    p.setColor(i == lit - 1 ? Color.parseColor("#EF4444") : Color.parseColor("#D4D4D8"));
                } else {
                    p.setColor(bg);
                }
                float cx = x + i * (cw + gap);
                c.drawRoundRect(new RectF(cx, y, cx + cw, y + h), 3f, 3f, p);
            }
            return;
        }
        if ("f1-pitwall".equals(concept) || "porsche-gt".equals(concept)) {
            int cells = 12;
            int lit = Math.round((clamped / 100f) * cells);
            float gap = 4f;
            float cw = (w - gap * (cells - 1)) / cells;
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            for (int i = 0; i < cells; i++) {
                p.setColor(i < lit
                    ? (i >= 10 ? Color.parseColor("#EF4444") : i >= 7 ? Color.parseColor("#FACC15") : Color.parseColor("#22C55E"))
                    : bg);
                float cx = x + i * (cw + gap);
                c.drawRoundRect(new RectF(cx, y, cx + cw, y + h), 2.5f, 2.5f, p);
            }
            return;
        }
        Paint pBg = new Paint(Paint.ANTI_ALIAS_FLAG);
        pBg.setColor(bg);
        float rad = "abyssal-monarch".equals(concept) ? 2f : h / 2f;
        c.drawRoundRect(new RectF(x, y, x + w, y + h), rad, rad, pBg);
        float fillW = Math.max(clamped > 0 ? h : 0f, w * (clamped / 100f));
        if (fillW > 0f) {
            Paint pFg = new Paint(Paint.ANTI_ALIAS_FLAG);
            pFg.setShader(new LinearGradient(x, y, x + fillW, y, fg, sec, Shader.TileMode.CLAMP));
            c.drawRoundRect(new RectF(x, y, x + fillW, y + h), rad, rad, pFg);
        }
    }

    private static void drawWeekDots(Canvas c, String json, float startX, float availW, float cy, int gold, int sage, int bg, Paint lblP, float s) {
        try {
            JSONArray arr = new JSONArray(json);
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            float step = availW / 7f;
            float r = Math.min(17f * s, step * 0.34f);
            lblP.setTextAlign(Paint.Align.CENTER);
            for (int i = 0; i < 7; i++) {
                int v = i < arr.length() ? arr.getInt(i) : 0;
                p.setColor(v >= 100 ? gold : v > 0 ? sage : bg);
                float cx = startX + step * i + step * 0.5f;
                c.drawCircle(cx, cy, r, p);
                c.drawText(v + "%", cx, cy + r + 16f * s, lblP);
            }
            lblP.setTextAlign(Paint.Align.LEFT);
        } catch (Exception ignored) {}
    }

    private static void drawSparkBars(Canvas c, String json, float startX, float availW, float topY, float bottomY, int gold, int sage, int bg) {
        try {
            JSONArray arr = new JSONArray(json);
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            float step = availW / 7f;
            float barW = step * 0.56f;
            float maxH = Math.max(30f, bottomY - topY);
            for (int i = 0; i < 7; i++) {
                int v = i < arr.length() ? arr.getInt(i) : 0;
                float barH = Math.max(10f, (Math.min(100, v) / 100f) * maxH);
                float x = startX + i * step + (step - barW) * 0.5f;
                p.setColor(v >= 100 ? gold : v > 0 ? sage : bg);
                c.drawRoundRect(new RectF(x, bottomY - barH, x + barW, bottomY), 6, 6, p);
            }
        } catch (Exception ignored) {}
    }

    private static String ellipsize(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, Math.max(1, max - 1)) + "…";
    }
}
