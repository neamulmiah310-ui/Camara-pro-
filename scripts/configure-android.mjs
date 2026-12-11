import fs from 'node:fs';
import path from 'node:path';

const manifestPath = path.resolve('android/app/src/main/AndroidManifest.xml');
const mainActivityPath = path.resolve(
  'android/app/src/main/java/com/procam1080/camera/MainActivity.java'
);

if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');

  const permissions = [
    '<uses-permission android:name="android.permission.CAMERA" />',
    '<uses-permission android:name="android.permission.RECORD_AUDIO" />',
    '<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />',
    '<uses-permission android:name="android.permission.FLASHLIGHT" />',
    '<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="28" />',
    '<uses-feature android:name="android.hardware.camera" android:required="false" />',
    '<uses-feature android:name="android.hardware.camera.autofocus" android:required="false" />',
    '<uses-feature android:name="android.hardware.camera.flash" android:required="false" />',
  ];

  const missing = permissions.filter((line) => !manifest.includes(line));
  if (missing.length > 0) {
    manifest = manifest.replace(
      '<application',
      `${missing.join('\n    ')}\n\n    <application`
    );
  }

  if (!manifest.includes('android:screenOrientation')) {
    manifest = manifest.replace(
      '<activity',
      '<activity\n            android:screenOrientation="portrait"'
    );
  }

  fs.writeFileSync(manifestPath, manifest, 'utf8');
  console.log('Updated AndroidManifest.xml with camera, audio, and flashlight permissions.');
} else {
  console.warn('AndroidManifest.xml not found at:', manifestPath);
}

if (fs.existsSync(mainActivityPath)) {
  const activityCode = `package com.procam1080.camera;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Bundle;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import java.util.ArrayList;
import java.util.List;

public class MainActivity extends BridgeActivity {
    private static final int CAMERA_AUDIO_PERMISSION_CODE = 1080;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestCameraAndAudioPermissions();
    }

    private void requestCameraAndAudioPermissions() {
        String[] required = new String[] {
            Manifest.permission.CAMERA,
            Manifest.permission.RECORD_AUDIO
        };
        List<String> needed = new ArrayList<>();
        for (String perm : required) {
            if (ContextCompat.checkSelfPermission(this, perm) != PackageManager.PERMISSION_GRANTED) {
                needed.add(perm);
            }
        }
        if (!needed.isEmpty()) {
            ActivityCompat.requestPermissions(
                this,
                needed.toArray(new String[0]),
                CAMERA_AUDIO_PERMISSION_CODE
            );
        }
    }
}
`;
  fs.writeFileSync(mainActivityPath, activityCode, 'utf8');
  console.log('Updated MainActivity.java with runtime camera/audio permissions.');
} else {
  console.warn('MainActivity.java not found at:', mainActivityPath);
}
