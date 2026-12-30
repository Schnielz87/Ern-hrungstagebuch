"""Verify the actual signed release, exclusively on an ephemeral CI emulator."""
import os
import re
import subprocess
import time
import xml.etree.ElementTree as ET
from pathlib import Path

PACKAGE = "de.lorenz.ernaehrungstagebuch"
APK = "Ernaehrungstagebuch.apk"


def adb(*args, check=True):
    return subprocess.run(["adb", *args], stdout=subprocess.PIPE,
                          check=check, timeout=100).stdout


def install(apk=APK):
    result = adb("install", "-r", apk).decode()
    print(result, flush=True)
    assert "Success" in result
    print(adb("shell", "am", "start", "-W", "-n", PACKAGE+"/.MainActivity").decode(), flush=True)
    time.sleep(3)


def wait_for(label=None, edit=False):
    for _ in range(10):
        adb("shell", "uiautomator", "dump", "/sdcard/smoke.xml", check=False)
        xml = adb("exec-out", "cat", "/sdcard/smoke.xml", check=False)
        Path("smoke.xml").write_bytes(xml)
        try:
            root = ET.fromstring(xml)
        except ET.ParseError:
            time.sleep(1)
            continue
        # Android's launcher may be slow during the first boot of a fresh AVD.
        # Only dismiss a Quickstep warning, never ignore a crash of this app.
        nodes = list(root.iter("node"))
        if any(n.get("resource-id") == "android:id/alertTitle" and
               n.get("text", "").startswith("Quickstep") for n in nodes):
            close = next((n for n in nodes if n.get("resource-id") == "android:id/aerr_close"), None)
            if close is not None:
                tap(close)
                continue
        for node in nodes:
            if node.get("package") != PACKAGE:
                continue
            if edit and node.get("resource-id", "").split("/")[-1] == "food":
                return node
            if (edit and node.get("class") == "android.widget.EditText" and
                    (not node.get("text") or "Haferflocken" in node.get("text", ""))):
                return node
            if label == "Frühstück" and "fotografieren" in (node.get("text", "")+node.get("content-desc", "")):
                continue
            if label and any(label in node.get(k, "") for k in ("text", "content-desc")):
                print("UI:", label, flush=True)
                return node
        time.sleep(1)
    raise RuntimeError("UI fehlt: " + (label or "Lebensmittel"))


def tap(node):
    x, y, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds")))
    adb("shell", "input", "tap", str((x+x2)//2), str((y+y2)//2))
    time.sleep(1)


if __name__ == "__main__":
    if os.getenv("GITHUB_ACTIONS") != "true" or adb("shell", "getprop", "ro.kernel.qemu").strip() != b"1":
        raise RuntimeError("Nur auf dem CI-Emulator ausführen")
    try:
        adb("shell", "input", "keyevent", "82")
        # Give the first-boot tasks and virtual home screen time to settle.
        time.sleep(10)
        # Test a genuine local upgrade without an online update prompt in v1.0.0.
        adb("shell", "cmd", "connectivity", "airplane-mode", "enable", check=False)
        adb("shell", "svc", "wifi", "disable", check=False)
        adb("shell", "svc", "data", "disable", check=False)
        install("previous.apk")
        tap(wait_for("Frühstück"))
        tap(wait_for(edit=True))
        adb("shell", "input", "text", "Testapfel")
        time.sleep(1)
        if "mInputShown=true" in adb("shell", "dumpsys", "input_method").decode():
            adb("shell", "input", "keyevent", "4")
        tap(wait_for("Eintrag speichern"))
        wait_for("Testapfel")
        adb("shell", "am", "force-stop", PACKAGE)
        install("before-replay.apk")
        wait_for("Hey Gina")
        wait_for("draußen bleiben")
        tap(wait_for("Schließen und zum Tagebuch"))
        wait_for("Testapfel")
        adb("shell", "am", "force-stop", PACKAGE)
        install()
        wait_for("Hallo Gina")
        tap(wait_for("Einstellungen und Updates"))
        tap(wait_for("Heutige Nachricht"))
        wait_for("Hallo Gina")
        wait_for("draußen bleiben")
        tap(wait_for("Zurück zu den Einstellungen"))
        wait_for("Heutige Nachricht")
        adb("shell", "input", "keyevent", "4")
        wait_for("Hallo Gina")
        print("OK: 1.3.1 greeting reopened from settings after updating", flush=True)
        wait_for("Testapfel")
        adb("shell", "am", "force-stop", PACKAGE)
        adb("shell", "am", "start", "-W", "-n", PACKAGE+"/.MainActivity")
        time.sleep(3)
        scheduled = adb("shell", "dumpsys", "jobscheduler", PACKAGE).decode()
        if PACKAGE + "/.UpdateJob" not in scheduled and PACKAGE + "/" + PACKAGE + ".UpdateJob" not in scheduled:
            scheduled = adb("shell", "dumpsys", "jobscheduler").decode()
        assert PACKAGE in scheduled and "UpdateJob" in scheduled, "Missing Android update job"
        print("OK: signed APK registered Android background job", flush=True)
        tap(wait_for("Testapfel"))
        tap(wait_for("Hinzufügen"))
        wait_for("Produkt 2")
        print("OK: v1.0.0 entry preserved through v1.3.1, personal title, daily greeting, same-day restart and product tabs verified")
    except Exception:
        Path("smoke.png").write_bytes(adb("exec-out", "screencap", "-p", check=False))
        Path("crash.log").write_bytes(adb("logcat", "-d", "-b", "crash", check=False))
        raise
