package com.nexora.app;

import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import androidx.core.app.NotificationCompat;

public class NexoraActionReceiver extends BroadcastReceiver {
    public static final String ACTION_FIRE = "com.nexora.app.FIRE_REMINDER";
    public static final String ACTION_MARK_DONE = "com.nexora.app.MARK_DONE";
    public static final String ACTION_STUDY_PAUSE = "com.nexora.app.STUDY_PAUSE";
    public static final String ACTION_STUDY_FINISH = "com.nexora.app.STUDY_FINISH";

    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        int id = intent.getIntExtra("id", 101);
        String taskId = intent.getStringExtra("taskId");

        if (ACTION_MARK_DONE.equals(action)) {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(id);
            Intent launch = new Intent(ctx, MainActivity.class);
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            launch.putExtra("completedTaskId", taskId);
            ctx.startActivity(launch);
            return;
        }

        if (ACTION_STUDY_PAUSE.equals(action) || ACTION_STUDY_FINISH.equals(action)) {
            Intent launch = new Intent(ctx, MainActivity.class);
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            launch.putExtra("nxAction", ACTION_STUDY_PAUSE.equals(action) ? "study_pause" : "study_finish");
            ctx.startActivity(launch);
            return;
        }

        NexoraNotificationHelper.ensureChannel(ctx);
        String title = intent.getStringExtra("title");
        String body = intent.getStringExtra("body");

        Intent openIntent = new Intent(ctx, MainActivity.class);
        openIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPi = PendingIntent.getActivity(
            ctx, id, openIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, NexoraNotificationHelper.CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setColor(Color.parseColor("#8CE0C1"))
            .setContentTitle(title != null ? title : "Nexora")
            .setContentText(body != null ? body : "")
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body != null ? body : ""))
            .setContentIntent(openPi)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH);

        if (taskId != null && !taskId.isEmpty()) {
            Intent doneIntent = new Intent(ctx, NexoraActionReceiver.class);
            doneIntent.setAction(ACTION_MARK_DONE);
            doneIntent.putExtra("id", id);
            doneIntent.putExtra("taskId", taskId);
            PendingIntent donePi = PendingIntent.getBroadcast(
                ctx, id + 50000, doneIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            builder.addAction(android.R.drawable.checkbox_on_background, "Mark Done", donePi);
        }

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(id, builder.build());
    }
}
