package com.nexora.app;

import android.app.PendingIntent;
import android.content.Intent;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

public class NexoraTileService extends TileService {
    @Override
    public void onStartListening() {
        super.onStartListening();
        Tile tile = getQsTile();
        if (tile == null) return;
        boolean shieldActive = getSharedPreferences(NexoraNativePlugin.SHIELD_PREFS, MODE_PRIVATE).getBoolean("active", false);
        tile.setState(shieldActive ? Tile.STATE_ACTIVE : Tile.STATE_INACTIVE);
        tile.setLabel("Nexora");
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            tile.setSubtitle(shieldActive ? "Shield Active" : "Tap to Focus");
        }
        tile.updateTile();
    }

    @Override
    public void onClick() {
        super.onClick();
        Intent launch = new Intent(this, MainActivity.class);
        launch.putExtra("nxAction", "start_focus");
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        try {
            if (Build.VERSION.SDK_INT >= 34) {
                PendingIntent pi = PendingIntent.getActivity(
                    this, 701, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );
                TileService.class.getMethod("startActivityAndCollapse", PendingIntent.class).invoke(this, pi);
                return;
            }
        } catch (Exception ignored) {}
        startActivityAndCollapse(launch);
    }
}
