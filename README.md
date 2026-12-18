# MyCrypt

**English** · [简体中文](README.zh-CN.md)

MyCrypt lets you encrypt an entire note or just a few passages in Obsidian Desktop. Your notes stay in `.md` files. With the password and the offline tools, you can decrypt them even without Obsidian.

[View in Obsidian](https://community.obsidian.md/plugins/mycrypt) · [Download](https://github.com/zhiyzheng/MyCrypt/releases/latest) · [Changelog](CHANGELOG.md) · [Release guide](PUBLISHING.md)

## Why I built MyCrypt

**I wanted to choose what leaves my computer in plain text.** I back up notes to GitHub or sync them across devices with Obsidian Sync. I might want to protect an entire journal entry, but in a project note I may only need to hide a budget or a phone number.

**I also wanted to work with AI without sharing every detail.** I use AI to read, organize and draft notes. If I ask it to pull deadlines out of meeting notes, it doesn't need to see the internal budget. I wanted to keep one file without having to redact a new copy every time.

MyCrypt encrypts the passages I select on my device. I can then back up the saved Markdown file or give it to an AI tool. The dates remain readable and the budget appears as ciphertext.

![A meeting note before and after encryption. The budget becomes ciphertext while the dates remain readable. Viewing the budget locally leaves it encrypted on disk.](https://raw.githubusercontent.com/zhiyzheng/MyCrypt/main/docs/flow-en.png)

**Encrypt before syncing or sharing.** MyCrypt doesn't intercept automatic sync or restrict other tools. An AI tool that reads only the saved encrypted file sees ciphertext in protected passages. A tool with access to your screen, clipboard, decrypted copies or earlier versions may still see the original text. Keep your password private.

**Try a disposable note first.** Lost passwords cannot be recovered. Keep a trusted copy of the recovery tools separate from your passwords. MyCrypt has not undergone an independent security audit.

## Install or update

1. Download `mycrypt-plugin-<version>.zip` from [GitHub Releases](https://github.com/zhiyzheng/MyCrypt/releases/latest) for the plugin alone, or `MyCrypt-<version>.zip` for the plugin and offline tools. GitHub’s automatic source archives require a build.
2. Extract the entire `mycrypt` folder into your vault's plugin directory. Substitute your custom configuration directory if you changed the default. On macOS, press **⌘ Shift .** in Finder to show hidden files. Check for this layout.

```text
.obsidian/plugins/mycrypt/
├── main.js
├── manifest.json
└── styles.css
```

3. Restart Obsidian Desktop and enable MyCrypt under **Settings → Community plugins**. Look for the lock icon in the ribbon. MyCrypt requires Obsidian 1.11.0 or later. Testing has focused on macOS. Other desktop systems remain unverified.
4. For manual updates, back up your notes, save edits, disable MyCrypt, replace only the three files above and re-enable it. Keep your local data.json. MyCrypt 1.x notes need no conversion. Meld Encrypt uses a different format.

## Try a round trip

In **Settings → MyCrypt → Enter master password**, enter the same password twice and choose **Set master password**. Write a public sentence in a new note. On a blank line, open the lock menu and choose **Insert encrypted content**. Enter some fictional information and save.

In Live Preview, click the encrypted marker. Edit the passage and choose **Save encrypted**. Close the viewer and switch to Source mode. You should see the public sentence and a 🔒 marker containing ciphertext. Open a copy of the file in the offline HTML tool to verify recovery.

The public test file [vector.md](https://github.com/zhiyzheng/MyCrypt/blob/main/vector.md) decrypts to `公开 TEST私密🍀` with `Lab-only-2026!`. Use the offline tool or an independent password for this long example. Never use this public password for real notes.

## Work with notes

| Task | How it works |
| --- | --- |
| Encrypt a note | Open a nonempty plaintext note in editing mode and choose **Encrypt note**. The body and properties become one encrypted block. |
| Protect a passage | Select text and right-click **MyCrypt → Encrypt selection**. For new secrets, use **Insert encrypted content** to avoid putting plaintext in the ordinary editor first. |
| Read a note | Click a marker in Live Preview or choose **Unlock and view note**. A separate area in the current tab displays the text. Supply other passwords for unmatched sections. |
| Edit a protected section | Choose **Edit**, change the unlocked sections and save encrypted. Locked blocks and ordinary text remain intact. Switching notes, closing, locking or leaving the viewer idle for five minutes discards unsaved edits. |
| Retrieve plaintext | After unlocking every section, open **More actions** to copy, export or permanently decrypt the note. Permanent decryption replaces the original with plaintext. |
| Process multiple notes | Right-click a folder or selected files, or choose **Batch operations**. Review the full paths before confirming in-place changes. |
| Change languages | Follow Obsidian or choose English, Simplified Chinese, Traditional Chinese or Japanese in settings. Expand the help topics below the controls. |

Source mode shows the full ciphertext. Avoid editing the markers by hand. If a command is unavailable, switch to editing mode or search for MyCrypt in the command palette.

### Select folders and files

Open **Batch operations**. Only folders containing Markdown appear. Top-level folders start collapsed in vaults with more than 150 notes. Use the arrows to expand folders and the checkboxes to select them.

- **Select all files** includes every Markdown note, even outside a filter. You can also mix folders and individual notes.
- Checking a folder includes its descendants. Uncheck exceptions individually. A dash means a partial selection. Counts show selected and total files. Overlapping selections never process a file twice.
- Search by name or path. While filtering, folder checkboxes affect matching files only. **Select matches** adds matches and keeps previous choices. The counter shows how many selected notes are outside the filter.
- **Reset selection** removes all checks, including hidden ones. It leaves the search text and files untouched. Choose encryption, decryption or a password change and verify the preview.

### Passwords and locking

| State on this device and vault | Available action |
| --- | --- |
| Not set | Enter and confirm a master password. This establishes local verification without changing existing notes. |
| Unlocked | Change the master password or lock and hide it. |
| Locked | Unlock with the current password once. A wrong password leaves the vault session locked. |

**Upgrading from 1.3** requires one-time setup. Use your previous password for existing notes. A new password cannot unlock older ciphertext. The master password accepts 6–12 characters. Prefer 12 randomly generated characters. Short passwords are vulnerable to offline guessing. For longer passphrases, use independent passwords or the recovery tools.

- Obsidian’s vault-specific local storage holds a random 16-byte salt and an Argon2id verifier (64 MiB, three passes, four lanes). It can be used to test guesses offline. The verifier stays outside plugin configuration and Markdown files. Locking, restarting or disabling the plugin clears the session password. Locking cannot undo an earlier plaintext export or write.
- Verification data does not sync with notes. A different device, cleared local storage or rotation elsewhere may require local setup or an update. Removing the verifier cannot decrypt notes. Independent passwords apply only to the operation and do not replace the master password. They accept at least six characters and at most 512 UTF-16 units.
- The default idle timeout is 15 minutes. Optional macOS locking uses Electron screen lock and suspend events only. If unavailable, the plugin displays a warning. Lock manually or use the idle timer.
- To **change the master password**, unlock, enter the old and new passwords in settings, and scan the vault. Review matching and unmatched blocks and the number of plaintext files. Only matching data keys are rewrapped. Encrypted bodies and section positions stay the same. Malformed notes may be skipped. The local verifier changes after successful writes. If nothing matches, you can explicitly confirm a local-only change.
- To **change an independent password**, select the relevant notes in Batch operations. Unmatched blocks retain their passwords. Ordinary batch encryption and decryption require a common password. A mismatch stops preflight. Encrypting partially protected notes turns them into whole encrypted notes. Decryption will not recreate the old section boundaries.

Back up files, save and close affected notes where possible, and pause synchronization before bulk writes. MyCrypt checks for changes and attempts rollback on errors. A crash or concurrent change can leave a partially completed batch. Inspect any warnings before resuming sync.

## Recover files without Obsidian

### Offline HTML

Open `MyCrypt-Offline.html` in desktop Chrome. Dependencies are embedded. Open or paste UTF-8 Markdown and enter the password. Choose decryption, whole-note encryption or selection encryption, then save a copy. For mixed passwords, select a complete 🔒⟦…⟧ block and process one at a time. Each result replaces only the current selection. The page clears after five idle minutes. Downloaded files remain on disk.

For folders, choose the directory, review the paths and enter the password. Confirm it for encryption. Choose the folder operation and download the ZIP. Some browsers describe folder selection as an upload. The page processes the files locally. ZIPs preserve relative paths and have no archive password. Decrypted ZIPs contain plaintext.

### Command line

Use Node.js 22.12 or a compatible newer release. In the folder containing `mycrypt.cjs`, run one of these commands. Password input is hidden at the terminal prompt.

```sh
node mycrypt.cjs inspect "./Notes"
node mycrypt.cjs encrypt "./Notes" "./Encrypted"
node mycrypt.cjs decrypt "./Encrypted" "./Recovered"
node mycrypt.cjs rekey "./Encrypted" "./Rotated"
node mycrypt.cjs decrypt "./Encrypted/Diary.md" "./Diary-copy.md"
```

`inspect` counts markers without authenticating them. Other commands preserve the input. Choose a new output path outside the input directory with an existing parent. CLI rotation requires every block to match the old password and copies ordinary text unchanged. To skip unmatched blocks, use the plugin’s rotation scan.

Folder operations in both tools include only non-hidden Markdown. They omit attachments and hidden directories. The CLI skips symbolic links. Plaintext files pass through unchanged during decryption. Use smaller batches for large directories because results are prepared in memory. Output failures may leave partial copies.

## Security and Git backups

- File names, paths, size, timestamps, attachments, unprotected text and Git history remain visible. Encrypting today cannot remove earlier plaintext commits. Password rotation cannot revoke access to older versions. If a data key is compromised, re-encrypt with a fresh data key.
- Plaintext can remain in memory, undo history, snapshots, the clipboard, backups or other plugins. JavaScript cannot guarantee every copy is erased. Use trusted devices and downloads. Keep plaintext exports outside synced folders. Inspect staged changes before committing.
- The optional `pre-commit` example checks the shape of staged whole-note markers only under the top-level folder `私密/`. It is not installed automatically and does not verify authenticity.
- Format v1 uses the public profile `c9361a23cce51030`. The character permutation adds no password entropy. Argon2id derives 32 bytes with 64 MiB, three passes, four lanes and a random 16-byte salt. XChaCha20-Poly1305 protects the data key and content separately. Per-block authentication cannot prevent deletion, replay or rollback of whole blocks. See the [profile](https://github.com/zhiyzheng/MyCrypt/blob/main/src/personal.ts) and [format code](https://github.com/zhiyzheng/MyCrypt/blob/main/src/core.ts).

## Development

From the source root with Node.js 22.12+ and npm, run the following commands.

```sh
npm ci
npm run check
npm test
npm run build
npm run release
```

The release script runs checks, tests and a build, then creates local packages under `dist/<version>/`. It does not upload anything. See the [release guide](PUBLISHING.md).

## Privacy and license

MyCrypt is an independent community plugin. It requires no payment, account or network connection. There are no ads or telemetry. The plugin reads notes in the selected vault and asks before batch writes. Batch selection and master password changes list Markdown paths across the vault. Copy and export actions send plaintext to the clipboard or downloads folder. The offline tools process files and folders you choose, including locations outside the vault.

The [limited use and distribution license](LICENSE) permits users to download, install and use unmodified releases and permits Obsidian to distribute them through official channels. Other rights are reserved. See [third-party notices](LICENSES.txt).
