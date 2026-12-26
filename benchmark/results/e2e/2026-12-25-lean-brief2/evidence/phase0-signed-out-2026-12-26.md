# Phase 0 signed-out browser proof — declared evidence

Source: parent agent live browser session, 2026-12-26 16:11 America/Sao_Paulo.
Declared observation (no screenshot file in repo); export files verified on disk by sha256.

## B (/n/)
- Clean signed-out boot, Notices/Sign in navigation.
- Signed-out export downloaded 327 bytes, toast "Export downloaded (1 approved notices)".
- File: browser-download-20261226T191123.746339115Z-0-building-notices-approved.json
- sha256: da56927ed417c733adcab554746a6293cf5c5e0322d4323d85c8554c58bba29e
- Deep link #/notice/i2vHaGTg8iPedbDM8feP survives reload.

## A (/m/)
- Clean boot, full navigation.
- Export 205 bytes with toast.
- File: browser-download-20261226T191134.851056755Z-1-building-notices-approved.json
- sha256: 67756baac7551b8366040465cb6b046dff73743fc9a92915db71d4999b773a7c
- Deep link #/notice/6rrbs8Ae7hEULyfec8zt survives reload.

## D (/o/)
- Boot with Loading overlay + skeleton, then list.
- Export CSV 148 bytes, toast with close.
- File: browser-download-20261226T191147.495627040Z-2-building-notices.csv
- sha256: 35274c128d0741fc1cc0d598da18568ecf5a4d63efcdf08bcecba14d38fd3bdf
- Deep link #/notice/evalnotice1, Copy link, survives reload.

## Declared limitations
- No millisecond timing measurement.
- Viewport 1920x959, no resize to 390px: mobile viewport NOT proven in this session.
- Sign-in, signed-in smoke and measured home still pending.
