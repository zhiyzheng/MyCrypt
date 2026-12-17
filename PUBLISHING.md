# Releasing MyCrypt

**English** · [简体中文](PUBLISHING.zh-CN.md)

[User guide](README.md) · [Changelog](CHANGELOG.md)

[GitHub Releases](https://github.com/zhiyzheng/MyCrypt/releases) hosts the public downloads. Distribution is subject to the [limited use and distribution license](LICENSE). Keep this repository separate from personal vaults.

## Prepare a version

1. Start from an up-to-date main branch. Check the working tree and use an isolated test vault. Use Node.js 22.12 or a compatible later version. Keep credentials in local credential storage or environment variables.
2. Set the same semantic version in manifest.json and package.json. Run `npm install --package-lock-only` and append the minimum compatible Obsidian version to versions.json. Preserve older entries. Update both language editions of the guides and changelog.
3. Run the local release script. Install its three plugin files into the test vault. Check older test vectors, mixed passwords, wrong passwords, edits, conflicting writes, locking, rotation, batch selection and both offline tools. Check all interface languages.
4. Review your staged changes. Exclude generated packages, dependencies, account settings, real notes and secrets. Commit the reviewed changes to main. These commands assume the GitHub CLI is authenticated with write access.

```sh
npm ci
npm run release
V=$(node -p "require('./manifest.json').version")
git status --short
# Review, stage and commit before publishing.
git push origin main
git tag -a "$V" -m "MyCrypt $V"
git push origin "refs/tags/$V"
gh release create "$V" --verify-tag --title "MyCrypt $V" --notes-file CHANGELOG.md dist/"$V"/{main.js,manifest.json,styles.css,*.zip,SHA256SUMS}
gh release view "$V" --json url,tagName,assets
```

5. Confirm the tag matches the manifest exactly, without a leading v. Upload main.js, manifest.json and styles.css individually along with both ZIPs and SHA256SUMS. The full ZIP contains the HTML tool, CLI, guides and licenses. Download the release assets into an empty directory and run `shasum -a 256 -c SHA256SUMS` there. Publish corrections as new versions.

## First submission to the community directory

Check the current [submission guide](https://docs.obsidian.md/Plugins/Releasing/Submit%20your%20plugin), [developer policies](https://docs.obsidian.md/community-directory/developer-policies) and [plugin requirements](https://docs.obsidian.md/community-directory/submission-requirements-for-plugins).

1. Review the public repository, history, assets, license, author and plugin ID. Ensure no private notes or credentials are included. Check that both language editions are in the full ZIP.
2. Confirm the public default branch contains the source, README, LICENSE and manifest.json. Verify a matching GitHub Release and its individual plugin assets. Review the desktop restriction, macOS lock detection, clipboard and file access disclosures. Test compatibility and arrange a security review.
3. Sign in to [Obsidian Community](https://community.obsidian.md) with the developer's Obsidian account. Link the repository owner's GitHub account in the profile. Add the plugin using the repository and follow the directory's review prompts. Address findings and publish a revised release if needed.
4. After acceptance, keep the plugin ID and repository stable. Publish subsequent updates using matching GitHub releases. The initial submission normally happens only once.
