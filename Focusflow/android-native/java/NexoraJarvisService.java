package com.nexora.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.graphics.PixelFormat;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.WindowManager;
import androidx.core.app.NotificationCompat;
import java.util.Locale;

/**
 * Permanent J.A.R.V.I.S. Study Companion Foreground Service:
 * - Sticky notification with Mute / Pause / Stop controls
 * - TYPE_APPLICATION_OVERLAY (FLAG_NOT_TOUCHABLE | FLAG_NOT_FOCUSABLE) edge glow
 * - Offline TextToSpeech with AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK + Self-Echo Guard
 */
public class NexoraJarvisService extends Service {
    public static final String CHANNEL_ID = "nexora_jarvis_fgs";
    public static final int NOTIF_ID = 7701;
    public static final String ACTION_MUTE = "com.nexora.app.JARVIS_MUTE";
    public static final String ACTION_PAUSE = "com.nexora.app.JARVIS_PAUSE";
    public static final String ACTION_STOP = "com.nexora.app.JARVIS_STOP";
    public static final String ACTION_EDGE_UPDATE = "com.nexora.app.EDGE_UPDATE";

    private WindowManager wm;
    private NexoraEdgeGlowView edgeView;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private boolean muted = false;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    @Override
    public void onCreate() {
        super.onCreate();
        ensureChannel();
        initTts();
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "J.A.R.V.I.S. Study Companion", NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false);
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    private void initTts() {
        tts = new TextToSpeech(this, status -> {
            if (status == TextToSpeech.SUCCESS) {
                ttsReady = true;
                tts.setLanguage(new Locale("en", "IN"));
            }
        });
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String utteranceId) {}
            @Override public void onDone(String utteranceId) { abandonDuckFocus(); }
            @Override public void onError(String utteranceId) { abandonDuckFocus(); }
        });
    }

    private AudioFocusRequest focusRequest;
    private void requestDuckFocus() {
        try {
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                    .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANT).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                    .build();
                am.requestAudioFocus(focusRequest);
            } else {
                am.requestAudioFocus(null, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK);
            }
        } catch (Throwable ignored) {}
    }

    private void abandonDuckFocus() {
        try {
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && focusRequest != null) {
                am.abandonAudioFocusRequest(focusRequest);
            }
        } catch (Throwable ignored) {}
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null) {
            String act = intent.getAction();
            if (ACTION_STOP.equals(act)) {
                NexoraAccessibilityService.abortActiveMacro();
                removeEdgeOverlay();
                stopForeground(true);
                stopSelf();
                return START_NOT_STICKY;
            }
            if (ACTION_MUTE.equals(act)) {
                muted = !muted;
                if (muted && tts != null) tts.stop();
            }
            if (ACTION_EDGE_UPDATE.equals(act)) {
                boolean active = intent.getBooleanExtra("active", false);
                String mood = intent.getStringExtra("mood");
                boolean speaking = intent.getBooleanExtra("speaking", false);
                boolean listening = intent.getBooleanExtra("listening", false);
                if (active) showEdgeOverlay(mood, speaking, listening);
                else removeEdgeOverlay();
            }
        }

        String title = intent != null && intent.getStringExtra("title") != null ? intent.getStringExtra("title") : "J.A.R.V.I.S. Study Companion";
        String body = intent != null && intent.getStringExtra("body") != null ? intent.getStringExtra("body") : "Focus telemetry & edge-glow active";
        startForeground(NOTIF_ID, buildNotification(title, body));
        return START_STICKY;
    }

    private Notification buildNotification(String title, String body) {
        PendingIntent openPi = PendingIntent.getActivity(this, 10, new Intent(this, MainActivity.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent mutePi = PendingIntent.getService(this, 11, new Intent(this, NexoraJarvisService.class).setAction(ACTION_MUTE), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent pausePi = PendingIntent.getBroadcast(this, 12, new Intent(this, NexoraActionReceiver.class).setAction(NexoraActionReceiver.ACTION_STUDY_PAUSE), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent stopPi = PendingIntent.getService(this, 13, new Intent(this, NexoraJarvisService.class).setAction(ACTION_STOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentTitle(title)
            .setContentText(body)
            .setContentIntent(openPi)
            .setOngoing(true)
            .addAction(0, muted ? "Unmute" : "Mute", mutePi)
            .addAction(0, "Pause", pausePi)
            .addAction(0, "Stop", stopPi)
            .build();
    }

    private void showEdgeOverlay(String mood, boolean speaking, boolean listening) {
        mainHandler.post(() -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(this)) return;
            if (wm == null) wm = (WindowManager) getSystemService(WINDOW_SERVICE);
            if (wm == null) return;
            if (edgeView == null) {
                edgeView = new NexoraEdgeGlowView(this);
                int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                    ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                    : WindowManager.LayoutParams.TYPE_PHONE;
                WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                    WindowManager.LayoutParams.MATCH_PARENT,
                    WindowManager.LayoutParams.MATCH_PARENT,
                    type,
                    WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
                        | WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                    PixelFormat.TRANSLUCENT
                );
                try {
                    wm.addView(edgeView, lp);
                    edgeView.start();
                } catch (Throwable ignored) {
                    edgeView = null;
                }
            }
            if (edgeView != null) edgeView.updateState(mood, speaking, listening);
        });
    }

    private void removeEdgeOverlay() {
        mainHandler.post(() -> {
            if (edgeView != null && wm != null) {
                edgeView.stop();
                try { wm.removeView(edgeView); } catch (Throwable ignored) {}
                edgeView = null;
            }
        });
    }

    @Override
    public void onDestroy() {
        removeEdgeOverlay();
        if (tts != null) {
            try { tts.stop(); tts.shutdown(); } catch (Throwable ignored) {}
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}
