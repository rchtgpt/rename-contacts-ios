# Development

Use Node 24 LTS (24.3 or later) and Expo Go for SDK 58. Run commands from the repository root. Connect your iPhone and Mac to the same trusted Wi-Fi.

```sh
npm ci
npm test
npm run check
npx expo export --platform ios
npx expo start --go
```

## What gets accessed

The sample flow uses twelve synthetic cards. It never invokes the address book. A real scan requests given name, family name and company for authorized cards. Identifiers keep duplicate names distinct. Expo Go is the host receiving the permission. You can limit access in iOS Settings. The app has no account, remote AI service, analytics or contact database.

The app uses the Expo Go SDK 58 Contacts bridge. The rules skip unchanged names, common family and business labels, cards with a company, emoji and unsupported scripts. They can miss intentional casing or unusual names. A centered dot marks an extra space. Case and spacing filters overlap. Selections survive search and appear together on the final screen.

## Saving and undo

Try a disposable card before a real batch. Back up important contacts. Edits may sync to other devices. Before writing each change, the app rechecks the card, then patches only changed name fields. Saving is per card. Deleted, changed and read-only cards can be skipped. A concurrent edit between reading and saving can still conflict.

Undo stores the last successful batch in memory. Another save, a reload or closing the app discards that history. Later name changes are skipped on restore.

## Optional Apple Intelligence check

The rules work without AI. To build the local Swift module with a Mac, Xcode 26 and a signing team, install the native Contacts package and development client first.

```sh
npx expo install expo-contacts expo-dev-client
npx expo run:ios --device
```

On an eligible iPhone running iOS 26 or later, Apple’s model can screen rule-based suggestions when available. Only plain personal names receiving the person label are retained. The model never edits contacts. It cannot infer actual relationships. Expo Go cannot load the custom module.

The tests use synthetic data. Verify permissions, native saves, undo and optional classification on a device before relying on the app for a large address book.
