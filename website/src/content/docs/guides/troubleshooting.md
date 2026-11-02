---
title: Troubleshooting
description: Fixes for the common setup problems.
sidebar:
  order: 4
---

Run `npx -y moreplay doctor` first; it names most problems and how to fix them.

**No device found, or the device is "unauthorized"**
: Unplug and replug the phone, then tap **Allow** on the USB debugging prompt. If no prompt
  shows, turn USB debugging off and on again.

**Taps do nothing on a Xiaomi, Redmi or POCO phone**
: Turn on **USB debugging (Security settings)** in Developer options, then reboot the phone.

**"another tool holds the UiAutomation connection"**
: Only one automation tool can control the phone at a time. Close Appium, Maestro,
  uiautomator2 or mobile-mcp first.

**"device busy"**
: A `moreplay run` is replaying on that phone. Wait for it to finish.

**Several phones connected**
: Pick one with `ANDROID_SERIAL=<serial>` (see `adb devices`).

**A tap hits the wrong element**
: Short or numeric text matches any label that contains it when the exact one is not on screen
  yet: `tap: "1"` can hit `Order 1000`. Use `"/^1$/"`, or `wait_for` the screen first. See
  [selectors](../../reference/selectors/).

Still stuck? [Open an issue](https://github.com/JastinXyz/moreplay/issues) with the `doctor`
output, the phone model and the Android version.
