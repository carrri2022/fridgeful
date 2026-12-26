# Fridgeful iOS setup

## Prerequisites

- macOS
- Xcode
- Node.js 20 or newer
- CocoaPods

## Install and sync

```bash
npm install
npx cap add ios
npx cap sync ios
npx cap open ios
```

Repeat `npx cap sync ios` after web assets or package changes.

## iPhone permissions

Before building, add these usage descriptions to `ios/App/App/Info.plist`:

- `NSCameraUsageDescription`: "Fridgeful uses the camera to recognize ingredients and scan barcodes."
- `NSPhotoLibraryUsageDescription`: "Fridgeful lets you choose an existing photo for ingredient recognition."
- `NSUserNotificationsUsageDescription`: "Fridgeful sends optional reminders for expiring ingredients."

## Physical device

1. Open `ios/App/App.xcworkspace` in Xcode.
2. Choose your development team in Signing & Capabilities.
3. Select an iPhone target or simulator.
4. Build and run.

## Release

1. Set a unique Bundle Identifier.
2. Configure signing and App Store capabilities.
3. Add icons and splash assets.
4. Run archive/build validation.
5. Use App Store Connect for TestFlight and submission.

The web application remains the shared implementation; all AI and barcode API credentials stay outside the iOS bundle.
