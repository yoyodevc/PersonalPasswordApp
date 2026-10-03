package com.yoyodev.checklist.clipboard;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipDescription;
import android.content.ClipboardManager;
import android.os.Bundle;
import android.os.PersistableBundle;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

public class ClipboardPreviewActivity extends Activity {
  private ClipboardManager clipboard;
  private TextView status;

  @Override public void onCreate(Bundle state) {
    super.onCreate(state);
    clipboard = getSystemService(ClipboardManager.class);
    LinearLayout layout = new LinearLayout(this);
    layout.setOrientation(LinearLayout.VERTICAL);
    layout.setPadding(32, 80, 32, 32);
    TextView title = new TextView(this);
    title.setText("Synthetic clipboard preview control");
    layout.addView(title);
    status = new TextView(this);
    layout.addView(status);
    Button ordinary = new Button(this);
    ordinary.setText("Copy ordinary control");
    ordinary.setOnClickListener(view -> copy(false));
    layout.addView(ordinary);
    Button sensitive = new Button(this);
    sensitive.setText("Copy sensitive control");
    sensitive.setOnClickListener(view -> copy(true));
    layout.addView(sensitive);
    Button clear = new Button(this);
    clear.setText("Clear clipboard");
    clear.setOnClickListener(view -> { clipboard.clearPrimaryClip(); updateStatus(); });
    layout.addView(clear);
    setContentView(layout);
    updateStatus();
  }

  private void copy(boolean sensitive) {
    ClipData clip = ClipData.newPlainText("Synthetic control", sensitive ? "PreviewSensitiveOctober3" : "PreviewControlOctober3");
    if (sensitive) {
      PersistableBundle extras = new PersistableBundle();
      extras.putBoolean(ClipDescription.EXTRA_IS_SENSITIVE, true);
      clip.getDescription().setExtras(extras);
    }
    clipboard.setPrimaryClip(clip);
    updateStatus();
  }

  private void updateStatus() {
    ClipDescription description = clipboard.getPrimaryClipDescription();
    boolean sensitive = description != null && description.getExtras() != null && description.getExtras().getBoolean(ClipDescription.EXTRA_IS_SENSITIVE);
    status.setText(description == null ? "Clipboard empty" : "Clipboard sensitive: " + sensitive);
  }
}
