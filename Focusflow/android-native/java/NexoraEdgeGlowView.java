package com.nexora.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Shader;
import android.os.Handler;
import android.os.Looper;
import android.view.View;

/**
 * Lightweight native Canvas edge-glow aura for TYPE_APPLICATION_OVERLAY.
 * Zero second WebView — keeps RAM < 5MB and Adreno 619 locked at 60fps.
 */
public class NexoraEdgeGlowView extends View {
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path bottomPath = new Path();
    private final Handler handler = new Handler(Looper.getMainLooper());
    private boolean running = false;
    private String mood = "teal";
    private boolean speaking = false;
    private boolean listening = false;
    private float phase = 0f;

    private final Runnable ticker = new Runnable() {
        @Override
        public void run() {
            if (!running) return;
            phase += (speaking || listening) ? 0.14f : 0.04f;
            invalidate();
            long delay = (speaking || listening) ? 16L : 66L; // 60fps active, 15fps idle
            handler.postDelayed(this, delay);
        }
    };

    public NexoraEdgeGlowView(Context ctx) {
        super(ctx);
        setLayerType(LAYER_TYPE_HARDWARE, null);
    }

    public void updateState(String newMood, boolean isSpeaking, boolean isListening) {
        this.mood = newMood != null ? newMood : "teal";
        this.speaking = isSpeaking;
        this.listening = isListening;
    }

    public void start() {
        if (running) return;
        running = true;
        handler.post(ticker);
    }

    public void stop() {
        running = false;
        handler.removeCallbacks(ticker);
    }

    private int moodColor(int alpha) {
        switch (mood) {
            case "amber":  return Color.argb(alpha, 245, 158, 11);
            case "violet": return Color.argb(alpha, 167, 139, 250);
            case "coral":  return Color.argb(alpha, 251, 113, 133);
            default:       return Color.argb(alpha, 45, 212, 191);
        }
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        int w = getWidth();
        int h = getHeight();
        if (w <= 0 || h <= 0) return;

        float breath = 0.5f + 0.5f * (float) Math.sin(phase);
        float activeBoost = (speaking || listening) ? 1.0f : 0.45f;
        int edgeAlpha = Math.round((70 + breath * 55) * activeBoost);

        // Bottom reactive wave
        float botH = 38f + breath * (listening ? 42f : 18f);
        paint.setShader(new LinearGradient(0, h, 0, h - botH, moodColor(edgeAlpha), Color.TRANSPARENT, Shader.TileMode.CLAMP));
        bottomPath.reset();
        bottomPath.moveTo(0, h);
        for (int x = 0; x <= w; x += 32) {
            float wave = (float) Math.sin(x * 0.02f + phase * 2.1f) * (listening ? 16f : 5f);
            bottomPath.lineTo(x, h - botH * 0.55f + wave);
        }
        bottomPath.lineTo(w, h);
        bottomPath.close();
        canvas.drawPath(bottomPath, paint);

        // Top pulse
        float topH = 26f + (speaking ? 28f : 12f) * breath;
        paint.setShader(new LinearGradient(0, 0, 0, topH, moodColor(edgeAlpha), Color.TRANSPARENT, Shader.TileMode.CLAMP));
        canvas.drawRect(0, 0, w, topH, paint);

        // Left & Right edge aura
        float sideW = 14f + (speaking ? 14f : 6f) * breath;
        paint.setShader(new LinearGradient(0, 0, sideW, 0, moodColor(edgeAlpha / 2), Color.TRANSPARENT, Shader.TileMode.CLAMP));
        canvas.drawRect(0, 0, sideW, h, paint);
        paint.setShader(new LinearGradient(w, 0, w - sideW, 0, moodColor(edgeAlpha / 2), Color.TRANSPARENT, Shader.TileMode.CLAMP));
        canvas.drawRect(w - sideW, 0, w, h, paint);
        paint.setShader(null);
    }
}
