# LumiClean
Run: `npm install`, then `npm run dev -- --host` and open the network address on your iPhone (same Wi-Fi).
Install: `npm run build`, deploy `dist/` to an HTTPS host, open in Safari, Share, Add to Home Screen.

## Limits of the web version
It only sees files you pick and cannot delete from Photos. iOS may rename or convert picked files and change dates, so duplicate, screenshot and age results can be off.
Native next step: wrap with Capacitor and write a Swift PhotoKit plugin (PHAsset to list, PHAssetChangeRequest.deleteAssets to delete). Needs a Mac with Xcode.
