package com.yoyodev.checklist;

import android.app.Instrumentation;
import android.app.UiAutomation;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.os.Bundle;
import android.os.ParcelFileDescriptor;
import android.os.SystemClock;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;
import java.io.FileInputStream;
import java.nio.charset.StandardCharsets;

public class TalkBackFocusInstrumentation extends Instrumentation {
  private boolean naturalNavigation;

  @Override public void onCreate(Bundle arguments) {
    super.onCreate(arguments);
    naturalNavigation = arguments != null && "true".equals(arguments.getString("naturalNavigation"));
    start();
  }

  @Override public void onStart() {
    Bundle result = new Bundle();
    UiAutomation automation = null;
    try {
      automation = getUiAutomation(UiAutomation.FLAG_DONT_SUPPRESS_ACCESSIBILITY_SERVICES);
      AccessibilityServiceInfo info = automation.getServiceInfo();
      info.flags |= AccessibilityServiceInfo.FLAG_RETRIEVE_INTERACTIVE_WINDOWS;
      automation.setServiceInfo(info);
      String pid = shell(automation, "pidof com.google.android.marvin.talkback").trim();
      require(!pid.isEmpty(), "TalkBack is not running");
      android.content.Intent launch = new android.content.Intent();
      launch.setClassName("com.yoyodev.personalpasswordapp.demo", "com.yoyodev.personalpasswordapp.demo.MainActivity");
      launch.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
      getTargetContext().startActivity(launch);
      AccessibilityNodeInfo root = demoRoot(automation);
      require(root != null && "com.yoyodev.personalpasswordapp.demo".contentEquals(root.getPackageName()), "Synthetic demo must be foreground");
      AccessibilityNodeInfo menu = find(root, "Signed-in account", true);
      long readyDeadline = SystemClock.uptimeMillis() + 10000;
      while (menu == null && find(root, "Signed in as fixture@example.invalid", false) == null && SystemClock.uptimeMillis() < readyDeadline) {
        SystemClock.sleep(100);
        root = demoRoot(automation);
        menu = find(root, "Signed-in account", true);
      }
      if (menu != null) {
        require(menu.performAction(AccessibilityNodeInfo.ACTION_CLICK), "Synthetic Account navigation rejected");
        long deadline = SystemClock.uptimeMillis() + 10000;
        do {
          root = demoRoot(automation);
          if (find(root, "Signed in as fixture@example.invalid", false) != null) break;
          SystemClock.sleep(100);
        } while (SystemClock.uptimeMillis() < deadline);
      }
      require(find(root, "Signed in as fixture@example.invalid", false) != null, "Synthetic Account must be visible");
      String[] controls = {"Account authenticator", "Account devices", "Sign out and lock vault", "Back to vault"};
      if (naturalNavigation) {
        AccessibilityNodeInfo initial = find(root, controls[0], true);
        require(initial != null, "Missing synthetic control: " + controls[0]);
        require(initial.performAction(AccessibilityNodeInfo.ACTION_ACCESSIBILITY_FOCUS), "Initial focus rejected");
        Bundle ready = new Bundle();
        ready.putString("navigation", "ready");
        sendStatus(0, ready);
        int next = 1;
        String previous = controls[0];
        long deadline = SystemClock.uptimeMillis() + 30000;
        while (next < controls.length && SystemClock.uptimeMillis() < deadline) {
          AccessibilityNodeInfo focused = demoRoot(automation).findFocus(AccessibilityNodeInfo.FOCUS_ACCESSIBILITY);
          CharSequence description = focused == null ? null : focused.getContentDescription();
          String label = description == null ? "" : description.toString();
          if (!label.equals(previous)) {
            Bundle observation = new Bundle();
            observation.putString("navigationFocus", label);
            sendStatus(0, observation);
            previous = label;
          }
          if (controls[next].equals(label)) next++;
          SystemClock.sleep(100);
        }
        if (next < controls.length) throw new AssertionError("Natural navigation did not reach: " + controls[next]);
      } else {
        for (String label : controls) {
          root = demoRoot(automation);
          AccessibilityNodeInfo node = find(root, label, true);
          require(node != null, "Missing synthetic control: " + label);
          require(node.performAction(AccessibilityNodeInfo.ACTION_ACCESSIBILITY_FOCUS), "Focus action rejected: " + label);
          SystemClock.sleep(500);
          AccessibilityNodeInfo focused = demoRoot(automation).findFocus(AccessibilityNodeInfo.FOCUS_ACCESSIBILITY);
          require(focused != null && label.contentEquals(focused.getContentDescription()), "Focus did not reach: " + label);
          Bundle observation = new Bundle();
          observation.putString("focusedControl", label);
          sendStatus(0, observation);
        }
      }
      require(pid.equals(shell(automation, "pidof com.google.android.marvin.talkback").trim()), "TalkBack restarted during inspection");
      require(shell(automation, "dumpsys accessibility").contains("Bound services:{Service[label=TalkBack"), "TalkBack is not bound");
      result.putString("result", naturalNavigation ? "PASS: natural navigation reached Account controls in order; TalkBack process retained" : "PASS: four programmatic focus actions; TalkBack process retained");
      finish(android.app.Activity.RESULT_OK, result);
    } catch (Throwable error) {
      result.putString("result", "FAIL: " + error.getMessage());
      finish(android.app.Activity.RESULT_CANCELED, result);
    }
  }

  private AccessibilityNodeInfo find(AccessibilityNodeInfo node, String value, boolean description) {
    if (node == null) return null;
    CharSequence candidate = description ? node.getContentDescription() : node.getText();
    if (candidate != null && value.contentEquals(candidate)) return node;
    for (int i = 0; i < node.getChildCount(); i++) {
      AccessibilityNodeInfo found = find(node.getChild(i), value, description);
      if (found != null) return found;
    }
    return null;
  }

  private AccessibilityNodeInfo demoRoot(UiAutomation automation) {
    long deadline = SystemClock.uptimeMillis() + 10000;
    do {
      for (AccessibilityWindowInfo window : automation.getWindows()) {
        AccessibilityNodeInfo root = window.getRoot();
        if (root != null && "com.yoyodev.personalpasswordapp.demo".contentEquals(root.getPackageName())) return root;
      }
      SystemClock.sleep(100);
    } while (SystemClock.uptimeMillis() < deadline);
    throw new AssertionError("Synthetic app window unavailable");
  }

  private String shell(UiAutomation automation, String command) throws Exception {
    try (ParcelFileDescriptor descriptor = automation.executeShellCommand(command);
         FileInputStream stream = new FileInputStream(descriptor.getFileDescriptor())) {
      return new String(stream.readAllBytes(), StandardCharsets.UTF_8);
    }
  }

  private void require(boolean value, String message) {
    if (!value) throw new AssertionError(message);
  }
}
