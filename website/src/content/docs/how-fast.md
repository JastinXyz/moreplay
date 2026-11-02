---
title: How fast
description: moreplay against mobile-mcp and plain adb, in time and in what the model reads.
---

Reading the screen is about **40x faster** than mobile-mcp and **70x faster** than
`uiautomator dump`, and the model reads about **9x less**, both per screen and in tool
definitions on every request.

Measured on one phone (Android 14, HyperOS), home screen, October 2026. Both MCP servers were
timed end to end from an MCP client on the laptop. Method and raw numbers:
[`spike/RESULTS.md`](https://github.com/JastinXyz/moreplay/blob/main/spike/RESULTS.md).

## Speed

Lower is better.

| | moreplay | mobile-mcp 1.0.14 | plain adb |
|---|---|---|---|
| Read the screen | **34-65 ms** | 1.6-2.5 s | 2.9-3.6 s |
| First read (starts the agent) | **1.3-4 s** | 4.7 s | 2.9-3.6 s |
| Tap x,y | **77-94 ms** | 115-309 ms¹ | 184 ms |
| Screenshot | **150-170 ms** to a file | 0.3-0.6 s, sent to the model | 1.1-1.4 s to a file |

## What the model reads

| | moreplay | mobile-mcp 1.0.14 | plain adb |
|---|---|---|---|
| One screen as text | **1-2 KB** | 14 KB | 54 KB XML |
| Tool definitions, every request | **~850 tokens** (4 tools) | ~7.5k tokens (34 tools) | n/a |
| A screenshot | **a file path** (the image only with `show: true`) | a ~47 KB JPEG every time | n/a |

¹ mobilecli 1.0.21, mobile-mcp's device layer, timed per CLI call. mobilecli also keeps an
on-device server, but it waits for the screen to settle (up to 2 s) before every read. Plain adb
means `uiautomator dump`, `input tap` and `screencap`.

## Why

A small Java agent runs on the phone through `app_process` (no APK install) and holds one
UiAutomation connection, so each read skips the seconds `uiautomator dump` spends connecting.
The server on your computer batches steps into one request and saves screenshots as files
instead of sending them to the model.
