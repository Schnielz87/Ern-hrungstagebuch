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


def install():
    result = adb("install", "-r", APK).decode()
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
        for node in root.iter("node"):
            if node.get("package") != PACKAGE:
                continue
            if (edit and node.get("class") == "android.widget.EditText" and
                    (not node.get("text") or "Haferflocken" in node.get("text", ""))):
                return node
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
        install()
        tap(wait_for("Frühstück hinzufügen"))
        tap(wait_for(edit=True))
        adb("shell", "input", "text", "Testapfel")
        time.sleep(1)
        if "mInputShown=true" in adb("shell", "dumpsys", "input_method").decode():
            adb("shell", "input", "keyevent", "4")
        tap(wait_for("Eintrag speichern"))
        wait_for("Testapfel")
        adb("shell", "am", "force-stop", PACKAGE)
        install()
        wait_for("Testapfel")
        print("OK: signed APK launch, manual entry and data after reinstall with -r")
    except Exception:
        Path("smoke.png").write_bytes(adb("exec-out", "screencap", "-p", check=False))
        Path("crash.log").write_bytes(adb("logcat", "-d", "-b", "crash", check=False))
        raise
