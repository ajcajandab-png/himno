# Himno by JC

A free hymnal for phones and computers, with words, real piano and slides for church. No ads, and it works without internet. Menus in English, Tagalog and Cebuano.

**Get it here: https://ajcajandab-png.github.io/himno/**

- **Android 8 or newer:** [Himno.apk](https://ajcajandab-png.github.io/himno/download/Himno.apk)
- **iPhone, iPad and computer:** [the web version](https://ajcajandab-png.github.io/himno/app/), which can be installed from the browser

Himno follows the numbers of the 1985 SDA Hymnal and of its Philippine Edition. Hymns that are still under copyright show their number and title only.

This is an independent app. It is not an official app of the Seventh-day Adventist Church. Where the words, tunes, sounds and pictures come from is listed in [CREDITS.md](CREDITS.md) and in the app.

## What is in this folder

| Folder | What it is |
| --- | --- |
| `index.html`, `pictures/`, `download/` | the download page and the Android app |
| `app/` | the web version, ready to use |
| `source/hymnal.html`, `app/*.js`, `app/*.json` | the hymnal itself: page, program, words and tunes |
| `source/web/`, `source/android/`, `source/ios/` | what turns it into an installable app |
| `source/build.py`, `source/android/build_apk.py` | puts everything together |

## Build it again

1. `python3 source/build.py web` makes `app/`.
2. `python3 source/android/build_apk.py` makes and signs the Android app. The top of that file lists the tools it needs. The signing key is not in this folder.
3. `python3 source/build.py ios`, then `xcodegen` in `source/ios`, makes the Xcode project for iPhone and iPad. Set `HIMNO_VERSION` and `HIMNO_CODE` first, as `source/test/iphone-test.sh` does.
4. `python3 source/build.py site` makes the download page.

Raise the version in `source/version.json` before a new release.
