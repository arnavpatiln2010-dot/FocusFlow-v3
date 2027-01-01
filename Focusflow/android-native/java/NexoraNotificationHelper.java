package com.nexora.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import androidx.core.app.NotificationCompat;

public class NexoraNotificationHelper {
    public static final String CHANNEL_ID = "nexora_reminders";
    public static final String STUDY_CHANNEL_ID = "nexora_study_live";
    public static final int ONGOING_STUDY_ID = 2099;

    public static void ensureChannel(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = ctx.getSystemService(NotificationManager.class);
            if (nm == null) return;
            NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "Nexora Reminders", NotificationManager.IMPORTANCE_HIGH);
            nm.createNotificationChannel(ch);

            NotificationChannel studyCh = new NotificationChannel(STUDY_CHANNEL_ID, "Nexora Live Study Timer", NotificationManager.IMPORTANCE_LOW);
            nm.createNotificationChannel(studyCh);
        }
    }

    public static void schedule(Context ctx, int id, String title, String body, long triggerAtMs, String taskId, String category) {
        ensureChannel(ctx);
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        Intent i = new Intent(ctx, NexoraActionReceiver.class);
        i.setAction(NexoraActionReceiver.ACTION_FIRE);
        i.putExtra("id", id);
        i.putExtra("title", title);
        i.putExtra("body", body);
        i.putExtra("taskId", taskId);
        i.putExtra("category", category);

        PendingIntent pi = PendingIntent.getBroadcast(ctx, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
        } else {
            am.set(AlarmManager.RTC_WAKEUP, triggerAtMs, pi);
        }
    }

    public static void cancel(Context ctx, int id) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent i = new Intent(ctx, NexoraActionReceiver.class);
        i.setAction(NexoraActionReceiver.ACTION_FIRE);
        PendingIntent pi = PendingIntent.getBroadcast(ctx, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        am.cancel(pi);
    }

    public static void showOngoingStudy(Context ctx, String title, String body) {
        ensureChannel(ctx);
        int accent = NexoraWidgetHelper.getActiveAccent(ctx);
        String brand = NexoraWidgetHelper.getBadgeLabel(NexoraWidgetHelper.getActiveConcept(ctx));

        Intent openIntent = new Intent(ctx, MainActivity.class);
        openIntent.putExtra("nxAction", "go_study");
        openIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent openPi = PendingIntent.getActivity(ctx, 811, openIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Intent pauseIntent = new Intent(ctx, NexoraActionReceiver.class);
        pauseIntent.setAction(NexoraActionReceiver.ACTION_STUDY_PAUSE);
        PendingIntent pausePi = PendingIntent.getBroadcast(ctx, 812, pauseIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Intent finishIntent = new Intent(ctx, NexoraActionReceiver.class);
        finishIntent.setAction(NexoraActionReceiver.ACTION_STUDY_FINISH);
        PendingIntent finishPi = PendingIntent.getBroadcast(ctx, 813, finishIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, STUDY_CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setColor(accent)
            .setContentTitle(brand + " • " + title)
            .setContentText(body)
            .setContentIntent(openPi)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .addAction(android.R.drawable.ic_media_pause, "Pause", pausePi)
            .addAction(android.R.drawable.checkbox_on_background, "Finish", finishPi);

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(ONGOING_STUDY_ID, builder.build());
    }

    public static void clearOngoingStudy(Context ctx) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(ONGOING_STUDY_ID);
    }
}
