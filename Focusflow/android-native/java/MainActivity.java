package com.nexora.app;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.widget.Toast;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private boolean doubleBackToExitPressedOnce = false;
    private final Handler backHandler = new Handler(Looper.getMainLooper());

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NexoraNativePlugin.class);
        super.onCreate(savedInstanceState);
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
                @Override
                public void onPermissionRequest(final PermissionRequest request) {
                    runOnUiThread(() -> {
                        if (request == null) return;
                        boolean micOk = ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
                        boolean camOk = ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
                        java.util.List<String> granted = new java.util.ArrayList<>();
                        for (String res : request.getResources()) {
                            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res) && micOk) granted.add(res);
                            else if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res) && camOk) granted.add(res);
                        }
                        if (!granted.isEmpty()) {
                            request.grant(granted.toArray(new String[0]));
                        } else {
                            super.onPermissionRequest(request);
                        }
                    });
                }
            });
        }
        handleIntentExtras(getIntent(), true);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntentExtras(intent, false);
    }

    private void handleIntentExtras(Intent intent, boolean isColdStart) {
        if (intent == null) return;
        String taskId = intent.getStringExtra("completedTaskId");
        String nxAction = intent.getStringExtra("nxAction");
        if (nxAction == null || nxAction.isEmpty()) {
            nxAction = intent.getStringExtra("ffAction");
        }

        if (isColdStart) {
            NexoraNativePlugin.setPendingLaunch(nxAction, taskId);
            return;
        }

        if (getBridge() == null) return;

        if (taskId != null && !taskId.isEmpty()) {
            getBridge().triggerWindowJSEvent("nx-native-task-complete", "{ \"taskId\": " + JSONObject.quote(taskId) + " }");
        }

        if (nxAction != null && !nxAction.isEmpty()) {
            getBridge().triggerWindowJSEvent("nx-native-action", "{ \"action\": " + JSONObject.quote(nxAction) + " }");
        }
    }

    @Override
    public void onBackPressed() {
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().triggerWindowJSEvent("nx-hardware-back-pressed", "{}");
            // Safety timeout: If JS doesn't consume back event within 350ms, handle double-back natively
            backHandler.postDelayed(() -> {
                if (doubleBackToExitPressedOnce) {
                    finish();
                }
            }, 350);
        } else {
            handleNativeDoubleBack();
        }
    }

    public void handleNativeDoubleBack() {
        if (doubleBackToExitPressedOnce) {
            finish();
            return;
        }
        this.doubleBackToExitPressedOnce = true;
        Toast.makeText(this, "Press back again to exit Nexora", Toast.LENGTH_SHORT).show();
        backHandler.postDelayed(() -> doubleBackToExitPressedOnce = false, 2000);
    }
}
