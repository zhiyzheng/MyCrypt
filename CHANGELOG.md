# Changelog

**English** · [简体中文](CHANGELOG.zh-CN.md)

[User guide](README.md) · [Release guide](PUBLISHING.md)

## 1.5.2

- Use native settings headings and searchable settings on Obsidian 1.13+, with a fallback for older versions.
- Remove macOS shell polling. When Electron lock events are unavailable, use manual or idle locking as indicated by the warning.
- Confirm plaintext actions in an Obsidian dialog, improve types and styles, and update the offline ZIP dependency fflate to 0.8.3.
- Existing ciphertext, password verification and license terms are unchanged. Download the full ZIP for offline tools and documentation.

## 1.5.1

- Added English and Simplified Chinese editions of the user guide, changelog and release guide. Both editions ship in the full download.
- Updated the limited use and distribution license and included license notices in the plugin ZIP. The plugin code and encryption format are unchanged.

## 1.5.0

- Select entire folders, subfolders and individual notes together in a collapsible tree.
- See partial selection states, per-folder counts and the number of selected notes outside the search results.
- Renamed **Clear** to **Reset selection** in all four interface languages. This action only removes checkmarks.
- Existing passwords, encrypted files and offline tools remain compatible.

## 1.4.0

- Added separate states for an unset, locked or unlocked master password. After setup, enter the current password once to unlock.
- Kept settings, the ribbon and commands consistent. Independent passwords no longer replace the master password.
- Verify the old password before rotation and update the local verifier after successful writes. If no blocks match, you can confirm a local-only change.
- When upgrading from 1.3, set a master password once per device and vault. Reuse the previous password for existing notes. The offline format is unchanged.

## 1.3.0

- Unlock, edit and re-encrypt protected sections in the current tab. Live Preview folds encrypted blocks and Source mode shows the full markers.
- Added vault-wide password rotation with a preview of matching and unmatched blocks.
- Simplified menus, added expandable help and provided English, Simplified Chinese, Traditional Chinese and Japanese interfaces.
- Included offline HTML and Node.js tools that read the 1.x format.
- Desktop only. Keep backups. MyCrypt has not undergone an independent security audit.
